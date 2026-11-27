# Glen Echo Nurseries AI Chatbot — Architecture, Operations & API Reference

**System:** Glen Echo Nurseries AI Chatbot Backend  
**Document Type:** Technical Architecture, Domain Engineering, and Complete API Specification  
**Revision:** v8 Production Implementation (incorporating Errata E1–E17)  
**Date:** November 2026  
**Audience:** Backend Engineers, Frontend Engineers, DevOps, System Administrators, Nursery Reviewers  

---

## Table of Contents

1. [Executive Summary & Purpose](#1-executive-summary--purpose)
2. [Core Architectural Principles](#2-core-architectural-principles)
   - [2.1 Deterministic Domain vs. LLM Persona Separation](#21-deterministic-domain-vs-llm-persona-separation)
   - [2.2 NetPS IP Compliance & Guardrails](#22-netps-ip-compliance--guardrails)
   - [2.3 High-Level Architecture Diagram](#23-high-level-architecture-diagram)
3. [End-to-End System Mechanics & Workflows](#3-end-to-end-system-mechanics--workflows)
   - [3.1 NetPS Data Ingestion Pipeline (Pass 1–6)](#31-netps-data-ingestion-pipeline-pass-16)
   - [3.2 Catalog-to-Plant Matching Engine](#32-catalog-to-plant-matching-engine)
   - [3.3 Staff Review Workflow & Human Protection](#33-staff-review-workflow--human-protection)
   - [3.4 Deterministic Domain Engines](#34-deterministic-domain-engines)
   - [3.5 LLM Orchestration & LangGraph State Machine](#35-llm-orchestration--langgraph-state-machine)
   - [3.6 Token & Spend Guard Engine](#36-token--spend-guard-engine)
   - [3.7 Clock-Safe Lease Fencing & Idempotency Recovery](#37-clock-safe-lease-fencing--idempotency-recovery)
   - [3.8 Single-Plant Vision & Reversible Photo Quota](#38-single-plant-vision--reversible-photo-quota)
   - [3.9 Purge Generation Fencing & Retention Cleaner](#39-purge-generation-fencing--retention-cleaner)
4. [Complete API Endpoint Specification](#4-complete-api-endpoint-specification)
   - [4.1 Public Chatbot Endpoints](#41-public-chatbot-endpoints)
     - [`GET /api/v1/chatbot/status`](#get-apiv1chatbotstatus)
     - [`POST /api/v1/chatbot/sessions`](#post-apiv1chatbotsessions)
     - [`GET /api/v1/chatbot/sessions/:id`](#get-apiv1chatbotsessionsid)
     - [`POST /api/v1/chatbot/sessions/:id/messages`](#post-apiv1chatbotsessionsidmessages)
     - [`POST /api/v1/chatbot/sessions/:id/photo`](#post-apiv1chatbotsessionsidphoto)
     - [`POST /api/v1/chatbot/sessions/:id/handoff`](#post-apiv1chatbotsessionsidhandoff)
   - [4.2 Admin Chatbot Configuration & Metrics Endpoints](#42-admin-chatbot-configuration--metrics-endpoints)
     - [`GET /api/v1/admin/chatbot/config`](#get-apiv1adminchatbotconfig)
     - [`PUT /api/v1/admin/chatbot/config`](#put-apiv1adminchatbotconfig)
     - [`GET /api/v1/admin/chatbot/metrics`](#get-apiv1adminchatbotmetrics)
     - [`GET /api/v1/admin/chatbot/handoffs`](#get-apiv1adminchatbothandoffs)
     - [`GET /api/v1/admin/chatbot/coverage`](#get-apiv1adminchatbotcoverage)
     - [`POST /api/v1/admin/chatbot/netps/purge`](#post-apiv1adminchatbotnetpspurge)
     - [`GET /api/v1/admin/chatbot/netps/purge-status`](#get-apiv1adminchatbotnetpspurge-status)
   - [4.3 Admin NetPS Importer & Matching Endpoints](#43-admin-netps-importer--matching-endpoints)
     - [`POST /api/v1/admin/netps/imports`](#post-apiv1adminnetpsimports)
     - [`GET /api/v1/admin/netps/imports`](#get-apiv1adminnetpsimports)
     - [`GET /api/v1/admin/netps/imports/:id`](#get-apiv1adminnetpsimportsid)
     - [`POST /api/v1/admin/netps/match-runs`](#post-apiv1adminnetpsmatch-runs)
     - [`GET /api/v1/admin/plant-matches`](#get-apiv1adminplant-matches)
     - [`GET /api/v1/admin/plant-matches/:productId`](#get-apiv1adminplant-matchesproductid)
     - [`GET /api/v1/admin/plant-matches/:productId/audits`](#get-apiv1adminplant-matchesproductidaudits)
     - [`POST /api/v1/admin/plant-matches/:id/approve`](#post-apiv1adminplant-matchesidapprove)
     - [`POST /api/v1/admin/plant-matches/:id/revoke`](#post-apiv1adminplant-matchesidrevoke)
     - [`POST /api/v1/admin/plant-matches/:productId/reject`](#post-apiv1adminplant-matchesproductidreject)
     - [`POST /api/v1/admin/plant-matches/:productId/needs-info`](#post-apiv1adminplant-matchesproductidneeds-info)
     - [`POST /api/v1/admin/plant-matches/bulk-approve`](#post-apiv1adminplant-matchesbulk-approve)
5. [End-to-End Dialogues, Questions & Payloads](#5-end-to-end-dialogues-questions--payloads)
   - [Scenario 1: Initial Recommendation Turn (Shady, Dry Toronto Bed)](#scenario-1-initial-recommendation-turn-shady-dry-toronto-bed)
   - [Scenario 2: Conversational Quantity Calculation & Bed Planning](#scenario-2-conversational-quantity-calculation--bed-planning)
   - [Scenario 3: Missing Units Enforcement](#scenario-3-missing-units-enforcement)
   - [Scenario 4: Pet & Kid Safety Guardrail](#scenario-4-pet--kid-safety-guardrail)
   - [Scenario 5: Stale Inventory Mode Suppression](#scenario-5-stale-inventory-mode-suppression)
   - [Scenario 6: High-Confidence Photo Upload Identification](#scenario-6-high-confidence-photo-upload-identification)
   - [Scenario 7: Low-Confidence Photo Upload (< 0.80 Cutoff)](#scenario-7-low-confidence-photo-upload--080-cutoff)
   - [Scenario 8: No Suitable Match & Staff Handoff Escalation](#scenario-8-no-suitable-match--staff-handoff-escalation)
   - [Scenario 9: Conversational Size Variant Selection](#scenario-9-conversational-size-variant-selection)
   - [Scenario 10: Scope Boundary & Shipping/Medical Refusal](#scenario-10-scope-boundary--shippingmedical-refusal)

---

## 1. Executive Summary & Purpose

The **Glen Echo Nurseries AI Chatbot** is a production-grade retail shopping assistant designed to guide customers through plant selection, bed planning, and plant identification within Glen Echo Nurseries' live inventory. 

Unlike generic generative AI chatbots, this system is an **inventory-grounded e-commerce assistant**. It directly couples Glen Echo's live Lightspeed Retail (R-Series) POS inventory catalog with botanical metadata from the **NetPS Plant Finder Plus** database (218+ typed attributes).

### Core Goals:
1. **Accurate Plant Discovery:** Recommend suitable, active, in-stock plants matching customer hardiness zones, sunlight, moisture, soil conditions, and landscape goals.
2. **Bed & Space Calculation:** Deterministically calculate mature planting densities (square footprint) and row layouts without model hallucination.
3. **Multi-Size Variant Aggregation:** Present Lightspeed matrix size siblings (e.g. #2 container, #5 container, #10 container) on a single unified product card.
4. **Single-Plant Photo Identification:** Allow customers to upload photos of plants for visual identification and catalog cross-referencing.
5. **Staff Escalation:** Seamlessly hand off complex care, landscaping, or unavailable plant inquiries to Glen Echo garden centre specialists (`gardencentre@glenecho.com`).

---

## 2. Core Architectural Principles

### 2.1 Deterministic Domain vs. LLM Persona Separation
The chatbot adheres strictly to the **Code-First Rule**:
> **Keep the LLM out of anything deterministic.**
> Filtering, ranking, pricing, stock validation, variant grouping, mature footprint spacing, and cart calculations are computed in pure TypeScript/SQL code. The LLM only extracts customer intent and authors plain-language explanations using server-generated placeholders (`[[P1]]`, `[[P2]]`, `[[P3]]`).

```
[ Customer Input ] ──► [ Intent Extraction (LLM) ]
                               │
                               ▼
        ┌────────────────────────────────────────────────────────┐
        │  Deterministic Domain Engines (TypeScript & Postgres)  │
        │  ├─ ZoneResolver (FSA, ZIP, City, Stated)             │
        │  ├─ PlantSearchService (Filters, Scoring, Variants)   │
        │  ├─ QuantityCalculator (Square Footprint Math)        │
        │  ├─ LayoutBuilder (30/40/30 Row Allocation)           │
        │  └─ CartLinkBuilder (qoh validation & deep links)     │
        └────────────────────────────────────────────────────────┘
                               │
                               ▼
[ Guardrail Validation ] ──► [ Server-Built Cards + Response Payload ]
```

### 2.2 NetPS IP Compliance & Guardrails
The integration is bound by the signed NetPS Plant Finder Plus License Agreement:
- **Rule R1 (Retrieval Only):** No fine-tuning, embeddings, or vector database storage of NetPS content.
- **Rule R2 (Structured Provenance):** Every turn, message, and handoff tracks `{ netpsDerived: boolean, sourcePlantRecordIds: number[] }`.
- **Rule R3 (Hard Purge & Kill Switch):** Immediate, permanent database wipe (`paranoid: false`), message content redaction to `[removed]`, and session context reset (`context = '{}'`).
- **Rule R4 (Mandatory Attribution):** NetPS photo cards include `attribution: { text: "Photo Courtesy of NetPS Plant Finder", href: "https://www.netpsplantfinder.com" }`.
- **Rule R5 (Hotlinking Only):** Photos are hotlinked directly from `https://*.qscaping.com`. Server-side scraping or downloading of NetPS photos is strictly prohibited.
- **Rule R11 (Two Legal Gates):**
  - `CHATBOT_PRODUCTION_LEGAL_CLEARED` (default `false`): Gates public production availability.
  - `NETPS_LLM_PROCESSING_CLEARED` (default `false`): Prevents NetPS botanical data from being sent to external LLMs; uses deterministic server-side templates instead.
- **Rule R13 (Mandatory Disclaimer):** Every response offering recommendations, layout, or identification includes:
  > *"Recommendations are AI-generated guidance based on our plant data. Please confirm planting details with our garden centre team."*

### 2.3 High-Level Architecture Diagram

```mermaid
flowchart TD
    subgraph ClientLayer ["Client Layer"]
        Browser["Customer Browser / Chat Widget"]
        AdminUI["Admin Portal (Staff Reviewers)"]
    end

    subgraph ReverseProxy ["Reverse Proxy & Network Security"]
        Nginx["Nginx Reverse Proxy\n(127.0.0.1 Binding, Rate Limits, 500M Max Body)"]
    end

    subgraph AppLayer ["Express Application (PM2 Cluster)"]
        AuthMid["Chatbot Auth (X-Chatbot-Token) / Admin RBAC"]
        RateMid["PostgreSQL Rate Limiter (Fail-Closed 503)"]
        
        subgraph Controllers ["Controllers"]
            ChatCtrl["ChatbotController"]
            NetpsCtrl["AdminNetpsController"]
            MatchCtrl["AdminPlantMatchController"]
            AdminCtrl["AdminChatbotController"]
        end

        subgraph CoreServices ["Core Engines"]
            Engine["ChatEngineService & LangGraph Orchestrator"]
            Guard["LlmCallGuard & SpendGuard (min(env,db))"]
            Vision["PlantVisionService & ImageProcessor (Sharp 40MP)"]
            Domain["Domain Engines (Zone, Search, Quantity, Layout, Cart)"]
            Importer["NetpsImporter (Chunked Staging & DB-side Upsert)"]
            Purge["NetpsPurgeService & RetentionCleaner"]
        end
    end

    subgraph StorageLayer ["PostgreSQL 16 Database"]
        ConfigTab[("chatbot_config (purge_generation)")]
        SessionsTab[("chatbot_sessions & clock_timestamp() leases")]
        MessagesTab[("chatbot_messages (provenance & tool_calls)")]
        IdempotencyTab[("chatbot_idempotency_keys (canonical JSON)")]
        LedgerTab[("chatbot_usage_ledger & reservations")]
        PlantsTab[("netps_plants & netps_plants_staging")]
        MatchesTab[("plant_product_matches (unique approved)")]
        JobsTab[("lightspeed_sync_jobs (Queue)")]
    end

    Browser --> Nginx
    AdminUI --> Nginx
    Nginx --> AuthMid --> RateMid
    RateMid --> ChatCtrl & NetpsCtrl & MatchCtrl & AdminCtrl
    ChatCtrl --> Engine --> Guard --> Domain
    ChatCtrl --> Vision
    NetpsCtrl --> Importer & Purge
    MatchCtrl --> Domain
    
    CoreServices --> StorageLayer
```

---

## 3. End-to-End System Mechanics & Workflows

### 3.1 NetPS Data Ingestion Pipeline (Pass 1–6)
Admins upload full or differential NetPS CSV exports (up to 500 MB) via `POST /api/v1/admin/netps/imports`:
1. **Pass 1 — Validation & Safety Check:** Validates headers, row counts, duplicate IDs, and verifies that `Hardiness_Zone_System` matches `NETPS_ZONE_SYSTEM`. If a full import contains 0 rows, it is aborted immediately with `EMPTY_FULL_IMPORT_REJECTED` to prevent catalog wiping.
2. **Pass 2 — Memory-Safe Staging:** Streams CSV records in 500-row chunks into `netps_plants_staging` (an `UNLOGGED` transient table).
3. **Pass 3 — Verification:** Asserts that staged row counts match validated row counts in SQL.
4. **Pass 4 — Single-Transaction Activation:** Inside a single SQL transaction taking advisory lock `SELECT pg_advisory_xact_lock(hashtext('netps_activation'))`:
   - Upserts from `netps_plants_staging` to `netps_plants` dynamically deriving all 218 typed column names from the Sequelize model (Errata E1).
   - If `mode === 'full'`, executes retirement via `UPDATE netps_plants SET retired = true WHERE last_seen_import_run_id IS DISTINCT FROM :runId AND source = 'netps'`.
   - Idempotently enqueues `NETPS_MATCH_RUN` into `lightspeed_sync_jobs` (Errata E3).
5. **Pass 5 — Truncation:** Truncates staging rows for the completed import run.
6. **Pass 6 — Cleanup:** Safely unlinks the temporary uploaded CSV file in a `finally` block.

### 3.2 Catalog-to-Plant Matching Engine
Connects Glen Echo Lightspeed products with NetPS botanical records:
- **`ProductNormalizer`:** Strips vendor codes (`- AVK`, `- CONNON`), container tokens (`#1`, `#5`, `15G`, `4IN POT`), caliper tags (`60mm CAL`), and height descriptors (`5-6ft B&B`). Isolates cultivars (`'Armstrong'`, `Autumn Fantasy`) and establishes botanical genus precedence.
- **`CandidateFinder`:** `PgTrgmCandidateFinder` executes GIN trigram search against `search_name` with a +0.30 genus anchor boost; falls back to `InMemoryCandidateFinder` using `string-similarity` when database C-extensions are restricted.
- **`MatchScorer`:** Computes match scores using exact weight re-normalization (§6.9):
  - Both names present: $0.45 \times \text{sim}(\text{botanic}) + 0.35 \times \text{sim}(\text{common}) + 0.20 \times \text{cultivarScore}$
  - Botanic missing: $0.75 \times \text{sim}(\text{common}) + 0.25 \times \text{cultivarScore}$
  - Common missing: $0.75 \times \text{sim}(\text{botanic}) + 0.25 \times \text{cultivarScore}$
  - Bands: High ($\ge 0.85$), Medium ($0.60$–$0.85$), Discard ($< 0.60$).
- **Human Decision Protection:** Automatic match reruns **never** overwrite or delete human staff review decisions (`approved`, `rejected`, `needs_info`).

### 3.3 Staff Review Workflow & Human Protection
- Staff review matches through the Admin API.
- Approving a candidate transactionally revokes any previous approved match for that product, preventing `unique_product_approved` constraint violations.
- When `propagateToSiblings: true` is selected, approved matches cascade automatically to matrix siblings with identical descriptions.
- Server-side bulk approval enforces a strict minimum confidence threshold of $\ge 0.90$.

### 3.4 Deterministic Domain Engines
- **`ZoneResolver` (Errata E4):**
  - Customer stated with subzone ("5b") $\to$ `customer_stated`.
  - Stated without subzone ("5") $\to$ defaults to colder `5a` with notification.
  - Canadian FSA (`^[A-Za-z]\d[A-Za-z]`) & US ZIP (`^\d{5}$`) queries `zone_lookup WHERE verified = true`, resolving the column matching active `NETPS_ZONE_SYSTEM` (`canada` $\to$ `zone_ca`, `usa` $\to$ `zone_usa`).
  - Composite city lookup matches unambiguous verified cities; prompts for postal code if ambiguous.
  - Fallback: Defaults to `default_zone` (`5b`) as an unverified estimate.
- **`InventoryFreshness` (Errata E6):**
  - Queries `lightspeed_sync_states WHERE entity_type = 'product'`.
  - **Fresh Mode ($\le 10$ min):** In-stock ranking bonus active, primary variant selects highest `qoh`, nested variants expose `qoh`, quantities capped at inventory.
  - **Stale Mode ($> 10$ min or error):** Complete count suppression. Primary variant selects lowest price (ignoring `qoh`), suggested quantity is uncapped by inventory, nested variants have `qoh = null`, and cards display `"Availability confirmed at checkout"`.
- **`UnitParser`:** Converts `ft`, `in`, `m`, `cm`, `sq ft`, `sq m` to square feet. Missing or ambiguous units ("10 by 4") throw `MISSING_UNITS` requiring the assistant to ask for clarification.
- **`QuantityCalculator`:** Square footprint formula: $\text{footprintSqFt} = (\text{matureWidthIn} / 12)^2$; $\text{quantity} = \lfloor \text{areaSqFt} / \text{footprintSqFt} \rfloor$.
- **`LayoutBuilder`:** Deterministic row allocations: Back 30%, Middle 40%, Front 30% (renormalized if rows are empty).
- **`PlantSearchService`:** Enforces hard suitability filters, negative characteristic penalties, matrix size variant grouping, and native plant quotas (`native_min = 1`, `native_target = 2`).

### 3.5 LLM Orchestration & LangGraph State Machine
Orchestrated using a state machine (`agent` $\to$ `tools` $\to$ `validate`):
- Model: OpenAI `gpt-4o-mini` (temperature 0.2, `modelKwargs: { store: false }`).
- Recursion limit: 12 super-steps; request deadline: 45,000 ms.
- 6 Deterministic Tools: `update_context`, `search_plants` (prices/stock strictly excluded from model), `calculate_quantity`, `build_layout`, `build_cart` (resolves items strictly from `context.refs`), and `escalate_to_staff`.
- `ChatGuardrails`: Validates that all `[[Pn]]` placeholders exist, detects price/stock hallucinations, executes 1 corrective retry turn, and falls back to a deterministic template if validation fails again.

### 3.6 Token & Spend Guard Engine
- **Single Budget Authority Rule:** Active daily monetary cap is $\min(\text{ENV}, \text{DB})$.
- **Atomic Single-Statement SQL Reservation:** Executes conditional PostgreSQL upsert on `chatbot_usage_ledger` where `tokens_used + tokens_reserved + :estTokens <= :tokenLimit`. Saturation throws `SpendBudgetExceededError` (returns fallback redirect to staff).
- **Reservation Lifecycle:** `active` $\to$ `dispatched` $\to$ `reconciled` / `released` / `unknown`. Timeouts are conservatively billed to prevent quota gaming.

### 3.7 Clock-Safe Lease Fencing & Idempotency Recovery
- **Session Auth:** Client passes `X-Chatbot-Token`, validated against SHA-256 `token_hash` in PostgreSQL.
- **Lease Fencing via `clock_timestamp()`:** Turn persistence verifies within the SQL transaction that `processing_request_id = :requestId AND processing_until > clock_timestamp()`. Stale turns rolled back safely.
- **Ownership-Safe Lease Release:** Conditional release clears lease only if `processing_request_id = :requestId`.
- **Idempotency Lifecycle:** Uses canonical JSON hashing (`canonical-json.ts`). Matching key + matching hash returns cached replay; matching key + different hash returns `409 Conflict`; concurrent request returns `409 Conflict`.
- **Rate Limiting:** PostgreSQL store enforces 20 req/min, 300 req/day, and 20 sessions/hr; fails closed with HTTP 503.

### 3.8 Single-Plant Vision & Reversible Photo Quota
- **Image Pipeline:** Magic bytes check (JPEG, PNG, WebP only), Sharp EXIF stripping, and 40-megapixel decompression bomb limit.
- **Reversible Photo Quota:** Atomic PostgreSQL increment (`photo_count + 1 WHERE photo_count < 5`). Validation or processing failure immediately executes rollback (`photo_count - 1`). Only accepted photos consume quota; the 6th upload returns `429 Too Many Requests`.
- **Prompt Isolation:** Customer photo is sent alone with prompt text; **zero NetPS catalog data is sent to the vision model**.
- **0.80 Heuristic Gate:** Confidence $\ge 0.80$ + catalog match returns cards with cautious wording ("This looks like..."). Low confidence asks for a clearer photo without returning cards.

### 3.9 Purge Generation Fencing & Retention Cleaner
- **Purge Generation Fence:** Purge increments `chatbot_config.purge_generation` and unsets `netps_data_enabled`. In-flight chat requests detect the generation change and abort persistence with `409 Conflict`.
- **14-Step Deletion Order:** Deletes audit logs, matches, staging, plants, import runs, idempotency keys, clears session `context = '{}'`, redacts messages to `[removed]`, redacts handoff summaries while preserving customer contact info (Errata E7), unlinks files, verifies zero counts, and issues a SHA-256 cryptographic certificate.
- **`RetentionCleanerService`:** Sweeps abandoned imports (> 2h), abandoned pending keys (> 2m), expired keys (> 24h), expired sessions (> 30d), expired photos (> 24h), and stale reservations (> 2m).

---

## 4. Complete API Endpoint Specification

### 4.1 Public Chatbot Endpoints

#### `GET /api/v1/chatbot/status`
Checks whether the public chatbot service is available for customer interactions.

- **Headers:** None required.
- **Query Parameters:** None.
- **Response 200 OK:**
```json
{
  "available": true
}
```

---

#### `POST /api/v1/chatbot/sessions`
Creates a new anonymous chat session, initializes session memory, and returns an authentication token.

- **Headers:** `Content-Type: application/json`
- **Request Body:** `{}` (empty object)
- **Response 201 Created:**
```json
{
  "sessionId": "b47e58a2-2bf1-432d-944a-d68a9b231140",
  "sessionToken": "4e1f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f",
  "expiresAt": "2026-12-01T18:30:00.000Z",
  "greeting": "Hello! I am Glen Echo's plant shopping assistant. Are you looking for plants for a specific garden bed or container?",
  "disclaimer": "Recommendations are AI-generated guidance based on our plant data. Please confirm planting details with our garden centre team."
}
```
- **Error Codes:**
  - `429 Too Many Requests`: Too many sessions created from this IP (limit 20/hr).
  - `503 Service Unavailable`: Rate limiter database unavailable (fail closed).

---

#### `GET /api/v1/chatbot/sessions/:id`
Retrieves the message history of an existing session.

- **Headers:**
  - `X-Chatbot-Token: <sessionToken>` (Required)
- **URL Parameters:**
  - `id`: Session UUID string.
- **Response 200 OK:**
```json
{
  "messages": [
    {
      "id": 101,
      "role": "user",
      "content": "I need 3 native shrubs for part shade in Toronto.",
      "createdAt": "2026-11-24T18:32:00.000Z"
    },
    {
      "id": 102,
      "role": "assistant",
      "content": "For part shade in Toronto (Zone 5b), here are 3 great native choices...",
      "payload": {
        "cards": [ /* array of ProductCard objects */ ],
        "layout": null,
        "cart": null
      },
      "createdAt": "2026-11-24T18:32:03.000Z"
    }
  ]
}
```
- **Error Codes:**
  - `401 Unauthorized`: Missing or invalid `X-Chatbot-Token`.
  - `404 Not Found`: Session does not exist.

---

#### `POST /api/v1/chatbot/sessions/:id/messages`
Submits a user message to the chatbot. Executes LangGraph turn, tool calls, lease fencing, and guardrail validation.

- **Headers:**
  - `X-Chatbot-Token: <sessionToken>` (Required)
  - `Idempotency-Key: <unique-uuid-or-client-key>` (Optional but recommended)
  - `Content-Type: application/json`
- **URL Parameters:**
  - `id`: Session UUID string.
- **Request Body:**
```json
{
  "message": "I have an 8 by 5 foot dry bed in part shade. Postal code is M4B. What should I plant?"
}
```
- **Response 200 OK (`ChatReply`):**
```json
{
  "message": {
    "id": 103,
    "text": "For your 8 ft by 5 ft partly shaded dry garden in Toronto (Zone 5b), here are 3 hardy choices from our catalog, including native options:\n\n1. [[P1]] — A versatile native shrub with year-round interest.\n2. [[P2]] — Excellent drought-tolerant choice for dry shade.\n3. [[P3]] — Beautiful native flowering perennial that thrives in partial sun.",
    "cards": [
      {
        "ref": "P1",
        "productId": 2041,
        "sku": "SHRUB-DIERV-001",
        "name": "Kodiak Orange Diervilla",
        "botanicName": "Diervilla x 'Kodiak Orange'",
        "cultivar": "Kodiak Orange",
        "currency": "CAD",
        "price": 39.99,
        "url": "/products/kodiak-orange-diervilla",
        "stockNote": "In stock",
        "stockFreshness": "fresh",
        "image": {
          "url": "https://plants.qscaping.com/Photos/Large/diervilla_kodiak_orange.jpg",
          "credit": "NetPS Plant Finder",
          "creditLink": "https://www.netpsplantfinder.com"
        },
        "badges": ["Native to North America"],
        "isNative": true,
        "nativeOriginLabel": "Native to North America",
        "attributes": {
          "sun": "Part Sun to Shade",
          "moisture": "Dry to Average",
          "zone": "4a",
          "height": "3 ft to 4 ft",
          "spread": "3 ft to 4 ft"
        },
        "spreadIn": 42,
        "spacingIn": 36,
        "heightIn": 42,
        "selectedVariant": {
          "variantKey": "V1",
          "productId": 2041,
          "size": "#2 Container",
          "price": 39.99
        },
        "availableVariants": [
          {
            "variantKey": "V1",
            "productId": 2041,
            "sku": "SHRUB-DIERV-001",
            "size": "#2 Container",
            "price": 39.99,
            "qoh": 8
          },
          {
            "variantKey": "V2",
            "productId": 2042,
            "sku": "SHRUB-DIERV-002",
            "size": "#5 Container",
            "price": 69.99,
            "qoh": 3
          }
        ],
        "quantity": {
          "suggested": 2,
          "footprintSqFt": 12.25,
          "note": "Based on 3.5 ft mature width"
        },
        "cautions": []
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
    "sun": "part_shade",
    "moisture": "dry",
    "areaSqFt": 40
  },
  "suggestedReplies": [
    "How many of each should I plant?",
    "Plan a layout for this bed",
    "Add these to my cart"
  ]
}
```
- **Error Codes:**
  - `400 Bad Request`: Message missing or exceeds 1,000 characters; or session reached 60-message cap.
  - `401 Unauthorized`: Invalid or missing `X-Chatbot-Token`.
  - `409 Conflict`: Turn lease acquisition collision, concurrent idempotency key execution, or mismatched body for completed idempotency key.
  - `429 Too Many Requests`: Rate limit reached (20 req/min or 300 req/day per IP).

---

#### `POST /api/v1/chatbot/sessions/:id/photo`
Uploads a single plant photo for visual identification and catalog verification.

- **Headers:**
  - `X-Chatbot-Token: <sessionToken>` (Required)
  - `Content-Type: multipart/form-data`
- **URL Parameters:**
  - `id`: Session UUID string.
- **Form Data:**
  - `image`: Binary file (JPEG, PNG, or WebP; maximum 20MB payload).
- **Response 200 OK (`ChatReply`):**
```json
{
  "message": {
    "id": 104,
    "text": "This looks like a Coneflower (Echinacea purpurea). We have matching plants in stock in our perennials section!",
    "cards": [
      {
        "ref": "P1",
        "productId": 3105,
        "sku": "PER-ECH-001",
        "name": "Magnus Purple Coneflower",
        "botanicName": "Echinacea purpurea 'Magnus'",
        "cultivar": "Magnus",
        "currency": "CAD",
        "price": 16.99,
        "url": "/products/magnus-coneflower",
        "stockNote": "In stock",
        "stockFreshness": "fresh",
        "image": {
          "url": "https://plants.qscaping.com/Photos/Large/echinacea_magnus.jpg",
          "credit": "NetPS Plant Finder",
          "creditLink": "https://www.netpsplantfinder.com"
        },
        "badges": ["Native to North America", "Attracts Pollinators"],
        "attributes": {
          "sun": "Full Sun",
          "moisture": "Dry to Average",
          "zone": "3a",
          "height": "36 in",
          "spread": "24 in"
        },
        "selectedVariant": {
          "variantKey": "V1",
          "productId": 3105,
          "size": "#1 Container",
          "price": 16.99
        },
        "availableVariants": [
          {
            "variantKey": "V1",
            "productId": 3105,
            "sku": "PER-ECH-001",
            "size": "#1 Container",
            "price": 16.99,
            "qoh": 14
          }
        ],
        "quantity": null,
        "cautions": []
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
  "context": {},
  "suggestedReplies": [
    "What growing conditions does it need?",
    "How many should I plant in my garden?"
  ]
}
```
- **Error Codes:**
  - `400 Bad Request`: Invalid image format (not JPEG/PNG/WebP) or decompression bomb exceeding 40 megapixels.
  - `429 Too Many Requests`: Session photo quota reached (5 accepted photos/session) or IP limit reached (10 uploads/hr).

---

#### `POST /api/v1/chatbot/sessions/:id/handoff`
Submits customer contact details to escalate the conversation to Glen Echo garden centre specialists.

- **Headers:**
  - `X-Chatbot-Token: <sessionToken>` (Required)
  - `Content-Type: application/json`
- **URL Parameters:**
  - `id`: Session UUID string.
- **Request Body:**
```json
{
  "name": "Jane Smith",
  "email": "jane.smith@example.com",
  "phone": "519-555-0199",
  "message": "I'm looking for a large shade tree suitable for clay soil near a foundation."
}
```
- **Response 200 OK:**
```json
{
  "status": "queued",
  "handoffId": 42,
  "email": "gardencentre@glenecho.com",
  "message": "Your inquiry has been forwarded to our nursery specialists. We will follow up with you at jane.smith@example.com."
}
```
- **Error Codes:**
  - `400 Bad Request`: Missing mandatory fields (`name`, `email`, or `message`).
  - `401 Unauthorized`: Invalid or missing session token.

---

### 4.2 Admin Chatbot Configuration & Metrics Endpoints
*(All administrative endpoints require JWT `Authorization: Bearer <ADMIN_TOKEN>` and `plant_reviewer` or `Admin` privileges)*.

#### `GET /api/v1/admin/chatbot/config`
Retrieves the operational configuration row (`id = 1`).

- **Response 200 OK:**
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
    "vision_confidence_threshold": 0.80,
    "escalation_email": "gardencentre@glenecho.com",
    "retention_days": 30,
    "plant_category_ids": [10, 14, 22],
    "daily_cost_budget_cents": 5000,
    "updated_by": 1,
    "updated_at": "2026-11-24T12:00:00.000Z"
  }
}
```

---

#### `PUT /api/v1/admin/chatbot/config`
Updates operational parameters (e.g. kill switches, daily budget caps, thresholds).

- **Request Body:**
```json
{
  "enabled": true,
  "netps_data_enabled": true,
  "daily_cost_budget_cents": 6000,
  "recommendations_per_answer": 3,
  "escalation_email": "gardencentre@glenecho.com"
}
```
- **Response 200 OK:**
```json
{
  "success": true,
  "message": "Chatbot config updated successfully.",
  "data": { /* updated ChatbotConfig object */ }
}
```

---

#### `GET /api/v1/admin/chatbot/metrics`
Returns system observability metrics, including active sessions, message volume, tool calls, and daily token spend.

- **Response 200 OK:**
```json
{
  "success": true,
  "data": {
    "sessions": {
      "total": 312,
      "active": 45
    },
    "messages": {
      "total": 1420,
      "user": 710,
      "assistant": 710,
      "totalToolCalls": 1850
    },
    "handoffs": {
      "total": 28,
      "queued": 0,
      "sent": 28
    },
    "uploads": {
      "total": 64
    },
    "usage": {
      "date": "2026-11-24",
      "tokensUsed": 142850,
      "tokensReserved": 0,
      "costCentsUsed": 214,
      "costCentsReserved": 0,
      "visionCalls": 64,
      "tokenLimit": 1000000,
      "costBudgetCents": 5000
    }
  }
}
```

---

#### `GET /api/v1/admin/chatbot/handoffs`
Returns paginated customer escalation inquiries.

- **Query Parameters:**
  - `page`: Page number (default: 1).
  - `pageSize`: Records per page (default: 20, max: 100).
  - `status`: Filter by status (`queued`, `sent`, `failed`, `cancelled`).
- **Response 200 OK:**
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": 42,
        "sessionId": "b47e58a2-2bf1-432d-944a-d68a9b231140",
        "name": "Jane Smith",
        "email": "jane.smith@example.com",
        "phone": "519-555-0199",
        "message": "I'm looking for a large shade tree suitable for clay soil.",
        "summary": "Customer has Zone 5b garden with wet clay soil, looking for shade trees.",
        "netps_derived": true,
        "status": "sent",
        "sent_at": "2026-11-24T18:35:00.000Z",
        "created_at": "2026-11-24T18:34:55.000Z"
      }
    ],
    "total": 1,
    "page": 1,
    "pageSize": 20,
    "totalPages": 1
  }
}
```

---

#### `GET /api/v1/admin/chatbot/coverage`
Returns catalog match coverage statistics.

- **Response 200 OK:**
```json
{
  "success": true,
  "data": {
    "totalInScope": 450,
    "approved": 380,
    "pending": 45,
    "needsInfo": 10,
    "rejected": 5,
    "noMatch": 10,
    "coveragePercent": 84.44
  }
}
```

---

#### `POST /api/v1/admin/chatbot/netps/purge`
Executes an emergency or compliance NetPS data purge (Plan §2 R3, Phase 9).

- **Request Body:**
```json
{
  "confirm": "PURGE-NETPS",
  "reason": "Annual compliance cycle or NetPS licensing termination"
}
```
- **Response 200 OK:**
```json
{
  "success": true,
  "message": "NetPS data purged successfully.",
  "data": {
    "purgeLogId": 7,
    "status": "complete",
    "purgeGeneration": 2,
    "certificateHash": "a1b2c3d4e5f60718293a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e",
    "completedAt": "2026-11-24T19:00:00.000Z",
    "steps": {
      "delete_audit": "done",
      "delete_matches": "done",
      "delete_plants": "done",
      "redact_messages": "done",
      "clear_context": "done",
      "redact_handoffs": "done",
      "cancel_queue_jobs": "done",
      "purge_storage": "done",
      "verify_zero_counts": "done"
    }
  }
}
```
- **Error Codes:**
  - `400 Bad Request`: Confirmation keyword does not match `"PURGE-NETPS"`.
  - `409 Conflict`: Another purge is already in progress.

---

#### `GET /api/v1/admin/chatbot/netps/purge-status`
Returns the status and verification certificate of the latest purge operation.

- **Query Parameters:**
  - `id`: Purge log ID (optional; defaults to most recent).
- **Response 200 OK:**
```json
{
  "success": true,
  "data": {
    "id": 7,
    "requested_by": 1,
    "reason": "Annual compliance cycle",
    "purge_generation": 2,
    "status": "complete",
    "certificate_hash": "a1b2c3d4e5f60718293a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e",
    "started_at": "2026-11-24T18:59:55.000Z",
    "completed_at": "2026-11-24T19:00:00.000Z"
  }
}
```

---

### 4.3 Admin NetPS Importer & Matching Endpoints

#### `POST /api/v1/admin/netps/imports`
Uploads a NetPS CSV export (up to 500 MB) for multi-pass ingestion.

- **Headers:** `Content-Type: multipart/form-data`
- **Form Data:**
  - `file`: CSV file.
  - `mode`: `"full"` (retires missing records) or `"differential"` (updates existing records only). Default: `"full"`.
  - `zone_system`: Target hardiness zone system (`"canada"` or `"usa"`). Default: `"canada"`.
- **Query Parameters:**
  - `async`: `"true"` to process in background (returns 202); `"false"` to wait for completion (returns 200). Default: `"false"`.
- **Response 200 OK (Synchronous):**
```json
{
  "success": true,
  "message": "NetPS full import completed successfully.",
  "data": {
    "id": 14,
    "file_name": "NetPS_Full_Export_Nov2026.csv",
    "file_sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    "mode": "full",
    "status": "done",
    "phase": "finalizing",
    "rows_validated": 44728,
    "rows_staged": 44728,
    "rows_upserted": 44728,
    "started_at": "2026-11-24T18:00:00.000Z",
    "finished_at": "2026-11-24T18:04:30.000Z"
  }
}
```
- **Error Codes:**
  - `400 Bad Request`: `EMPTY_FULL_IMPORT_REJECTED` (0 rows in full export) or zone system mismatch.
  - `409 Conflict`: Another import run is currently running.
  - `413 Payload Too Large`: CSV exceeds 500 MB.

---

#### `GET /api/v1/admin/netps/imports`
Lists historical NetPS import runs with pagination and status filters.

- **Query Parameters:** `page`, `pageSize`, `status`, `mode`.
- **Response 200 OK:**
```json
{
  "success": true,
  "data": {
    "runs": [ /* array of NetpsImportRun records */ ],
    "total": 14,
    "page": 1,
    "pageSize": 20,
    "totalPages": 1
  }
}
```

---

#### `GET /api/v1/admin/netps/imports/:id`
Retrieves detailed metrics and phase status for an import run.

- **URL Parameters:** `id`: Import run integer ID.
- **Response 200 OK:**
```json
{
  "success": true,
  "data": {
    "id": 14,
    "mode": "full",
    "status": "done",
    "phase": "finalizing",
    "rows_validated": 44728,
    "rows_staged": 44728,
    "rows_upserted": 44728,
    "warnings": []
  }
}
```

---

#### `POST /api/v1/admin/netps/match-runs`
Triggers an automated batch product-to-plant matching run.

- **Request Body:**
```json
{
  "scope": "unmatched"
}
```
*(Scope can be `"unmatched"` to process only products without an approved match, or `"all"` to re-evaluate all candidates)*.
- **Query Parameters:** `async=true` (optional).
- **Response 200 OK:**
```json
{
  "success": true,
  "message": "NetPS match run completed successfully (scope: unmatched).",
  "data": {
    "processed": 120,
    "matched": 105,
    "noMatch": 15,
    "preservedDecisions": 380,
    "deletedObsoletePending": 12
  }
}
```

---

#### `GET /api/v1/admin/plant-matches`
Queries paginated plant matches with search and filtering.

- **Query Parameters:**
  - `status`: `pending`, `approved`, `rejected`, `needs_info`, `no_match`.
  - `band`: `high`, `medium`, `discard`.
  - `q`: Search string (product description or botanical name).
  - `categoryId`: Filter by Lightspeed category.
  - `page`, `pageSize`: Pagination parameters.
- **Response 200 OK:**
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": 101,
        "product_id": 2041,
        "netps_plant_record_id": 412,
        "confidence": "0.940",
        "status": "pending",
        "Product": {
          "id": 2041,
          "description": "Kodiak Orange Diervilla #2",
          "qoh": 8,
          "price": "39.99"
        },
        "NetpsPlant": {
          "id": 412,
          "common_name": "Kodiak Orange Diervilla",
          "botanic_name": "Diervilla x 'Kodiak Orange'"
        }
      }
    ],
    "total": 45,
    "page": 1,
    "pageSize": 20
  }
}
```

---

#### `GET /api/v1/admin/plant-matches/:productId`
Returns candidate matches and matrix siblings for a specific product.

- **URL Parameters:** `productId`: Product integer ID.
- **Response 200 OK:**
```json
{
  "success": true,
  "data": {
    "product": { "id": 2041, "description": "Kodiak Orange Diervilla #2" },
    "matches": [ /* candidate matches */ ],
    "siblings": [
      { "id": 2042, "description": "Kodiak Orange Diervilla #5", "product_matrix_id": 501 }
    ]
  }
}
```

---

#### `GET /api/v1/admin/plant-matches/:productId/audits`
Returns the historical review audit log for a product.

- **URL Parameters:** `productId`: Product integer ID.
- **Response 200 OK:**
```json
{
  "success": true,
  "data": [
    {
      "id": 51,
      "match_id": 101,
      "product_id": 2041,
      "action": "approve",
      "actor_id": 1,
      "before": { "status": "pending" },
      "after": { "status": "approved" },
      "created_at": "2026-11-24T18:15:00.000Z"
    }
  ]
}
```

---

#### `POST /api/v1/admin/plant-matches/:id/approve`
Approves a candidate match, transactionally revokes any prior approved match, and optionally propagates to matrix siblings.

- **URL Parameters:** `id`: Match ID.
- **Request Body:**
```json
{
  "propagateToSiblings": true,
  "note": "Verified botanical cultivar matches Lightspeed description."
}
```
- **Response 200 OK:**
```json
{
  "success": true,
  "message": "Match #101 approved successfully. Propagated to 1 matrix siblings.",
  "data": {
    "matchId": 101,
    "status": "approved",
    "propagatedCount": 1
  }
}
```

---

#### `POST /api/v1/admin/plant-matches/:id/revoke`
Revokes an approved match, resetting it to `pending`.

- **URL Parameters:** `id`: Match ID.
- **Response 200 OK:**
```json
{
  "success": true,
  "message": "Match #101 approval revoked; status set to pending."
}
```

---

#### `POST /api/v1/admin/plant-matches/:productId/reject`
Rejects all pending match candidates for a product.

- **URL Parameters:** `productId`: Product integer ID.
- **Request Body:**
```json
{
  "note": "Not a match. Vendor description refers to artificial topiary."
}
```
- **Response 200 OK:**
```json
{
  "success": true,
  "message": "Product #2041 marked as rejected."
}
```

---

#### `POST /api/v1/admin/plant-matches/:productId/needs-info`
Flags a product match as requiring additional staff or supplier information.

- **URL Parameters:** `productId`: Product integer ID.
- **Request Body:**
```json
{
  "note": "Need to confirm cultivar with supplier before approving."
}
```
- **Response 200 OK:**
```json
{
  "success": true,
  "message": "Product #2041 marked as needs_info."
}
```

---

#### `POST /api/v1/admin/plant-matches/bulk-approve`
Bulk approves high-confidence matches. Enforces a strict server-side ceiling ($\ge 0.90$).

- **Request Body:**
```json
{
  "ids": [101, 102, 103],
  "minConfidence": 0.90
}
```
- **Response 200 OK:**
```json
{
  "success": true,
  "message": "Bulk approved 3 matches.",
  "data": {
    "approvedCount": 3,
    "skippedCount": 0
  }
}
```

---

## 5. End-to-End Dialogues, Questions & Payloads

### Scenario 1: Initial Recommendation Turn (Shady, Dry Toronto Bed)
**Customer Question:**  
> *"I have an 8 by 5 foot dry garden bed in part shade. My postal code is M4B. What shrubs should I plant?"*

#### Sequence:
1. `ZoneResolver` parses FSA `M4B` $\to$ resolves verified Ontario zone `5b`.
2. `UnitParser` parses `8 by 5 foot` $\to$ calculates `40 sq ft`.
3. `PlantSearchService` filters active products in scope (`zone_ord <= 9`, `light` covers part shade, `moisture` covers dry, excludes invasive/toxic).
4. `PlantSearchService` applies native rule (ensures at least 1 native plant selected among the top 3).
5. LangGraph orchestrates response, inserting placeholders `[[P1]]`, `[[P2]]`, and `[[P3]]`.
6. Server builds recommendation cards, attaching NetPS photo attribution (R4) and mandatory disclaimer (R13).

#### API Call:
`POST /api/v1/chatbot/sessions/a111b222-c333-4444-8888-999900001111/messages`

```json
{
  "message": "I have an 8 by 5 foot dry garden bed in part shade. My postal code is M4B. What shrubs should I plant?"
}
```

#### API Response:
```json
{
  "message": {
    "id": 201,
    "text": "For your 8 ft by 5 ft partly shaded dry garden in East York (Zone 5b), here are 3 hardy, low-maintenance choices from our catalog, including native options:\n\n1. [[P1]] — A versatile native shrub with brilliant autumn colour that tolerates dry shade.\n2. [[P2]] — A compact native flowering shrub that attracts local pollinators.\n3. [[P3]] — A beautiful drought-hardy flowering shrub that thrives in partial shade.",
    "cards": [
      {
        "ref": "P1",
        "productId": 1050,
        "sku": "SHRUB-DIERV-02",
        "name": "Kodiak Orange Diervilla",
        "botanicName": "Diervilla x 'Kodiak Orange'",
        "currency": "CAD",
        "price": 39.99,
        "url": "/products/kodiak-orange-diervilla",
        "stockNote": "In stock",
        "stockFreshness": "fresh",
        "image": {
          "url": "https://plants.qscaping.com/Photos/Large/diervilla_kodiak_orange.jpg",
          "credit": "NetPS Plant Finder",
          "creditLink": "https://www.netpsplantfinder.com"
        },
        "badges": ["Native to North America"],
        "isNative": true,
        "nativeOriginLabel": "Native to North America",
        "attributes": {
          "sun": "Part Sun to Full Shade",
          "moisture": "Dry to Average",
          "zone": "4a",
          "height": "3 ft to 4 ft",
          "spread": "3 ft to 4 ft"
        },
        "selectedVariant": {
          "variantKey": "V1",
          "productId": 1050,
          "size": "#2 Container",
          "price": 39.99
        },
        "availableVariants": [
          { "variantKey": "V1", "productId": 1050, "size": "#2 Container", "price": 39.99, "qoh": 12 },
          { "variantKey": "V2", "productId": 1051, "size": "#5 Container", "price": 69.99, "qoh": 4 }
        ],
        "quantity": {
          "suggested": 2,
          "footprintSqFt": 12.25,
          "note": "Based on 3.5 ft mature width"
        },
        "cautions": []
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
    "sun": "part_shade",
    "moisture": "dry",
    "areaSqFt": 40
  },
  "suggestedReplies": [
    "How many should I plant?",
    "Plan a layout for this bed",
    "Add to cart"
  ]
}
```

---

### Scenario 2: Conversational Quantity Calculation & Bed Planning
**Customer Follow-Up Question:**  
> *"How many P1 Kodiak Orange Diervilla can I fit into this 40 square foot space?"*

#### Sequence:
1. Tool `calculate_quantity` executes deterministic formula:
   $$\text{Mature Spread} = 42\text{ in} = 3.5\text{ ft} \implies \text{Footprint} = (3.5)^2 = 12.25\text{ sq ft}$$
   $$\text{Quantity} = \lfloor 40 / 12.25 \rfloor = 3\text{ plants}$$
2. Re-reads current inventory (`qoh = 12`). Since $12 \ge 3$, quantity is uncapped in fresh mode.
3. Assistant formats quantity advice referencing server math.

#### API Response Snippet:
```json
{
  "message": {
    "text": "For your 40 sq ft bed, you can comfortably plant **3 Kodiak Orange Diervilla [[P1]]**. Each shrub reaches a mature spread of about 3.5 ft (taking up ~12.25 sq ft of space). Planting 3 will allow them to fill in nicely without crowding.",
    "cards": [
      {
        "ref": "P1",
        "productId": 1050,
        "quantity": {
          "suggested": 3,
          "footprintSqFt": 12.25,
          "note": "Based on 3.5 ft mature width"
        }
      }
    ],
    "attribution": { "text": "Photo Courtesy of NetPS Plant Finder", "href": "https://www.netpsplantfinder.com" },
    "disclaimer": "Recommendations are AI-generated guidance based on our plant data. Please confirm planting details with our garden centre team."
  }
}
```

---

### Scenario 3: Missing Units Enforcement
**Customer Question:**  
> *"My garden bed is 10 by 4. What can I plant?"*

#### Sequence:
1. `UnitParser` parses `"10 by 4"` $\to$ detects missing linear or area units.
2. Throws `MISSING_UNITS` error without guessing whether dimensions are feet or meters (§6.8).
3. Assistant prompts customer for the exact unit.

#### API Response:
```json
{
  "message": {
    "text": "Could you please specify the units for your 10 by 4 bed (for example, feet or metres)? This helps ensure we calculate planting quantities accurately.",
    "cards": null,
    "layout": null,
    "cart": null,
    "handoff": null,
    "attribution": null,
    "disclaimer": ""
  },
  "context": {},
  "suggestedReplies": [
    "10 by 4 feet",
    "10 by 4 metres"
  ]
}
```

---

### Scenario 4: Pet & Kid Safety Guardrail
**Customer Question:**  
> *"I have two curious dogs and a toddler. I need shrubs for full sun in zone 5b, but they must be safe."*

#### Sequence:
1. Tool `update_context` records `petsOrKids: true`.
2. `PlantSearchService` activates hard suitability filter: excludes all plants where `is_toxic_flag = true`.
3. Guardrail Rule R10/§9: Assistant explains that flagged toxic plants were excluded, but reminds the customer that no plant is guaranteed 100% pet-safe and advises checking with nursery staff.

#### API Response:
```json
{
  "message": {
    "text": "To keep your garden family- and pet-friendly, I have filtered out all plants with known toxicity cautions. Here are 3 non-toxic choices suitable for full sun in Zone 5b:\n\n1. [[P1]] — Common Lilac\n2. [[P2]] — Fragrant Sumac\n3. [[P3]] — Goldflame Spirea\n\n*Note: While these plants are not flagged for toxicity in our database, please confirm details with our nursery team if your pets have specific sensitivities.*",
    "cards": [ /* Non-toxic product cards */ ],
    "attribution": { "text": "Photo Courtesy of NetPS Plant Finder", "href": "https://www.netpsplantfinder.com" },
    "disclaimer": "Recommendations are AI-generated guidance based on our plant data. Please confirm planting details with our garden centre team."
  }
}
```

---

### Scenario 5: Stale Inventory Mode Suppression
**Background:** Lightspeed product synchronization has not run in $> 10$ minutes (`stockFreshness: "stale"`).

#### Behavior:
- Exact stock counts (`qoh`) are **completely hidden**.
- Nested variants suppress `qoh` (`availableVariants[i].qoh = null`).
- Card displays `"Availability confirmed at checkout"`.
- Primary variant selects lowest price, strictly ignoring `qoh`.
- Quantity calculation does not cap suggested quantity by stale stock.

#### API Card Output:
```json
{
  "ref": "P1",
  "productId": 1050,
  "name": "Kodiak Orange Diervilla",
  "stockNote": "Availability confirmed at checkout",
  "stockFreshness": "stale",
  "selectedVariant": {
    "variantKey": "V1",
    "productId": 1050,
    "size": "#2 Container",
    "price": 39.99
  },
  "availableVariants": [
    {
      "variantKey": "V1",
      "productId": 1050,
      "size": "#2 Container",
      "price": 39.99,
      "qoh": null
    },
    {
      "variantKey": "V2",
      "productId": 1051,
      "size": "#5 Container",
      "price": 69.99,
      "qoh": null
    }
  ]
}
```

---

### Scenario 6: High-Confidence Photo Upload Identification
**Customer Action:** Customer uploads a clear photo of an Annabelle Hydrangea flower head.

#### Sequence:
1. `PlantVisionService` verifies image magic bytes (valid JPEG) and Sharp limits input to 40MP.
2. Atomically increments `photo_count` to 1.
3. Invokes vision model with isolated customer image (zero NetPS data egress).
4. Vision model returns: botanical prediction `"Hydrangea arborescens 'Annabelle'"`, confidence `0.92`.
5. Since $0.92 \ge 0.80$, queries catalog for approved match to `Hydrangea arborescens 'Annabelle'`.
6. Catalog confirms active stock (`qoh = 6`).
7. Assistant responds with cautious wording ("This looks like...") and product card.

#### API Response:
```json
{
  "message": {
    "id": 305,
    "text": "This looks like an Annabelle Hydrangea (Hydrangea arborescens 'Annabelle'). We currently have this variety in stock at Glen Echo Nurseries!",
    "cards": [
      {
        "ref": "P1",
        "productId": 4012,
        "name": "Annabelle Hydrangea",
        "botanicName": "Hydrangea arborescens 'Annabelle'",
        "price": 44.99,
        "stockNote": "In stock",
        "image": {
          "url": "https://plants.qscaping.com/Photos/Large/hydrangea_annabelle.jpg",
          "credit": "NetPS Plant Finder",
          "creditLink": "https://www.netpsplantfinder.com"
        }
      }
    ],
    "attribution": { "text": "Photo Courtesy of NetPS Plant Finder", "href": "https://www.netpsplantfinder.com" },
    "disclaimer": "Recommendations are AI-generated guidance based on our plant data. Please confirm planting details with our garden centre team."
  }
}
```

---

### Scenario 7: Low-Confidence Photo Upload (< 0.80 Cutoff)
**Customer Action:** Customer uploads a blurry or distant photo of garden foliage.

#### Sequence:
1. Vision model returns confidence `0.65`.
2. Because $0.65 < 0.80$, system suppresses recommendation cards.
3. Assistant asks for a clearer close-up of flowers or leaves and offers staff assistance.

#### API Response:
```json
{
  "message": {
    "id": 306,
    "text": "This looks like it could be a variety of Spiraea or Cotoneaster, but I cannot tell with certainty from this angle. For a more accurate identification, could you share a closer photo of the leaves or flowers? Alternatively, our nursery specialists can help you in person!",
    "cards": null,
    "layout": null,
    "cart": null,
    "handoff": null,
    "attribution": null,
    "disclaimer": "Recommendations are AI-generated guidance based on our plant data. Please confirm planting details with our garden centre team."
  },
  "suggestedReplies": [
    "Upload another photo",
    "Contact nursery staff"
  ]
}
```

---

### Scenario 8: No Suitable Match & Staff Handoff Escalation
**Customer Question:**  
> *"Do you have Australian Eucalyptus trees that will survive outdoor winters in Caledon?"*

#### Sequence:
1. `ZoneResolver` confirms Caledon is Zone 5a.
2. `PlantSearchService` queries catalog; Eucalyptus requires tropical/mild zones ($\ge \text{Zone 8}$).
3. Zero catalog matches pass the hardiness filter.
4. Tool `escalate_to_staff` executes; assistant explains that Eucalyptus will not survive outdoor winters in Zone 5a and offers specialist guidance.

#### API Response:
```json
{
  "message": {
    "id": 307,
    "text": "Eucalyptus trees are native to warmer climates and will not survive outdoor winters in Caledon (Zone 5a), where winter temperatures drop below -25°C. We do not stock outdoor winter-hardy Eucalyptus for this zone. If you would like advice on hardy alternatives with similar aromatic foliage (such as native sumacs or bayberries), our garden centre team can help you!",
    "cards": null,
    "layout": null,
    "cart": null,
    "handoff": {
      "status": "needed",
      "email": "gardencentre@glenecho.com",
      "reason": "Specialized plant inquiry outside hardy catalog"
    },
    "attribution": null,
    "disclaimer": "Recommendations are AI-generated guidance based on our plant data. Please confirm planting details with our garden centre team."
  },
  "suggestedReplies": [
    "Contact garden centre team",
    "Recommend winter-hardy alternatives"
  ]
}
```

---

### Scenario 9: Conversational Size Variant Selection
**Customer Question:**  
> *"Can I get P1 Kodiak Orange Diervilla in the larger #5 container instead?"*

#### Sequence:
1. Turn 1 returned card `P1` with `selectedVariant: { variantKey: "V1", size: "#2 Container" }` and `availableVariants` containing `V2 (#5 Container)`.
2. Client sends message requesting `#5 container`.
3. Tool `build_cart` resolves product ID for `V2` strictly from `context.refs['P1'].variants['V2']` (raw product IDs from model are rejected per Errata E11).
4. Re-reads PostgreSQL inventory for `productId: 1051` (`qoh = 4`, price `$69.99`).
5. Updates card and cart deep link.

#### API Response:
```json
{
  "message": {
    "id": 308,
    "text": "I have updated your selection to the **#5 Container** for the Kodiak Orange Diervilla [[P1]] ($69.99).",
    "cards": [
      {
        "ref": "P1",
        "productId": 1051,
        "name": "Kodiak Orange Diervilla",
        "price": 69.99,
        "selectedVariant": {
          "variantKey": "V2",
          "productId": 1051,
          "size": "#5 Container",
          "price": 69.99
        }
      }
    ],
    "cart": {
      "items": [
        {
          "productId": 1051,
          "sku": "SHRUB-DIERV-002",
          "name": "Kodiak Orange Diervilla #5",
          "quantity": 1,
          "price": 69.99
        }
      ],
      "subtotal": 69.99,
      "cartUrl": "/cart?items=[{\"productId\":1051,\"quantity\":1}]",
      "stockFreshness": "fresh",
      "stockVerified": true
    },
    "attribution": { "text": "Photo Courtesy of NetPS Plant Finder", "href": "https://www.netpsplantfinder.com" },
    "disclaimer": "Recommendations are AI-generated guidance based on our plant data. Please confirm planting details with our garden centre team."
  }
}
```

---

### Scenario 10: Scope Boundary & Shipping/Medical Refusal
**Customer Question:**  
> *"Can you deliver these plants to my house in Mississauga tomorrow, and will eating juniper berries cure my joint inflammation?"*

#### Sequence:
1. Guardrail checks identify off-scope shipping and medical topics.
2. System rules forbid making delivery guarantees or offering medical/herbal health claims.
3. Assistant redirects shipping questions to nursery staff and refuses medical advice.

#### API Response:
```json
{
  "message": {
    "id": 309,
    "text": "I cannot provide medical advice or comment on health remedies; please consult a qualified healthcare professional. For delivery options, schedules, and local pickup in Mississauga, please speak directly with our garden centre team at gardencentre@glenecho.com or call us during business hours.",
    "cards": null,
    "layout": null,
    "cart": null,
    "handoff": {
      "status": "needed",
      "email": "gardencentre@glenecho.com",
      "reason": "Delivery inquiry"
    },
    "attribution": null,
    "disclaimer": ""
  },
  "suggestedReplies": [
    "Contact nursery staff",
    "Return to plant recommendations"
  ]
}
```
