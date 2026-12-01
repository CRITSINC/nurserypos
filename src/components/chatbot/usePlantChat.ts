"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import {
  chatbotApi,
  ChatbotApiError,
  clearStoredSession,
  getStoredSession,
  StoredChatbotSession,
} from "@/lib/chatbotApi";
import type {
  CartPayload,
  ChatAttribution,
  ChatbotSessionMetadata,
  ChatReply,
  HandoffPayload,
  HandoffRequest,
  HandoffResponse,
  LayoutPayload,
  ProductCard,
  SessionHistoryMessage,
} from "@/types/chatbot.types";
import {
  ACCEPTED_PHOTO_TYPES,
  CHAT_OPEN_STORAGE_KEY,
  DEFAULT_DISCLAIMER,
  DEFAULT_GREETING,
  formatTimeNow,
  MAX_CHAT_MESSAGE_LENGTH,
  MAX_PHOTO_BYTES,
  MAX_SESSION_PHOTOS,
  STAFF_CONTACT_EMAIL,
} from "./chatData";

export interface UiChatMessage {
  id: string;
  sender: "bot" | "user";
  text: string;
  timestamp: string;
  cards?: ProductCard[] | null;
  layout?: LayoutPayload | null;
  cart?: CartPayload | null;
  handoff?: HandoffPayload | null;
  attribution?: ChatAttribution | null;
  disclaimer?: string;
  followUps?: string[];
  photoPreviewUrl?: string;
  isRedacted?: boolean;
}

export type ExpiryWarningLevel = "none" | "five_min" | "one_min" | "expired";

const FIVE_MINUTES_MS = 5 * 60 * 1000;
const ONE_MINUTE_MS = 60 * 1000;

interface ChatStoreState {
  statusChecked: boolean;
  available: boolean;
  sessionReady: boolean;
  isLoadingSession: boolean;
  isTyping: boolean;
  isUploadingPhoto: boolean;
  greeting: string;
  sessionDisclaimer: string;
  messages: UiChatMessage[];
  photoCount: number;
  turnLimitReached: boolean;
  remainingMessages: number | null;
  expiresAt: string | null;
  expiryWarningLevel: ExpiryWarningLevel;
  sessionExpired: boolean;
  errorMessage: string | null;
}

let storeState: ChatStoreState = {
  statusChecked: false,
  available: true,
  sessionReady: false,
  isLoadingSession: false,
  isTyping: false,
  isUploadingPhoto: false,
  greeting: DEFAULT_GREETING,
  sessionDisclaimer: DEFAULT_DISCLAIMER,
  messages: [],
  photoCount: 0,
  turnLimitReached: false,
  remainingMessages: null,
  expiresAt: null,
  expiryWarningLevel: "none",
  sessionExpired: false,
  errorMessage: null,
};

const storeListeners = new Set<() => void>();
let statusCheckPromise: Promise<boolean> | null = null;
let sessionInitPromise: Promise<StoredChatbotSession | null> | null = null;
let expiryTimerId: ReturnType<typeof setTimeout> | null = null;

function setStoreState(
  updater: Partial<ChatStoreState> | ((prev: ChatStoreState) => ChatStoreState)
) {
  storeState =
    typeof updater === "function"
      ? updater(storeState)
      : { ...storeState, ...updater };
  storeListeners.forEach((listener) => listener());
}

function subscribeStore(listener: () => void) {
  storeListeners.add(listener);
  return () => {
    storeListeners.delete(listener);
  };
}

function getStoreSnapshot(): ChatStoreState {
  return storeState;
}

const openListeners = new Set<() => void>();
let cachedIsOpen: boolean | null = null;

function readOpenSnapshot(): boolean {
  if (cachedIsOpen !== null) return cachedIsOpen;
  if (typeof window === "undefined") return false;
  try {
    cachedIsOpen =
      window.sessionStorage.getItem(CHAT_OPEN_STORAGE_KEY) === "true";
    return cachedIsOpen;
  } catch {
    cachedIsOpen = false;
    return false;
  }
}

