export interface ChatMessage {
  id: string;
  sender: "bot" | "user";
  text: string;
  timestamp: string;
  followUps?: string[];
}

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

export const CHAT_STORAGE_KEY = "glen_echo_ai_chat_messages_v1";
export const CHAT_OPEN_STORAGE_KEY = "glen_echo_ai_chat_open_v1";
export const CHAT_FLOATING_SCROLL_KEY = "glen_echo_ai_chat_floating_scroll_v1";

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

export function formatTimeNow(): string {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

interface SampleResponseRule {
  keywords: string[];
  reply: string;
  followUps: string[];
}

const SAMPLE_RESPONSE_RULES: SampleResponseRule[] = [
  {
    keywords: ["recommend", "plant", "tree", "shrub", "perennial", "hydrangea", "shade", "sun"],
    reply:
      "Here are some Ontario-hardy favourites from Glen Echo Nurseries:\n• Full Sun: Panicle Hydrangeas ('Limelight' & 'Vanilla Strawberry'), Coneflowers, and Dwarf Conifers.\n• Partial Shade: Annabelle Hydrangeas, Hostas, Astilbe, and Coral Bells (Heuchera).\n• Privacy & Structure: Emerald Cedar and Pyramid Cedar.\n\nAre you planting in full sun, part shade, or deep shade?",
    followUps: [
      "Best plants for full shade",
      "Low-maintenance perennials",
      "Deer-resistant shrubs",
    ],
  },
  {
    keywords: ["care", "water", "prune", "fertilize", "soil", "mulch", "tip"],
    reply:
      "Great plant care comes down to three essentials:\n1. Deep, infrequent watering at the base early in the morning to encourage deep roots.\n2. Apply 2–3 inches of natural bark mulch around trees and shrubs (keeping it a few inches away from the trunk).\n3. Feed flowering perennials and shrubs in spring with a balanced slow-release organic fertilizer.\n\nWhich specific plant are you caring for?",
    followUps: [
      "When to prune hydrangeas?",
      "How often to water new trees?",
      "Best soil mix for containers",
    ],
  },
  {
    keywords: ["identif", "leaf", "spot", "bug", "disease", "yellow", "photo"],
    reply:
      "I can help narrow down a plant or diagnose leaf issues! Tell me:\n• Leaf shape & colour (e.g., serrated, glossy, variegated)\n• Sun exposure and bloom colour/season\n• Any spots, curling, or pests you've noticed\n\nYou can also bring a fresh leaf clipping in a sealed bag to our Caledon garden centre team for an in-person check.",
    followUps: [
      "Yellow leaves on my hydrangea",
      "Identify an evergreen shrub",
      "Common garden pests",
    ],
  },
  {
    keywords: ["season", "fall", "spring", "summer", "winter", "autumn", "pick"],
    reply:
      "Our top seasonal picks for Southern Ontario gardens:\n• Fall Planting: Maple & Ornamental Trees, Ninebark, Viburnum, and hardy Mums + Ornamental Kale for instant porch colour.\n• Spring Bulbs: Plant Tulip, Daffodil, and Allium bulbs before the ground freezes for vibrant spring blooms.\n• Winter Protection: Burlap wraps for young evergreens and dormant root mulch.",
    followUps: [
      "Best fall-blooming perennials",
      "When to plant spring bulbs?",
      "Evergreens for winter interest",
    ],
  },
  {
    keywords: ["design", "idea", "border", "bed", "curb", "landscape", "layout"],
    reply:
      "A classic 3-tier garden bed design gives year-round structure:\n• Back Layer (Height): Upright evergreens or ornamental grasses for privacy and winter form.\n• Middle Layer (Structure): Flowering shrubs like Hydrangea, Spirea, or Weigela.\n• Front Edge (Colour): Repeat clumps of Lavender, Salvia, Daylilies, or creeping Thyme.\n\nShare your bed's approximate size and sunlight and I'll suggest a custom plant list!",
    followUps: [
      "Front walkway border ideas",
      "Pollinator garden layout",
      "4-season backyard bed",
    ],
  },
  {
    keywords: ["help", "hour", "location", "address", "phone", "contact", "open", "where"],
    reply:
      "Welcome to Glen Echo Nurseries! Here is how to reach us:\n• Address: 15070 Airport Road, Caledon, Ontario L7C 2W7\n• Phone: 905-584-9973\n• Email: gardencentre@glenecho.com\n\nYou can browse our Products, Vendors, and Brands right on the site, or check our Hours page for current seasonal opening times.",
    followUps: [
      "Browse plant categories",
      "Seasonal planting advice",
      "Plant Recommendations",
    ],
  },
];

export function generateSampleBotReply(userInput: string): {
  text: string;
  followUps: string[];
} {
  const normalized = userInput.toLowerCase();

  for (const rule of SAMPLE_RESPONSE_RULES) {
    if (rule.keywords.some((kw) => normalized.includes(kw))) {
      return {
        text: rule.reply,
        followUps: rule.followUps,
      };
    }
  }

  return {
    text: `Thanks for asking about "${userInput.trim()}"! At Glen Echo Nurseries, we grow and carry a wide selection of trees, shrubs, perennials, and garden supplies suited for Ontario's climate. Would you like tailored recommendations based on your sunlight (full sun, part shade, or shade) and soil type?`,
    followUps: [
      "Plant Recommendations",
      "Care Tips",
      "Seasonal Picks",
    ],
  };
}
