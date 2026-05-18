# Phase 2 — Pharmacy System Architecture Plan
> Smart Split Engine + OCR/Voice Intake + Multi-Pharmacy Fulfillment + Delivery Workflow + Provider Pharmacy Operations
> Strict Scope Rules: No insurance · No payments · No video · No diagnosis · No refactors · No backend rewrites

---

## 1) High-Level Architecture

```
┌────────────────────────────────────────────────────────────────────────────┐
│                          PATIENT EXPO APP                                  │
│  Intake Screens ──▶ Order Builder ──▶ Order Tracking ──▶ Receive          │
└───────────────────────────────┬────────────────────────────────────────────┘
                                │ HTTPS  /api/v2/patient/pharmacy/*
┌───────────────────────────────▼────────────────────────────────────────────┐
│                       NESTJS BACKEND (port 8002)                           │
│                                                                            │
│  ┌──────────────────┐    ┌─────────────────────┐   ┌────────────────────┐  │
│  │  Intake Service  │───▶│  Order Service      │──▶│ Smart Split Engine │  │
│  │  (OCR/Voice/Txt) │    │  (state machine)    │   │ (greedy set-cover) │  │
│  └────────┬─────────┘    └──────────┬──────────┘   └──────────┬─────────┘  │
│           │                          │                         │           │
│  ┌────────▼─────────┐    ┌──────────▼───────────┐   ┌─────────▼──────────┐ │
│  │ Parser Abstraction│   │  Allocation Service  │   │ Inventory Search   │ │
│  │  - Vision (LLM)  │    │  (per-pharmacy SM)   │   │ + Substitute Map   │ │
│  │  - Text (LLM)    │    │                      │   │                    │ │
│  │  - Voice (KEY?)  │    │                      │   │                    │ │
│  │  - Manual fallbk │    │                      │   │                    │ │
│  └──────────────────┘    └──────────────────────┘   └────────────────────┘  │
│           │                          │                         │           │
└───────────┼──────────────────────────┼─────────────────────────┼───────────┘
            │                          │                         │
┌───────────▼──────────────────────────▼─────────────────────────▼───────────┐
│                              MongoDB                                       │
│  pharmacy_orders · pharmacy_order_items · pharmacy_allocations ·           │
│  pharmacy_allocation_items · prescription_intakes · pharmacy_inventory*    │
│  (extended) · pharmacy_substitute_map · pharmacy_low_stock_alerts          │
└────────────────────────────────────────────────────────────────────────────┘
            │
┌───────────▼──────────────────────────────────────────────────────────────────┐
│                     PROVIDER EXPO APP (Phase 1B/1C reuse)                    │
│  New "صيدليتي" sub-tab in الإدارة → Allocations Inbox · Inventory · Reports │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## 2) Schemas List (MongoDB / Mongoose)

> All new collections are isolated under `pharmacy_*` namespace.
> Existing `pharmacy_inventory_items` (Phase 1C) gets **additive** fields only — no breaking changes.

### 2.1 `PharmacyOrder` (master order)
```ts
{
  id: string (uuid),
  patient_account_id: string,
  status: PharmacyOrderState,        // see §3.1
  intake_id?: string,                // FK PrescriptionIntake
  items: [PharmacyOrderItem.id],     // ordered list, embedded ids only
  delivery_address: { city, district, street, geo:{lat,lng}, notes },
  patient_notes?: string,
  prescription_attachments?: Array<{type:'image'|'pdf'|'voice'|'text', uri:string|base64, intake_id?:string}>,
  totals: { subtotal:number, delivery_fee:number, total:number, currency:'SAR' },
  allocations: [PharmacyAllocation.id],
  splits_count: number,              // 1, 2, 3...
  split_strategy: 'single' | 'multi',
  scheduled_at?: Date,
  timeline: [{ ts:Date, event:string, by?:string, meta?:any }],
  created_at, updated_at
}
```

### 2.2 `PharmacyOrderItem` (line item, normalized)
```ts
{
  id, order_id,
  raw_name: string,                  // as written/spoken
  name_ar?: string, name_en?: string,
  generic_name?: string,
  dosage?: string,                   // "500mg"
  form?: 'tablet'|'capsule'|'syrup'|'injection'|'cream'|'other',
  frequency?: string,                // "3x/day"
  duration?: string,                 // "5 days"
  qty: number,                       // quantity to dispense
  match_status: 'unresolved'|'matched'|'manual',
  matched_sku?: string,
  matched_inventory_id?: string,
  unit_price?: number,
  confidence?: number,               // OCR/LLM confidence 0..1
  substituted_from?: string,         // original SKU if substitute applied
  intake_source?: 'ocr'|'voice'|'text'|'manual',
  notes?: string
}
```

### 2.3 `PharmacyAllocation` (one per assigned pharmacy)
```ts
{
  id, order_id, pharmacy_account_id,
  status: PharmacyAllocationState,   // see §3.2
  items: [PharmacyAllocationItem.id],
  totals: { subtotal, delivery_fee, total, currency },
  distance_km?: number,
  estimated_ready_at?: Date,
  delivery: {
    method: 'pharmacy_delivery'|'pickup',
    courier_name?: string,
    courier_phone?: string,
    eta?: Date,
    delivered_at?: Date
  },
  timeline: [{ ts, event, by?, meta? }],
  notes_from_provider?: string,
  match_breakdown?: any,             // snapshot from MatchingEngine
  cancellation_reason?: string,
  created_at, updated_at
}
```

### 2.4 `PharmacyAllocationItem`
```ts
{
  id, allocation_id, order_item_id,
  action: 'available'|'substitute'|'unavailable',
  inventory_id?: string,             // points to provider's PharmacyInventoryItem
  sku?: string,
  name?: string,
  qty_offered: number,               // may be < qty if partial
  unit_price?: number,
  substitute_for_sku?: string,       // if action=substitute
  substitute_reason?: string,
  notes?: string,
  updated_at
}
```

### 2.5 `PrescriptionIntake` (raw upload + parser result)
```ts
{
  id, patient_account_id,
  type: 'image'|'pdf'|'voice'|'text',
  source_uri?: string,               // file path / S3 / local
  source_base64?: string,            // ≤2MB capped
  raw_text?: string,                 // for type=text or OCR raw
  parser: 'openai_vision'|'gemini_vision'|'whisper'|'llm_text'|'manual',
  parser_provider_used?: string,     // actual provider that ran
  parser_attempted: [string],        // fallback chain
  status: 'queued'|'processing'|'parsed'|'failed'|'manual_review'|'completed',
  parsed_items: Array<PharmacyOrderItem-like>,
  unresolved_items: Array<{raw_name, reason}>,
  confidence: number,                // overall 0..1
  error?: string,
  created_at, processed_at
}
```

### 2.6 `PharmacyInventoryItem` (EXTEND existing Phase 1C, additive only)
Additive fields (no breaking changes):
```ts
{
  ...existing fields,
  barcode?: string,                  // EAN-13 / UPC scan
  generic_name?: string,
  form?: string,
  dosage?: string,
  substitute_skus?: string[],        // refers to own pharmacy's SKUs
  min_stock_alert?: number,          // raise low-stock if stock <= threshold
  last_restocked_at?: Date,
  expiry_date?: Date
}
```

### 2.7 `PharmacySubstituteMap` (global generic mapping)
```ts
{
  id,
  brand_sku: string,
  generic_name: string,
  substitute_brands: [{sku, name_ar, name_en}],
  dosage?, form?,
  source: 'manual'|'imported',
  created_at
}
```

### 2.8 `PharmacyLowStockAlert`
```ts
{
  id, pharmacy_account_id, inventory_item_id,
  current_stock, threshold,
  status: 'open'|'acknowledged'|'restocked',
  raised_at, resolved_at?
}
```

---

## 3) State Machines (strict, enforced server-side)

### 3.1 `PharmacyOrder.status`
```
   draft ──▶ intake_processing ──▶ ready_for_split ──▶ allocating
                                            │              │
                                            ▼              ▼
                                   manual_review     partially_allocated
                                                           │
                                                           ▼
                                                   fully_allocated
                                                           │
                                                           ▼
                                                     confirmed
                                                           │
                                                           ▼
                                                    in_fulfillment
                                                           │
                                                           ▼
                                                    out_for_delivery
                                                           │
                                                           ▼
                                                      delivered
                                                           │
                                                           ▼
                                                      completed

   ANY state ──▶ cancelled  (with reason)
