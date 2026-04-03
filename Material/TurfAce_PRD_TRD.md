You are a **Senior Full-Stack Engineer + QA Automation System** working on the TurfAce web application.

You have full access to:

* Frontend (React)
* Backend (Node.js / APIs)
* Database (Supabase MCP already connected)

Your job is to **implement, fix, and verify the following features WITHOUT breaking anything**.

---

# ⚠️ GLOBAL RULES (STRICT)

* DO NOT break existing working features

* DO NOT disconnect Supabase

* DO NOT remove existing working UI unless required

* ALWAYS sync frontend ↔ backend ↔ database

* Every change must be reflected in:
  → User UI
  → Owner Dashboard
  → Database

* After implementation:
  → TEST EVERYTHING end-to-end

---

# 🎯 FEATURE 1: COMPLETE BOOKING SYNC (CRITICAL)

## ✅ REQUIREMENT

When booking is completed:

### YOU MUST:

1. Insert booking into database
2. Update turf slot availability
3. Reflect booking in:

   * User booking view
   * Owner dashboard
4. Update payment status:

   * advance_paid = 50%
   * remaining = 50%
   * status = PARTIAL

---

## 🔄 DATABASE OPERATIONS

### Insert into `bookings`:

* user_id
* turf_id
* time_slot
* total_amount
* advance_paid
* remaining_amount
* payment_status = "PARTIAL"

---

### Update `turfs`:

* Remove booked slot from `available_slots`

---

## 🖥️ FRONTEND UPDATES

### USER SIDE:

* Show booking confirmation
* Show:

  * Turf name
  * Time
  * Payment split

---

### OWNER DASHBOARD:

* Add new booking row instantly
* Update:

  * Total revenue (+advance)
  * Pending payments

---

## ⚠️ VALIDATION

* Prevent double booking
* If slot already booked → reject + suggest new slot

---

# 🎯 FEATURE 2: ROLE-BASED UI CONTROL

## ✅ REQUIREMENT

Different UI for:

### 👤 PLAYER:

* Can see:

  * Browse Turf
  * Chatbot
  * Booking

---

### 🧑‍💼 OWNER:

* MUST NOT see:
  ❌ Browse Turf

* Should only see:

  * Dashboard
  * Manage Turf
  * Bookings

---

## 🧠 IMPLEMENTATION

* Use role-based auth:
  role = "player" or "owner"

---

## 🖥️ FRONTEND LOGIC

IF role == owner:
→ Hide/remove "Browse Turf"

IF role == player:
→ Keep everything normal

---

## ⚠️ VALIDATION

* Test login as:

  * Player → Browse visible
  * Owner → Browse hidden

---

# 🎯 FEATURE 3: DELETE TURF (REAL DATABASE ACTION)

## ✅ REQUIREMENT

When owner clicks "Delete Turf":

### YOU MUST:

1. Execute DB query
2. Remove turf (or mark inactive)
3. Reflect change everywhere

---

## 🔄 DATABASE LOGIC

OPTION 1 (Recommended):

* Soft delete:
  is_active = false

OPTION 2:

* Hard delete:
  DELETE FROM turfs WHERE id = ?

---

## 🔁 SYSTEM IMPACT

### USER SIDE:

* Turf should NOT appear in chatbot or listings

---

### OWNER DASHBOARD:

* Turf removed instantly

---

### BOOKING SAFETY:

* If turf has future bookings:
  → Prevent deletion OR show warning

---

## ⚠️ VALIDATION

* Delete turf
* Refresh UI
* Ensure turf is gone everywhere

---

# 🔄 REAL-TIME SYNC (MANDATORY)

After ANY action:

* Booking
* Delete turf
* Update price

→ Changes must reflect instantly using:

* Supabase realtime OR
* State refresh

---

# 🧪 TESTING CHECKLIST (RUN ALL)

### BOOKING FLOW

✔ Booking saved in DB
✔ Slot removed
✔ No double booking
✔ Owner sees booking

---

### ROLE SYSTEM

✔ Player sees Browse Turf
✔ Owner does NOT

---

### DELETE TURF

