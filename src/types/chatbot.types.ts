// ============================================================================
// Part A — Public Storefront Chatbot Types (/api/v1/chatbot/*)
// ============================================================================

export type AvailabilityTier = "in_stock" | "out_of_stock" | "netps_only";
export type StockFreshness = "fresh" | "stale";

export interface ChatbotStatusResponse {
  available: boolean;
}

export interface ChatbotSessionMetadata {
  sessionId: string;
  status: "active" | "closed";
  createdAt: string;
  lastActiveAt: string;
  expiresAt: string;
  absoluteExpiresAt: string;
  messageCount: number;
  messageCap: number;
  remainingMessages: number;
}

export interface CreateSessionResponse {
  sessionId: string;
  sessionToken: string;
  expiresAt: string;
  greeting: string;
  disclaimer: string;
  session?: ChatbotSessionMetadata;
}

export interface SessionHistoryMessage {
  id: number;
  role: "user" | "assistant";
  content: string;
  payload: ChatReply | Partial<ChatReply["message"]> | null;
  createdAt: string;
}

export interface GetSessionHistoryResponse {
  messages: SessionHistoryMessage[];
  session?: ChatbotSessionMetadata;
}

export interface ProductCardVariant {
  variantKey: string;
  productId: number;
  sku: string | null;
  size?: string;
  sizeLabel?: string;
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
  variants?: ProductCardVariant[];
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
  placement: "back" | "middle" | "front" | "thriller" | "filler" | "spiller";
}

export interface LayoutRow {
  rowName: "back" | "middle" | "front";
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
  status: "queued" | "needed" | "sent" | "cancelled";
  email: string;
  reason?: string;
  message?: string;
}

export interface ChatbotContext {
  zone?: string | null;
  zoneSource?: "stated" | "fsa" | "zip" | "city" | "default" | null;
  zoneResolution?: "customer_stated" | "verified" | "estimated" | null;
  sun?: "full_sun" | "part_shade" | "full_shade" | null;
  moisture?: "dry" | "average" | "moist" | "wet" | null;
  drainage?: "well_drained" | "average" | "poor_drainage" | "unknown" | null;
  soil?: "clay" | "sandy" | "loam" | "rich" | "unknown" | null;
  areaSqFt?: number | null;
  petsOrKids?: boolean;
  preferNative?: boolean;
  container?: boolean;
  goals?: string[];
  plantTypes?: string[];
  refCounter?: number;
  refs?: Record<string, unknown>;
}

export interface ChatAttribution {
  text: string;
  href: string;
}

export interface ChatReply {
  message: {
    id?: number;
    text: string;
    cards: ProductCard[] | null;
    layout: LayoutPayload | null;
    cart: CartPayload | null;
    handoff: HandoffPayload | null;
    attribution: ChatAttribution | null;
    disclaimer: string;
  };
  context: Partial<ChatbotContext>;
  suggestedReplies: string[];
  session?: ChatbotSessionMetadata;
}

export interface HandoffRequest {
  name: string;
  email: string;
  phone?: string;
  message: string;
}

export interface HandoffResponse {
  status: "queued" | string;
  email: string;
  handoffId?: number;
  message?: string;
}

// ============================================================================
// Part B — Admin Portal Types (/api/v1/admin/*)
// ============================================================================

export type NetpsImportMode = "full" | "differential";
export type NetpsZoneSystem = "canada" | "usa";
export type NetpsImportStatus = "queued" | "running" | "done" | "failed";
export type NetpsImportPhase =
  | "validating"
  | "staging"
  | "verifying"
  | "loading"
  | "retiring"
  | "finalizing";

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

export interface NetpsImportAsyncResponse {
  runId: number;
  status: NetpsImportStatus | string;
  mode: NetpsImportMode;
  phase: NetpsImportPhase;
}

