"use client";

import React, { useEffect, useRef } from "react";
import Image from "next/image";
import { RotateCcw } from "lucide-react";
import styles from "./PlantAssistant.module.css";
import { DEDICATED_POPULAR_QUESTIONS } from "./chatData";
import {
  BotFaceIcon,
  HeartOutlineIcon,
  PopularQuestionIcon,
  SendChevronIcon,
  ShieldCheckIcon,
  TwinLeafIcon,
} from "./ChatbotIcons";
import { usePlantChat } from "./usePlantChat";

export default function DedicatedPlantAssistant() {
  const scrollBodyRef = useRef<HTMLDivElement>(null);

  const {
    messages,
    inputValue,
    setInputValue,
    isTyping,
    sendMessage,
    resetChat,
  } = usePlantChat();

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
    sendMessage(inputValue);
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

        {/* Main White Chat Card (Fixed Width & Height) */}
        <div className={styles.dedicatedCard}>
          {/* Fixed Top Bar with "New Chat" button when conversation is active */}
          {messages.length > 0 && (
            <div className={styles.dedicatedFixedTopBar}>
              <div className={styles.dedicatedFixedBrand}>
                <span className={styles.dedicatedStatusDot} aria-hidden="true" />
                <span className={styles.dedicatedFixedTitle}>
                  Glen Echo Plant Assistant
                </span>
              </div>
              <button
                type="button"
                className={styles.resetChatBtn}
                onClick={resetChat}
              >
                <RotateCcw size={13} />
                <span>New Chat</span>
              </button>
            </div>
          )}

          {/* Scrollable Chat Area (Welcome, Popular Questions & Messages all scroll together) */}
          <div ref={scrollBodyRef} className={styles.dedicatedScrollBody}>
            <div className={styles.dedicatedGreetingRow}>
              <div className={styles.botAvatarCircle}>
                <BotFaceIcon size={25} />
              </div>
              <p className={styles.dedicatedGreetingBubble}>
                Hello! 👋 I&apos;m your Glen Echo Nurseries plant assistant.
                <br />
                How can I help you today?
              </p>
            </div>

            {/* Popular Questions 2x3 Pill Grid (part of scrollable thread) */}
            <div className={styles.dedicatedPopularBlock}>
              <p className={styles.dedicatedPopularLabel}>Popular Questions:</p>
              <div className={styles.dedicatedQuestionsGrid}>
                {DEDICATED_POPULAR_QUESTIONS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={styles.dedicatedQuestionPill}
                    onClick={() => sendMessage(item.prompt)}
                  >
                    <PopularQuestionIcon iconKey={item.iconKey} size={20} />
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Conversation Messages */}
            {messages.length > 0 && (
              <div className={styles.dedicatedMessagesWrap}>
                <div className={styles.messagesList}>
                  {messages.map((msg) =>
                    msg.sender === "user" ? (
                      <div key={msg.id} className={styles.messageRowUser}>
                        <p className={styles.userBubble}>{msg.text}</p>
                      </div>
                    ) : (
                      <div key={msg.id} className={styles.messageRowBot}>
                        <div className={styles.botAvatarCircleSm}>
                          <BotFaceIcon size={18} />
                        </div>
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
          </div>

          {/* Fixed Bottom Pill Input Bar */}
          <div className={styles.dedicatedFooter}>
            <form
              onSubmit={handleSubmit}
              className={styles.dedicatedInputShell}
            >
              <input
                type="text"
                className={styles.dedicatedInput}
                placeholder="Type your question here..."
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                aria-label="Type your gardening question here"
              />
              <button
                type="submit"
                className={styles.dedicatedSendBtn}
                disabled={!inputValue.trim() || isTyping}
                aria-label="Submit question"
              >
                <SendChevronIcon size={21} />
              </button>
            </form>
          </div>
        </div>
      </div>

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
