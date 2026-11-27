export interface PopularQuestionItem {
  id: string;
  label: string;
  prompt: string;
  iconKey:
    | "leaf"
    | "calendar"
    | "droplet"
    | "camera"
    | "house"
    | "star"
    | "grid"
    | "help";
}

export const CHAT_OPEN_STORAGE_KEY = "glen_echo_ai_chat_open_v1";
export const CHAT_FLOATING_SCROLL_KEY = "glen_echo_ai_chat_floating_scroll_v1";
export const MAX_CHAT_MESSAGE_LENGTH = 1000;
export const MAX_SESSION_PHOTOS = 5;
export const MAX_PHOTO_BYTES = 20 * 1024 * 1024; // 20 MB
export const ACCEPTED_PHOTO_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

export const DEFAULT_GREETING =
  "Hello! Welcome to Glen Echo Nurseries. I'm your plant shopping assistant. What kind of plants or garden bed are you looking for today?";

export const DEFAULT_DISCLAIMER =
  "Recommendations are AI-generated guidance based on our plant data. Please confirm planting details with our garden centre team.";

export const STAFF_CONTACT_EMAIL = "gardencentre@glenecho.com";

export const FLOATING_POPULAR_QUESTIONS: PopularQuestionItem[] = [
  {
    id: "plant-recommendations",
    label: "Plant Recommendations",
    prompt: "Can you recommend some great plants for my garden?",
    iconKey: "leaf",
  },
  {
    id: "care-tips",
    label: "Care Tips",
    prompt: "What are essential plant care and watering tips?",
    iconKey: "calendar",
  },
  {
    id: "plant-identification",
    label: "Plant Identification",
    prompt: "How can I identify a plant or tree in my yard?",
    iconKey: "camera",
  },
  {
    id: "garden-design",
    label: "Garden Design",
    prompt: "Can you help me plan a garden bed design?",
    iconKey: "house",
  },
];

export const DEDICATED_POPULAR_QUESTIONS: PopularQuestionItem[] = [
  {
    id: "plant-recommendations",
    label: "Plant Recommendations",
    prompt: "Can you recommend some great plants for my garden?",
    iconKey: "leaf",
  },
  {
    id: "care-tips",
    label: "Care Tips",
    prompt: "What are essential plant care and watering tips?",
    iconKey: "droplet",
  },
  {
    id: "plant-identification",
    label: "Plant Identification",
    prompt: "How can I identify a plant or tree in my yard?",
    iconKey: "camera",
  },
  {
    id: "seasonal-picks",
    label: "Seasonal Picks",
    prompt: "What are your top seasonal picks right now?",
    iconKey: "star",
  },
  {
    id: "garden-design-ideas",
    label: "Garden Design Ideas",
    prompt: "Share some garden design ideas for Curb Appeal & Borders.",
    iconKey: "grid",
  },
  {
    id: "general-help",
    label: "General Help",
    prompt: "Tell me about Glen Echo Nurseries location, hours, and services.",
    iconKey: "help",
  },
];

export function formatTimeNow(isoDate?: string): string {
  const date = isoDate ? new Date(isoDate) : new Date();
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}
