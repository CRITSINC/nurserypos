import { getApiV1BaseUrl } from "./chatbotApi";
import type {
  AdminChatbotConfig,
  AdminChatbotConfigEditableFields,
  AdminHandoffItem,
  ChatbotMetrics,
  CoverageReport,
  MatchBand,
  NetpsImportAsyncResponse,
  NetpsImportMode,
  NetpsImportRun,
  NetpsMatchRunResult,
  NetpsZoneSystem,
  PlantMatchAudit,
  PlantMatchDetailResponse,
  PlantMatchStatus,
  PlantProductMatchItem,
  PurgeStatusResponse,
  UpdateAdminChatbotConfigRequest,
} from "@/types/chatbot.types";

const EDITABLE_CHATBOT_CONFIG_KEYS: Array<
  keyof AdminChatbotConfigEditableFields
> = [
  "enabled",
  "netps_data_enabled",
  "default_zone",
  "recommendations_per_answer",
  "native_min",
  "native_target",
  "layout_max_plants",
  "vision_confidence_threshold",
  "escalation_email",
  "retention_days",
  "plant_category_ids",
  "daily_cost_budget_cents",
];

/**
 * Filters a config update payload to only the fields accepted by
 * PUT /api/v1/admin/chatbot/config, omitting read-only/internal fields
 * such as id, purge_generation, updated_by, createdAt, and updatedAt.
 */
export function pickEditableChatbotConfigFields(
  updates: UpdateAdminChatbotConfigRequest | Partial<AdminChatbotConfig>
): UpdateAdminChatbotConfigRequest {
  const sanitized: UpdateAdminChatbotConfigRequest = {};
  for (const key of EDITABLE_CHATBOT_CONFIG_KEYS) {
    if (Object.prototype.hasOwnProperty.call(updates, key)) {
      const value = updates[key];
      if (value !== undefined) {
        (sanitized as Record<string, unknown>)[key] = value;
      }
    }
  }
  return sanitized;
}

/**
 * Extracts a human-readable error message from admin API error payloads,
 * supporting both `{ error: "<string>" }` and `{ error: { message: "<string>" } }`.
 */
export function extractAdminErrorMessage(
  err: unknown,
  fallback: string
): string {
  if (err instanceof Error && err.message && !(err as { data?: unknown }).data) {
    return err.message;
  }
  const e = err as {
    status?: number;
    message?: string;
    data?: { error?: string | { message?: string }; message?: string };
  };
  const payloadMsg =
    (typeof e?.data?.error === "string"
      ? e.data.error
      : e?.data?.error?.message) || e?.data?.message;
  if (payloadMsg) return payloadMsg;
  if (e?.status === 401) {
    return "Your admin session has expired. Please log in again.";
  }
  if (e?.status === 403) {
    return "You do not have permission (admin or plant_reviewer role required).";
  }
  return e?.message || fallback;
}

const ADMIN_API_BASE = `${getApiV1BaseUrl()}/admin`;

export class AdminChatbotApiError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = "AdminChatbotApiError";
    this.status = status;
  }
}

function resolveAdminJwt(jwtToken?: string): string {
  const candidate =
    jwtToken ||
    (typeof window !== "undefined"
      ? window.localStorage.getItem("accessToken") || ""
      : "");
  if (!candidate || candidate === "null" || candidate === "undefined") {
    return "";
  }
  return candidate;
}

