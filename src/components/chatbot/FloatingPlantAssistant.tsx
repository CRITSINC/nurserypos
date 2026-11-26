"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { RotateCcw, X, Minus } from "lucide-react";
import styles from "./PlantAssistant.module.css";
import {
  CHAT_FLOATING_SCROLL_KEY,
  FLOATING_POPULAR_QUESTIONS,
} from "./chatData";
import {
  BotFaceIcon,
  LauncherSparklesIcon,
  OpenFullChatIcon,
  PopularQuestionIcon,
  SendChevronIcon,
  TwinLeafIcon,
} from "./ChatbotIcons";
import { usePlantChat, usePlantChatOpen } from "./usePlantChat";

const EXCLUDED_CHATBOT_PREFIXES = [
  "/plant-assistant",
  "/admin",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
];

export default function FloatingPlantAssistant() {
  const [isOpen, setIsOpen] = usePlantChatOpen();
  const [animateOpen, setAnimateOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const scrollBodyRef = useRef<HTMLDivElement>(null);

  const hideChatbot =
    !pathname ||
    EXCLUDED_CHATBOT_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  const {
    messages,
    inputValue,
    setInputValue,
    isTyping,
    sendMessage,
    resetChat,
  } = usePlantChat();

  const prevMessageCountRef = useRef(messages.length);
  const prevTypingRef = useRef(isTyping);

  // Restore exact scroll position when opening or returning from an excluded route
  useLayoutEffect(() => {
    if (hideChatbot || !isOpen || !scrollBodyRef.current) return;
    try {
      const savedScroll = window.sessionStorage.getItem(CHAT_FLOATING_SCROLL_KEY);
      if (savedScroll !== null) {
        const parsed = Number(savedScroll);
        if (!Number.isNaN(parsed)) {
          scrollBodyRef.current.scrollTop = parsed;
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, [hideChatbot, isOpen]);

  // Only auto-scroll to bottom when a new message is added or typing begins
  useEffect(() => {
    const hasNewMessage = messages.length > prevMessageCountRef.current;
    const startedTyping = !prevTypingRef.current && isTyping;

    prevMessageCountRef.current = messages.length;
    prevTypingRef.current = isTyping;

    if (!hideChatbot && isOpen && (hasNewMessage || startedTyping) && scrollBodyRef.current) {
      scrollBodyRef.current.scrollTo({
        top: scrollBodyRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [hideChatbot, isOpen, messages.length, isTyping]);

  const handleBodyScroll = () => {
    if (!scrollBodyRef.current) return;
    try {
      window.sessionStorage.setItem(
        CHAT_FLOATING_SCROLL_KEY,
        String(scrollBodyRef.current.scrollTop)
      );
    } catch {
      // Ignore storage errors
    }
  };

  const handleResetChat = () => {
    try {
      window.sessionStorage.removeItem(CHAT_FLOATING_SCROLL_KEY);
    } catch {
      // Ignore storage errors
    }
    resetChat();
  };

  if (hideChatbot) {
    return null;
  }

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    sendMessage(inputValue);
  };

  const handleOpenFullChat = () => {
    setIsOpen(false);
    router.push("/plant-assistant");
  };

  return (
    <div className={styles.floatingRoot}>
      {isOpen && (
        <section
          className={`${styles.floatingWindow} ${
            animateOpen ? styles.floatingWindowAnimate : ""
          }`}
          aria-label="Glen Echo Nurseries AI Plant Assistant"
          role="dialog"
        >
          {/* Dark Green Header */}
          <header className={styles.floatingHeader}>
            <div className={styles.floatingHeaderLeft}>
              <div className={styles.floatingHeaderBadge}>
                <TwinLeafIcon size={21} color="#17612B" />
              </div>
              <div className={styles.floatingHeaderTitleGroup}>
                <h3 className={styles.floatingHeaderTitle}>
                  Glen Echo Nurseries
                </h3>
                <p className={styles.floatingHeaderSubtitle}>
                  AI Plant Assistant
                </p>
              </div>
            </div>

            <div className={styles.floatingHeaderActions}>
              {messages.length > 0 && (
                <button
                  type="button"
                  className={styles.headerIconBtn}
                  onClick={handleResetChat}
                  aria-label="Reset conversation"
                  title="New chat"
                >
                  <RotateCcw size={15} />
                </button>
              )}
              <button
                type="button"
                className={styles.headerIconBtn}
                onClick={() => setIsOpen(false)}
                aria-label="Minimize chat"
                title="Minimize"
              >
                <Minus size={18} />
              </button>
              <button
                type="button"
                className={styles.headerIconBtn}
                onClick={() => setIsOpen(false)}
                aria-label="Close chat"
                title="Close"
              >
                <X size={18} />
              </button>
            </div>
          </header>

          {/* Chat Body */}
          <div
            ref={scrollBodyRef}
            onScroll={handleBodyScroll}
            className={styles.floatingBody}
          >
            <p className={styles.floatingWelcomeBubble}>
              Hello! 👋 Welcome to Glen Echo Nurseries. How can I help you
              today?
            </p>

            {messages.length === 0 ? (
              <>
                <div>
                  <p className={styles.sectionLabel}>Popular Questions:</p>
                  <div className={styles.floatingQuestionsGrid}>
                    {FLOATING_POPULAR_QUESTIONS.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={styles.floatingQuestionBtn}
                        onClick={() => sendMessage(item.prompt)}
                      >
                        <span className={styles.floatingQuestionIcon}>
                          <PopularQuestionIcon
                            iconKey={item.iconKey}
                            size={17}
                          />
                        </span>
                        <span>{item.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Floral "Let's grow together!" Promo Banner */}
                <div className={styles.promoBanner}>
                  <Image
                    src="/assets/imgs/chatbot/grow-together-hydrangea.jpg"
                    alt="Pink hydrangeas"
                    fill
                    sizes="350px"
                    className={styles.promoBannerImg}
                  />
                  <div className={styles.promoBannerOverlay} />
                  <div className={styles.promoBannerContent}>
                    <p className={styles.promoBannerText}>
                      Let&apos;s grow
                      <br />
                      together!
                    </p>
                  </div>
                  <div className={styles.promoBannerLeaf}>
                    <TwinLeafIcon size={24} color="#1E5B2B" />
                  </div>
                </div>
              </>
            ) : (
              <div className={styles.messagesList}>
                {messages.map((msg) =>
                  msg.sender === "user" ? (
                    <div key={msg.id} className={styles.messageRowUser}>
                      <p className={styles.userBubble}>{msg.text}</p>
                    </div>
                  ) : (
                    <div key={msg.id} className={styles.messageRowBot}>
                      <div className={styles.botBubbleWrap}>
                        <p className={styles.botBubble}>{msg.text}</p>
                        {msg.followUps && msg.followUps.length > 0 && (
                          <div className={styles.followUpRow}>
                            {msg.followUps.map((chip) => (
                              <button
                                key={chip}
                                type="button"
                                className={styles.followUpChip}
                                onClick={() => sendMessage(chip)}
                              >
                                {chip}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )
                )}

                {isTyping && (
                  <div className={styles.messageRowBot}>
                    <div
                      className={styles.typingDots}
                      aria-label="Assistant is typing"
                    >
                      <span className={styles.typingDot} />
                      <span className={styles.typingDot} />
                      <span className={styles.typingDot} />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Open Full Chat & Message Input */}
          <footer className={styles.floatingFooter}>
            <button
              type="button"
              className={styles.openFullChatBtn}
              onClick={handleOpenFullChat}
            >
              <OpenFullChatIcon size={16} />
              <span>Open Full Chat</span>
            </button>

            <form
              onSubmit={handleSubmit}
              className={styles.floatingInputForm}
            >
              <input
                type="text"
                className={styles.floatingInput}
                placeholder="Type a message..."
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                aria-label="Type a message to the AI plant assistant"
              />
              <button
                type="submit"
                className={styles.sendCircleBtn}
                disabled={!inputValue.trim() || isTyping}
                aria-label="Send message"
              >
                <SendChevronIcon size={19} />
              </button>
            </form>
          </footer>
        </section>
      )}

      {/* Fixed Bottom-Right Chatbot Launcher Button */}
      <div className={styles.launcherWrap}>
        <LauncherSparklesIcon className={styles.launcherSparkles} />
        <button
          type="button"
          className={styles.launcherButton}
          onClick={() => {
            if (!isOpen) {
              setAnimateOpen(true);
            }
            setIsOpen((prev) => !prev);
          }}
          aria-label={
            isOpen
              ? "Close Glen Echo AI Plant Assistant"
              : "Open Glen Echo AI Plant Assistant"
          }
          aria-expanded={isOpen}
        >
          <BotFaceIcon size={32} />
        </button>
      </div>
    </div>
  );
}
