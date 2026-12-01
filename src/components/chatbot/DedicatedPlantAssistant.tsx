"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Camera, Mail, RotateCcw, X } from "lucide-react";
import styles from "./PlantAssistant.module.css";
import {
  DEDICATED_POPULAR_QUESTIONS,
  MAX_CHAT_MESSAGE_LENGTH,
  MAX_SESSION_PHOTOS,
  STAFF_CONTACT_EMAIL,
} from "./chatData";
import {
  BotFaceIcon,
  HeartOutlineIcon,
  PopularQuestionIcon,
  SendChevronIcon,
  ShieldCheckIcon,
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
import { usePlantChat } from "./usePlantChat";

export default function DedicatedPlantAssistant() {
  const scrollBodyRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [highlightedRef, setHighlightedRef] = useState<string | null>(null);
  const [handoffOpen, setHandoffOpen] = useState(false);
  const [handoffPrefill, setHandoffPrefill] = useState("");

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
  } = usePlantChat({ active: true });

  useEffect(() => {
    if (messages.length > 0 && scrollBodyRef.current) {
      scrollBodyRef.current.scrollTo({
        top: scrollBodyRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [messages, isTyping]);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void sendMessage(inputValue);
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

  return (
    <section className={styles.dedicatedSection}>
      {/* Botanical Leaf Frame Background */}
      <Image
        src="/assets/imgs/chatbot/botanical-leaves-bg.jpg"
        alt=""
        fill
        priority
        sizes="100vw"
        aria-hidden="true"
        className={styles.dedicatedBgImage}
      />

      <div className={styles.dedicatedInner}>
        {/* Hero Heading */}
        <header className={styles.dedicatedHeroHeader}>
          <h1 className={styles.dedicatedTitle}>
            Ask Our AI Plant Assistant
          </h1>
          <p className={styles.dedicatedSubtitle}>
            Get expert gardening advice and plant recommendations!
          </p>
        </header>

        {/* Main White Chat Card */}
        <div className={styles.dedicatedCard}>
          {statusChecked && !available ? (
            <div className={styles.unavailableCardBody}>
              <div className={styles.botAvatarCircle}>
                <BotFaceIcon size={25} />
              </div>
              <h3>Plant Assistant Currently Unavailable</h3>
              <p>
                Our AI Plant Assistant is offline right now, but our garden
                centre team is happy to help with plant selection, care advice,
                and availability.
              </p>
              <a
                href={`mailto:${STAFF_CONTACT_EMAIL}`}
                className={styles.plantActionPrimary}
              >
                <Mail size={15} />
                <span>Email {STAFF_CONTACT_EMAIL}</span>
              </a>
            </div>
          ) : (
            <>
              {/* Fixed Top Bar */}
              <div className={styles.dedicatedFixedTopBar}>
                <div className={styles.dedicatedFixedBrand}>
                  <span
                    className={styles.dedicatedStatusDot}
                    aria-hidden="true"
                  />
                  <span className={styles.dedicatedFixedTitle}>
                    Glen Echo Plant Assistant
                  </span>
                </div>
                <div className={styles.dedicatedTopBarActions}>
                  <button
                    type="button"
                    className={styles.resetChatBtn}
                    onClick={() => handleOpenHandoff("")}
                  >
                    <Mail size={13} />
                    <span>Contact Nursery Staff</span>
                  </button>
                  {messages.length > 0 && (
                    <button
                      type="button"
                      className={styles.resetChatBtn}
                      onClick={() => void resetChat()}
                    >
                      <RotateCcw size={13} />
                      <span>New Chat</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Scrollable Chat Area */}
              <div ref={scrollBodyRef} className={styles.dedicatedScrollBody}>
                <div className={styles.dedicatedGreetingRow}>
                  <div className={styles.botAvatarCircle}>
                    <BotFaceIcon size={25} />
                  </div>
                  <p className={styles.dedicatedGreetingBubble}>{greeting}</p>
                </div>

                {/* Popular Questions 2x3 Pill Grid */}
                <div className={styles.dedicatedPopularBlock}>
                  <p className={styles.dedicatedPopularLabel}>
                    Popular Questions:
                  </p>
                  <div className={styles.dedicatedQuestionsGrid}>
                    {DEDICATED_POPULAR_QUESTIONS.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={styles.dedicatedQuestionPill}
                        disabled={isTyping || turnLimitReached || sessionExpired}
                        onClick={() => void sendMessage(item.prompt)}
                      >
                        <PopularQuestionIcon iconKey={item.iconKey} size={20} />
                        <span>{item.label}</span>
                      </button>
                    ))}
                  </div>
                  {messages.length === 0 && sessionDisclaimer && (
                    <p
                      className={styles.guidanceDisclaimer}
                      style={{ marginTop: 12 }}
                    >
                      {sessionDisclaimer}
                    </p>
                  )}
                </div>

                {/* Conversation Messages */}
                {messages.length > 0 && (
                  <div className={styles.dedicatedMessagesWrap}>
                    <div className={styles.messagesList}>
                      {messages.map((msg, msgIndex) => {
                        const isLatestMsg = msgIndex === messages.length - 1;
                        if (msg.sender === "user") {
                          return (
                            <div
                              key={msg.id}
                              className={styles.messageRowUser}
                            >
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
                            <div className={styles.botAvatarCircleSm}>
                              <BotFaceIcon size={18} />
                            </div>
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
                                <div className={styles.cardsGrid}>
                                  {msg.cards.map((card) => (
                                    <ChatbotProductCard
                                      key={`${msg.id}-${card.ref}`}
                                      card={card}
                                      highlighted={highlightedRef === card.ref}
                                      onAskStaff={(prefill) =>
                                        handleOpenHandoff(prefill)
                                      }
                                    />
                                  ))}
                                </div>
                              )}

                              {msg.layout && (
                                <ChatbotLayoutCard layout={msg.layout} />
                              )}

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
                          <div className={styles.botAvatarCircleSm}>
                            <BotFaceIcon size={18} />
                          </div>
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
                      Your conversation will expire in 5 minutes due to
                      inactivity.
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
                      onClick={() => void resetChat()}
                    >
                      Start New Consultation
                    </button>
                  </div>
                )}

                {turnLimitReached && !sessionExpired && (
                  <div className={styles.turnLimitBanner}>
                    <span>
                      This conversation reached the 60-message limit.
                    </span>
                    <button
                      type="button"
                      className={styles.plantActionPrimary}
                      onClick={() => void resetChat()}
                    >
                      Start New Conversation
                    </button>
                  </div>
                )}
              </div>

              {/* Fixed Bottom Pill Input Bar */}
              <div className={styles.dedicatedFooter}>
                {inputValue.length > 750 && (
                  <div className={styles.charCounter}>
                    {inputValue.length}/{MAX_CHAT_MESSAGE_LENGTH}
                  </div>
                )}
                <form
                  onSubmit={handleSubmit}
                  className={styles.dedicatedInputShell}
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
                    <Camera size={20} />
                  </button>
                  <input
                    type="text"
                    className={styles.dedicatedInput}
                    placeholder="Type your question here..."
                    value={inputValue}
                    maxLength={MAX_CHAT_MESSAGE_LENGTH}
                    disabled={isTyping || turnLimitReached || sessionExpired}
                    onChange={(e) => setInputValue(e.target.value)}
                    aria-label="Type your gardening question here"
                  />
                  <button
                    type="submit"
                    className={styles.dedicatedSendBtn}
                    disabled={
                      !inputValue.trim() ||
                      isTyping ||
                      turnLimitReached ||
                      sessionExpired
                    }
                    aria-label="Submit question"
                  >
                    <SendChevronIcon size={21} />
                  </button>
                </form>
              </div>
            </>
          )}
        </div>
      </div>

      <ChatbotHandoffModal
        open={handoffOpen}
        initialMessage={handoffPrefill}
        onClose={() => setHandoffOpen(false)}
        onSubmit={submitHandoff}
      />

      {/* Bottom 3-Column Feature Strip */}
      <div className={styles.featureStrip}>
        <div className={styles.featureStripGrid}>
          <div className={styles.featureItem}>
            <TwinLeafIcon size={26} color="#1E6B34" />
            <div className={styles.featureTextWrap}>
              <span className={styles.featureTitle}>Expert Advice</span>
              <span className={styles.featureDesc}>from our team</span>
            </div>
          </div>

          <div className={styles.featureItem}>
            <ShieldCheckIcon size={26} />
            <div className={styles.featureTextWrap}>
              <span className={styles.featureTitle}>Trusted Quality</span>
              <span className={styles.featureDesc}>for your garden</span>
            </div>
          </div>

          <div className={styles.featureItem}>
            <HeartOutlineIcon size={26} />
            <div className={styles.featureTextWrap}>
              <span className={styles.featureTitle}>Grow Happier</span>
              <span className={styles.featureDesc}>with Glen Echo</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
