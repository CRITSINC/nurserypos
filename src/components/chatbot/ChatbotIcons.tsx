import React from "react";

interface IconProps {
  className?: string;
  size?: number;
}

/**
 * Friendly white robot head icon matching the green circular launcher & avatar in the design.
 */
export function BotFaceIcon({ className, size = 28 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Antenna */}
      <line
        x1="16"
        y1="5.5"
        x2="16"
        y2="9"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="16" cy="4.2" r="2" fill="#FFFFFF" />
      {/* Side ear tabs */}
      <rect x="3.5" y="14.5" width="2.5" height="6" rx="1.25" fill="#FFFFFF" />
      <rect x="26" y="14.5" width="2.5" height="6" rx="1.25" fill="#FFFFFF" />
      {/* Robot head */}
      <rect
        x="6.5"
        y="9"
        width="19"
        height="16.5"
        rx="5.5"
        fill="#FFFFFF"
      />
      {/* Eyes */}
      <circle cx="12.5" cy="16" r="1.8" fill="#17612B" />
      <circle cx="19.5" cy="16" r="1.8" fill="#17612B" />
      {/* Smile */}
      <path
        d="M12.5 20.3C13.5 21.7 14.7 22.3 16 22.3C17.3 22.3 18.5 21.7 19.5 20.3"
        stroke="#17612B"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Three small accent sparkle rays positioned near the launcher button.
 */
export function LauncherSparklesIcon({ className }: { className?: string }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M5 14L2 8.5"
        stroke="#17612B"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M10.5 11.5L11.5 5"
        stroke="#17612B"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M14.5 14.5L18.5 11"
        stroke="#17612B"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Twin leaf emblem used inside the floating chat header badge and bottom feature strip.
 */
export function TwinLeafIcon({
  size = 20,
  color = "#17612B",
  className,
}: IconProps & { color?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12 21V11"
        stroke={color}
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path
        d="M12 13.5C12 8.5 16 5 21 5C21 10 17.5 13.5 12 13.5Z"
        fill={color}
        fillOpacity="0.16"
        stroke={color}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M12 15.5C12 11.2 8.5 8 4 8C4 12.4 7.2 15.5 12 15.5Z"
        fill={color}
        fillOpacity="0.16"
        stroke={color}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PopularQuestionIcon({
  iconKey,
  size = 18,
}: {
  iconKey:
    | "leaf"
    | "calendar"
    | "droplet"
    | "camera"
    | "house"
    | "star"
    | "grid"
    | "help";
  size?: number;
}) {
  switch (iconKey) {
    case "leaf":
      return <TwinLeafIcon size={size} color="#1E6B34" />;
    case "calendar":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="#1E6B34"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="4" width="18" height="17" rx="3" />
          <line x1="8" y1="2.5" x2="8" y2="5.5" />
          <line x1="16" y1="2.5" x2="16" y2="5.5" />
          <line x1="3" y1="9.5" x2="21" y2="9.5" />
          <path d="M9.5 14.5l2 2 3.5-3.5" />
        </svg>
      );
    case "droplet":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="#1E6B34"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 3.5C12 3.5 6 10.2 6 14.5A6 6 0 0 0 18 14.5C18 10.2 12 3.5 12 3.5Z" />
          <path d="M9.5 15.5a2.5 2.5 0 0 0 2.5 2.5" />
        </svg>
      );
    case "camera":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="#1E6B34"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h2l1.4-1.8a1.5 1.5 0 0 1 1.2-.6h1.8a1.5 1.5 0 0 1 1.2.6L15.5 6h2A2.5 2.5 0 0 1 20 8.5v9A2.5 2.5 0 0 1 17.5 20h-11A2.5 2.5 0 0 1 4 17.5v-9Z" />
          <circle cx="12" cy="13" r="3.2" />
        </svg>
      );
    case "house":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="#1E6B34"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 11.5L12 4l8 7.5" />
          <path d="M6.5 10v8.5a1.5 1.5 0 0 0 1.5 1.5h8a1.5 1.5 0 0 0 1.5-1.5V10" />
          <path d="M12 16v-3.5m0 0c0-1.5 1.8-2.5 3-2.5 0 1.4-1 2.5-3 2.5Z" />
        </svg>
      );
    case "star":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="#1E6B34"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polygon points="12 3.5 14.7 9 20.8 9.9 16.4 14.1 17.4 20.1 12 17.2 6.6 20.1 7.6 14.1 3.2 9.9 9.3 9 12 3.5" />
        </svg>
      );
    case "grid":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="#1E6B34"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
          <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
          <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
          <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
        </svg>
      );
    case "help":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="#1E6B34"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M9.6 9.5a2.5 2.5 0 0 1 4.8.8c0 1.6-2.4 2.1-2.4 3.5" />
          <circle cx="12" cy="17" r="0.8" fill="#1E6B34" />
        </svg>
      );
  }
}

export function OpenFullChatIcon({ size = 17 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <polyline points="15 3 21 3 21 9" />
      <line x1="10" y1="14" x2="21" y2="3" />
    </svg>
  );
}

export function SendChevronIcon({ size = 20 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="#FFFFFF"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ display: "block", flexShrink: 0 }}
      aria-hidden="true"
    >
      <line x1="5" y1="12" x2="19" y2="12" />
      <polyline points="12 5 19 12 12 19" />
    </svg>
  );
}

export function ShieldCheckIcon({ size = 24 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="#1E6B34"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3l7.5 3.2v5.3c0 4.8-3.2 8.9-7.5 10-4.3-1.1-7.5-5.2-7.5-10V6.2L12 3Z" />
      <path d="M9 12l2 2 4-4" />
    </svg>
  );
}

export function HeartOutlineIcon({ size = 24 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="#1E6B34"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 20.4s-7.5-4.7-9.4-9.2C1.2 7.8 3.4 4.5 6.8 4.5c2 0 3.7 1 4.7 2.5h1c1-1.5 2.7-2.5 4.7-2.5 3.4 0 5.6 3.3 4.2 6.7-1.9 4.5-9.4 9.2-9.4 9.2Z" />
    </svg>
  );
}
