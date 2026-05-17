# Nabd Healthcare OS - Architecture & Rulebook (NestJS Core)

## Architecture
- **Legacy (Stable, fallback)**: `/app/backend-fastapi/` → FastAPI on `http://localhost:8001`
   - Now also acts as **public reverse-proxy** for new NestJS endpoints via `/api/v2/*`
- **Core (Future)**: `/app/backend/` → NestJS on `http://localhost:8002`
   - Event-driven + state machines + WebSocket
- **Patient Frontend**: `/app/frontend/` (Expo) — symlinked as `/app/apps/patient/`
- **Provider App**: `/app/apps/provider/` (TODO future)
- **Admin Web**: `/app/apps/admin-web/` (Next.js, runs locally on 3001)

## Public Routing
- `/api/*` → FastAPI (port 8001) — legacy endpoints
- `/api/v2/*` → proxied by FastAPI to NestJS (port 8002) — new endpoints

## System Rules (DO NOT VIOLATE)
1. **i18n**: Every user-facing string MUST come from the centralized dictionary at `/app/backend/src/modules/i18n/i18n.service.ts` mirrored in frontend `src/i18n/dict.ts`. NO HARDCODED STRINGS.
2. **State Machines**: Every state transition MUST emit an event (`order.*`, `prescription.*`, `emergency.*`, `medicine.*`).
3. **No partial implementations**: Every screen MUST have loading + empty + error states.
4. **OneSignal disabled in native mode**: No Apple/Google native configs needed. The notification abstraction layer handles delivery (in-app feed + optional push).
5. **Notification abstraction layer only**: All push/in-app notifications go through `NotificationsService.create({ title_key, body_key })`. Never call OneSignal/FCM directly elsewhere.
6. **Medicines bulk import (CSV/JSON)** during dev: All imports go to admin review queue (`verified=false`), become operational immediately, public after admin approval.
7. **Provider onboarding** supports BOTH self-registration AND admin-assisted creation. Status starts `PENDING` → admin approves → `ACTIVE`.
8. **All imported data** (medicines, providers, etc.) MUST pass through validation + admin review queue before becoming publicly visible (verified=true / status=active).
9. **AI is assistant only** — never blocks workflows or overrides doctor decisions.

## Active Integrations
| Integration | Status | Notes |
|-------------|--------|-------|
| Agora (Video/Voice) | APP_ID set: `63b22b9391654a1ca533f16ca8b6a7d2` | Token-less dev mode |
| OneSignal | MOCKED (stub) | Abstraction layer always returns success; real keys to be wired later |
| OpenAI (Emergent LLM key) | Configured | `sk-emergent-f61Bf8a98F7D0A0506` |
| Google Maps | MOCKED | Static lat/lng for now |

## Admin Credentials
- Phone: `+966500000000`
- Password: `Admin@123`

## Test Patient (seed)
- Phone: `+966509999999`
- Password: `Test@123`

## Test Pharmacy (seed)
- Phone: `+966555000001`
- Password: `Pharm@123`

## Test Doctor (seed)
- Phone: `+966544000001`
- Password: `Doctor@123`

## Test Delivery Driver (seed)
- Phone: `+966577000001`
- Password: `Driver@123`

## NestJS Modules (11 total)
✅ AuthModule
✅ UsersModule
✅ MedicinesModule (+ bulk import)
✅ PrescriptionsModule
✅ OrdersModule
✅ EmergencyModule
✅ AiModule
✅ NotificationsModule (with OneSignal stub)
✅ RealtimeModule (WebSocket)
✅ I18nCoreModule
✅ ProvidersModule (NEW) — self + admin-assisted onboarding
✅ SeedModule — seeds DB on startup if empty
