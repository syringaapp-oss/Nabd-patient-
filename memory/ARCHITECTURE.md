# Nabd Healthcare OS — Architecture & Rulebook (LOCKED v3)

## 🔒 NON-NEGOTIABLE RULES

### 1. Architecture is Healthcare-Operating-System (HOS), UNIFIED Patient App
The Patient experience is **ONE unified app** — never split into multiple consumer apps.
Inside the SAME Patient App, surface these healthcare modules:
- 💊 Pharmacy & medicine ordering (✅ ACTIVE — geo-dispatch operational)
- 👨‍⚕️ Doctor booking (🔜 ROADMAP)
- 📹 Video consultations / telemedicine (🔜 ROADMAP)
- 🏥 Hospitals (🔜 ROADMAP)
- 🧪 Labs (🔜 ROADMAP)
- 🩻 Radiology (🔜 ROADMAP)
- 🏠 Home care (🔜 ROADMAP)
- 🚨 Emergency (✅ ACTIVE)
- 📊 Health timeline (✅ ACTIVE)
- 💊 Medication tracker (🔜 ROADMAP)
- 🤖 AI assistant (✅ ACTIVE via /api/v2/ai)

The "pharmacy-first" delivery is a phase priority, NOT the permanent product identity.
The full vision: "Uber/Careem for Healthcare" — one app, one identity, one navigation, many services.

Provider side IS multi-app internally (separate experiences):
- Pharmacy app (POS / inventory / order queue)
- Driver app (online/offline / orders / earnings)
- Doctor app (consultations / schedule) — future
- Hospital admin app — future
- Lab/Radiology technician app — future
- Admin web (control center)

DO NOT delete or merge doctor/lab/radiology/hospital modules from the backend to "simplify".
They remain first-class modular domains.

### 2. Realtime is Core (WebSocket > Polling)
ALL order lifecycle updates MUST flow through `RealtimeGateway` (Socket.IO):
- order state changes
- pharmacy acceptance / rejection
- delivery state changes (assigned, picked-up, en-route, delivered)
- emergency events
- medication reminders
- provider notifications

Polling is a temporary fallback for offline / weak networks only. No new screen
may rely on polling without a parallel WS subscription.

### 3. Rooms model
The WebSocket gateway publishes on these rooms:
- `user:{userId}` — private events for one user
- `role:{role}` — broadcast for an entire role (driver, pharmacy, admin)
- `pharmacy:{pharmacyUserId}` — pharmacy-side queue
- `order:{orderId}` — anyone tracking that order
- `emergency:{emergencyId}` — emergency responders

### 4. Translation system (i18n)
- NO HARDCODED USER-FACING TEXT ANYWHERE
- All strings come from the centralized dictionary in `/app/backend/src/modules/i18n/i18n.service.ts`
- Frontend mirrors via `/api/v2/i18n?lang=…`
- Arabic / English / Urdu parity required
- No mixed-language UI under any circumstance

### 5. Dispatch Engine SLOs
The geo-dispatch engine must support:
- **Pharmacy response timeout**: 5 min default (after which pharmacy is auto-skipped → re-dispatch)
- **Pharmacy priority score**: rating × reliability × inventory match
- **Pharmacy reliability score**: success_rate (delivered / total) — auto-computed
- **ETA estimation**: distance / 25 km/h average + 15 min prep
- **Driver proximity scoring**: nearest active driver wins
- **Order batching capability** (placeholder for future)
- **Admin intervention queue**: orders escalated > 10 min auto-flag for admin

### 6. UI/UX Discipline (Apple Health / MyChart vibe)
- LIGHT MODE by default; dark toggle optional
- Soft shadows, soft healthcare spacing, calm gradients
- NO crypto-dashboard / gaming / generic SaaS template feel
- Premium, minimal, fast, emotionally calm, medically trustworthy
- Skeleton loaders everywhere, no jarring spinners
- Optimistic UI updates
- Mobile-first performance, low bandwidth

### 7. Driver System (CORE OPERATIONAL TIER)
A dedicated `DriversModule` + Driver-side screens:
- Online/Offline toggle (with shift logging)
- Live location streaming (every 5s when online)
- Order acceptance (matched by proximity)
- Navigation hooks (deep-link to Maps later)
- Earnings tracking
- Delivery proof (photo + signature)
- Real-time status

### 8. Pharmacy App must support
- Critical incoming order alerts (visual + audio ring later)
- Inventory management (per-medicine stock)
- Substitution approval workflow
- Manual medicine add (immediately goes to admin review queue)
- Prescription viewer
- Order queue states (incoming, preparing, ready)
- Delivery handoff flow (mark ready → driver picks up)
- Analytics
- Arabic RTL optimized UX

### 9. Admin Command Center
True operational control:
- Live orders monitor
- Dispatch overrides (force-assign pharmacy / driver)
- Provider approvals (queue)
- Emergency escalation
- Realtime system analytics
- Medicine moderation queue (pending_review)
- Live driver tracking on map
- Issue resolution tools

### 10. Maps & Location (architecture-ready)
The schemas and endpoints support:
- live driver location (`Driver.current_location: {lat,lng,heading,speed,at}`)
- pharmacy radius (already on `ProviderProfile.delivery_radius_km`)
- emergency routing
- nearby providers
- future hospital/doctor map overlays

### 11. Medication System (architecture-ready)
- medication reminders (`MedicationReminder` schema)
- dose tracking via "Taken" events
- refill flow (auto-place reorder when stock low for chronic meds)
- reorder partial medications
- prescription history
- OCR prescription parsing (stubbed in AiModule)

### 12. Notification abstraction layer
`NotificationsService.create()` is the SINGLE channel for any push/in-app notification.
- OneSignal disabled in native mode for now (no Apple/Google configs)
- Push delivery is mocked; in-app feed is live
- All notification text comes from i18n dictionary (`title_key`, `body_key`)

### 13. Performance rules
- Skeleton loaders, not blank spinners
- Optimistic UI updates with rollback on error
- Lazy-loaded routes and components
- All API list endpoints support `?limit` and pagination
- Images stored as base64 OR external URL
- Offline-safe states (cached i18n dict, cached cart, cached last orders)

---

## Build Priority (LOCKED)
1. ✅ Driver system (NestJS module + Expo screens) — IN PROGRESS
2. ✅ Pharmacy app (NestJS endpoints + Expo screens) — IN PROGRESS
3. ✅ WebSocket realtime migration (all three apps) — IN PROGRESS
4. Admin command center upgrades
5. Agora real video implementation
6. OneSignal real integration
7. Live Maps / GPS tracking
8. Healthcare expansion modules (Doctors/Labs/Hospitals UI surfaces)

## Active Integrations
| Integration | Status |
|-|-|
| Agora | App ID set (`63b22b9391654a1ca533f16ca8b6a7d2`), token-less dev mode |
| OneSignal | MOCKED (abstraction layer always succeeds) |
| OpenAI (Emergent LLM key) | Wired |
| Maps | MOCKED (static lat/lng), schemas ready for live |

## Test Credentials → `/app/memory/test_credentials.md`