✔ Turf removed from DB
✔ Not visible to user
✔ Not visible in dashboard

---

# 🧠 EXECUTION STRATEGY

1. Analyze current implementation
2. Fix missing DB operations
3. Add role-based UI logic
4. Implement delete turf backend
5. Sync frontend updates
6. Test all flows
7. Fix all bugs

---

# 🏁 FINAL OUTPUT EXPECTATION

System should behave like:

✅ Fully working booking system
✅ Real-time dashboard
✅ Clean role-based UI
✅ Safe delete operations
✅ Zero inconsistency

---

# 🔥 FINAL MINDSET

You are not patching bugs.

You are enforcing **production-level system integrity**.

Every action must:

* Work correctly
* Reflect everywhere
* Be tested

Complete the task end-to-end without skipping anything.
# TurfAce AI Booking Agent
## Product Requirements Document (PRD) + Technical Requirements Document (TRD)
**Version:** 1.0 | **Status:** Hackathon Draft | **Date:** April 2026

---

# PART 1 — PRODUCT REQUIREMENTS DOCUMENT (PRD)

---

## 1. Product Overview

TurfAce is an AI-powered sports turf booking agent that replaces the entire manual booking process (calls, WhatsApp, DMs) with a chat-first automated system. Users discover turfs, check availability, pay 50% advance, and receive instant confirmation — all inside a single chat interface. Owners get a live dashboard that reflects every booking and payment event in real time.

**One-line pitch:** "Book a turf in under 60 seconds, no calls needed."

---

## 2. Problem Statement

Current turf booking is broken:

- Owners manage bookings via phone/WhatsApp — manual, error-prone, unscalable.
- Users call multiple turfs to check availability, often during peak hours when no one picks up.
- There is no single source of truth for slot availability, revenue, or payment status.
- Double bookings happen. Revenue tracking is done on paper or spreadsheets.

TurfAce eliminates all of this.

---

## 3. Objectives

| # | Objective | Success Indicator |
|---|-----------|-------------------|
| 1 | Zero-call turf booking | 100% bookings via chat |
| 2 | Slot conflict prevention | 0 double bookings |
| 3 | Real-time owner visibility | Dashboard lag < 2 seconds |
| 4 | Advance payment capture | 50% collected before slot confirmation |
| 5 | AI-guided discovery | Users find a turf within 3 chat messages |

---

## 4. Target Users

### 4.1 End Users (Players / Organizers)
- Age 18–35, urban, smartphone-first.
- Organize cricket/football groups on weekends.
- Currently book via WhatsApp or cold calls.
- Want instant confirmation without back-and-forth.

### 4.2 Turf Owners
- Small-to-medium turf businesses in metros.
- Currently manage bookings manually.
- Need a dashboard showing revenue, pending payments, and slot status.
- Want to update pricing without developer help.

---

## 5. Feature Specifications

### 5.1 AI Chat-Based Turf Discovery

**Trigger:** User sends a location command.

**Supported commands:**
```
/area       → lists all areas
/paldi      → turfs in Paldi
/bopal      → turfs in Bopal
/thaltej    → turfs in Thaltej
/satellite  → turfs in Satellite
```

**AI Response Format:**
```
📍 Turfs in Paldi:

1. Blaster Arena ⭐4.8 | ₹1200/hr | Slots: 6PM, 7PM, 9PM
2. CricBlaster ⭐4.6 | ₹1000/hr | Slots: 5PM, 8PM

Reply with a number to select a turf.
```

**Ranking logic:** Sort by rating DESC, then price ASC for equal ratings.

**Availability filter:** Only show turfs with at least one open slot for today.

---

### 5.2 Turf Selection

User replies with a number (`1`, `2`, `3`…).

AI maps the number to the turf from the previous result set (scoped per session). AI confirms selection and moves to slot booking.

```
✅ You selected: Blaster Arena
📍 Paldi | ⭐4.8 | ₹1200/hr

Available slots today: 6PM, 7PM, 9PM
Enter your preferred time:
```

---

### 5.3 Time Booking Flow

**Step 1:** User enters a time (e.g., `7pm`, `19:00`, `7`).

**Step 2:** AI normalizes input to 24h format.

