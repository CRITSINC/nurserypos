"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { Camera, Mail, Minus, RotateCcw, X } from "lucide-react";
import styles from "./PlantAssistant.module.css";
import {
  CHAT_FLOATING_SCROLL_KEY,
  FLOATING_POPULAR_QUESTIONS,
  MAX_CHAT_MESSAGE_LENGTH,
  MAX_SESSION_PHOTOS,
} from "./chatData";
import {
  BotFaceIcon,
  LauncherSparklesIcon,
  OpenFullChatIcon,
  PopularQuestionIcon,
  SendChevronIcon,
  TwinLeafIcon,
} from "./ChatbotIcons";
import {
  ChatbotAttributionAndDisclaimer,
  ChatbotCartCard,
  ChatbotHandoffBanner,
  ChatbotHandoffModal,
  ChatbotLayoutCard,
  ChatbotProductCard,
  formatMessageWithPlantRefs,
} from "./ChatbotRichContent";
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
  const [highlightedRef, setHighlightedRef] = useState<string | null>(null);
  const [handoffOpen, setHandoffOpen] = useState(false);
  const [handoffPrefill, setHandoffPrefill] = useState("");
  const pathname = usePathname();
  const router = useRouter();
  const scrollBodyRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const hideChatbot =
    !pathname ||
    EXCLUDED_CHATBOT_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  const {
    statusChecked,
    available,
    greeting,
    sessionDisclaimer,
    messages,
    photoCount,
    turnLimitReached,
    remainingMessages,
    expiryWarningLevel,
    sessionExpired,
    errorMessage,
    clearError,
    inputValue,
    setInputValue,
    isTyping,
    sendMessage,
    uploadPhoto,
    submitHandoff,
    resetChat,
  } = usePlantChat({ active: !hideChatbot && isOpen });

  const prevMessageCountRef = useRef(messages.length);
  const prevTypingRef = useRef(isTyping);

  useLayoutEffect(() => {
    if (hideChatbot || !isOpen || !scrollBodyRef.current) return;
    try {
      const savedScroll = window.sessionStorage.getItem(
        CHAT_FLOATING_SCROLL_KEY
      );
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

  useEffect(() => {
    const hasNewMessage = messages.length > prevMessageCountRef.current;
    const startedTyping = !prevTypingRef.current && isTyping;

    prevMessageCountRef.current = messages.length;
    prevTypingRef.current = isTyping;

    if (
      !hideChatbot &&
      isOpen &&
      (hasNewMessage || startedTyping) &&
      scrollBodyRef.current
    ) {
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
    void resetChat();
  };

  const handleJumpToRef = (ref: string) => {
    setHighlightedRef(ref);
    const el = document.getElementById(`chatbot-card-${ref}`);
    el?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    setTimeout(() => setHighlightedRef(null), 1800);
  };

  const handleOpenHandoff = (prefill = "") => {
    setHandoffPrefill(prefill);
    setHandoffOpen(true);
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) {
      void uploadPhoto(file);
    }
  };

  if (hideChatbot || !statusChecked || !available) {
    return null;
  }

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void sendMessage(inputValue);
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
              <button
                type="button"
                className={styles.headerIconBtn}
                onClick={() => handleOpenHandoff("")}
                aria-label="Contact nursery staff"
                title="Contact Nursery Staff"
              >
                <Mail size={15} />
              </button>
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
            <p className={styles.floatingWelcomeBubble}>{greeting}</p>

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
                        onClick={() => void sendMessage(item.prompt)}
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

                {sessionDisclaimer && (
                  <p className={styles.guidanceDisclaimer}>
                    {sessionDisclaimer}
                  </p>
                )}
              </>
            ) : (
              <div className={styles.messagesList}>
                {messages.map((msg, msgIndex) => {
                  const isLatestMsg = msgIndex === messages.length - 1;
                  if (msg.sender === "user") {
                    return (
                      <div key={msg.id} className={styles.messageRowUser}>
                        <div className={styles.userBubbleWrap}>
                          {msg.photoPreviewUrl && (
                            <img
                              src={msg.photoPreviewUrl}
                              alt="Uploaded plant"
                              className={styles.uploadedPhotoThumb}
                            />
                          )}
                          <p
                            className={`${styles.userBubble} ${
                              msg.isRedacted ? styles.redactedNotice : ""
                            }`}
                          >
                            {msg.text}
                          </p>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div key={msg.id} className={styles.messageRowBot}>
                      <div className={styles.botBubbleWrap}>
                        <div
                          className={`${styles.botBubble} ${
                            msg.isRedacted ? styles.redactedNotice : ""
                          }`}
                        >
                          {msg.isRedacted
                            ? "Message content removed"
                            : formatMessageWithPlantRefs(
                                msg.text,
                                msg.cards,
                                handleJumpToRef
                              )}
                        </div>

                        {msg.cards && msg.cards.length > 0 && (
                          <div className={styles.cardsStack}>
                            {msg.cards.map((card) => (
                              <ChatbotProductCard
                                key={`${msg.id}-${card.ref}`}
                                card={card}
                                compact
                                highlighted={highlightedRef === card.ref}
                                onAskStaff={(prefill) =>
                                  handleOpenHandoff(prefill)
                                }
                              />
                            ))}
                          </div>
                        )}

                        {msg.layout && <ChatbotLayoutCard layout={msg.layout} />}

                        {msg.cart && <ChatbotCartCard cart={msg.cart} />}

                        {msg.handoff && (
                          <ChatbotHandoffBanner
                            handoff={msg.handoff}
                            onOpenModal={(prefill) =>
                              handleOpenHandoff(prefill)
                            }
                          />
                        )}

                        <ChatbotAttributionAndDisclaimer
                          attribution={msg.attribution}
                          disclaimer={msg.disclaimer}
                        />

                        {isLatestMsg &&
                          msg.followUps &&
                          msg.followUps.length > 0 && (
                            <div className={styles.followUpRow}>
                              {msg.followUps.map((chip) => (
                                <button
                                  key={chip}
                                  type="button"
                                  className={styles.followUpChip}
                                  disabled={
                                    isTyping ||
                                    turnLimitReached ||
                                    sessionExpired
                                  }
                                  onClick={() => void sendMessage(chip)}
                                >
                                  {chip}
                                </button>
                              ))}
                            </div>
                          )}
                      </div>
                    </div>
                  );
                })}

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

            {errorMessage && (
              <div className={styles.chatErrorBanner} role="alert">
                <span>{errorMessage}</span>
                <button
                  type="button"
                  onClick={clearError}
                  aria-label="Dismiss error"
                >
                  <X size={14} />
                </button>
              </div>
            )}

            {remainingMessages !== null &&
              remainingMessages > 0 &&
              remainingMessages <= 5 &&
              !sessionExpired &&
              !turnLimitReached && (
                <div className={styles.expirySoftBanner} role="status">
                  <span>
                    {remainingMessages} message
                    {remainingMessages === 1 ? "" : "s"} remaining in this
                    consultation.
                  </span>
                </div>
              )}

            {expiryWarningLevel === "five_min" && (
              <div className={styles.expirySoftBanner} role="status">
                <span>
                  Your conversation will expire in 5 minutes due to inactivity.
                </span>
              </div>
            )}

            {expiryWarningLevel === "one_min" && (
              <div className={styles.expiryUrgentBanner} role="status">
                <span>
                  Your conversation will expire in under 1 minute.
                </span>
              </div>
            )}

            {sessionExpired && (
              <div className={styles.turnLimitBanner} role="status">
                <span>This consultation has expired.</span>
                <button
                  type="button"
                  className={styles.plantActionPrimary}
                  onClick={handleResetChat}
                >
                  Start New Consultation
                </button>
              </div>
            )}

            {turnLimitReached && !sessionExpired && (
              <div className={styles.turnLimitBanner}>
                <span>Conversation limit reached.</span>
                <button
                  type="button"
                  className={styles.plantActionPrimary}
                  onClick={handleResetChat}
                >
                  Start New Conversation
                </button>
              </div>
            )}
          </div>

          {/* Open Full Chat & Message Input */}
          <footer className={styles.floatingFooter}>
            <div className={styles.floatingFooterActions}>
              <button
                type="button"
                className={styles.openFullChatBtn}
                onClick={handleOpenFullChat}
              >
                <OpenFullChatIcon size={16} />
                <span>Open Full Chat</span>
              </button>
            </div>

            {inputValue.length > 750 && (
              <div className={styles.charCounter}>
                {inputValue.length}/{MAX_CHAT_MESSAGE_LENGTH}
              </div>
            )}

            <form
              onSubmit={handleSubmit}
              className={styles.floatingInputForm}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoChange}
                className={styles.hiddenFileInput}
                aria-label="Upload a plant photo"
              />
              <button
                type="button"
                className={styles.photoUploadBtn}
                disabled={
                  isTyping ||
                  turnLimitReached ||
                  sessionExpired ||
                  photoCount >= MAX_SESSION_PHOTOS
                }
                onClick={() => fileInputRef.current?.click()}
                title={
                  photoCount >= MAX_SESSION_PHOTOS
                    ? "Photo limit reached (5/5)"
                    : `Identify a plant by photo (${MAX_SESSION_PHOTOS - photoCount} left)`
                }
                aria-label="Identify plant from photo"
              >
                <Camera size={18} />
              </button>
              <input
                type="text"
                className={styles.floatingInput}
                placeholder="Type a message..."
                value={inputValue}
                maxLength={MAX_CHAT_MESSAGE_LENGTH}
                disabled={isTyping || turnLimitReached || sessionExpired}
                onChange={(e) => setInputValue(e.target.value)}
                aria-label="Type a message to the AI plant assistant"
              />
              <button
                type="submit"
                className={styles.sendCircleBtn}
                disabled={
                  !inputValue.trim() ||
                  isTyping ||
                  turnLimitReached ||
                  sessionExpired
                }
                aria-label="Send message"
              >
                <SendChevronIcon size={19} />
              </button>
            </form>
          </footer>

          <ChatbotHandoffModal
            open={handoffOpen}
            initialMessage={handoffPrefill}
            onClose={() => setHandoffOpen(false)}
            onSubmit={submitHandoff}
          />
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
