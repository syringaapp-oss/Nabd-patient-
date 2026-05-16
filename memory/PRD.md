# نبض | Nabd - Healthcare Platform PRD

## Overview
**Nabd | نبض** is a production-ready Saudi healthcare ecosystem connecting patients with doctors, pharmacies, labs, and radiology centers. Built with React Native (Expo) + FastAPI + MongoDB. Single codebase serves iOS/Android/Web.

## Tech Stack
- **Frontend**: React Native + Expo (expo-router file-based routing)
- **Backend**: FastAPI + Python + MongoDB (Motor async driver)
- **AI**: OpenAI gpt-4o-mini Vision via Emergent LLM Key (visual medicine search)
- **Auth**: JWT (bcrypt-hashed passwords). Guest mode without OTP
- **i18n**: Arabic (RTL default), English (LTR), Urdu (RTL)
- **Design**: Liquid Glass (Glassmorphism) — Mint Green (#AAF0D1) + Electric Blue (#2E5BFF), 24px radius, BlurView 20px

## Implemented Features

### Patient App
- Language selection (AR/EN/UR) with RTL support
- 3-slide onboarding + Guest browsing / Login / Register / "Are you a Doctor?"
- Home: Greeting, search, **visual search via camera**, 4 service tiles, specialties carousel, top doctors, scarcity alerts
- **Triple-Gate System**: Home Visit / Online / In-Clinic filtering
- Doctors listing (vertical Medical ID cards: 70px neon-ring avatar, name, specialty, gold stars, city, price, floating Book Now)
- Doctor profile + booking (mode selector, date chips, time slots, sticky CTA)
- Pharmacy with 4 categories (Medications/SkinCare/HairCare/BabyCare), search, cart badge, **Show Alternatives** by active ingredient
- Visual medicine search (camera/gallery → OpenAI Vision → DB matches)
- Cart + Guest Checkout (phone + address + payment method)
- **Insurance Guard**: blocks guest from insurance payment with tooltip
- Real-time chat with medical doodle wallpaper + voice/video call UI (Agora-ready)
- Health Passport (age, gender, allergies, chronic diseases, vitals log: BP/sugar/weight/HR)
- Settings: theme toggle (light/dark), language switcher, menu, logout
- About Us with bold Legal Disclaimer + Privacy section
- Contact Us with categorized ticketing (provider_signup/feature_suggestion/technical_support)
- Doctor Onboarding "Join Network" funnel with status=pending_approval
- My Appointments, My Orders

### Admin Web Dashboard (`/admin`)
- Overview stats: patients, guests, doctors, pending doctors, pharmacies, appointments, orders, **revenue**, open tickets, pending reviews
- Doctor verification/rejection
- Users / Orders / Appointments / Tickets management
- Review moderation queue (1-3 star reviews held for approval; 4-5 auto-approved)

### Backend Endpoints (FastAPI)
- `/api/auth/*` - guest, register, login, me
- `/api/ref/*` - cities, specialties, insurance, lab-tests, radiology
- `/api/doctors`, `/api/doctors/{id}`, `/api/doctors/onboarding`
- `/api/pharmacies`, `/api/products`, `/api/products/{id}/alternatives`, `/api/products/scarcity`, `/api/products/visual-search`
- `/api/appointments`, `/api/appointments/{id}/complete` (sets 30-min auto-close on chat)
- `/api/orders`
- `/api/chats/{room_id}/messages` + WebSocket `/api/ws/chat/{room_id}`
- `/api/health-passport` + vitals
- `/api/reviews` (auto-approve ≥4★)
- `/api/tickets` (priority-tagged)
- `/api/admin/*` - stats, users, doctors, orders, appointments, verify/reject

### Seeded Saudi Data
- **16 cities** with complete districts (Riyadh full 4-quadrant coverage, Jeddah, Makkah, Madinah, Dammam, Khobar, Taif, Tabuk, Abha, Buraidah, Hail, Najran, Jazan, Yanbu, Jubail, Al-Ahsa)
- **28 medical specialties** (دلدية، أسنان، نفسي، قلب، نساء، عيون، إلخ)
- **18 insurance companies** (Bupa, Tawuniya, MedGulf, Al-Rajhi Takaful, AXA, etc with all tiers)
- **49 lab tests** (CBC, HbA1c, hormones, tumor markers, etc)
- **21 radiology services** (X-Ray, Ultrasound 2D/3D/4D, MRI, CT, Mammogram, DEXA)
- **8 sample doctors** across specialties
- **4 sample pharmacies** (Al-Nahdi, Al-Dawaa, Al-Shifa, United)
- **9 sample products** across 4 categories
- **1 admin** user

## Test Results
✅ **36/36 backend pytest tests passed (100%)** — auth, refs, doctors, products, visual-search, appointments, orders, health passport, reviews, tickets, admin, chat

## Known Limitations (Future Work)
- WebSocket chat needs auth check (currently anonymous can join rooms)
- Google Maps not integrated (left placeholder)
- Twilio SMS OTP not wired (user explicitly chose no-OTP guest checkout)
- Agora SDK not embedded (UI ready, awaits keys)
- OneSignal not wired (placeholder)
- Pill reminders: backend ready, push notifications not scheduled

## Files of Interest
- Backend: `/app/backend/server.py`, `/app/backend/seed_data.py`
- Frontend entry: `/app/frontend/app/index.tsx` (language picker)
- Auth: `/app/frontend/app/auth/`
- Patient tabs: `/app/frontend/app/(patient)/`
- Admin: `/app/frontend/app/admin/index.tsx`
- Components: `/app/frontend/src/components/`
- i18n: `/app/frontend/src/i18n/`
- Theme: `/app/frontend/src/theme/`

## Test Credentials
See `/app/memory/test_credentials.md`