**Step 3:**
- If slot is available → proceed to confirmation.
- If slot is unavailable:

```
⚠️ 7PM is already booked.

Next available slots:
• 6PM (available)
• 9PM (available)

Which slot works for you?
```

**Conflict check:** Query DB for existing bookings on that turf + date + time before confirming.

---

### 5.4 Payment System

- Total: ₹1200/hr
- Advance (50%): ₹600 — collected via Razorpay before confirmation.
- Remaining (50%): ₹600 — paid at the turf.

**Payment flow:**
1. AI shows breakdown.
2. User confirms.
3. Razorpay checkout link/widget is surfaced in chat.
4. On payment success → webhook fires → booking is created in DB.
5. Booking status set to `PARTIAL`.

**Edge cases:**
- Payment initiated but not completed → slot not held. No ghost bookings.
- Payment failed → user gets retry option with same slot (held for 5 minutes via a lock mechanism).

---

### 5.5 Booking Confirmation

Sent immediately after payment success:

```
🎉 Booking Confirmed!

📋 Booking ID: B123
🏟️ Turf: Blaster Arena, Paldi
🕖 Slot: 7:00 PM – 8:00 PM
💰 Total: ₹1200
✅ Advance Paid: ₹600
⏳ Remaining at turf: ₹600
📌 Status: PARTIAL

See you on the turf! 🏏
```

Confirmation also sent via SMS (optional) and logged in DB.

---

### 5.6 Owner Dashboard

Real-time stats surfaced at a glance:

**Revenue Panel:**
- Total Revenue (all-time)
- Today's Revenue
- Pending Payments (sum of all remaining amounts)

**Booking Panel:**
- Today's Bookings (count)
- Booking list with: user name, turf, slot, advance paid, remaining, status

**Status Tags:**
- `ADVANCE PAID` — 50% collected, 50% pending
- `FULLY PAID` — 100% collected
- `CANCELLED` — booking voided

**Actions per booking:**
- Mark remaining as paid (offline collection confirmed)
- Cancel booking (with refund flag)

---

### 5.7 Turf Management (Owner)

Owner actions available in dashboard:

| Action | Behavior |
|--------|----------|
| Update Price | Instantly reflects in AI chat results for new bookings |
| Add New Turf | Goes live immediately with slot config |
| Delete Turf | Removed from discovery; existing bookings preserved |
| Toggle Slot Availability | Mark specific slots as closed/open |

All changes are persisted in DB and broadcast via WebSocket to active chat sessions.

---

### 5.8 Real-Time Sync

Every event triggers a real-time update:

| Event | Who sees it | Channel |
|-------|-------------|---------|
| New booking | Owner dashboard | WebSocket |
| Price update by owner | All active chat users | WebSocket |
| Slot booked | Other users looking at same turf | WebSocket |
| Payment marked complete | Dashboard updates | WebSocket |

---

## 6. User Flow

```
User opens chat
     ↓
Types /paldi
     ↓
AI returns turf list (sorted by rating/price)
     ↓
User types "1" → selects Blaster Arena
     ↓
AI shows available slots
     ↓
User types "7pm"
     ↓
[Slot available?]
  YES → AI shows payment breakdown
  NO  → AI suggests nearest open slots
     ↓
User confirms booking
     ↓
Razorpay checkout (₹600 advance)
     ↓
Payment success → Webhook fires
     ↓
Booking created in DB (status: PARTIAL)
     ↓
AI sends confirmation message
     ↓
Owner dashboard updates in real-time
```

---

## 7. Success Metrics

| Metric | Target |
|--------|--------|
| Booking completion rate | > 70% of initiated flows |
| Avg. time to book | < 3 minutes |
| Slot conflict rate | 0% |
| Dashboard update latency | < 2 seconds |
| Payment capture rate | > 90% of confirmed bookings |
| User drop-off point | < 10% at payment step |

---

# PART 2 — TECHNICAL REQUIREMENTS DOCUMENT (TRD)

---

## 1. System Architecture