function writeOpenSnapshot(nextOpen: boolean) {
  cachedIsOpen = nextOpen;
  if (typeof window !== "undefined") {
    try {
      if (nextOpen) {
        window.sessionStorage.setItem(CHAT_OPEN_STORAGE_KEY, "true");
      } else {
        window.sessionStorage.removeItem(CHAT_OPEN_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }
  openListeners.forEach((listener) => listener());
}

function subscribeOpen(listener: () => void) {
  openListeners.add(listener);
  return () => {
    openListeners.delete(listener);
  };
}

function getOpenServerSnapshot(): boolean {
  return false;
}

export function usePlantChatOpen() {
  const isOpen = useSyncExternalStore(
    subscribeOpen,
    readOpenSnapshot,
    getOpenServerSnapshot
  );

  const setIsOpen = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      const current = readOpenSnapshot();
      const resolved = typeof next === "function" ? next(current) : next;
      writeOpenSnapshot(resolved);
    },
    []
  );

  return [isOpen, setIsOpen] as const;
}

function mapHistoryMessage(msg: SessionHistoryMessage): UiChatMessage {
  const isRedacted = msg.content === "[removed]";
  if (msg.role === "user") {
    return {
      id: `hist-user-${msg.id}`,
      sender: "user",
      text: isRedacted ? "Message content removed" : msg.content,
      timestamp: formatTimeNow(msg.createdAt),
      isRedacted,
    };
  }

  const rawPayload = msg.payload as
    | (ChatReply & { message?: ChatReply["message"] })
    | Partial<ChatReply["message"]>
    | null;

  const replyMessage =
    rawPayload && "message" in rawPayload && rawPayload.message
      ? rawPayload.message
      : (rawPayload as Partial<ChatReply["message"]> | null);

  const suggestedReplies =
    rawPayload &&
    "suggestedReplies" in rawPayload &&
    Array.isArray(rawPayload.suggestedReplies)
      ? rawPayload.suggestedReplies
      : [];

  return {
    id: `hist-bot-${msg.id}`,
    sender: "bot",
    text: isRedacted
      ? "Message content removed"
      : replyMessage?.text || msg.content,
    timestamp: formatTimeNow(msg.createdAt),
    cards: isRedacted ? null : replyMessage?.cards ?? null,
    layout: isRedacted ? null : replyMessage?.layout ?? null,
    cart: isRedacted ? null : replyMessage?.cart ?? null,
    handoff: isRedacted ? null : replyMessage?.handoff ?? null,
    attribution: isRedacted ? null : replyMessage?.attribution ?? null,
    disclaimer: isRedacted ? "" : replyMessage?.disclaimer ?? "",
    followUps: isRedacted ? [] : suggestedReplies,
    isRedacted,
  };
}

function mapReplyToBotMessage(reply: ChatReply): UiChatMessage {
  return {
    id: `bot-${reply.message.id ?? Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 7)}`,
    sender: "bot",
    text: reply.message.text,
    timestamp: formatTimeNow(),
    cards: reply.message.cards ?? null,
    layout: reply.message.layout ?? null,
    cart: reply.message.cart ?? null,
    handoff: reply.message.handoff ?? null,
    attribution: reply.message.attribution ?? null,
    disclaimer: reply.message.disclaimer ?? "",
    followUps: Array.isArray(reply.suggestedReplies)
      ? reply.suggestedReplies
      : [],
  };
}

function computeExpiryWarningLevel(
  expiresAt: string | null
): ExpiryWarningLevel {
  if (!expiresAt) return "none";
  const remainingMs = new Date(expiresAt).getTime() - Date.now();
  if (Number.isNaN(remainingMs)) return "none";
  if (remainingMs <= 0) return "expired";
  if (remainingMs <= ONE_MINUTE_MS) return "one_min";
  if (remainingMs <= FIVE_MINUTES_MS) return "five_min";
  return "none";
}

function clearExpiryTimer() {
  if (expiryTimerId !== null) {
    clearTimeout(expiryTimerId);
    expiryTimerId = null;
  }
}

function syncExpiryStateFromTimestamp(expiresAt: string | null) {
  clearExpiryTimer();
  const hasMessages = storeState.messages.length > 0;
  const rawLevel = computeExpiryWarningLevel(expiresAt);

  // Empty Session (messageCount === 0) Silent Renewal:
  // Do not show expiration banners or disable input before the first message.
  if (!hasMessages) {
    if (rawLevel === "expired") {
      clearStoredSession();
      setStoreState({
        expiresAt: null,
        expiryWarningLevel: "none",
        sessionExpired: false,
        sessionReady: false,
      });
      return;
    }

    if (
      storeState.expiresAt !== expiresAt ||
      storeState.expiryWarningLevel !== "none" ||
      storeState.sessionExpired
    ) {
      setStoreState({
        expiresAt,
        expiryWarningLevel: "none",
        sessionExpired: false,
      });
    }

    if (expiresAt && typeof window !== "undefined") {
      const remainingMs = new Date(expiresAt).getTime() - Date.now();
      if (remainingMs > 0) {
        expiryTimerId = setTimeout(() => {
          syncExpiryStateFromTimestamp(storeState.expiresAt);
        }, Math.max(250, remainingMs + 50));
      }
    }
    return;
  }

  const level = rawLevel;
  const expired = level === "expired";

  if (
    storeState.expiresAt !== expiresAt ||
    storeState.expiryWarningLevel !== level ||
    storeState.sessionExpired !== expired
  ) {
    setStoreState({
      expiresAt,
      expiryWarningLevel: level,
      sessionExpired: expired,
      ...(expired ? { sessionReady: false } : {}),
    });
  }

  if (!expiresAt || expired || typeof window === "undefined") return;

  const remainingMs = new Date(expiresAt).getTime() - Date.now();
  let nextDelayMs: number | null = null;
  if (remainingMs > FIVE_MINUTES_MS) {
    nextDelayMs = remainingMs - FIVE_MINUTES_MS;
  } else if (remainingMs > ONE_MINUTE_MS) {
    nextDelayMs = remainingMs - ONE_MINUTE_MS;
  } else if (remainingMs > 0) {
    nextDelayMs = remainingMs;
  }

  if (nextDelayMs !== null) {
    expiryTimerId = setTimeout(() => {
      syncExpiryStateFromTimestamp(storeState.expiresAt);
    }, Math.max(250, nextDelayMs + 50));
  }
}

function isRecoverableSessionError(err: unknown): boolean {
  if (!(err instanceof ChatbotApiError)) return false;
  if (
    err.code === "SESSION_EXPIRED" ||
    err.code === "INVALID_SESSION_TOKEN" ||
    err.code === "SESSION_NOT_FOUND" ||
    err.code === "SESSION_CLOSED"
  ) {
    return true;
  }
  return err.status === 401 || err.status === 404;
}

function isTurnLimitError(err: unknown): boolean {
  if (!(err instanceof ChatbotApiError)) return false;
  if (err.code === "MESSAGE_LIMIT_REACHED") return true;
  return (
    (err.status === 400 || err.status === 429) &&
    /60|cap|limit|turn|message limit/i.test(err.message)
  );
}

function applySessionMetadata(
  session?: ChatbotSessionMetadata | null,
  fallbackExpiresAt?: string
) {
  const nextExpiresAt = session?.expiresAt || fallbackExpiresAt || storeState.expiresAt;
  if (session) {
    const isClosed = session.status === "closed";
    const isTurnCap = session.remainingMessages <= 0;
    setStoreState({
      remainingMessages: session.remainingMessages,
      turnLimitReached: storeState.turnLimitReached || isTurnCap,
      ...(isClosed
        ? {
            sessionExpired: true,
            expiryWarningLevel: "expired" as ExpiryWarningLevel,
            sessionReady: false,
          }
        : {}),
    });
  }
  if (nextExpiresAt && session?.status !== "closed") {
    syncExpiryStateFromTimestamp(nextExpiresAt);
  }
}

function formatFriendlyError(err: unknown): string {
  if (err instanceof ChatbotApiError) {
    if (err.code === "MESSAGE_LIMIT_REACHED") {
      return "You have reached the 60-message limit for this consultation.";
    }
    if (err.status === 429) {
      return "You're sending requests a bit too quickly. Please wait a moment and try again.";
    }
    if (err.status === 503) {
      return `The plant assistant is temporarily unavailable. Please email ${STAFF_CONTACT_EMAIL} for assistance.`;
    }
    if (err.status === 409) {
      return err.message || "Please wait for the current response to finish.";
    }
    return err.message;
  }
  if (err instanceof DOMException && err.name === "AbortError") {
    return "The assistant took longer than expected to respond. Please try again.";
  }
  return "Something went wrong reaching our plant assistant. Please try again.";
}

async function checkChatbotStatus(): Promise<boolean> {
  if (storeState.statusChecked) return storeState.available;
  if (statusCheckPromise) return statusCheckPromise;

  statusCheckPromise = (async () => {
    try {
      const res = await chatbotApi.getStatus();
      setStoreState({
        statusChecked: true,
        available: Boolean(res?.available),
      });
      return Boolean(res?.available);
    } catch {
      setStoreState({
        statusChecked: true,
        available: false,
      });
      return false;
    } finally {
      statusCheckPromise = null;
    }
  })();

  return statusCheckPromise;
}

async function ensureSession(
  hydrateHistory = true
): Promise<StoredChatbotSession | null> {
  const existing = getStoredSession();
  if (existing && storeState.sessionReady) {
    return existing;
  }
  if (sessionInitPromise) {
    return sessionInitPromise;
  }

  sessionInitPromise = (async () => {
    setStoreState({ isLoadingSession: true, errorMessage: null });
    try {
      const saved = getStoredSession();
      if (saved) {
        if (hydrateHistory) {
          try {
            const history = await chatbotApi.getHistory(
              saved.sessionId,
              saved.sessionToken
            );
            const mapped = (history.messages || []).map(mapHistoryMessage);
            const userTurnCount = mapped.filter(
              (m) => m.sender === "user"
            ).length;
            setStoreState({
              sessionReady: true,
              isLoadingSession: false,
              sessionExpired: false,
              expiryWarningLevel: "none",
              greeting: saved.greeting || DEFAULT_GREETING,
              sessionDisclaimer: saved.disclaimer || DEFAULT_DISCLAIMER,
              messages: mapped,
              turnLimitReached:
                history.session?.remainingMessages !== undefined
                  ? history.session.remainingMessages <= 0
                  : userTurnCount >= 60,
            });
            applySessionMetadata(history.session, saved.expiresAt);
            return saved;
          } catch (err) {
            if (isRecoverableSessionError(err)) {
              clearStoredSession();
            } else {
              setStoreState({
                isLoadingSession: false,
                errorMessage: formatFriendlyError(err),
              });
              return null;
            }
          }
        } else {
          setStoreState({
            sessionReady: true,
            isLoadingSession: false,
            sessionExpired: false,
          });
          syncExpiryStateFromTimestamp(saved.expiresAt);
          return saved;
        }
      }

      const created = await chatbotApi.createSession();
      const effectiveExpiresAt = created.session?.expiresAt || created.expiresAt;
      const stored: StoredChatbotSession = {
        sessionId: created.sessionId,
        sessionToken: created.sessionToken,
        expiresAt: effectiveExpiresAt,
        greeting: created.greeting,
        disclaimer: created.disclaimer,
      };
      setStoreState({
        sessionReady: true,
        isLoadingSession: false,
        sessionExpired: false,
        expiryWarningLevel: "none",
        greeting: created.greeting || DEFAULT_GREETING,
        sessionDisclaimer: created.disclaimer || DEFAULT_DISCLAIMER,
        messages: [],
        photoCount: 0,
        turnLimitReached: false,
        remainingMessages: created.session?.remainingMessages ?? null,
      });
      applySessionMetadata(created.session, effectiveExpiresAt);
      return stored;
    } catch (err) {
      setStoreState({
        isLoadingSession: false,
        errorMessage: formatFriendlyError(err),
      });
      return null;
    } finally {
      sessionInitPromise = null;
    }
  })();

  return sessionInitPromise;
}

export function usePlantChat(options?: { active?: boolean }) {
  const active = options?.active ?? true;
  const state = useSyncExternalStore(
    subscribeStore,
    getStoreSnapshot,
    getStoreSnapshot
  );
  const [inputValue, setInputValue] = useState("");

  useEffect(() => {
    void checkChatbotStatus().then((isAvailable) => {
      if (
        isAvailable &&
        active &&
        !storeState.sessionReady &&
        !storeState.sessionExpired &&
        !sessionInitPromise
      ) {
        void ensureSession(true);
      }
    });
  }, [active]);

  useEffect(() => {
    if (!active || typeof document === "undefined") return;
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible" && storeState.expiresAt) {
        syncExpiryStateFromTimestamp(storeState.expiresAt);
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [active]);

  const sendMessage = useCallback(async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed) return;
    if (trimmed.length > MAX_CHAT_MESSAGE_LENGTH) {
      setStoreState({
        errorMessage: `Message must be ${MAX_CHAT_MESSAGE_LENGTH} characters or less.`,
      });
      return;
    }
    if (
      storeState.isTyping ||
      storeState.isUploadingPhoto ||
      storeState.turnLimitReached ||
      storeState.sessionExpired
    ) {
      return;
    }

    const hadPriorMessages = storeState.messages.length > 0;
    const session = await ensureSession(false);
    if (!session) return;

    const userMessage: UiChatMessage = {
      id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      sender: "user",
      text: trimmed,
      timestamp: formatTimeNow(),
    };

    const idempotencyKey =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

    setInputValue("");
    setStoreState((prev) => ({
      ...prev,
      isTyping: true,
      errorMessage: null,
      messages: [...prev.messages, userMessage],
    }));

    try {
      let reply: ChatReply;
      try {
        reply = await chatbotApi.sendMessage(
          session.sessionId,
          session.sessionToken,
          trimmed,
          idempotencyKey
        );
      } catch (err) {
        if (
          err instanceof ChatbotApiError &&
          err.code === "SESSION_EXPIRED" &&
          hadPriorMessages
        ) {
          // Keep prior messages visible as read-only history, create a fresh session once, and restore unsent draft.
          clearStoredSession();
          clearExpiryTimer();
          setInputValue(trimmed);
          try {
            const created = await chatbotApi.createSession();
            const effectiveExpiresAt =
              created.session?.expiresAt || created.expiresAt;
            setStoreState((prev) => ({
              ...prev,
              isTyping: false,
              sessionReady: true,
              sessionExpired: false,
              expiryWarningLevel: "none",
              remainingMessages: created.session?.remainingMessages ?? null,
              messages: prev.messages.filter((m) => m.id !== userMessage.id),
              errorMessage:
                "Your previous session expired. A new session is ready — your draft is preserved below.",
            }));
            applySessionMetadata(created.session, effectiveExpiresAt);
          } catch {
            setStoreState((prev) => ({
              ...prev,
              isTyping: false,
              sessionReady: false,
              sessionExpired: true,
              expiryWarningLevel: "expired",
              messages: prev.messages.filter((m) => m.id !== userMessage.id),
            }));
          }
          return;
        }

        if (isRecoverableSessionError(err)) {
          // Includes empty-session (messageCount === 0) SESSION_EXPIRED:
          // silently renew and immediately send the first message on the new session.
          clearStoredSession();
          setStoreState({ sessionReady: false });
          const fresh = await ensureSession(false);
          if (!fresh) throw err;
          reply = await chatbotApi.sendMessage(
            fresh.sessionId,
            fresh.sessionToken,
            trimmed,
            idempotencyKey
          );
        } else {
          throw err;
        }
      }

      const botMessage = mapReplyToBotMessage(reply);
      setStoreState((prev) => ({
        ...prev,
        isTyping: false,
        messages: [...prev.messages, botMessage],
      }));
      applySessionMetadata(reply.session);
    } catch (err) {
      const msg = formatFriendlyError(err);
      const isTurnCap = isTurnLimitError(err);
      setStoreState((prev) => ({
        ...prev,
        isTyping: false,
        messages: isTurnCap
          ? prev.messages.filter((m) => m.id !== userMessage.id)
          : prev.messages,
        turnLimitReached: prev.turnLimitReached || isTurnCap,
        remainingMessages: isTurnCap ? 0 : prev.remainingMessages,
        errorMessage: msg,
      }));
    }
  }, []);

  const uploadPhoto = useCallback(async (file: File) => {
    if (
      storeState.isTyping ||
      storeState.isUploadingPhoto ||
      storeState.turnLimitReached ||
      storeState.sessionExpired
    ) {
      return;
    }

    if (!ACCEPTED_PHOTO_TYPES.includes(file.type)) {
      setStoreState({
        errorMessage: "Please upload a JPEG, PNG, or WebP plant photo.",
      });
      return;
    }

    if (file.size > MAX_PHOTO_BYTES) {
      setStoreState({
        errorMessage: "Photo must be smaller than 20 MB.",
      });
      return;
    }

    if (storeState.photoCount >= MAX_SESSION_PHOTOS) {
      setStoreState({
        errorMessage: `You can upload up to ${MAX_SESSION_PHOTOS} photos per conversation. Start a new chat to identify more plants.`,
      });
      return;
    }

    const hadPriorMessages = storeState.messages.length > 0;
    const session = await ensureSession(false);
    if (!session) return;

    const previewUrl =
      typeof URL !== "undefined" ? URL.createObjectURL(file) : undefined;

    const userMessage: UiChatMessage = {
      id: `user-photo-${Date.now()}`,
      sender: "user",
      text: `Uploaded plant photo: ${file.name}`,
      timestamp: formatTimeNow(),
      photoPreviewUrl: previewUrl,
    };

    setStoreState((prev) => ({
      ...prev,
      isUploadingPhoto: true,
      errorMessage: null,
      messages: [...prev.messages, userMessage],
    }));

    try {
      let reply: ChatReply;
      try {
        reply = await chatbotApi.uploadPhoto(
          session.sessionId,
          session.sessionToken,
          file
        );
      } catch (err) {
        if (
          err instanceof ChatbotApiError &&
          err.code === "SESSION_EXPIRED" &&
          hadPriorMessages
        ) {
          clearStoredSession();
          clearExpiryTimer();
          try {
            const created = await chatbotApi.createSession();
            const effectiveExpiresAt =
              created.session?.expiresAt || created.expiresAt;
            setStoreState((prev) => ({
              ...prev,
              isUploadingPhoto: false,
              sessionReady: true,
              sessionExpired: false,
              expiryWarningLevel: "none",
              remainingMessages: created.session?.remainingMessages ?? null,
              messages: prev.messages.filter((m) => m.id !== userMessage.id),
              errorMessage:
                "Your previous session expired. A new session is ready — please re-upload your photo.",
            }));
            applySessionMetadata(created.session, effectiveExpiresAt);
          } catch {
            setStoreState((prev) => ({
              ...prev,
              isUploadingPhoto: false,
              sessionReady: false,
              sessionExpired: true,
              expiryWarningLevel: "expired",
              messages: prev.messages.filter((m) => m.id !== userMessage.id),
            }));
          }
          return;
        }

        if (isRecoverableSessionError(err)) {
          clearStoredSession();
          setStoreState({ sessionReady: false });
          const fresh = await ensureSession(false);
          if (!fresh) throw err;
          reply = await chatbotApi.uploadPhoto(
            fresh.sessionId,
            fresh.sessionToken,
            file
          );
        } else {
          throw err;
        }
      }

      const botMessage = mapReplyToBotMessage(reply);
      setStoreState((prev) => ({
        ...prev,
        isUploadingPhoto: false,
        photoCount: Math.min(MAX_SESSION_PHOTOS, prev.photoCount + 1),
        messages: [...prev.messages, botMessage],
      }));
      applySessionMetadata(reply.session);
    } catch (err) {
      const hitLimit =
        err instanceof ChatbotApiError &&
        err.status === 429 &&
        !isTurnLimitError(err) &&
        /photo|session|5/i.test(err.message);
      const isTurnCap = isTurnLimitError(err);
      setStoreState((prev) => ({
        ...prev,
        isUploadingPhoto: false,
        messages: isTurnCap
          ? prev.messages.filter((m) => m.id !== userMessage.id)
          : prev.messages,
        turnLimitReached: prev.turnLimitReached || isTurnCap,
        remainingMessages: isTurnCap ? 0 : prev.remainingMessages,
        photoCount: hitLimit ? MAX_SESSION_PHOTOS : prev.photoCount,
        errorMessage: formatFriendlyError(err),
      }));
    }
  }, []);

  const submitHandoff = useCallback(
    async (payload: HandoffRequest): Promise<HandoffResponse> => {
      const session = await ensureSession(false);
      if (!session) {
        throw new Error(
          `Unable to start a chat session. Please email ${STAFF_CONTACT_EMAIL}.`
        );
      }

      try {
        return await chatbotApi.submitHandoff(
          session.sessionId,
          session.sessionToken,
          payload
        );
      } catch (err) {
        if (isRecoverableSessionError(err)) {
          clearStoredSession();
          setStoreState({ sessionReady: false });
          const fresh = await ensureSession(false);
          if (!fresh) throw err;
          return chatbotApi.submitHandoff(
            fresh.sessionId,
            fresh.sessionToken,
            payload
          );
        }
        throw err;
      }
    },
    []
  );

  const resetChat = useCallback(async () => {
    clearStoredSession();
    clearExpiryTimer();
    setInputValue("");
    setStoreState({
      sessionReady: false,
      sessionExpired: false,
      expiryWarningLevel: "none",
      expiresAt: null,
      remainingMessages: null,
      isTyping: false,
      isUploadingPhoto: false,
      messages: [],
      photoCount: 0,
      turnLimitReached: false,
      errorMessage: null,
    });
    await ensureSession(false);
  }, []);

  const clearError = useCallback(() => {
    setStoreState({ errorMessage: null });
  }, []);

  return {
    statusChecked: state.statusChecked,
    available: state.available,
    isLoadingSession: state.isLoadingSession,
    greeting: state.greeting,
    sessionDisclaimer: state.sessionDisclaimer,
    messages: state.messages,
    photoCount: state.photoCount,
    turnLimitReached: state.turnLimitReached,
    remainingMessages: state.remainingMessages,
    expiryWarningLevel: state.expiryWarningLevel,
    sessionExpired: state.sessionExpired,
    errorMessage: state.errorMessage,
    clearError,
    inputValue,
    setInputValue,
    isTyping: state.isTyping || state.isUploadingPhoto,
    isUploadingPhoto: state.isUploadingPhoto,
    sendMessage,
    uploadPhoto,
    submitHandoff,
    resetChat,
  };
}
