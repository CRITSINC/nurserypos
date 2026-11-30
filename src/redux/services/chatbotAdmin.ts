import { api } from "./api";
import { pickEditableChatbotConfigFields } from "@/lib/chatbotAdminApi";
import type {
  AdminChatbotConfig,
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

interface AdminEnvelope<T> {
  success: boolean;
  message?: string;
  data: T;
}

function getAdminAuthHeader(): Record<string, string> | undefined {
  if (typeof window === "undefined") return undefined;
  const token = window.localStorage.getItem("accessToken");
  if (!token || token === "null" || token === "undefined") return undefined;
  return { Authorization: `Bearer ${token}` };
}

function cleanParams(
  raw?: Record<string, string | number | boolean | undefined | null>
): Record<string, string | number | boolean> | undefined {
  if (!raw) return undefined;
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (v !== undefined && v !== null && v !== "") {
      out[k] = v;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export const chatbotAdminRtkApi = api.injectEndpoints({
  overrideExisting: false,
  endpoints: (builder) => ({
    // ------------------------------------------------------------------------
    // NetPS Importer & Match Runner (/api/v1/admin/netps/*)
    // ------------------------------------------------------------------------
    uploadNetpsCsv: builder.mutation<
      AdminEnvelope<NetpsImportRun | NetpsImportAsyncResponse>,
      {
        file: File;
        mode?: NetpsImportMode;
        zoneSystem?: NetpsZoneSystem;
        async?: boolean;
      }
    >({
      query: ({ file, mode = "full", zoneSystem, async: runAsync }) => {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("mode", mode);
        if (zoneSystem) formData.append("zone_system", zoneSystem);

        return {
          url: "admin/netps/imports",
          method: "POST",
          headers: getAdminAuthHeader(),
          params: cleanParams({
            async: runAsync ? "true" : undefined,
            zone_system: zoneSystem,
          }),
          body: formData,
        };
      },
      invalidatesTags: ["NetpsImports"],
    }),

    listNetpsImports: builder.query<
      AdminEnvelope<{
        runs: NetpsImportRun[];
        total: number;
        page: number;
        pageSize: number;
        totalPages: number;
      }>,
      {
        page?: number;
        pageSize?: number;
        status?: string;
        mode?: string;
      } | void
    >({
      query: (params) => ({
        url: "admin/netps/imports",
        method: "GET",
        headers: getAdminAuthHeader(),
        params: cleanParams(params || undefined),
      }),
      providesTags: ["NetpsImports"],
    }),

    getNetpsImportRun: builder.query<AdminEnvelope<NetpsImportRun>, number>({
      query: (runId) => ({
        url: `admin/netps/imports/${runId}`,
        method: "GET",
        headers: getAdminAuthHeader(),
      }),
      providesTags: (_res, _err, id) => [
        "NetpsImports",
        { type: "NetpsImports", id },
      ],
    }),

    triggerNetpsMatchRun: builder.mutation<
      AdminEnvelope<NetpsMatchRunResult | null>,
      { scope?: "unmatched" | "all"; async?: boolean }
    >({
      query: ({ scope = "unmatched", async: runAsync = true }) => ({
        url: "admin/netps/match-runs",
        method: "POST",
        headers: getAdminAuthHeader(),
        params: cleanParams({ async: runAsync ? "true" : undefined }),
        body: { scope },
      }),
      invalidatesTags: ["PlantMatches", "ChatbotCoverage", "NetpsImports"],
    }),

    // ------------------------------------------------------------------------
    // Plant Match Review (/api/v1/admin/plant-matches/*)
    // ------------------------------------------------------------------------
    listPlantMatches: builder.query<
      AdminEnvelope<{
        matches?: PlantProductMatchItem[];
        items?: PlantProductMatchItem[];
        total: number;
        page: number;
        pageSize: number;
        totalPages?: number;
      }>,
      {
        status?: PlantMatchStatus;
        band?: MatchBand;
        q?: string;
        categoryId?: number;
        page?: number;
        pageSize?: number;
      } | void
    >({
      query: (params) => ({
        url: "admin/plant-matches",
        method: "GET",
        headers: getAdminAuthHeader(),
        params: cleanParams(params || undefined),
      }),
      providesTags: ["PlantMatches"],
    }),

    getPlantMatchDetail: builder.query<
      AdminEnvelope<PlantMatchDetailResponse>,
      number
    >({
      query: (productId) => ({
        url: `admin/plant-matches/${productId}`,
        method: "GET",
        headers: getAdminAuthHeader(),
      }),
      providesTags: (_res, _err, productId) => [
        "PlantMatches",
        { type: "PlantMatches", id: productId },
      ],
    }),

    getPlantMatchAudits: builder.query<
      AdminEnvelope<PlantMatchAudit[]>,
      number
    >({
      query: (productId) => ({
        url: `admin/plant-matches/${productId}/audits`,
        method: "GET",
        headers: getAdminAuthHeader(),
      }),
      providesTags: (_res, _err, productId) => [
        "PlantMatches",
        { type: "PlantMatches", id: productId },
      ],
    }),

    approvePlantMatch: builder.mutation<
      AdminEnvelope<{
        match?: PlantProductMatchItem;
        matchId?: number;
        status?: string;
        propagatedCount: number;
      }>,
      { matchId: number; propagateToSiblings?: boolean; note?: string }
    >({
      query: ({ matchId, propagateToSiblings, note }) => ({
        url: `admin/plant-matches/${matchId}/approve`,
        method: "POST",
        headers: getAdminAuthHeader(),
        body: { propagateToSiblings, note },
      }),
      invalidatesTags: ["PlantMatches", "ChatbotCoverage"],
    }),

    bulkApprovePlantMatches: builder.mutation<
      AdminEnvelope<{
        approvedCount: number;
        skippedCount: number;
        minConfidenceUsed?: number;
      }>,
      { ids: number[]; minConfidence?: number; note?: string }
    >({
      query: ({ ids, minConfidence = 0.9, note }) => ({
        url: "admin/plant-matches/bulk-approve",
        method: "POST",
        headers: getAdminAuthHeader(),
        body: { ids, minConfidence, note },
      }),
      invalidatesTags: ["PlantMatches", "ChatbotCoverage"],
    }),

    rejectPlantProduct: builder.mutation<
      AdminEnvelope<unknown>,
      { productId: number; note?: string }
    >({
      query: ({ productId, note }) => ({
        url: `admin/plant-matches/${productId}/reject`,
        method: "POST",
        headers: getAdminAuthHeader(),
        body: { note },
      }),
      invalidatesTags: ["PlantMatches", "ChatbotCoverage"],
    }),

    needsInfoPlantProduct: builder.mutation<
      AdminEnvelope<unknown>,
      { productId: number; note: string }
    >({
      query: ({ productId, note }) => ({
        url: `admin/plant-matches/${productId}/needs-info`,
        method: "POST",
        headers: getAdminAuthHeader(),
        body: { note },
      }),
      invalidatesTags: ["PlantMatches", "ChatbotCoverage"],
    }),

    revokePlantMatch: builder.mutation<
      AdminEnvelope<unknown>,
      { matchId: number; note?: string }
    >({
      query: ({ matchId, note }) => ({
        url: `admin/plant-matches/${matchId}/revoke`,
        method: "POST",
        headers: getAdminAuthHeader(),
        body: { note },
      }),
      invalidatesTags: ["PlantMatches", "ChatbotCoverage"],
    }),

    // ------------------------------------------------------------------------
    // Admin Chatbot Config, Coverage, Metrics, Handoffs & Purge
    // ------------------------------------------------------------------------
    getChatbotCoverage: builder.query<AdminEnvelope<CoverageReport>, void>({
      query: () => ({
        url: "admin/chatbot/coverage",
        method: "GET",
        headers: getAdminAuthHeader(),
      }),
      providesTags: ["ChatbotCoverage"],
    }),

    getChatbotMetrics: builder.query<AdminEnvelope<ChatbotMetrics>, void>({
      query: () => ({
        url: "admin/chatbot/metrics",
        method: "GET",
        headers: getAdminAuthHeader(),
      }),
      providesTags: ["ChatbotMetrics"],
    }),

    getChatbotHandoffs: builder.query<
      AdminEnvelope<{
        items: AdminHandoffItem[];
        total: number;
        page: number;
        pageSize: number;
        totalPages: number;
      }>,
      { page?: number; pageSize?: number; status?: string } | void
    >({
      query: (params) => ({
        url: "admin/chatbot/handoffs",
        method: "GET",
        headers: getAdminAuthHeader(),
        params: cleanParams(params || undefined),
      }),
      providesTags: ["ChatbotHandoffs"],
    }),

    getChatbotConfig: builder.query<AdminEnvelope<AdminChatbotConfig>, void>({
      query: () => ({
        url: "admin/chatbot/config",
        method: "GET",
        headers: getAdminAuthHeader(),
      }),
      providesTags: ["ChatbotConfig"],
    }),

    updateChatbotConfig: builder.mutation<
      AdminEnvelope<AdminChatbotConfig>,
      UpdateAdminChatbotConfigRequest
    >({
      query: (updates) => ({
        url: "admin/chatbot/config",
        method: "PUT",
        headers: getAdminAuthHeader(),
        body: pickEditableChatbotConfigFields(updates),
      }),
      invalidatesTags: ["ChatbotConfig", "ChatbotMetrics"],
    }),

    purgeNetpsData: builder.mutation<
      AdminEnvelope<PurgeStatusResponse | { jobId: number }>,
      { reason: string; confirm?: string; async?: boolean }
    >({
      query: ({ reason, confirm = "PURGE-NETPS", async: runAsync = false }) => ({
        url: "admin/chatbot/netps/purge",
        method: "POST",
        headers: getAdminAuthHeader(),
        params: cleanParams({ async: runAsync ? "true" : undefined }),
        body: { confirm, reason },
      }),
      invalidatesTags: [
        "NetpsPurge",
        "NetpsImports",
        "PlantMatches",
        "ChatbotCoverage",
        "ChatbotConfig",
        "ChatbotHandoffs",
        "ChatbotMetrics",
      ],
    }),

    getNetpsPurgeStatus: builder.query<
      AdminEnvelope<PurgeStatusResponse>,
      number | void
    >({
      query: (purgeLogId) => ({
        url: "admin/chatbot/netps/purge-status",
        method: "GET",
        headers: getAdminAuthHeader(),
        params: cleanParams({ id: purgeLogId || undefined }),
      }),
      providesTags: ["NetpsPurge"],
    }),
  }),
});

export const {
  useUploadNetpsCsvMutation,
  useListNetpsImportsQuery,
  useGetNetpsImportRunQuery,
  useLazyGetNetpsImportRunQuery,
  useTriggerNetpsMatchRunMutation,
  useListPlantMatchesQuery,
  useGetPlantMatchDetailQuery,
  useGetPlantMatchAuditsQuery,
  useApprovePlantMatchMutation,
  useBulkApprovePlantMatchesMutation,
  useRejectPlantProductMutation,
  useNeedsInfoPlantProductMutation,
  useRevokePlantMatchMutation,
  useGetChatbotCoverageQuery,
  useGetChatbotMetricsQuery,
  useGetChatbotHandoffsQuery,
  useGetChatbotConfigQuery,
  useUpdateChatbotConfigMutation,
  usePurgeNetpsDataMutation,
  useGetNetpsPurgeStatusQuery,
} = chatbotAdminRtkApi;