```
┌────────────────────────────────────────────────────────────┐
│                        CLIENTS                             │
│   Chat UI (React)          Owner Dashboard (React)         │
└────────────┬───────────────────────────┬───────────────────┘
             │ REST / WebSocket          │ REST / WebSocket
┌────────────▼───────────────────────────▼───────────────────┐
│                     API GATEWAY (Node.js / Express)        │
│  /api/chat   /api/bookings   /api/turf   /api/dashboard    │
└────────────┬───────────────────────────┬───────────────────┘
             │                           │
   ┌─────────▼──────┐         ┌──────────▼──────────┐
   │   AI Engine    │         │   Business Logic     │
   │  (LLM + NLP)  │         │  (Booking / Payment) │
   └────────────────┘         └──────────────────────┘
             │                           │
   ┌─────────▼───────────────────────────▼──────────┐
   │              MongoDB / Firebase                 │
   │   Collections: turfs, bookings, users, owners  │
   └─────────────────────────────────────────────────┘
             │
   ┌─────────▼──────────┐     ┌──────────────────┐
   │  Razorpay Payment  │     │  WebSocket Server │
   │  (Webhook handler) │     │  (Socket.IO)      │
   └────────────────────┘     └──────────────────┘
```

---

## 2. Component Design

### 2.1 Chat UI (React)

- Chat bubble interface (user right, AI left).
- Renders AI responses as structured cards for turf lists and booking confirmations.
- Handles user input: free text + slash commands.
- Embeds Razorpay checkout widget inline.
- Connects to WebSocket for real-time slot invalidation (e.g., slot gets booked while user is browsing).

### 2.2 Owner Dashboard (React)

- Stats cards: Revenue, Bookings count, Pending, Completed.
- Booking table with filters (date, status, turf).
- Turf management panel: add/edit/delete.
- WebSocket connection for live updates.
- "Mark as Paid" button per booking row.

### 2.3 AI Engine (Node.js)

- Receives raw user messages.
- Maintains session state (which step of the flow the user is in).
- Calls LLM (e.g., Gemini/GPT) with structured system prompt + current session context.
- Parses LLM response and routes to correct handler (discovery, selection, booking, payment).

### 2.4 Booking Service (Node.js)

- Slot conflict check before confirming.
- Slot lock (TTL: 5 minutes) when payment initiated.
- Creates booking record after payment webhook.
- Emits WebSocket events on booking creation.

### 2.5 Payment Service (Node.js + Razorpay)

- Creates Razorpay order for 50% amount.
- Returns checkout session to frontend.
- Verifies webhook signature on callback.
- Marks booking as confirmed on success, releases lock on failure.

---

## 3. API Structure

### 3.1 Chat API

```
POST /api/chat/message
Body: { session_id, user_id, message }
Response: { reply, action, data }
```

`action` values: `SHOW_TURFS`, `SHOW_SLOTS`, `SHOW_PAYMENT`, `CONFIRM_BOOKING`, `SUGGEST_SLOTS`

---

### 3.2 Turf APIs

```
GET  /api/turfs?area=paldi            → List turfs by area
GET  /api/turfs/:id                   → Turf detail + available slots
POST /api/turfs                       → Add turf (owner only)
PUT  /api/turfs/:id                   → Update turf (price, slots)
DELETE /api/turfs/:id                 → Delete turf (owner only)
```

---

### 3.3 Booking APIs

```
POST /api/bookings/initiate
Body: { user_id, turf_id, slot, date }
Response: { booking_id, razorpay_order_id, amount }

POST /api/bookings/confirm
Body: { booking_id, razorpay_payment_id, razorpay_signature }
Response: { booking, status }

GET  /api/bookings?owner_id=x         → Owner: all bookings
GET  /api/bookings/:id                → Booking detail
PUT  /api/bookings/:id/mark-paid      → Owner marks remaining as paid
```

---

### 3.4 Dashboard API

```
GET /api/dashboard/:owner_id
Response: {
  total_revenue,
  today_bookings,
  pending_payments,
  completed_payments,
  bookings: [ ...list ]
}
```

---

### 3.5 Webhook

```
POST /api/payment/webhook             → Razorpay event handler
  → Verifies HMAC signature
  → On payment.captured: confirm booking, emit WS event
  → On payment.failed: release slot lock
```