export interface NetpsMatchRunResult {
  scope?: "unmatched" | "all";
  totalProducts?: number;
  processedCount?: number;
  processed?: number;
  matchedCount?: number;
  matched?: number;
  noMatchCount?: number;
  noMatch?: number;
  preservedHumanDecisionsCount?: number;
  preservedDecisions?: number;
  obsoletePendingDeletedCount?: number;
  deletedObsoletePending?: number;
}

export type PlantMatchStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "no_match"
  | "needs_info";

export type MatchBand = "high" | "medium" | "discard";

export interface PlantMatchProductSummary {
  id: number;
  description: string;
  custom_sku?: string | null;
  system_sku?: string | null;
  price: number | string;
  qoh: number;
  category_id?: number | null;
  product_matrix_id?: number | null;
}

export interface PlantMatchNetpsSummary {
  id: number;
  unique_id?: string;
  botanic_name: string | null;
  common_name: string | null;
  cultivar?: string | null;
  primary_category?: string | null;
  hardiness_zone_ab?: string | null;
  plant_origin?: string | null;
  is_invasive?: boolean;
  is_toxic_flag?: boolean;
}

export interface PlantProductMatchItem {
  id: number;
  product_id: number;
  netps_plant_record_id: number | null;
  rank: number | null;
  confidence: number | string | null;
  features: Record<string, unknown> | null;
  status: PlantMatchStatus;
  reviewed_by: number | null;
  reviewed_at: string | null;
  review_note: string | null;
  propagated_from_match_id: number | null;
  product?: PlantMatchProductSummary;
  Product?: PlantMatchProductSummary;
  netpsPlant?: PlantMatchNetpsSummary | null;
  NetpsPlant?: PlantMatchNetpsSummary | null;
}

export interface PlantMatchDetailResponse {
  product: PlantMatchProductSummary & Record<string, unknown>;
  matches: PlantProductMatchItem[];
  siblings: Array<PlantMatchProductSummary & Record<string, unknown>>;
}

export interface PlantMatchAudit {
  id: number;
  match_id: number | null;
  product_id: number;
  action: string;
  actor_id: number | null;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  note?: string | null;
  created_at?: string;
  createdAt?: string;
}

export interface CoverageReport {
  totalInScope: number;
  approvedCount?: number;
  approved?: number;
  pendingCount?: number;
  pending?: number;
  needsInfoCount?: number;
  needsInfo?: number;
  rejectedCount?: number;
  rejected?: number;
  noMatchCount?: number;
  noMatch?: number;
  coveragePercent: number;
}

export interface ChatbotMetrics {
  sessions: { total: number; active: number };
  messages: {
    total: number;
    user: number;
    assistant: number;
    totalToolCalls: number;
  };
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

export interface AdminChatbotConfigEditableFields {
  enabled: boolean;
  netps_data_enabled: boolean;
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
}

export type UpdateAdminChatbotConfigRequest =
  Partial<AdminChatbotConfigEditableFields>;

export interface AdminChatbotConfig extends AdminChatbotConfigEditableFields {
  id: number;
  purge_generation: number;
  updated_by: number | null;
  updated_at?: string;
  updatedAt?: string;
  createdAt?: string;
}

export interface AdminHandoffItem {
  id: number;
  session_id?: string | null;
  sessionId?: string | null;
  name: string;
  email: string;
  phone: string | null;
  message: string | null;
  summary: string | null;
  netps_derived: boolean;
  source_plant_record_ids?: number[] | null;
  status: "queued" | "sent" | "failed" | "cancelled";
  error?: string | null;
  sent_at: string | null;
  created_at?: string;
  createdAt?: string;
}

export interface PurgeStatusResponse {
  id?: number;
  purgeLogId?: number;
  requested_by?: number;
  status: string;
  purgeGeneration?: number;
  purge_generation?: number;
  reason: string;
  certificateHash?: string | null;
  certificate_hash?: string | null;
  startedAt?: string;
  started_at?: string;
  completedAt?: string | null;
  completed_at?: string | null;
  steps?: Record<string, unknown>;
}
