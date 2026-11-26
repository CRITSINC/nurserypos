"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  CHAT_OPEN_STORAGE_KEY,
  CHAT_STORAGE_KEY,
  ChatMessage,
  formatTimeNow,
  generateSampleBotReply,
} from "./chatData";

const EMPTY_MESSAGES: ChatMessage[] = [];
const listeners = new Set<() => void>();
let cachedMessages: ChatMessage[] | null = null;

function readStorageSnapshot(): ChatMessage[] {
  if (cachedMessages !== null) {
    return cachedMessages;
  }

  if (typeof window === "undefined") {
    return EMPTY_MESSAGES;
  }

  try {
    const saved = window.sessionStorage.getItem(CHAT_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        cachedMessages = parsed;
        return cachedMessages;
      }
    }
  } catch {
    // Ignore storage errors in restricted environments
  }

  cachedMessages = EMPTY_MESSAGES;
  return cachedMessages;
}

function writeStorageMessages(nextMessages: ChatMessage[]) {
  cachedMessages = nextMessages;
  if (typeof window !== "undefined") {
    try {
      if (nextMessages.length === 0) {
        window.sessionStorage.removeItem(CHAT_STORAGE_KEY);
      } else {
        window.sessionStorage.setItem(
          CHAT_STORAGE_KEY,
          JSON.stringify(nextMessages)
        );
      }
    } catch {
      // Ignore storage errors
    }
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getServerSnapshot(): ChatMessage[] {
  return EMPTY_MESSAGES;
}

const openListeners = new Set<() => void>();
let cachedIsOpen: boolean | null = null;

function readOpenSnapshot(): boolean {
  if (cachedIsOpen !== null) {
    return cachedIsOpen;
  }

  if (typeof window === "undefined") {
    return false;
  }

  try {
    cachedIsOpen = window.sessionStorage.getItem(CHAT_OPEN_STORAGE_KEY) === "true";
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

/**
 * Persists the floating chat open/closed state across storefront page navigations.
 */
export function usePlantChatOpen() {
  const isOpen = useSyncExternalStore(
    subscribeOpen,
    readOpenSnapshot,
    getOpenServerSnapshot
  );

  const setIsOpen = useCallback((next: boolean | ((prev: boolean) => boolean)) => {
    const current = readOpenSnapshot();
    const resolved = typeof next === "function" ? next(current) : next;
    writeOpenSnapshot(resolved);
  }, []);

  return [isOpen, setIsOpen] as const;
}

/**
 * Shared chat hook used by both the Floating Chat Window and the Dedicated Chat Page.
 * Keeps conversation history synced in sessionStorage so clicking "Open Full Chat"
 * carries the active conversation seamlessly to the dedicated page.
 */
export function usePlantChat() {
  const messages = useSyncExternalStore(
    subscribe,
    readStorageSnapshot,
    getServerSnapshot
  );
  const [inputValue, setInputValue] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const replyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (replyTimeoutRef.current) {
        clearTimeout(replyTimeoutRef.current);
      }
    };
  }, []);

  const sendMessage = useCallback(
    (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed || isTyping) return;

      const userMessage: ChatMessage = {
        id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        sender: "user",
        text: trimmed,
        timestamp: formatTimeNow(),
      };

      const withUser = [...readStorageSnapshot(), userMessage];
      writeStorageMessages(withUser);
      setInputValue("");
      setIsTyping(true);

      if (replyTimeoutRef.current) {
        clearTimeout(replyTimeoutRef.current);
      }

      replyTimeoutRef.current = setTimeout(() => {
        const { text, followUps } = generateSampleBotReply(trimmed);
        const botMessage: ChatMessage = {
          id: `bot-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          sender: "bot",
          text,
          timestamp: formatTimeNow(),
          followUps,
        };
        writeStorageMessages([...readStorageSnapshot(), botMessage]);
        setIsTyping(false);
      }, 450);
    },
    [isTyping]
  );

  const resetChat = useCallback(() => {
    if (replyTimeoutRef.current) {
      clearTimeout(replyTimeoutRef.current);
    }
    setIsTyping(false);
    writeStorageMessages(EMPTY_MESSAGES);
  }, []);

  return {
    messages,
    inputValue,
    setInputValue,
    isTyping,
    sendMessage,
    resetChat,
  };
}