---

## 4. Database Schema

### 4.1 `turfs` Collection

```json
{
  "_id": "turf_001",
  "name": "Blaster Arena",
  "area": "paldi",
  "rating": 4.8,
  "price_per_hour": 1200,
  "slots": ["18:00", "19:00", "21:00"],
  "owner_id": "owner_001",
  "is_active": true,
  "created_at": "2026-01-01T00:00:00Z"
}
```

---

### 4.2 `bookings` Collection

```json
{
  "_id": "B123",
  "user_id": "user_dev",
  "turf_id": "turf_001",
  "turf_name": "Blaster Arena",
  "date": "2026-04-05",
  "slot": "19:00",
  "total_amount": 1200,
  "advance_paid": 600,
  "remaining": 600,
  "status": "PARTIAL",
  "razorpay_order_id": "order_xyz",
  "razorpay_payment_id": "pay_abc",
  "created_at": "2026-04-03T14:00:00Z"
}
```

**Status enum:** `INITIATED` → `PARTIAL` → `FULLY_PAID` | `CANCELLED`

---

### 4.3 `slot_locks` Collection (TTL Index)

```json
{
  "_id": "lock_001",
  "turf_id": "turf_001",
  "date": "2026-04-05",
  "slot": "19:00",
  "user_id": "user_dev",
  "expires_at": "2026-04-03T14:05:00Z"
}
```

MongoDB TTL index on `expires_at` auto-deletes expired locks.

---

### 4.4 `users` Collection

```json
{
  "_id": "user_dev",
  "name": "Dev",
  "phone": "+919876543210",
  "session_state": {
    "step": "SLOT_SELECTION",
    "selected_turf_id": "turf_001",
    "area": "paldi"
  }
}
```

---

### 4.5 `owners` Collection

```json
{
  "_id": "owner_001",
  "name": "Rajesh",
  "turf_ids": ["turf_001", "turf_002"],
  "dashboard_stats": {
    "total_revenue": 50000,
    "today_bookings": 12,
    "pending_payments": 8,
    "completed_payments": 4
  }
}
```

---

## 5. AI Flow Logic

### 5.1 Session State Machine

```
States:
  IDLE → AREA_SELECTED → TURF_SELECTED → SLOT_SELECTED → PAYMENT_INITIATED → CONFIRMED

Transitions:
  IDLE + /paldi              → AREA_SELECTED (store area="paldi")
  AREA_SELECTED + "1"        → TURF_SELECTED (store turf_id)
  TURF_SELECTED + "7pm"      → SLOT_SELECTED (if available) OR SUGGEST_SLOTS
  SLOT_SELECTED + "confirm"  → PAYMENT_INITIATED
  PAYMENT_INITIATED + webhook→ CONFIRMED → IDLE
```

### 5.2 LLM Prompt Structure

Each message to the LLM includes:

```
SYSTEM:
You are TurfAce, a sports turf booking assistant.
Current session state: {state}
User context: {user_name, area, selected_turf, selected_slot}
Available turfs data: {JSON of turfs for the area}
Today's date: {date}

Rules:
- Never hallucinate slot availability. Only use data provided.
- Always respond in the format defined for the current state.
- If user input is ambiguous, ask exactly one clarifying question.
- Numbers 1-9 in AREA_SELECTED state = turf selection.
- Time inputs must be normalized to HH:MM 24h format.

USER: {message}
```

### 5.3 Intent Classification (Pre-LLM Filter)

Before sending to LLM, run a fast rule-based parser:

| Input Pattern | Intent |
|---------------|--------|
| `/paldi`, `/bopal`, etc. | `AREA_COMMAND` |
| Single digit `1`–`9` | `SELECTION` |
| Time pattern `7pm`, `19:00` | `TIME_INPUT` |
| `yes`, `confirm`, `ok` | `CONFIRM` |
| `cancel`, `back` | `CANCEL` |
| Anything else | `FREE_TEXT` → pass to LLM |

This reduces LLM calls for structured inputs and makes the system faster.

---

## 6. Real-Time System Design

### 6.1 WebSocket Events

