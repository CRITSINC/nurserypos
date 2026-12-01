# Glen Echo Nurseries — AI Chatbot Frontend Integration Guide (React / Next.js)

This document contains everything required to integrate the **Glen Echo Nurseries AI Plant Shopping Assistant** into your React / Next.js frontend, covering both:
1. **Part A — Public Storefront Chat Widget** (`/api/v1/chatbot/*`)
2. **Part B — Admin Portal: NetPS Importer, Match Review, Config, Metrics, Handoffs & Purge** (`/api/v1/admin/netps/*`, `/api/v1/admin/plant-matches/*`, `/api/v1/admin/chatbot/*`)

All endpoints, headers, request/response schemas, limits, and UI rules match the live backend implementation and `AI_Chatbot_Backend_Execution_Plan (1).md`.

---

## Table of Contents

### Part A — Public Storefront Chatbot Widget
1. [Architecture & Turn Lifecycle](#1-architecture--turn-lifecycle)
2. [Configuration, CORS & Next.js Image Setup](#2-configuration-cors--nextjs-image-setup)
3. [Authentication, Sessions & Storage](#3-authentication-sessions--storage)
4. [Rate Limits, Quotas & Guardrails](#4-rate-limits-quotas--guardrails)
5. [Public API Endpoints Reference (`/api/v1/chatbot/*`)](#5-api-endpoints-reference)
   - [`GET /api/v1/chatbot/status`](#51-get-apiv1chatbotstatus)
   - [`POST /api/v1/chatbot/sessions`](#52-post-apiv1chatbotsessions)
   - [`GET /api/v1/chatbot/sessions/:id`](#53-get-apiv1chatbotsessionsid)
   - [`POST /api/v1/chatbot/sessions/:id/messages`](#54-post-apiv1chatbotsessionsidmessages)
   - [`POST /api/v1/chatbot/sessions/:id/photo`](#55-post-apiv1chatbotsessionsidphoto)
   - [`POST /api/v1/chatbot/sessions/:id/handoff`](#56-post-apiv1chatbotsessionsidhandoff)
6. [Standard Error Responses](#6-standard-error-responses)
7. [Public TypeScript Types (Copy-Paste Ready)](#7-typescript-types-copy-paste-ready)
8. [Frontend Rendering & UX Requirements](#8-frontend-rendering--ux-requirements)
   - [8.1 Inline `[[P1]]` Placeholder Parsing](#81-inline-p1-placeholder-parsing)
   - [8.2 Multi-Turn Follow-Up Questions & Quick Replies](#82-multi-turn-follow-up-questions--quick-replies)
   - [8.3 Product Cards & `availabilityTier` Handling](#83-product-cards--availabilitytier-handling)
   - [8.4 Stale Inventory Mode (`stockFreshness === 'stale'`)](#84-stale-inventory-mode-stockfreshness--stale)
   - [8.5 Garden Layout Rendering (`message.layout`)](#85-garden-layout-rendering-messagelayout)
   - [8.6 Shopping Cart Integration (`message.cart`)](#86-shopping-cart-integration-messagecart)
   - [8.7 Staff Handoff Flow (`message.handoff` & Modal)](#87-staff-handoff-flow-messagehandoff--modal)
   - [8.8 Mandatory NetPS Attribution, Disclaimers & Redaction](#88-mandatory-netps-attribution-disclaimers--redaction)
9. [Reference Next.js Public Client (`lib/chatbotApi.ts`)](#9-reference-nextjs-public-client-libchatbotapits)

### Part B — Admin Portal (NetPS Importer, Match Review & Ops)
10. [Admin Auth, Roles & Compliance Rules](#10-admin-auth-roles--compliance-rules)
11. [Admin NetPS Importer & Match Runner APIs (`/api/v1/admin/netps/*`)](#11-admin-netps-importer--match-runner-apis-apiv1adminnetps)
12. [Admin Plant Match Review APIs (`/api/v1/admin/plant-matches/*`)](#12-admin-plant-match-review-apis-apiv1adminplant-matches)
13. [Admin Chatbot Ops, Config, Metrics, Handoffs & Purge (`/api/v1/admin/chatbot/*`)](#13-admin-chatbot-ops-config-metrics-handoffs--purge-apiv1adminchatbot)
14. [Admin TypeScript Types](#14-admin-typescript-types)
15. [Reference Next.js Admin Client (`lib/chatbotAdminApi.ts`)](#15-reference-nextjs-admin-client-libchatbotadminapits)
16. [Plan vs. Live Code Discrepancies & Notes](#16-plan-vs-live-code-discrepancies--notes)

---

## 1. Architecture & Turn Lifecycle

The chatbot uses **synchronous REST requests** (no WebSockets or SSE streaming). Each customer message or photo upload waits for the backend turn to finish (request deadline is 45 seconds) and returns a complete structured `ChatReply` payload.

```text
1. App Mount / Widget Open
   └─► GET /api/v1/chatbot/status
       ├─ { available: false } -> Hide widget or show "Contact staff" fallback
       └─ { available: true }  -> Check saved sessionId + sessionToken
                                  ├─ None / Expired (401) -> POST /api/v1/chatbot/sessions
                                  └─ Valid -> GET /api/v1/chatbot/sessions/:id (hydrate history)

2. Customer Sends Text
   └─► Disable input while loading (backend enforces 1 active turn per session)
   └─► POST /api/v1/chatbot/sessions/:id/messages (with Idempotency-Key)
       └─► Render message.text (with [[Pn]] chips), cards, layout, cart, handoff,
           attribution, disclaimer, and suggestedReplies chips

3. Customer Uploads Plant Photo
   └─► POST /api/v1/chatbot/sessions/:id/photo (multipart/form-data, field "image")
       └─► Render ChatReply (identification text, matched card if carried, or guidance)

4. Customer Requests Staff Help / Out-of-Stock / Unmatched Plant
   └─► Open Handoff Form -> POST /api/v1/chatbot/sessions/:id/handoff
```

---

## 2. Configuration, CORS & Next.js Image Setup

### Base API URL
All endpoints are mounted under:
```text
<NEXT_PUBLIC_API_BASE_URL>/api/v1/chatbot
```
Example: `https://api.glenechonurseries.com/api/v1/chatbot`

### CORS Allowed Headers
The backend explicitly allows these headers (`src/app.ts`):
- `Content-Type`
- `Authorization`
- `X-Requested-With`
- `X-Chatbot-Token`
- `Idempotency-Key`

### Next.js `<Image>` Remote Domain Configuration
Plant photos are hotlinked directly from NetPS (`https://*.qscaping.com`). **Do not download, proxy, or cache NetPS images on your frontend server** (prohibited by NetPS licensing rules).

If you use `next/image`, add `qscaping.com` to `next.config.ts` / `next.config.js`:

```js
// next.config.js
module.exports = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'qscaping.com',
      },
      {
        protocol: 'https',
        hostname: '**.qscaping.com',
      },
    ],
  },
};
```

---

## 3. Authentication, Sessions & Storage

- Sessions are **anonymous** (no customer login required), though logged-in storefront users still use the same `X-Chatbot-Token` flow.
- `POST /api/v1/chatbot/sessions` returns a `sessionId` (UUID) and a 64-character hex `sessionToken`.
- Store `{ sessionId, sessionToken, expiresAt }` in `localStorage` (or `sessionStorage`) under a key such as `ge_chatbot_session`.
- **Session TTL:** `24 hours` from creation.
- On every protected endpoint (`/sessions/:id*`), send:
  ```http
  X-Chatbot-Token: <sessionToken>
  ```
- If any call returns **`401 Unauthorized`** (expired/invalid token), clear the stored session and silently create a new session via `POST /api/v1/chatbot/sessions` (or prompt the user to start a new chat).

---

## 4. Rate Limits, Quotas & Guardrails

Design the UI around these enforced backend limits:

| Constraint | Limit | HTTP Status on Exceed | Frontend UX Guidance |
|---|---|---|---|
| **Session creations** | `20` per hour per IP | `429` | Reuse existing session from storage rather than creating on every page load |
| **Chat messages / history / handoff** | `20` req/min and `300` req/day per IP | `429` | Show friendly cooldown message |
| **Photo uploads (IP)** | `10` per hour per IP | `429` | Show friendly cooldown message |
| **Photo uploads (Session)** | `5` accepted photos per session | `429` | Track/disable photo button after 5 successful uploads; rejected/invalid images do not consume quota |
| **Message length** | `1,000` characters max | `400` | Enforce `maxLength={1000}` and live character counter |
| **Session message cap** | `60` turns per session | `400` | Show "Start New Conversation" button when cap is reached |
| **Concurrent turn lock** | `1` in-flight turn per session (`45s` lease) | `409` | Disable send/upload controls while a request is pending |
| **Photo file size & format** | Max `20 MB`, `JPEG` / `PNG` / `WebP`, max `40 MP` | `400` | Validate MIME type & `< 20 MB` client-side before uploading |
| **Request timeout** | Backend turn deadline is `45,000 ms` | `200` (fallback reply) / `409` | Set fetch/Axios timeout to `>= 50,000 ms` |
| **Rate limiter store down** | Fail-closed | `503` | Show temporary maintenance notice & staff email |

---

## 5. API Endpoints Reference

### 5.1 `GET /api/v1/chatbot/status`
Checks whether the public chatbot widget should be enabled in the UI. Call this before rendering or opening the chat launcher.

- **Auth:** None
- **Response `200 OK`:**
```json
{
  "available": true
}
```
- When `available` is `false`, hide the AI chat widget (or display a static card linking to `gardencentre@glenecho.com`).

---

### 5.2 `POST /api/v1/chatbot/sessions`
Creates a new anonymous session and returns the authentication token, initial greeting, and disclaimer.

- **Auth:** None
- **Headers:** `Content-Type: application/json`
- **Request Body:** `{}`
- **Response `201 Created`:**
```json
{
  "sessionId": "b47e58a2-2bf1-432d-944a-d68a9b231140",
  "sessionToken": "4e1f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f",
  "expiresAt": "2026-11-27T11:23:00.000Z",
  "greeting": "Hello! Welcome to Glen Echo Nurseries. I'm your plant shopping assistant. What kind of plants or garden bed are you looking for today?",
  "disclaimer": "Recommendations are AI-generated guidance based on our plant data. Please confirm planting details with our garden centre team."
}
```
- **Errors:** `429`, `503`

---

### 5.3 `GET /api/v1/chatbot/sessions/:id`
Loads conversation history when refreshing the page or reopening an existing session.

- **Headers:** `X-Chatbot-Token: <sessionToken>` (Required)
- **Response `200 OK`:**
```json
{
  "messages": [
    {
      "id": 101,
      "role": "user",
      "content": "I have 8*4 ft dry bed area. What should I plant.",
      "payload": null,
      "createdAt": "2026-11-26T11:24:00.000Z"
    },
    {
      "id": 102,
      "role": "assistant",
      "content": "I'd love to help! How much sun exposure does that bed get (full sun, part shade, or full shade)?",
      "payload": {
        "message": {
          "id": 102,
          "text": "I'd love to help! How much sun exposure does that bed get (full sun, part shade, or full shade)?",
          "cards": null,
          "layout": null,
          "cart": null,
          "handoff": null,
          "attribution": null,
          "disclaimer": ""
        },
        "context": {
          "moisture": "dry",
          "areaSqFt": 32
        },
        "suggestedReplies": ["Full sun", "Part shade", "Full shade"]
      },
      "createdAt": "2026-11-26T11:24:02.000Z"
    }
  ]
}
```
- **Note on Redaction:** If NetPS data was purged by an admin, `content` will be `"[removed]"` and `payload` will be `null`. Render a neutral placeholder (e.g., *"Message content removed"*).
- **Errors:** `400`, `401`, `429`, `503`

---

### 5.4 `POST /api/v1/chatbot/sessions/:id/messages`
Sends a customer message and returns the assistant's `ChatReply`.

- **Headers:**
  - `Content-Type: application/json`
  - `X-Chatbot-Token: <sessionToken>` (Required)
  - `Idempotency-Key: <uuid-v4>` (Strongly recommended: generate one UUID per user submit; reuse that exact key only when retrying the exact same failed network request)
- **Request Body:**
```json
{
  "message": "Full sun and well-drained sandy soil, postal code L7C 1A1, looking for pollinators."
}
```
- **Response `200 OK` (`ChatReply`):**
```json
{
  "message": {
    "id": 105,
    "text": "For your sunny, dry, well-drained bed in Zone 5b, here are top choices starting with our in-stock catalog: [[P1]], [[P2]], and [[P3]].",
    "cards": [
      {
        "ref": "P1",
        "productId": 2041,
        "netpsPlantRecordId": 88,
        "sku": "PER-ECH-001",
        "name": "Purple Coneflower",
        "botanicName": "Echinacea purpurea",
        "cultivar": null,
        "currency": "CAD",
        "price": 19.99,
        "stockNote": "In stock",
        "stockFreshness": "fresh",
        "availabilityTier": "in_stock",
        "image": {
          "url": "https://plants.qscaping.com/Photos/Large/echinacea.jpg",
          "credit": "NetPS Plant Finder",
          "creditLink": "https://www.netpsplantfinder.com"
        },
        "photos": ["https://plants.qscaping.com/Photos/Large/echinacea.jpg"],
        "badges": ["Native to North America"],
        "isNative": true,
        "nativeOriginLabel": "Native to North America",
        "attributes": {
          "zone": "P1",
          "height": "36 in",
          "spread": "24 in"
        },
        "spreadIn": 24,
        "spacingIn": 24,
        "heightIn": 36,
        "borderPlacement": "middle",
        "containerRole": "filler",
        "availableVariants": [
          {
            "variantKey": "V1",
            "productId": 2041,
            "sku": "PER-ECH-001",
            "size": "#1 Pot",
            "price": 19.99,
            "qoh": 12
          }
        ],
        "variants": [
          {
            "variantKey": "V1",
            "productId": 2041,
            "sku": "PER-ECH-001",
            "sizeLabel": "#1 Pot",
            "price": 19.99,
            "qoh": 12
          }
        ],
        "cautions": [],
        "description": "Hardy native perennial that thrives in dry, sunny spots and attracts butterflies.",
        "shortDescription": "Hardy native perennial that thrives in dry, sunny spots and attracts butterflies."
      }
    ],
    "layout": null,
    "cart": null,
    "handoff": null,
    "attribution": {
      "text": "Photo Courtesy of NetPS Plant Finder",
      "href": "https://www.netpsplantfinder.com"
    },
    "disclaimer": "Recommendations are AI-generated guidance based on our plant data. Please confirm planting details with our garden centre team."
  },
  "context": {
    "zone": "5b",
    "zoneSource": "fsa",
    "zoneResolution": "verified",
    "sun": "full_sun",
    "moisture": "dry",
    "drainage": "well_drained",
    "soil": "sandy",
    "areaSqFt": 32,
    "goals": ["pollinator"],
    "refs": { "...": "..." },
    "refCounter": 3
  },
  "suggestedReplies": [
    "Add to cart",
    "How many should I plant?",
    "Can you design a layout?"
  ]
}
```
- **Errors:**
  - `400`: Empty message, `> 1000` characters, or 60-turn session cap reached.
  - `401`: Invalid or expired `X-Chatbot-Token`.
  - `409`: Concurrent message in progress for this session, or `Idempotency-Key` reused with a different message body, or NetPS purge occurred mid-flight.
  - `429`: Rate limit exceeded.
  - `503`: Rate limiter store unavailable.

---

### 5.5 `POST /api/v1/chatbot/sessions/:id/photo`
Uploads a single plant photo for visual identification and catalog matching.

- **Headers:**
  - `X-Chatbot-Token: <sessionToken>` (Required)
  - `Content-Type: multipart/form-data` (Do **not** manually set boundary in `fetch`—let the browser set it from `FormData`)
- **Form Data Field:**
  - `image`: File (`image/jpeg`, `image/png`, or `image/webp`, `<= 20 MB`, `<= 40 MP`)
- **Response `200 OK` (`ChatReply`):**
  - **High confidence + carried in Lightspeed catalog:** `message.text` starts with `"This looks like a ..."`, `message.cards` has `[card]`, `message.attribution` and `message.disclaimer` are populated.
  - **High confidence + NOT in Lightspeed stock:** `message.text` explains it looks like that plant but is not currently carried in active stock, `message.cards` is `null`, `suggestedReplies` includes `["Recommend alternatives", "Connect with staff"]`.
  - **Low confidence (`< 0.80`):** `message.text` asks for a clearer photo, `message.cards` is `null`, `message.disclaimer` is `""`, `suggestedReplies` includes `["Upload another photo", "Speak with staff", "Browse shade plants"]`.
- **Errors:**
  - `400`: Missing `image` field, invalid format (not JPEG/PNG/WebP), image `> 40 MP`, or another turn is already running.
  - `401`: Invalid or expired `X-Chatbot-Token`.
  - `429`: Session photo limit (`5` photos/session) or IP limit (`10` uploads/hr) reached.
  - `503`: Rate limiter store unavailable.

---

### 5.6 `POST /api/v1/chatbot/sessions/:id/handoff`
Submits customer contact info to escalate the conversation to Glen Echo garden centre specialists (`gardencentre@glenecho.com`). The backend attaches recent session context automatically.

- **Headers:**
  - `Content-Type: application/json`
  - `X-Chatbot-Token: <sessionToken>` (Required)
- **Request Body:**
```json
{
  "name": "Jane Smith",
  "email": "jane.smith@example.com",
  "phone": "519-555-0199",
  "message": "Can you let me know if Common Yarrow or Black-Eyed Susan can be ordered?"
}
```
  - `name` (required, non-empty string)
  - `email` (required, valid email containing `@`)
  - `phone` (optional string)
  - `message` (required, non-empty string)
- **Response `200 OK`:**
```json
{
  "status": "queued",
  "email": "gardencentre@glenecho.com"
}
```
- **Errors:** `400`, `401`, `429`, `503`

---

## 6. Standard Error Responses

Errors thrown by controllers/middleware return JSON in this format (`src/middleware/error.ts`):

```json
{
  "success": false,
  "data": null,
  "error": "Another message is currently being processed for this session. Please wait."
}
```

---

## 7. TypeScript Types (Copy-Paste Ready)

```ts
export type AvailabilityTier = 'in_stock' | 'out_of_stock' | 'netps_only';
export type StockFreshness = 'fresh' | 'stale';

export interface ChatbotStatusResponse {
  available: boolean;
}

export interface CreateSessionResponse {
  sessionId: string;
  sessionToken: string;
  expiresAt: string;
  greeting: string;
  disclaimer: string;
}

export interface SessionHistoryMessage {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  payload: ChatReply | null;
  createdAt: string;
}

export interface GetSessionHistoryResponse {
  messages: SessionHistoryMessage[];
}

export interface ProductCardVariant {
  variantKey: string;
  productId: number;
  sku: string | null;
  size: string;
  price: number;
  qoh: number | null;
}

export interface ProductCard {
  ref: string; // e.g. "P1"
  productId: number; // 0 when availabilityTier === 'netps_only'
  netpsPlantRecordId?: number;
  sku: string | null;
  name: string;
  botanicName?: string;
  cultivar?: string | null;
  currency?: string; // "CAD"
  price: number; // 0 when availabilityTier === 'netps_only'
  url?: string;
  stockNote: string;
  stockFreshness: StockFreshness;
  availabilityTier?: AvailabilityTier;
  image?: {
    url: string;
    credit: string;
    creditLink: string;
  } | null;
  photos?: string[];
  badges?: string[];
  isNative?: boolean;
  nativeOriginLabel?: string | null;
  attributes?: {
    sun?: string;
    moisture?: string;
    zone?: string;
    height?: string;
    spread?: string;
    [key: string]: unknown;
  };
  spreadIn?: number | null;
  spacingIn?: number | null;
  heightIn?: number | null;
  borderPlacement?: string | null;
  containerRole?: string | null;
  selectedVariant?: {
    variantKey: string;
    productId: number;
    size: string;
    price: number;
  };
  availableVariants?: ProductCardVariant[];
  quantity?: {
    suggested: number | null;
    footprintSqFt: number | null;
    note: string;
  } | null;
  cautions?: string[];
  description?: string;
  shortDescription?: string;
  qoh?: number | null;
}

export interface LayoutItem {
  ref?: string;
  name: string;
  quantity: number;
  footprintSqFt: number | null;
  perPlantAreaSqFt: number;
  placement: 'back' | 'middle' | 'front' | 'thriller' | 'filler' | 'spiller';
}

export interface LayoutRow {
  rowName: 'back' | 'middle' | 'front';
  areaSqFt: number;
  areaPercent: number;
  items: LayoutItem[];
}

export interface LayoutPayload {
  areaSqFt: number;
  isContainer: boolean;
  rows?: LayoutRow[];
  totalPlants: number;
  summaryText: string;
}

export interface CartPayloadItem {
  productId: number;
  quantity: number;
  sku?: string | null;
  name?: string;
  price?: number;
  lineTotal?: number;
  sizeLabel?: string | null;
}

export interface CartPayload {
  items: CartPayloadItem[];
  itemCount?: number;
  subtotal?: number;
  cartUrl: string;
  addAllUrl?: string;
  stockFreshness: StockFreshness;
  stockVerified?: boolean;
  disclaimer?: string;
}

export interface HandoffPayload {
  status: 'queued' | 'needed' | 'sent' | 'cancelled';
  email: string;
  reason?: string;
  message?: string;
}

export interface ChatbotContext {
  zone?: string | null;
  zoneSource?: 'stated' | 'fsa' | 'zip' | 'city' | 'default' | null;
  zoneResolution?: 'customer_stated' | 'verified' | 'estimated' | null;
  sun?: 'full_sun' | 'part_shade' | 'full_shade' | null;
  moisture?: 'dry' | 'average' | 'moist' | 'wet' | null;
  drainage?: 'well_drained' | 'average' | 'poor_drainage' | 'unknown' | null;
  soil?: 'clay' | 'sandy' | 'loam' | 'rich' | 'unknown' | null;
  areaSqFt?: number | null;
  petsOrKids?: boolean;
  preferNative?: boolean;
  container?: boolean;
  goals?: string[];
  plantTypes?: string[];
  refCounter?: number;
  refs?: Record<string, unknown>;
}

export interface ChatReply {
  message: {
    id?: number;
    text: string;
    cards: ProductCard[] | null;
    layout: LayoutPayload | null;
    cart: CartPayload | null;
    handoff: HandoffPayload | null;
    attribution: {
      text: string;
      href: string;
    } | null;
    disclaimer: string;
  };
  context: Partial<ChatbotContext>;
  suggestedReplies: string[];
}

export interface HandoffRequest {
  name: string;
  email: string;
  phone?: string;
  message: string;
}

export interface HandoffResponse {
  status: 'queued' | string;
  email: string;
}
```

---

## 8. Frontend Rendering & UX Requirements

### 8.1 Inline `[[P1]]` Placeholder Parsing
The assistant's `message.text` refers to recommended plants using placeholders like `[[P1]]`, `[[P2]]`, `[[P3]]`. **Never display raw `[[P1]]` brackets to the user.**

Parse `message.text` with `/\[\[(P\d+)\]\]/g`, match against `message.cards` by `card.ref`, and render an inline badge or clickable anchor (e.g., `Purple Coneflower` that scrolls to/highlights the card):

```tsx
function formatMessageWithPlantRefs(text: string, cards: ProductCard[] | null) {
  const cardMap = new Map((cards || []).map((c) => [c.ref, c]));
  return text.split(/(\[\[P\d+\]\])/g).map((part, idx) => {
    const match = part.match(/^\[\[(P\d+)\]\]$/);
    if (!match) return <span key={idx}>{part}</span>;
    const card = cardMap.get(match[1]);
    return (
      <strong key={idx} className="font-semibold text-emerald-700">
        {card ? card.name : match[1]}
      </strong>
    );
  });
}
```

### 8.2 Multi-Turn Follow-Up Questions & Quick Replies
When a user sends a partial query (for example, `"I have 8*4 ft dry bed area. What should I plant."`), the chatbot will ask clarifying questions **one at a time** before recommending plants—including **sun exposure**, **drainage / soil type**, **location / hardiness zone**, and **garden goal**.

- Always render `suggestedReplies` as clickable quick-reply chips below the latest assistant message (e.g., `["Full sun", "Part shade", "Full shade"]` or `["Well-drained / sandy", "Average / loamy", "Poor drainage / clay"]`).
- Clicking a chip should immediately submit that string to `POST /api/v1/chatbot/sessions/:id/messages`.

### 8.3 Product Cards & `availabilityTier` Handling
The backend prioritizes your Lightspeed catalog first and only falls back when Lightspeed lacks matches:

| `card.availabilityTier` | Source | Price & Variants | Action Button |
|---|---|---|---|
| `'in_stock'` *(or undefined)* | Lightspeed Catalog (`qoh > 0`) | Show `CAD` price, size selector (`availableVariants`), and `stockNote` | **Add to Cart** (using selected variant `productId`) + product link |
| `'out_of_stock'` | Lightspeed Catalog (`qoh <= 0`) | Show `CAD` price, size options, and `"Currently out of stock — check with nursery staff"` | **Ask Staff About Restock** (opens Handoff modal) |
| `'netps_only'` | NetPS Botanical Fallback (`productId === 0`) | **Hide price (`$0`) and SKU.** Show `"Plant Suggestion — Not Currently in Online Catalog"` | **Ask Staff About Ordering** (opens Handoff modal; do **not** allow Add to Cart) |

Additional card elements to render when present:
- `badges` / `nativeOriginLabel` (e.g., `"Native to North America"` or `"Native to Ontario / Local Native"`).
- `cautions` (e.g., toxicity notice `"Flagged as potentially toxic; please confirm with nursery staff."` or negative characteristics).
- `quantity` (`suggested` count, `footprintSqFt`, and `note`).
- Size variant selector (`availableVariants`): allow choosing `#1 Pot` / `#2 Pot`, updating displayed price and passing the selected `variantKey` or `productId` to cart (or telling the assistant e.g. `"Add 2 of V2 for P1 to cart"`).

### 8.4 Stale Inventory Mode (`stockFreshness === 'stale'`)
When Lightspeed sync data is older than 10 minutes (`stockFreshness === 'stale'`):
- `availableVariants[i].qoh` will be `null`.
- `stockNote` will be `"Availability confirmed at checkout"`.
- **Rule:** Do not display numeric stock counts (`"0 left"`, `"NaN left"`, etc.) anywhere when `qoh == null`. Display `card.stockNote` directly.

### 8.5 Garden Layout Rendering (`message.layout`)
When `message.layout` is non-null:
- If `layout.isContainer === false` and `layout.rows` is present, render a structured bed diagram/list by row (`back`, `middle`, `front`) showing `row.areaPercent`, `row.areaSqFt`, and each item (`item.name`, `item.quantity`, `item.footprintSqFt`).
- Also render `layout.summaryText` as a clean fallback or summary block (especially when `layout.isContainer === true`, where `rows` is omitted and `summaryText` contains the Thriller/Filler/Spiller breakdown).

### 8.6 Shopping Cart Integration (`message.cart`)
When the assistant executes `build_cart`, `message.cart` is returned:
- Display line items (`name`, `sizeLabel`, `quantity`, `price`, `lineTotal`), `subtotal`, and `cart.disclaimer`.
- **Storefront Cart Integration:**
  - Option A (Direct Storefront Integration): Iterate `message.cart.items` and add each `{ productId, quantity }` directly into your Next.js cart state/API, then navigate to `/cart`.
  - Option B (Deep Link `cart.cartUrl`): Ensure your Next.js `/cart` page parses both query formats generated by the backend (`src/services/chatbot/domain/cart-link-builder.ts`):
    - Single item: `/cart?add=<productId>&qty=<quantity>`
    - Multiple items: `/cart?items=<encodeURIComponent(JSON.stringify([{ productId, quantity }]))>`

### 8.7 Staff Handoff Flow (`message.handoff` & Modal)
- **Automatic Prompt:** If `message.handoff` is returned (e.g., `status: 'queued'` after budget limit, off-topic/shipping refusal, or `escalate_to_staff` tool call), show a clear notice with `handoff.email` (`gardencentre@glenecho.com`) and a button to open the contact form so the customer can submit their email/phone for follow-up.
- **Manual Escalation:** Always provide a **"Contact Nursery Staff"** button in the chat header/footer that opens a small form (`name`, `email`, optional `phone`, `message`) submitting to `POST /api/v1/chatbot/sessions/:id/handoff`.

### 8.8 Mandatory NetPS Attribution, Disclaimers & Redaction
1. **NetPS Photo Attribution (Required):** Whenever `message.attribution` is non-null, render the attribution link visibly near the plant cards/photos:
   ```tsx
   {reply.message.attribution && (
     <a
       href={reply.message.attribution.href}
       target="_blank"
       rel="noopener noreferrer"
       className="text-xs text-neutral-500 underline"
     >
       {reply.message.attribution.text}
     </a>
   )}
   ```
2. **Guidance Disclaimer (Required):** Whenever `message.disclaimer` is non-empty, display it cleanly below the message/cards (`"Recommendations are AI-generated guidance based on our plant data. Please confirm planting details with our garden centre team."`).
3. **Purge Redaction:** In `GET /sessions/:id`, if `msg.content === '[removed]'`, render a muted placeholder notice instead of broken cards.

---

## 9. Reference Next.js API Client (`lib/chatbotApi.ts`)

```ts
const API_BASE = `${process.env.NEXT_PUBLIC_API_BASE_URL}/api/v1/chatbot`;
const STORAGE_KEY = 'glenecho_chatbot_session';

export interface StoredChatbotSession {
  sessionId: string;
  sessionToken: string;
  expiresAt: string;
}

export function getStoredSession(): StoredChatbotSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: StoredChatbotSession = JSON.parse(raw);
    if (!parsed.sessionId || !parsed.sessionToken) return null;
    if (new Date(parsed.expiresAt) <= new Date()) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveStoredSession(session: StoredChatbotSession): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  }
}

export function clearStoredSession(): void {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(STORAGE_KEY);
  }
}

async function parseResponse<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error || `Request failed (${res.status})`) as Error & {
      status?: number;
    };
    err.status = res.status;
    throw err;
  }
  return data as T;
}

export const chatbotApi = {
  async getStatus(): Promise<{ available: boolean }> {
    const res = await fetch(`${API_BASE}/status`, { cache: 'no-store' });
    return parseResponse(res);
  },

  async createSession() {
    const res = await fetch(`${API_BASE}/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    const session = await parseResponse<CreateSessionResponse>(res);
    saveStoredSession({
      sessionId: session.sessionId,
      sessionToken: session.sessionToken,
      expiresAt: session.expiresAt,
    });
    return session;
  },

  async getHistory(sessionId: string, token: string) {
    const res = await fetch(`${API_BASE}/sessions/${sessionId}`, {
      headers: { 'X-Chatbot-Token': token },
      cache: 'no-store',
    });
    return parseResponse<GetSessionHistoryResponse>(res);
  },

  async sendMessage(
    sessionId: string,
    token: string,
    message: string,
    idempotencyKey: string = crypto.randomUUID()
  ) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 50000);
    try {
      const res = await fetch(`${API_BASE}/sessions/${sessionId}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Chatbot-Token': token,
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify({ message }),
        signal: controller.signal,
      });
      return parseResponse<ChatReply>(res);
    } finally {
      clearTimeout(timer);
    }
  },

  async uploadPhoto(sessionId: string, token: string, file: File) {
    const formData = new FormData();
    formData.append('image', file);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 50000);
    try {
      const res = await fetch(`${API_BASE}/sessions/${sessionId}/photo`, {
        method: 'POST',
        headers: { 'X-Chatbot-Token': token },
        body: formData,
        signal: controller.signal,
      });
      return parseResponse<ChatReply>(res);
    } finally {
      clearTimeout(timer);
    }
  },

  async submitHandoff(sessionId: string, token: string, payload: HandoffRequest) {
    const res = await fetch(`${API_BASE}/sessions/${sessionId}/handoff`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Chatbot-Token': token,
      },
      body: JSON.stringify(payload),
    });
    return parseResponse<HandoffResponse>(res);
  },
};
```

---

# Part B — Admin Portal (NetPS Importer, Match Review & Ops)

The admin portal powers the internal back-office screens needed to operate the AI Chatbot:
1. **NetPS Dataset Importer & Matching Trigger** (`/api/v1/admin/netps/*`)
2. **Staff Plant Match Review Queue** (`/api/v1/admin/plant-matches/*`)
3. **Chatbot Config, Coverage, Metrics, Handoffs & Emergency Purge** (`/api/v1/admin/chatbot/*`)

---

## 10. Admin Auth, Roles & Compliance Rules

- **Base URL:** `<NEXT_PUBLIC_API_BASE_URL>/api/v1/admin`
- **Authentication Header:** Send the admin user's JWT on all `/api/v1/admin/*` requests:
  ```http
  Authorization: Bearer <ADMIN_JWT_TOKEN>
  ```
- **Required Role (`src/middleware/auth-plant-reviewer.ts`):** User role must be `'admin'` or `'plant_reviewer'` (case-insensitive).
- **Error Payload Formats:** Handle both `{ success: false, error: "<string>" }` (from `errorMiddleware`) and `{ success: false, error: { message: "<string>" } }` (from inline admin controller validation/404 responses).
- **Strict Auth Enforcement:** Every endpoint under `/api/v1/admin/netps/*`, `/api/v1/admin/plant-matches/*`, and `/api/v1/admin/chatbot/*` enforces `accessControl` + `accessPlantReviewer` (`401` when missing token, `403` when invalid token or non-admin/non-reviewer role).
- **AI Chatbot Read-Only Isolation:** Public AI chatbot tools and catalog searches (`search_plants`, `build_cart`, `zone_resolver`, vision catalog lookup) run with strict read-only database access (`chatbot_readonly` PostgreSQL role + `READ ONLY` transactions + runtime ORM/SQL guards) and cannot insert, update, or delete any catalog, NetPS, user, order, or config records.
- **Compliance Rule R12:** **No admin endpoint edits NetPS-derived botanical attributes.** Staff only review/approve/reject/revoke the link (`PlantProductMatch`) between a Lightspeed `Product` and a `NetpsPlant`, or edit `ChatbotConfig` operational settings.
- **Human Review Protection:** Re-running matching (`POST /match-runs`) never overwrites `approved`, `rejected`, or `needs_info` decisions made by staff.

---

## 11. Admin NetPS Importer & Match Runner APIs (`/api/v1/admin/netps/*`)

### 11.1 `POST /api/v1/admin/netps/imports`
Uploads a NetPS CSV export (up to **500 MB** via Multer) and executes the 6-pass import pipeline (`validating` → `staging` → `verifying` → `loading` → `retiring` → `finalizing`).

- **Headers:** `Authorization: Bearer <token>` (do not set `Content-Type` manually when sending `FormData`)
- **Query Parameters:**
  - `async=true` *(optional)*: Returns `202 Accepted` immediately and processes in the background; omit for synchronous `200 OK`.
  - `zone_system=canada|usa` *(optional)*: Overrides `body.zone_system` / `NETPS_ZONE_SYSTEM` (default `'canada'`).
- **Form Data Fields (`multipart/form-data`):**
  - `file`: `.csv` file (Required; max `500 MB`)
  - `mode`: `'full'` *(default)* or `'differential'`
    - `full`: Upserts CSV rows and retires (`retired = true`) existing NetPS rows missing from the file. Rejects empty CSVs.
    - `differential`: Upserts/updates only the rows present in the CSV without retiring missing rows.
  - `zone_system`: `'canada'` or `'usa'` *(optional)*
- **Response `200 OK` (synchronous):**
```json
{
  "success": true,
  "message": "NetPS full import completed successfully.",
  "data": {
    "id": 14,
    "file_name": "netps_export_nov.csv",
    "file_sha256": "9a8b7c...",
    "mode": "full",
    "status": "done",
    "phase": "finalizing",
    "rows_validated": 4200,
    "rows_staged": 4200,
    "rows_upserted": 4200,
    "warnings": null,
    "error": null,
    "imported_by": 1,
    "started_at": "2026-11-26T10:00:00.000Z",
    "finished_at": "2026-11-26T10:00:18.000Z"
  }
}
```
- **Response `202 Accepted` (`?async=true`):**
```json
{
  "success": true,
  "message": "NetPS import queued and processing in background.",
  "data": {
    "runId": 14,
    "status": "queued",
    "mode": "full",
    "phase": "validating"
  }
}
```
  > **Frontend Tip:** Use `?async=true` for large CSVs to avoid browser/Nginx request timeouts, then poll `GET /api/v1/admin/netps/imports/:id` every `2–3s` until `status === 'done' | 'failed'`.
- **Errors:**
  - `400`: Missing CSV file, invalid headers, zone system mismatch, or empty full import.
  - `409`: Another NetPS import run is currently `queued` or `running` (advisory lock blocks concurrent imports).

---

### 11.2 `GET /api/v1/admin/netps/imports`
Lists paginated NetPS import history.

- **Headers:** `Authorization: Bearer <token>`
- **Query Parameters:**
  - `page` (default `1`), `pageSize` (default `20`, max `100`)
  - `status`: `'queued' | 'running' | 'done' | 'failed'`
  - `mode`: `'full' | 'differential'`
- **Response `200 OK`:**
```json
{
  "success": true,
  "data": {
    "runs": [],
    "total": 14,
    "page": 1,
    "pageSize": 20,
    "totalPages": 1
  }
}
```

---

### 11.3 `GET /api/v1/admin/netps/imports/:id`
Retrieves status, phase, row counts, warnings, and errors for a single import run (used to poll `?async=true` imports).

- **Headers:** `Authorization: Bearer <token>`
- **Response `200 OK`:** `{ "success": true, "data": { "...": "NetpsImportRun" } }`
- **Errors:** `400`, `404`

---

### 11.4 `POST /api/v1/admin/netps/match-runs`
Triggers fuzzy matching between Lightspeed catalog products (in plant scope) and imported `NetpsPlant` records.

- **Headers:** `Authorization: Bearer <token>`, `Content-Type: application/json`
- **Query Parameters:** `async=true` *(optional; returns `202 Accepted`)*
- **Request Body:**
```json
{
  "scope": "unmatched"
}
```
  - `scope`: `'unmatched'` (skips products that already have an `approved` match) or `'all'` *(default)*.
- **Response `200 OK` (synchronous):**
```json
{
  "success": true,
  "message": "NetPS match run completed successfully (scope: unmatched).",
  "data": {
    "scope": "unmatched",
    "totalProducts": 320,
    "processedCount": 320,
    "matchedCount": 275,
    "noMatchCount": 45,
    "preservedHumanDecisionsCount": 18,
    "obsoletePendingDeletedCount": 12
  }
}
```
- **Response `202 Accepted` (`?async=true`):**
```json
{
  "success": true,
  "message": "NetPS match run queued in background (scope: unmatched)."
}
```

---

### 11.5 `POST /api/v1/admin/netps/purge` & `GET /api/v1/admin/netps/purge-status`
Identical aliases of `/api/v1/admin/chatbot/netps/purge` and `/api/v1/admin/chatbot/netps/purge-status` (documented in [Section 13.6](#136-post-apiv1adminchatbotnetpspurge) and [Section 13.7](#137-get-apiv1adminchatbotnetpspurge-status)).

---

## 12. Admin Plant Match Review APIs (`/api/v1/admin/plant-matches/*`)

Only **`approved`** matches are recommendable in Tiers 1 & 2 of the chatbot.

### Confidence Bands
- `high`: `confidence >= 0.85` (eligible for bulk approve when `>= 0.90`)
- `medium`: `0.60 <= confidence < 0.85`
- `discard`: `confidence < 0.60`

### 12.1 `GET /api/v1/admin/plant-matches`
Paginated staff review queue with filters.

- **Query Parameters:**
  - `status`: `'pending' | 'approved' | 'rejected' | 'no_match' | 'needs_info'`
  - `band`: `'high' | 'medium' | 'discard'`
  - `q`: Search text matched against `Product.description`, `system_sku`, or `custom_sku`
  - `categoryId`: Numeric Lightspeed category ID
  - `page` (default `1`), `pageSize` (default `20`, max `100`)
- **Response `200 OK`:**
```json
{
  "success": true,
  "data": {
    "matches": [
      {
        "id": 501,
        "product_id": 2041,
        "netps_plant_record_id": 88,
        "rank": 1,
        "confidence": 0.94,
        "features": { "botanicSim": 0.95, "commonSim": 0.92, "cultivarScore": 1.0, "band": "high" },
        "status": "pending",
        "reviewed_by": null,
        "reviewed_at": null,
        "review_note": null,
        "propagated_from_match_id": null,
        "product": { "id": 2041, "description": "Echinacea purpurea #1", "custom_sku": "PER-ECH-001", "price": 19.99, "qoh": 12 },
        "netpsPlant": { "id": 88, "common_name": "Purple Coneflower", "botanic_name": "Echinacea purpurea", "cultivar": null }
      }
    ],
    "total": 120,
    "page": 1,
    "pageSize": 20,
    "totalPages": 6
  }
}
```

---

### 12.2 `GET /api/v1/admin/plant-matches/:productId`
Returns the Lightspeed `product`, all candidate `matches` (sorted by `rank`, `confidence`), and Lightspeed matrix `siblings` (other container sizes sharing `product_matrix_id`) for the review detail drawer/page.

- **Response `200 OK`:**
```json
{
  "success": true,
  "data": {
    "product": {},
    "matches": [],
    "siblings": []
  }
}
```
- **Errors:** `400`, `404`

---

### 12.3 `GET /api/v1/admin/plant-matches/:productId/audits`
Returns the full audit log (`PlantMatchAudit[]`) for a product (`approve`, `revoke`, `reject`, `needs_info`, `bulk_approve`).

- **Response `200 OK`:** `{ "success": true, "data": [] }`

---

### 12.4 `POST /api/v1/admin/plant-matches/:id/approve`
Approves match `:id` (and transactionally revokes any prior approved match on that product). Optionally propagates approval to Lightspeed matrix siblings with identical product descriptions.

- **Request Body:**
```json
{
  "propagateToSiblings": true,
  "note": "Verified botanic name and pot sizes"
}
```
- **Response `200 OK`:**
```json
{
  "success": true,
  "message": "Match #501 approved successfully. Propagated to 2 matrix siblings.",
  "data": {
    "match": {},
    "propagatedCount": 2
  }
}
```
- **Errors:** `400` (cannot approve `no_match`), `404`

---

### 12.5 `POST /api/v1/admin/plant-matches/bulk-approve`
Bulk-approves `pending` matches. **Server strictly enforces `minConfidence >= 0.90`** even if a lower number is sent.

- **Request Body:**
```json
{
  "ids": [501, 502, 503],
  "minConfidence": 0.90,
  "note": "High-confidence batch approval"
}
```
- **Response `200 OK`:**
```json
{
  "success": true,
  "message": "Bulk approved 2 matches (skipped 1).",
  "data": {
    "approvedCount": 2,
    "skippedCount": 1,
    "minConfidenceUsed": 0.9
  }
}
```

---

### 12.6 `POST /api/v1/admin/plant-matches/:productId/reject`
Marks a product's matches as `rejected` (e.g., non-plant accessory or incorrect match). Preserved across future match runs.

- **Request Body:** `{ "note": "Not a live plant (ceramic pot)" }` *(note optional)*
- **Response `200 OK`:** `{ "success": true, "message": "Product #2041 marked as rejected.", "data": {} }`

---

### 12.7 `POST /api/v1/admin/plant-matches/:productId/needs-info`
Flags a product as `needs_info` for follow-up review.

- **Request Body:** `{ "note": "Missing cultivar label in Lightspeed description" }`
- **Response `200 OK`:** `{ "success": true, "message": "Product #2041 marked as needs_info.", "data": {} }`

---

### 12.8 `POST /api/v1/admin/plant-matches/:id/revoke`
Revokes an `approved` match back to `pending`.

- **Request Body:** `{ "note": "Wrong cultivar linked" }` *(optional)*
- **Response `200 OK`:** `{ "success": true, "message": "Match #501 revoked to pending status.", "data": {} }`

---

## 13. Admin Chatbot Ops, Config, Metrics, Handoffs & Purge (`/api/v1/admin/chatbot/*`)

### 13.1 `GET /api/v1/admin/chatbot/coverage`
Returns catalog match coverage across all active Lightspeed products in plant scope.

- **Response `200 OK`:**
```json
{
  "success": true,
  "data": {
    "totalInScope": 450,
    "approvedCount": 310,
    "pendingCount": 85,
    "needsInfoCount": 12,
    "rejectedCount": 18,
    "noMatchCount": 25,
    "coveragePercent": 68.9
  }
}
```

---

### 13.2 `GET /api/v1/admin/chatbot/metrics`
Returns live session, message, tool-call, handoff, photo upload, and daily token/cost spend guard metrics.

- **Response `200 OK`:**
```json
{
  "success": true,
  "data": {
    "sessions": { "total": 142, "active": 118 },
    "messages": { "total": 680, "user": 340, "assistant": 340, "totalToolCalls": 295 },
    "handoffs": { "total": 14, "queued": 2, "sent": 12 },
    "uploads": { "total": 27 },
    "usage": {
      "date": "2026-11-26",
      "tokensUsed": 45210,
      "tokensReserved": 0,
      "costCentsUsed": 18,
      "costCentsReserved": 0,
      "visionCalls": 4,
      "tokenLimit": 1000000,
      "costBudgetCents": 5000
    }
  }
}
```

---

### 13.3 `GET /api/v1/admin/chatbot/handoffs`
Paginated list of customer staff-escalation requests.

- **Query Parameters:** `page` (default `1`), `pageSize` (default `20`, max `100`), `status` (`'queued' | 'sent' | 'failed' | 'cancelled'`).
- **Response `200 OK`:**
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": 42,
        "session_id": "b47e58a2-2bf1-432d-944a-d68a9b231140",
        "name": "Jane Smith",
        "email": "jane.smith@example.com",
        "phone": "519-555-0199",
        "message": "Can you check Common Yarrow availability?",
        "summary": "Customer Handoff from Chatbot Session...",
        "netps_derived": true,
        "source_plant_record_ids": [88],
        "status": "sent",
        "error": null,
        "sent_at": "2026-11-26T12:05:00.000Z",
        "createdAt": "2026-11-26T12:04:55.000Z"
      }
    ],
    "total": 14,
    "page": 1,
    "pageSize": 20,
    "totalPages": 1
  }
}
```

---

### 13.4 `GET /api/v1/admin/chatbot/config`
Retrieves the singleton configuration row (`id = 1`).

- **Response `200 OK`:**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "enabled": true,
    "netps_data_enabled": true,
    "purge_generation": 1,
    "default_zone": "5b",
    "recommendations_per_answer": 3,
    "native_min": 1,
    "native_target": 2,
    "layout_max_plants": 5,
    "vision_confidence_threshold": "0.80",
    "escalation_email": "gardencentre@glenecho.com",
    "retention_days": 30,
    "plant_category_ids": [10, 14, 22],
    "daily_cost_budget_cents": 5000,
    "updated_by": 1,
    "createdAt": "2026-11-20T10:00:00.000Z",
    "updatedAt": "2026-11-26T10:00:00.000Z"
  }
}
```

---

### 13.5 `PUT /api/v1/admin/chatbot/config`
Updates chatbot operational settings. Note: `daily_cost_budget_cents` acts only as a tighter cap (`min(ENV, DB)`), so DB cannot exceed `CHATBOT_DAILY_COST_BUDGET_CENTS`.

The backend enforces an explicit field allowlist, so only the editable fields shown below are accepted; read-only/internal fields such as `id`, `purge_generation`, `updated_by`, `createdAt`, and `updatedAt` are ignored if included in the payload.

- **Request Body (partial or full editable fields):**
```json
{
  "enabled": true,
  "netps_data_enabled": true,
  "default_zone": "5b",
  "recommendations_per_answer": 3,
  "native_min": 1,
  "native_target": 2,
  "layout_max_plants": 5,
  "vision_confidence_threshold": 0.80,
  "escalation_email": "gardencentre@glenecho.com",
  "retention_days": 30,
  "plant_category_ids": [10, 14, 22],
  "daily_cost_budget_cents": 3000
}
```
- **Response `200 OK`:** `{ "success": true, "message": "Chatbot config updated successfully.", "data": {} }`

---

### 13.6 `POST /api/v1/admin/chatbot/netps/purge`
Executes the **14-step irreversible NetPS data purge** (compliance Rule R3): wipes NetPS plant/staging/import/match/audit tables, redacts NetPS-derived chat messages & handoff summaries, clears session contexts and idempotency cache, deletes uploaded/imported files, increments `purge_generation`, disables `netps_data_enabled`, and generates a SHA-256 certificate hash.

- **Headers:** `Authorization: Bearer <token>`, `Content-Type: application/json`
- **Query Parameters:** `async=true` *(optional; queues `NETPS_PURGE` job and returns `202 Accepted`)*
- **Request Body:**
```json
{
  "confirm": "PURGE-NETPS",
  "reason": "License termination / compliance audit"
}
```
  - `confirm` **must equal `"PURGE-NETPS"`** exactly (otherwise `400 Bad Request`).
  - `reason` is required.
- **Response `200 OK` (sync):**
```json
{
  "success": true,
  "message": "NetPS data purged successfully.",
  "data": {
    "purgeLogId": 3,
    "status": "complete",
    "purgeGeneration": 2,
    "certificateHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    "completedAt": "2026-11-26T16:10:00.000Z",
    "steps": {}
  }
}
```
- **Response `202 Accepted` (`?async=true`):**
```json
{
  "success": true,
  "message": "NetPS purge job queued in background.",
  "data": { "jobId": 991 }
}
```

---

### 13.7 `GET /api/v1/admin/chatbot/netps/purge-status`
Returns the latest purge status and SHA-256 certificate (or a specific run via `?id=<purgeLogId>`).

- **Headers:** `Authorization: Bearer <token>`
- **Response `200 OK`:**
```json
{
  "success": true,
  "data": {
    "purgeLogId": 3,
    "status": "complete",
    "purgeGeneration": 2,
    "reason": "License termination / compliance audit",
    "certificateHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    "startedAt": "2026-11-26T16:09:58.000Z",
    "completedAt": "2026-11-26T16:10:00.000Z",
    "steps": {}
  }
}
```
- **Errors:** `404` if no purge record exists.

---

## 14. Admin TypeScript Types

```ts
export type NetpsImportMode = 'full' | 'differential';
export type NetpsImportStatus = 'queued' | 'running' | 'done' | 'failed';
export type NetpsImportPhase =
  | 'validating'
  | 'staging'
  | 'verifying'
  | 'loading'
  | 'retiring'
  | 'finalizing';

export interface NetpsImportRun {
  id: number;
  file_name: string;
  file_sha256: string;
  mode: NetpsImportMode;
  status: NetpsImportStatus;
  phase: NetpsImportPhase;
  rows_validated: number;
  rows_staged: number;
  rows_upserted: number;
  warnings: unknown;
  error: string | null;
  imported_by: number | null;
  started_at: string | null;
  finished_at: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export type PlantMatchStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'no_match'
  | 'needs_info';

export type MatchBand = 'high' | 'medium' | 'discard';

export interface PlantProductMatchItem {
  id: number;
  product_id: number;
  netps_plant_record_id: number | null;
  rank: number | null;
  confidence: number | null;
  features: Record<string, unknown> | null;
  status: PlantMatchStatus;
  reviewed_by: number | null;
  reviewed_at: string | null;
  review_note: string | null;
  propagated_from_match_id: number | null;
  product?: {
    id: number;
    description: string;
    custom_sku: string | null;
    system_sku: string | null;
    price: number;
    qoh: number;
    category_id: number | null;
    product_matrix_id: number | null;
  };
  netpsPlant?: {
    id: number;
    unique_id: string;
    botanic_name: string | null;
    common_name: string | null;
    cultivar: string | null;
    primary_category: string | null;
    hardiness_zone_ab: string | null;
    plant_origin: string | null;
    is_invasive: boolean;
    is_toxic_flag: boolean;
  } | null;
}

export interface CoverageReport {
  totalInScope: number;
  approvedCount: number;
  pendingCount: number;
  needsInfoCount: number;
  rejectedCount: number;
  noMatchCount: number;
  coveragePercent: number;
}

export interface ChatbotMetrics {
  sessions: { total: number; active: number };
  messages: { total: number; user: number; assistant: number; totalToolCalls: number };
  handoffs: { total: number; queued: number; sent: number };
  uploads: { total: number };
  usage: {
    date: string;
    tokensUsed: number;
    tokensReserved: number;
    costCentsUsed: number;
    costCentsReserved: number;
    visionCalls: number;
    tokenLimit: number;
    costBudgetCents: number;
  };
}

export interface AdminChatbotConfig {
  id: number;
  enabled: boolean;
  netps_data_enabled: boolean;
  purge_generation: number;
  default_zone: string;
  recommendations_per_answer: number;
  native_min: number;
  native_target: number;
  layout_max_plants: number;
  vision_confidence_threshold: number | string;
  escalation_email: string;
  retention_days: number;
  plant_category_ids: number[] | null;
  daily_cost_budget_cents: number | null;
  updated_by: number | null;
  updatedAt?: string;
}

export interface AdminHandoffItem {
  id: number;
  session_id: string | null;
  name: string;
  email: string;
  phone: string | null;
  message: string | null;
  summary: string | null;
  netps_derived: boolean;
  source_plant_record_ids: number[] | null;
  status: 'queued' | 'sent' | 'failed' | 'cancelled';
  error: string | null;
  sent_at: string | null;
  createdAt: string;
}

export interface PurgeStatusResponse {
  purgeLogId: number;
  status: string;
  purgeGeneration: number;
  reason: string;
  certificateHash: string | null;
  startedAt: string;
  completedAt: string | null;
  steps: Record<string, unknown>;
}
```

---

## 15. Reference Next.js Admin Client (`lib/chatbotAdminApi.ts`)

```ts
const ADMIN_API_BASE = `${process.env.NEXT_PUBLIC_API_BASE_URL}/api/v1/admin`;

async function adminFetch<T>(
  path: string,
  jwtToken: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  if (jwtToken) headers.set('Authorization', `Bearer ${jwtToken}`);

  const res = await fetch(`${ADMIN_API_BASE}${path}`, {
    ...init,
    headers,
    cache: 'no-store',
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      (typeof json?.error === 'string' ? json.error : json?.error?.message) ||
      json?.message ||
      `Admin request failed (${res.status})`;
    const err = new Error(msg) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return json.data as T;
}

export const chatbotAdminApi = {
  uploadNetpsCsv(
    jwt: string,
    file: File,
    opts?: { mode?: NetpsImportMode; zoneSystem?: 'canada' | 'usa'; async?: boolean }
  ) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('mode', opts?.mode || 'full');
    if (opts?.zoneSystem) formData.append('zone_system', opts.zoneSystem);

    const qs = opts?.async ? '?async=true' : '';
    return adminFetch<NetpsImportRun | { runId: number; status: string; mode: string; phase: string }>(
      `/netps/imports${qs}`,
      jwt,
      { method: 'POST', body: formData }
    );
  },

  listImports(jwt: string, params?: { page?: number; pageSize?: number; status?: string; mode?: string }) {
    const q = new URLSearchParams();
    if (params?.page) q.set('page', String(params.page));
    if (params?.pageSize) q.set('pageSize', String(params.pageSize));
    if (params?.status) q.set('status', params.status);
    if (params?.mode) q.set('mode', params.mode);
    return adminFetch<{ runs: NetpsImportRun[]; total: number; page: number; pageSize: number; totalPages: number }>(
      `/netps/imports?${q.toString()}`,
      jwt
    );
  },

  getImportRun(jwt: string, runId: number) {
    return adminFetch<NetpsImportRun>(`/netps/imports/${runId}`, jwt);
  },

  triggerMatchRun(jwt: string, scope: 'unmatched' | 'all' = 'unmatched', runAsync = true) {
    const qs = runAsync ? '?async=true' : '';
    return adminFetch(`/netps/match-runs${qs}`, jwt, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scope }),
    });
  },

  listMatches(
    jwt: string,
    params?: {
      status?: PlantMatchStatus;
      band?: MatchBand;
      q?: string;
      categoryId?: number;
      page?: number;
      pageSize?: number;
    }
  ) {
    const q = new URLSearchParams();
    if (params?.status) q.set('status', params.status);
    if (params?.band) q.set('band', params.band);
    if (params?.q) q.set('q', params.q);
    if (params?.categoryId) q.set('categoryId', String(params.categoryId));
    if (params?.page) q.set('page', String(params.page));
    if (params?.pageSize) q.set('pageSize', String(params.pageSize));
    return adminFetch<{ matches: PlantProductMatchItem[]; total: number; page: number; pageSize: number; totalPages: number }>(
      `/plant-matches?${q.toString()}`,
      jwt
    );
  },

  getProductMatchDetail(jwt: string, productId: number) {
    return adminFetch<{ product: any; matches: PlantProductMatchItem[]; siblings: any[] }>(
      `/plant-matches/${productId}`,
      jwt
    );
  },

  getProductAudits(jwt: string, productId: number) {
    return adminFetch<any[]>(`/plant-matches/${productId}/audits`, jwt);
  },

  approveMatch(jwt: string, matchId: number, body?: { propagateToSiblings?: boolean; note?: string }) {
    return adminFetch<{ match: PlantProductMatchItem; propagatedCount: number }>(
      `/plant-matches/${matchId}/approve`,
      jwt,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body || {}),
      }
    );
  },

  bulkApproveMatches(jwt: string, ids: number[], minConfidence = 0.9, note?: string) {
    return adminFetch<{ approvedCount: number; skippedCount: number; minConfidenceUsed: number }>(
      `/plant-matches/bulk-approve`,
      jwt,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids, minConfidence, note }),
      }
    );
  },

  rejectProduct(jwt: string, productId: number, note?: string) {
    return adminFetch(`/plant-matches/${productId}/reject`, jwt, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ note }),
    });
  },

  needsInfoProduct(jwt: string, productId: number, note: string) {
    return adminFetch(`/plant-matches/${productId}/needs-info`, jwt, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ note }),
    });
  },

  revokeMatch(jwt: string, matchId: number, note?: string) {
    return adminFetch(`/plant-matches/${matchId}/revoke`, jwt, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ note }),
    });
  },

  getCoverage(jwt: string) {
    return adminFetch<CoverageReport>('/chatbot/coverage', jwt);
  },

  getMetrics(jwt: string) {
    return adminFetch<ChatbotMetrics>('/chatbot/metrics', jwt);
  },

  getHandoffs(jwt: string, params?: { page?: number; pageSize?: number; status?: string }) {
    const q = new URLSearchParams();
    if (params?.page) q.set('page', String(params.page));
    if (params?.pageSize) q.set('pageSize', String(params.pageSize));
    if (params?.status) q.set('status', params.status);
    return adminFetch<{ items: AdminHandoffItem[]; total: number; page: number; pageSize: number; totalPages: number }>(
      `/chatbot/handoffs?${q.toString()}`,
      jwt
    );
  },

  getConfig(jwt: string) {
    return adminFetch<AdminChatbotConfig>('/chatbot/config', jwt);
  },

  updateConfig(jwt: string, updates: Partial<AdminChatbotConfig>) {
    return adminFetch<AdminChatbotConfig>('/chatbot/config', jwt, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    });
  },

  purgeNetps(jwt: string, reason: string, confirm = 'PURGE-NETPS', runAsync = false) {
    const qs = runAsync ? '?async=true' : '';
    return adminFetch<PurgeStatusResponse | { jobId: number }>(`/chatbot/netps/purge${qs}`, jwt, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirm, reason }),
    });
  },

  getPurgeStatus(jwt: string, purgeLogId?: number) {
    const qs = purgeLogId ? `?id=${purgeLogId}` : '';
    return adminFetch<PurgeStatusResponse>(`/chatbot/netps/purge-status${qs}`, jwt);
  },
};
```

---

## 16. Plan vs. Live Code Discrepancies & Notes

When comparing `AI_Chatbot_Backend_Execution_Plan (1).md` against the actual mounted backend code:
1. **`zone-lookup/import` and `zone-lookup/verify` (Plan §8.2):** These two endpoints are **not** mounted in `src/router/admin/chatbot.ts`. Zone lookup records are managed directly in the `zone_lookup` PostgreSQL table.
2. **Admin Auth Middleware Enforced Everywhere:** All routes in `src/router/admin/netps.ts`, `src/router/admin/plant-matches.ts`, and `src/router/admin/chatbot.ts` enforce `accessControl` + `accessPlantReviewer` (`admin` or `plant_reviewer` JWT). Unauthenticated requests return `401` and unauthorized roles return `403`, so the admin frontend must always send `Authorization: Bearer <token>` on every `/api/v1/admin/*` call (including `POST /admin/netps/imports`, `POST /admin/netps/match-runs`, `/admin/plant-matches/*`, and `/admin/chatbot/*`).
3. **Upload File Size Limit:** Plan §8.2 mentions 100 MB, whereas `src/controllers/admin/netps.ts` (per Errata E5) allows up to **500 MB**.
4. **Handoff Response Shape:** `POST /api/v1/chatbot/sessions/:id/handoff` returns `{ status: "queued", email }` (without `handoffId` or `message`).



---

## 17. Session Lifecycle, Expiration & Recovery

### 17.1 Environment Variables
- `CHATBOT_SESSION_INACTIVITY_MINUTES=120` (default `120` minutes; sliding window extended on each successful message or photo turn, capped by `absoluteExpiresAt`)
- `CHATBOT_SESSION_ABSOLUTE_TTL_HOURS=24` (default `24` hours; hard maximum lifetime per session)
- `CHATBOT_SESSION_MESSAGE_CAP=60` (default `60` turns per session)

### 17.2 `session` Metadata Shape
`POST /sessions`, `GET /sessions/:id`, `POST /sessions/:id/messages`, and `POST /sessions/:id/photo` include a `session` object:

```ts
export interface ChatbotSessionMetadata {
  sessionId: string;
  status: 'active' | 'closed';
  createdAt: string;
  lastActiveAt: string;
  expiresAt: string;
  absoluteExpiresAt: string;
  messageCount: number;
  messageCap: number;
  remainingMessages: number;
}
```

### 17.3 Standardized Error Codes
Error responses preserve `error` and include `code` + `message`:

| HTTP | `code` | Meaning & Recommended Frontend Action |
|---|---|---|
| `401` | `SESSION_EXPIRED` | Inactivity or 24h cap reached. Keep prior messages visible as read-only history, call `POST /sessions` once, and pre-fill any unsent draft. |
| `401` | `INVALID_SESSION_TOKEN` | Missing/invalid `X-Chatbot-Token`. Clear `localStorage` credentials and prompt/start a fresh session without blind-looping. |
| `404` | `SESSION_NOT_FOUND` | Session UUID does not exist. Clear `localStorage` and create a fresh session. |
| `409` | `SESSION_CLOSED` | Session was closed. Clear `localStorage` and create a fresh session. |
| `429` | `MESSAGE_LIMIT_REACHED` | 60-turn cap reached (`remainingMessages === 0`). Keep transcript read-only and show a **"Start New Conversation"** button. |

### 17.4 Reference Error Parser & Timer/Recovery Flow (`lib/chatbotApi.ts`)

```ts
export class ChatbotApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string | undefined,
    message: string
  ) {
    super(message);
    this.name = 'ChatbotApiError';
  }
}

export async function parseChatbotResponse<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ChatbotApiError(
      res.status,
      data?.code,
      data?.message || data?.error || `Request failed (${res.status})`
    );
  }
  return data as T;
}
```

- **Proactive Timer & Tab Visibility:** Whenever `session.expiresAt` is received, update `localStorage` and schedule:
  - **5 minutes remaining:** soft banner (*"Your conversation will expire in 5 minutes due to inactivity."*)
  - **1 minute remaining:** urgent banner (*"Your conversation will expire in under 1 minute."*)
  - **0 minutes remaining:** mark session expired and switch CTA to **"Start New Consultation"** (only if the user has already sent at least one message; see Empty Session rule below).
  - Attach a `document.visibilitychange` listener (`document.visibilityState === 'visible'`) to recompute `new Date(expiresAt).getTime() - Date.now()` immediately when returning to a background tab.
- **Empty Session (`messageCount === 0`) Silent Renewal:** If a newly created session expires before the user sends their first message (`session.messageCount === 0` / no user messages yet), do **not** show an expiration banner or disable the input. When the user submits their first message (or if `POST /messages` / `GET /sessions/:id` returns `401 SESSION_EXPIRED` while `messageCount === 0`), silently call `POST /sessions` to obtain a fresh `sessionId` + `sessionToken` and immediately send their message on the new session.
- **Turn Limit Warning:** When `session.remainingMessages <= 5`, show a non-intrusive counter banner (*"5 messages remaining in this consultation"*).
