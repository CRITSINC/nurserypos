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
  errorMessage: null,
};

const storeListeners = new Set<() => void>();
let statusCheckPromise: Promise<boolean> | null = null;
let sessionInitPromise: Promise<StoredChatbotSession | null> | null = null;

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

function formatFriendlyError(err: unknown): string {
  if (err instanceof ChatbotApiError) {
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
            setStoreState({
              sessionReady: true,
              isLoadingSession: false,
              greeting: saved.greeting || DEFAULT_GREETING,
              sessionDisclaimer: saved.disclaimer || DEFAULT_DISCLAIMER,
              messages: mapped,
              turnLimitReached:
                mapped.filter((m) => m.sender === "user").length >= 60,
            });
            return saved;
          } catch (err) {
            if (
              err instanceof ChatbotApiError &&
              (err.status === 401 || err.status === 404)
            ) {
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
          setStoreState({ sessionReady: true, isLoadingSession: false });
          return saved;
        }
      }

      const created = await chatbotApi.createSession();
      const stored: StoredChatbotSession = {
        sessionId: created.sessionId,
        sessionToken: created.sessionToken,
        expiresAt: created.expiresAt,
        greeting: created.greeting,
        disclaimer: created.disclaimer,
      };
      setStoreState({
        sessionReady: true,
        isLoadingSession: false,
        greeting: created.greeting || DEFAULT_GREETING,
        sessionDisclaimer: created.disclaimer || DEFAULT_DISCLAIMER,
        messages: [],
        photoCount: 0,
        turnLimitReached: false,
      });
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
        !sessionInitPromise
      ) {
        void ensureSession(true);
      }
    });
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
      storeState.turnLimitReached
    ) {
      return;
    }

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
        if (err instanceof ChatbotApiError && err.status === 401) {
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
    } catch (err) {
      const msg = formatFriendlyError(err);
      const isTurnCap =
        err instanceof ChatbotApiError &&
        err.status === 400 &&
        /60|cap|limit|turn/i.test(err.message);
      setStoreState((prev) => ({
        ...prev,
        isTyping: false,
        turnLimitReached: prev.turnLimitReached || isTurnCap,
        errorMessage: msg,
      }));
    }
  }, []);

  const uploadPhoto = useCallback(async (file: File) => {
    if (storeState.isTyping || storeState.isUploadingPhoto) return;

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
        if (err instanceof ChatbotApiError && err.status === 401) {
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
    } catch (err) {
      const hitLimit =
        err instanceof ChatbotApiError &&
        err.status === 429 &&
        /photo|session|5/i.test(err.message);
      setStoreState((prev) => ({
        ...prev,
        isUploadingPhoto: false,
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
        if (err instanceof ChatbotApiError && err.status === 401) {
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
    setInputValue("");
    setStoreState({
      sessionReady: false,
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