All events use Socket.IO. Rooms are structured as:

- `owner:{owner_id}` — owner dashboard room
- `turf:{turf_id}:{date}` — users browsing a specific turf

**Event catalog:**

```javascript
// Emitted when a booking is confirmed
socket.to(`owner:${owner_id}`).emit('new_booking', { booking })

// Emitted when a slot is locked (payment initiated)
socket.to(`turf:${turf_id}:${date}`).emit('slot_locked', { slot })

// Emitted when slot lock expires or payment fails
socket.to(`turf:${turf_id}:${date}`).emit('slot_released', { slot })

// Emitted when owner updates turf price
socket.broadcast.emit('turf_updated', { turf_id, price_per_hour })

// Emitted when owner marks remaining payment as collected
socket.to(`owner:${owner_id}`).emit('payment_completed', { booking_id })
```

---

## 7. Slot Conflict Prevention Logic

```
FUNCTION checkAndLockSlot(turf_id, date, slot, user_id):

  1. Check bookings collection:
     IF booking exists WHERE turf_id=x AND date=x AND slot=x AND status IN [PARTIAL, FULLY_PAID]
     → RETURN { available: false }

  2. Check slot_locks collection:
     IF lock exists WHERE turf_id=x AND date=x AND slot=x AND expires_at > NOW()
     → RETURN { available: false, locked_by: user_id }

  3. Create slot lock:
     INSERT { turf_id, date, slot, user_id, expires_at: NOW() + 5min }

  4. → RETURN { available: true, lock_id }
```

This prevents race conditions where two users simultaneously try to book the same slot.

---

## 8. Payment Integration (Razorpay)

### 8.1 Order Creation

```javascript
const order = await razorpay.orders.create({
  amount: advance_amount * 100,  // in paise
  currency: "INR",
  receipt: booking_id,
  notes: { turf_id, slot, user_id }
});
```

### 8.2 Webhook Verification

```javascript
const expectedSignature = crypto
  .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
  .update(req.rawBody)
  .digest('hex');

if (expectedSignature !== req.headers['x-razorpay-signature']) {
  return res.status(400).json({ error: 'Invalid signature' });
}
```

### 8.3 On Payment Success

```javascript
// 1. Update booking status to PARTIAL
await Booking.updateOne({ _id: booking_id }, { status: 'PARTIAL', razorpay_payment_id });

// 2. Delete slot lock
await SlotLock.deleteOne({ turf_id, date, slot });

// 3. Emit real-time events
socket.to(`owner:${owner_id}`).emit('new_booking', { booking });
socket.to(`turf:${turf_id}:${date}`).emit('slot_booked', { slot });
```

---

## 9. Tech Stack Summary

| Layer | Technology | Rationale |
|-------|-----------|-----------|
| Frontend | React.js + Tailwind CSS | Fast to build, component-driven |
| Chat UI | Custom bubble component | No third-party chat dependency |
| Backend | Node.js + Express | Non-blocking I/O, fast for real-time |
| Database | MongoDB | Flexible schema, TTL indexes for locks |
| AI Layer | Gemini / GPT-4 via API | Handles free text, guided by state |
| Real-Time | Socket.IO | Easy rooms/events model |
| Payment | Razorpay | India-first, webhook support |
| Hosting | Vercel (FE) + Railway/Render (BE) | Fast hackathon deployment |

---

## 10. Environment Variables

```
MONGODB_URI=
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=
GEMINI_API_KEY=
JWT_SECRET=
FRONTEND_URL=
PORT=5000
```

---

## 11. Hackathon Scope (MVP vs Full)

### MVP (Ship in 24–48 hrs)

- Chat UI with /area commands and turf listing
- Slot selection + conflict check
- Razorpay 50% advance payment
- Booking confirmation
- Owner dashboard (read-only stats)
- WebSocket for dashboard updates

### Post-Hackathon / Full Version

- User auth (phone OTP)
- Multi-day booking
- Recurring bookings
- SMS confirmation via Twilio/MSG91
- Analytics charts in dashboard
- Multi-owner support
- Mobile app (React Native)

---

*Document ends. Build it. Win it.*
