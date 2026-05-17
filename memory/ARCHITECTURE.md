# Nabd Healthcare OS - Architecture & Credentials (NestJS Core)

## Architecture
- **Legacy (Stable)**: `/app/backend-fastapi/` → FastAPI on `http://localhost:8001` (preserved, NOT modified)
- **Core (Future)**: `/app/backend/` → NestJS on `http://localhost:8002` (event-driven, state machines)
- **Patient Frontend**: `/app/frontend/` (Expo, to be moved to `/app/apps/patient/` in next session)
- **Provider App**: `/app/apps/provider/` (TODO - next session)
- **Admin Web**: `/app/apps/admin-web/` (TODO - Next.js next session)

## NestJS Modules Built (10 modules)
✅ AuthModule (JWT + register/login/guest/me)
✅ UsersModule (profile + admin user mgmt)
✅ MedicinesModule (master DB + manual entry + admin review queue)
✅ PrescriptionsModule (state machine + manual entries + substitution)
✅ OrdersModule (full state machine with 14 states + admin override)
✅ EmergencyModule (state machine + admin dispatch)
✅ AiModule (triage + voice + OCR - rule-based stubs)
✅ NotificationsModule (auto-notify via @OnEvent + OneSignal stub)
✅ RealtimeModule (WebSocket Gateway: user/role/channel rooms)
✅ I18nCoreModule (centralized AR/EN/UR dictionary + /api/i18n)

## State Machines Enforced
- **OrderState**: 14 states, 13 events emitted, admin can override
- **PrescriptionState**: 6 states
- **EmergencyState**: 7 states with auto-progress
- **MedicationDoseState**: 5 states

## Event-Driven Architecture
- `EventEmitter2` global with wildcard pattern
- Events emit on every state transition  
- `NotificationsService` listens with `@OnEvent` and auto-creates DB notifications
- `RealtimeGateway` listens and broadcasts to user/role channels via Socket.IO
- All future modules just emit events - no coupling

## Admin Credentials
- Phone: `+966500000000`
- Password: `Admin@123`
- Test patient: `+966509999999` / `Test@123`

## Test Endpoints (NestJS on 8002)
| Endpoint | Status |
|----------|--------|
| GET /api/ (health) | ✅ |
| GET /api/i18n?lang=ar | ✅ AR/EN/UR dictionary |
| POST /api/auth/login | ✅ JWT |
| POST /api/auth/register | ✅ |
| POST /api/ai/triage | ✅ Rule-based (Emergent LLM upgrade pending env) |
| POST /api/orders/create | ✅ Auto-validates, emits events |
| POST /api/emergency/trigger | ✅ Auto-progresses state, notifies admin |
| GET /api/notifications | ✅ User+role auto-aggregation |
| POST /api/admin/* | ✅ Role-guarded |
| WebSocket /socket.io | ✅ JWT-authenticated, role/user rooms |

## What's Still STUB (per blueprint instructions)
- OneSignal push: keys needed (`__provide_later__`)
- Emergent LLM real call: env var needs propagation from FastAPI
- Agora: APP_ID set, token-less mode for dev
- Maps: not wired (per user's request: integrate later)

## Next Sessions Roadmap
1. **Session 2**: Wire frontend Patient app to NestJS endpoints + Socket.IO realtime
2. **Session 3**: Build full Provider App (single app, role-based UI)
3. **Session 4**: Next.js Admin Web Dashboard
4. **Session 5**: OneSignal + Real Emergent LLM + Migration testing

## i18n Coverage
Full dictionary at `/app/backend/src/modules/i18n/i18n.service.ts`. Every notification/state/UI string is a key. Frontend will fetch `/api/i18n?lang=ar` once at startup and cache.
