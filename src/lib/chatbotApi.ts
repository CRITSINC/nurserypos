import type {
  ChatbotSessionMetadata,
  ChatbotStatusResponse,
  ChatReply,
  CreateSessionResponse,
  GetSessionHistoryResponse,
  HandoffRequest,
  HandoffResponse,
} from "@/types/chatbot.types";

export function getApiV1BaseUrl(): string {
  const explicitBase = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  if (explicitBase) {
    const cleaned = explicitBase.replace(/\/+$/, "");
    return cleaned.endsWith("/api/v1") ? cleaned : `${cleaned}/api/v1`;
  }
  const apiUrl = (
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:5001/api/v1/"
  ).trim();
  return apiUrl.replace(/\/+$/, "");
}

const API_BASE = `${getApiV1BaseUrl()}/chatbot`;
const STORAGE_KEY = "glenecho_chatbot_session";
const TURN_TIMEOUT_MS = 50000;

export interface StoredChatbotSession {
  sessionId: string;
  sessionToken: string;
  expiresAt: string;
  greeting?: string;
  disclaimer?: string;
}

export class ChatbotApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ChatbotApiError";
    this.status = status;
    this.code = code;
  }
}

export function getStoredSession(): StoredChatbotSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredChatbotSession;
    if (!parsed?.sessionId || !parsed?.sessionToken || !parsed?.expiresAt) {
      return null;
    }
    if (new Date(parsed.expiresAt) <= new Date()) {
      window.localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveStoredSession(session: StoredChatbotSession): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function clearStoredSession(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function syncStoredSessionExpiry(
  session?: ChatbotSessionMetadata | null
): void {
  if (!session?.expiresAt) return;
  const current = getStoredSession();
  if (!current || current.sessionId !== session.sessionId) return;
  if (current.expiresAt !== session.expiresAt) {
    saveStoredSession({
      ...current,
      expiresAt: session.expiresAt,
    });
  }
}

async function parseResponse<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      (typeof data?.error === "string"
        ? data.error
        : data?.error?.message) ||
      data?.message ||
      `Request failed (${res.status})`;
    const code = typeof data?.code === "string" ? data.code : undefined;
    throw new ChatbotApiError(message, res.status, code);
  }
  return data as T;
}

export const chatbotApi = {
  async getStatus(): Promise<ChatbotStatusResponse> {
    const res = await fetch(`${API_BASE}/status`, { cache: "no-store" });
    return parseResponse<ChatbotStatusResponse>(res);
  },

  async createSession(): Promise<CreateSessionResponse> {
    const res = await fetch(`${API_BASE}/sessions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const session = await parseResponse<CreateSessionResponse>(res);
    saveStoredSession({
      sessionId: session.sessionId,
      sessionToken: session.sessionToken,
      expiresAt: session.session?.expiresAt || session.expiresAt,
      greeting: session.greeting,
      disclaimer: session.disclaimer,
    });
    return session;
  },

  async getHistory(
    sessionId: string,
    token: string
  ): Promise<GetSessionHistoryResponse> {
    const res = await fetch(`${API_BASE}/sessions/${sessionId}`, {
      headers: { "X-Chatbot-Token": token },
      cache: "no-store",
    });
    const history = await parseResponse<GetSessionHistoryResponse>(res);
    syncStoredSessionExpiry(history.session);
    return history;
  },

  async sendMessage(
    sessionId: string,
    token: string,
    message: string,
    idempotencyKey: string = crypto.randomUUID()
  ): Promise<ChatReply> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TURN_TIMEOUT_MS);
    try {
      const res = await fetch(`${API_BASE}/sessions/${sessionId}/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Chatbot-Token": token,
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({ message }),
        signal: controller.signal,
      });
      const reply = await parseResponse<ChatReply>(res);
      syncStoredSessionExpiry(reply.session);
      return reply;
    } finally {
      clearTimeout(timer);
    }
  },

  async uploadPhoto(
    sessionId: string,
    token: string,
    file: File
  ): Promise<ChatReply> {
    const formData = new FormData();
    formData.append("image", file);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TURN_TIMEOUT_MS);
    try {
      const res = await fetch(`${API_BASE}/sessions/${sessionId}/photo`, {
        method: "POST",
        headers: { "X-Chatbot-Token": token },
        body: formData,
        signal: controller.signal,
      });
      const reply = await parseResponse<ChatReply>(res);
      syncStoredSessionExpiry(reply.session);
      return reply;
    } finally {
      clearTimeout(timer);
    }
  },

  async submitHandoff(
    sessionId: string,
    token: string,
    payload: HandoffRequest
  ): Promise<HandoffResponse> {
    const res = await fetch(`${API_BASE}/sessions/${sessionId}/handoff`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Chatbot-Token": token,
      },
      body: JSON.stringify(payload),
    });
    return parseResponse<HandoffResponse>(res);
  },
};