async function adminFetch<T>(
  path: string,
  jwtToken?: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  const token = resolveAdminJwt(jwtToken);
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const res = await fetch(`${ADMIN_API_BASE}${path}`, {
    ...init,
    headers,
    cache: "no-store",
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      (typeof json?.error === "string" ? json.error : json?.error?.message) ||
      json?.message ||
      `Admin request failed (${res.status})`;
    throw new AdminChatbotApiError(msg, res.status);
  }
  return json.data as T;
}

export const chatbotAdminApi = {
  uploadNetpsCsv(
    jwt: string,
    file: File,
    opts?: {
      mode?: NetpsImportMode;
      zoneSystem?: NetpsZoneSystem;
      async?: boolean;
    }
  ) {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("mode", opts?.mode || "full");
    if (opts?.zoneSystem) formData.append("zone_system", opts.zoneSystem);

    const params = new URLSearchParams();
    if (opts?.async) params.set("async", "true");
    if (opts?.zoneSystem) params.set("zone_system", opts.zoneSystem);
    const qs = params.toString() ? `?${params.toString()}` : "";

    return adminFetch<NetpsImportRun | NetpsImportAsyncResponse>(
      `/netps/imports${qs}`,
      jwt,
      { method: "POST", body: formData }
    );
  },

  listImports(
    jwt: string,
    params?: { page?: number; pageSize?: number; status?: string; mode?: string }
  ) {
    const q = new URLSearchParams();
    if (params?.page) q.set("page", String(params.page));
    if (params?.pageSize) q.set("pageSize", String(params.pageSize));
    if (params?.status) q.set("status", params.status);
    if (params?.mode) q.set("mode", params.mode);
    const qs = q.toString();
    return adminFetch<{
      runs: NetpsImportRun[];
      total: number;
      page: number;
      pageSize: number;
      totalPages: number;
    }>(`/netps/imports${qs ? `?${qs}` : ""}`, jwt);
  },

  getImportRun(jwt: string, runId: number) {
    return adminFetch<NetpsImportRun>(`/netps/imports/${runId}`, jwt);
  },

  triggerMatchRun(
    jwt: string,
    scope: "unmatched" | "all" = "unmatched",
    runAsync = true
  ) {
    const qs = runAsync ? "?async=true" : "";
    return adminFetch<NetpsMatchRunResult | null>(
      `/netps/match-runs${qs}`,
      jwt,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scope }),
      }
    );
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
    if (params?.status) q.set("status", params.status);
    if (params?.band) q.set("band", params.band);
    if (params?.q) q.set("q", params.q);
    if (params?.categoryId) q.set("categoryId", String(params.categoryId));
    if (params?.page) q.set("page", String(params.page));
    if (params?.pageSize) q.set("pageSize", String(params.pageSize));
    const qs = q.toString();
    return adminFetch<{
      matches?: PlantProductMatchItem[];
      items?: PlantProductMatchItem[];
      total: number;
      page: number;
      pageSize: number;
      totalPages?: number;
    }>(`/plant-matches${qs ? `?${qs}` : ""}`, jwt);
  },

  getProductMatchDetail(jwt: string, productId: number) {
    return adminFetch<PlantMatchDetailResponse>(
      `/plant-matches/${productId}`,
      jwt
    );
  },

  getProductAudits(jwt: string, productId: number) {
    return adminFetch<PlantMatchAudit[]>(
      `/plant-matches/${productId}/audits`,
      jwt
    );
  },

  approveMatch(
    jwt: string,
    matchId: number,
    body?: { propagateToSiblings?: boolean; note?: string }
  ) {
    return adminFetch<{
      match?: PlantProductMatchItem;
      matchId?: number;
      status?: string;
      propagatedCount: number;
    }>(`/plant-matches/${matchId}/approve`, jwt, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body || {}),
    });
  },

  bulkApproveMatches(
    jwt: string,
    ids: number[],
    minConfidence = 0.9,
    note?: string
  ) {
    return adminFetch<{
      approvedCount: number;
      skippedCount: number;
      minConfidenceUsed?: number;
    }>(`/plant-matches/bulk-approve`, jwt, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids, minConfidence, note }),
    });
  },

  rejectProduct(jwt: string, productId: number, note?: string) {
    return adminFetch(`/plant-matches/${productId}/reject`, jwt, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ note }),
    });
  },

  needsInfoProduct(jwt: string, productId: number, note: string) {
    return adminFetch(`/plant-matches/${productId}/needs-info`, jwt, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ note }),
    });
  },

  revokeMatch(jwt: string, matchId: number, note?: string) {
    return adminFetch(`/plant-matches/${matchId}/revoke`, jwt, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ note }),
    });
  },

  getCoverage(jwt: string) {
    return adminFetch<CoverageReport>("/chatbot/coverage", jwt);
  },

  getMetrics(jwt: string) {
    return adminFetch<ChatbotMetrics>("/chatbot/metrics", jwt);
  },

  getHandoffs(
    jwt: string,
    params?: { page?: number; pageSize?: number; status?: string }
  ) {
    const q = new URLSearchParams();
    if (params?.page) q.set("page", String(params.page));
    if (params?.pageSize) q.set("pageSize", String(params.pageSize));
    if (params?.status) q.set("status", params.status);
    const qs = q.toString();
    return adminFetch<{
      items: AdminHandoffItem[];
      total: number;
      page: number;
      pageSize: number;
      totalPages: number;
    }>(`/chatbot/handoffs${qs ? `?${qs}` : ""}`, jwt);
  },

  getConfig(jwt: string) {
    return adminFetch<AdminChatbotConfig>("/chatbot/config", jwt);
  },

  updateConfig(jwt: string, updates: UpdateAdminChatbotConfigRequest) {
    return adminFetch<AdminChatbotConfig>("/chatbot/config", jwt, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(pickEditableChatbotConfigFields(updates)),
    });
  },

  purgeNetps(
    jwt: string,
    reason: string,
    confirm = "PURGE-NETPS",
    runAsync = false
  ) {
    const qs = runAsync ? "?async=true" : "";
    return adminFetch<PurgeStatusResponse | { jobId: number }>(
      `/chatbot/netps/purge${qs}`,
      jwt,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm, reason }),
      }
    );
  },

  getPurgeStatus(jwt: string, purgeLogId?: number) {
    const qs = purgeLogId ? `?id=${purgeLogId}` : "";
    return adminFetch<PurgeStatusResponse>(
      `/chatbot/netps/purge-status${qs}`,
      jwt
    );
  },

  purgeNetpsAlias(
    jwt: string,
    reason: string,
    confirm = "PURGE-NETPS",
    runAsync = false
  ) {
    const qs = runAsync ? "?async=true" : "";
    return adminFetch<PurgeStatusResponse | { jobId: number }>(
      `/netps/purge${qs}`,
      jwt,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm, reason }),
      }
    );
  },

  getNetpsPurgeStatusAlias(jwt: string, purgeLogId?: number) {
    const qs = purgeLogId ? `?id=${purgeLogId}` : "";
    return adminFetch<PurgeStatusResponse>(`/netps/purge-status${qs}`, jwt);
  },
};