```

### 3.2 `PharmacyAllocation.status`
```
pending_review ──▶ partially_confirmed ──▶ confirmed ──▶ preparing
                          │                                  │
                          └─▶ (if all unavailable)           │
                                  ▼                          ▼
                              rejected             ready_for_pickup
                                                            │
                                                            ▼
                                                  out_for_delivery
                                                            │
                                                            ▼
                                                       delivered

  ANY ──▶ cancelled (provider OR patient initiated, with reason)
```

### 3.3 `PrescriptionIntake.status`
```
queued ──▶ processing ──▶ parsed ──▶ completed
              │             │
              ▼             ▼
            failed     manual_review ──▶ completed
```

---

## 4) Smart Split Allocation Strategy

> Real algorithm. NO mock. Persisted records. Idempotent.

### 4.1 Pre-filter Candidate Pharmacies
1. `is_pharmacy` provider, `approved`, `accepting_orders`.
2. Within delivery zone of patient OR within `service_radius_km` of patient.
3. Has ≥1 item in stock that matches any order item (by generic_name OR sku OR name).
4. Pre-load all candidate inventories in 1 batch.

### 4.2 Coverage Matrix
For each `(pharmacy, order_item)` produce:
```
{
  available: boolean,
  qty_available: number,
  unit_price: number,
  substitute: boolean,       // matched via substitute_skus
  partial: boolean,          // qty_available < qty_required
  inventory_id, sku
}
```

### 4.3 Greedy Set-Cover (Smart Split)
**Goal:** Minimize number of pharmacies (splits). On ties, maximize composite score.

**Composite score per pharmacy (per round):**
```
score = w_coverage * (#items_covered / total_items)         // up to 0.45
      + w_full     * (#items_fully_covered / total_items)   // up to 0.20
      + w_distance * inverse_distance(km, 50)               // up to 0.15
      + w_price    * price_ratio(this, market_avg)          // up to 0.10
      + w_reliability * provider_reliability_score/100      // up to 0.10
```

**Algorithm:**
```
remaining = set(all order items)
allocations = []
while remaining not empty:
    candidate = best pharmacy that covers most of `remaining` (full > partial)
    if candidate covers 0:
        break  → mark uncovered items as `unresolved` on order
    allocate items covered by candidate to a new PharmacyAllocation
    remaining -= covered_items
allocations.length = splits_count
order.status = fully_allocated if remaining empty else partially_allocated
```

**Tie-breakers (in order):** more items covered → fewer partials → lower price → closer → higher reliability.

**Hard cap:** max 4 splits per order. If exceeded → escalate `manual_review` for ops.

### 4.4 Inventory Reservation (atomic)
On allocation creation, decrement `stock` per item via:
```
inventory.findOneAndUpdate(
  { _id, stock: { $gte: qty }},
  { $inc: { stock: -qty }, $set: { last_movement: now }},
)
```
If returns null → mark item as unavailable in allocation, re-run remainder of split.
Releases on allocation `cancelled` or `rejected`.

---

## 5) OCR / Voice Intake Pipeline

### 5.1 Parser Abstraction Layer
```ts
interface PrescriptionParser {
  name: string;
  canHandle(intake: PrescriptionIntake): boolean;
  parse(intake): Promise<{
    items: PharmacyOrderItem[];
    unresolved: { raw_name, reason }[];
    confidence: number;
  }>;
}
```

### 5.2 Provider Implementations & Fallback Chain
| Provider | Handles | Requires | Status |
|---|---|---|---|
| `OpenAIVisionParser` | image, pdf-rendered | Emergent LLM Key | ✅ Free for us |
| `GeminiVisionParser` | image, pdf-rendered | Emergent LLM Key | ✅ Free for us |
| `LLMTextParser` | text, voice-transcribed | Emergent LLM Key | ✅ Free for us |
| `WhisperVoiceParser` | voice (audio) | OpenAI API key (separate) | ❓ **needs user decision** |
| `ManualParser` | anything | — (fallback) | ✅ Always available |

**Fallback chain (per intake type):**
```
image    : OpenAIVisionParser → GeminiVisionParser → ManualParser
pdf      : (extract text via pdf-parse) → LLMTextParser → ManualParser
voice    : WhisperVoiceParser → ManualParser    ← gated by OpenAI key availability
text     : LLMTextParser → ManualParser
```

### 5.3 Output Contract (structured, language-agnostic)
LLM produces JSON:
```json
{
  "items": [
    {
      "raw_name": "بانادول اكسترا",
      "name_ar": "بانادول إكسترا",
      "name_en": "Panadol Extra",
      "generic_name": "Paracetamol+Caffeine",
      "dosage": "500mg",
      "form": "tablet",
      "qty": 20,
      "frequency": "3x/day",
      "duration": "5 days",
      "confidence": 0.92
    }
  ],
  "unresolved": [{ "raw_name": "X", "reason": "ambiguous" }],
  "overall_confidence": 0.88
}
```

### 5.4 Failure Handling
- LLM parse confidence < 0.5 → `manual_review` state.
- Any item with confidence < 0.6 → `unresolved` flag, surfaced to patient + pharmacist.
- Voice without OpenAI key → intake stored `failed`, patient prompted to switch to text/manual.
- No fake LLM responses. Errors recorded verbatim.

---

## 6) API Endpoints (under `/api/v2/`)

### 6.1 Patient
```
POST   /patient/pharmacy/intake                          (upload image/pdf/voice/text)
GET    /patient/pharmacy/intake/:id                      (poll intake status)
POST   /patient/pharmacy/intake/:id/promote-to-order     (build draft order)
POST   /patient/pharmacy/orders                          (manual order, no intake)
GET    /patient/pharmacy/orders                          (list mine)
GET    /patient/pharmacy/orders/:id                      (detail + allocations)
PATCH  /patient/pharmacy/orders/:id                      (edit while draft)
POST   /patient/pharmacy/orders/:id/submit               (triggers Smart Split)
POST   /patient/pharmacy/orders/:id/cancel               (with reason)
```

### 6.2 Provider (Pharmacy)
```
GET    /provider/pharmacy/allocations                    (inbox)
GET    /provider/pharmacy/allocations/:id                (detail)
POST   /provider/pharmacy/allocations/:id/items/:itemId  (action: available/substitute/unavailable)
POST   /provider/pharmacy/allocations/:id/confirm
POST   /provider/pharmacy/allocations/:id/preparing
POST   /provider/pharmacy/allocations/:id/ready
POST   /provider/pharmacy/allocations/:id/out-for-delivery
POST   /provider/pharmacy/allocations/:id/delivered
POST   /provider/pharmacy/allocations/:id/cancel         (with reason)
```

### 6.3 Provider Inventory (extends Phase 1C)
```
GET    /provider/inventory/search?q=&barcode=
POST   /provider/inventory                               (extended upsert with barcode/substitutes)
GET    /provider/inventory/low-stock-alerts
POST   /provider/inventory/:id/restock                   (records movement)
POST   /provider/inventory/:id/acknowledge-alert
```

### 6.4 Admin (debug-only)
```
POST   /admin/pharmacy/split-preview                     (preview split for an order, dry-run)
GET    /admin/pharmacy/orders                            (paginated all orders)
```

---

## 7) Backend vs Frontend Split

### Backend (~80% of phase work)
- ✅ All schemas (8 new collections)
- ✅ Smart Split Engine service (real greedy set-cover)
- ✅ Parser abstraction + 3 LLM-backed providers (using Emergent integrations)
- ✅ Order + Allocation services with state machines
- ✅ Inventory atomic decrement / release
- ✅ Notification triggers (use existing `ProviderNotification`)
- ✅ Patient + Provider controllers (4 controller files)
- ✅ Seed enhancements: add 2-3 more pharmacy providers with overlapping inventory (so split actually engages)
- ✅ Deep backend tests

### Frontend (~20%, additive — no rewrites)
**Patient app additions:**
- `/(patient)/pharmacy/index.tsx` — order hub
- `/(patient)/pharmacy/intake.tsx` — upload image/pdf/voice/text
- `/(patient)/pharmacy/builder.tsx` — edit parsed/draft items
- `/(patient)/pharmacy/orders/[id].tsx` — track + multi-allocation view

**Provider app additions:**
- New card "📦 طلبات الصيدلية" inside الإدارة Hub → `/(provider)/control/pharmacy-allocations.tsx` (inbox)
- Allocation detail screen with per-item action buttons
- Extend `/(provider)/control/capabilities.tsx` pharmacy tab: add barcode, substitutes, alerts

---

## 8) Risk Analysis

| # | Risk | Severity | Mitigation |
|---|---|---|---|
| 1 | OCR accuracy on Arabic handwritten prescriptions | HIGH | Confidence thresholds, manual review fallback, surface `unresolved` items to pharmacist |
| 2 | Voice transcription requires separate API key | MEDIUM | Hard-gate voice intake behind a key check. Show patient a clear "حوّل إلى نص/يدوي" CTA when unavailable. Stored audio for later processing. |
| 3 | Set-cover is NP-hard | LOW | Greedy heuristic + hard cap (4 splits), real orders <20 items |
| 4 | Concurrent inventory decrement races | HIGH | Atomic `findOneAndUpdate` with `$gte` precondition. Release on cancellation. |
| 5 | Patient app doesn't have a pharmacy module yet | MEDIUM | Build it additively under `/(patient)/pharmacy/*`. No refactoring of existing patient screens. |
| 6 | Substitute logic conflicts with patient preferences | MEDIUM | Patient must approve substitutes via PATCH /pharmacy/orders/:id before allocation confirmed. |
| 7 | LLM JSON parsing failures | MEDIUM | Strict JSON schema in prompt, retry with smaller prompt, surface raw text fallback |
| 8 | Emergent LLM Key not configured | BLOCKER | Verify key presence at boot; refuse to start OCR pipeline without it. Manual entry still works. |
| 9 | Existing inventory schema collision | LOW | Additive fields only, no breaking migrations |
| 10 | Provider Pharmacy UI bloat | LOW | Reuse existing components (GlassCard, ScreenGradient, Theme) |

---

## 9) Execution Plan (Sequential Sub-Phases)

To keep each step testable, I propose splitting Phase 2 into 4 sub-phases:

### Phase 2A — Foundation Backend (1 step)
- All 8 schemas + indexes
- Order + Allocation services + state-machine guards
- Smart Split Engine
- Seed: add 2 more pharmacies with overlapping inventory + 1 patient with realistic orders
- Full backend testing (deep_testing_backend_v2)

### Phase 2B — Intake Pipeline Backend
- Parser abstraction + 3 LLM-backed providers via Emergent integrations
- Intake endpoints + lifecycle
- Backend testing (manual + automated)
- ⚠️ Requires Emergent LLM Key confirmation here

### Phase 2C — Provider Pharmacy UI
- Allocations inbox + detail
- Per-item action workflow (available/substitute/unavailable)
- Inventory extensions (barcode, substitutes, low-stock alerts)
- Frontend test (only after user approval)

### Phase 2D — Patient Pharmacy UI
- Hub + intake + builder + tracking
- Multi-allocation view
- Frontend test (only after user approval)

---

## 10) What I Need From You Before Coding

1. **Voice intake (Whisper):** خياراتك:
   - **(أ)** ضع مفتاح OpenAI API (للـ Whisper فقط) — أنا أخزّنه ك secret في `/app/backend/.env` كـ `OPENAI_VOICE_KEY`.
   - **(ب)** أبني Phase 2 بدون voice intake (نخفي زرّ التسجيل في الواجهة)، ونعيد إضافته لاحقاً بمجرد توفّر المفتاح.
   - **(ج)** نستخدم مزوّد آخر (Deepgram / AssemblyAI) — أرسل لي المفتاح.

2. **OCR للصور/PDF:** أستخدم Emergent LLM Key (GPT-4o vision) كمصدر أساسي + Gemini كـ fallback؟ **يحتاج تأكيدك**.

3. **سعة Patient App:** هل يحتوي Patient App على نقطة دخول واضحة لـ "الصيدلية" حالياً، أم أضيف Tab/Card جديد؟ (إن لم تكن متأكداً فسأفحص قبل التنفيذ، ولكن أحتاج موافقتك على إضافة Tab جديد أو كرت في الصفحة الرئيسية).

4. **ترتيب التنفيذ:** هل توافق على التسلسل 2A → 2B → 2C → 2D، أم تفضّل دمج 2A+2B في خطوة واحدة كبيرة؟

5. **حدود زمنية للحالات:**
   - مهلة pending_review على الـ allocation = ؟ (افتراضي مقترح: **10 دقائق** ثم escalation)
   - مهلة preparing → ready = ؟ (افتراضي مقترح: **30 دقيقة**)

---

📌 لا أكتب سطر كود واحد قبل إجابتك على هذه الأسئلة الـ 5.
