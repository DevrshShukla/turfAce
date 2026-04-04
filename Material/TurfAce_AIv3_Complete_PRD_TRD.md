# TurfAce AI Booking Agent
## Complete PRD + TRD — Production-Grade Documentation
**Version:** 2.0 | **Stack:** React · Node.js · Supabase · Razorpay · Gemini AI
**Date:** April 2026 | **Status:** Hackathon-Ready / Investor-Ready

---

# PART 1 — PRODUCT REQUIREMENTS DOCUMENT (PRD)

---

## 1. Product Overview

TurfAce is an AI-powered sports turf booking chatbot that automates the entire booking journey — from discovery to payment to confirmation — inside a single conversational interface.

**The problem it eliminates:** Turf owners currently manage bookings via phone calls and WhatsApp. Users call multiple turfs to check availability, often during peak hours. Double bookings happen. Revenue is tracked on paper. There is no real-time visibility on either side.

**What TurfAce replaces:**
- Phone-based availability checks
- Manual slot reservation
- WhatsApp-based payment coordination
- Spreadsheet-based revenue tracking

**Core loop:** User discovers turf via command → selects slot → pays 50% advance online → gets instant confirmation → owner sees it live on dashboard.

---

## 2. Objectives

| Objective | Outcome |
|-----------|---------|
| Eliminate manual booking | 100% of bookings flow through chat |
| Real-time availability | Slot status reflects within 500ms of any change |
| Prevent double bookings | Zero conflicts via slot locking + DB constraint |
| Capture advance payment | 50% collected before confirmation, every time |
| Owner visibility | Live dashboard, no refresh needed |
| AI-guided discovery | User reaches payment step in ≤ 3 messages |

---

## 3. Target Users

### 3.1 Players / Organizers
- Age 18–35, urban, mobile-first
- Weekend cricket/football group organizers
- Currently booking via calls or WhatsApp
- Pain: No instant confirmation, frequent "slot already gone" situations
- Goal: Book a turf in under 2 minutes without calling anyone

### 3.2 Turf Owners
- Small-to-medium turf businesses in Tier 1 Indian cities
- Currently managing 10–30 bookings/day manually
- Pain: No centralized view, cash payment tracking is manual, double bookings cause disputes
- Goal: See all bookings + payments in real time, update pricing without developer help

---

## 4. Key Features

### 4.1 AI Chatbot Interaction

The entire booking flow runs through a chat interface. The AI maintains session state and guides users step by step. Users never need to visit a separate booking page or form.

The AI handles:
- Command parsing (`/paldi`, `/bopal`, `/thaltej`, `/satellite`, `/area`)
- Natural language time inputs (`7pm`, `evening`, `19:00`)
- Ambiguous input resolution (asks one clarifying question max)
- Session recovery if user drops mid-flow

---

### 4.2 Area-Based Commands

```
/area      → Shows all available areas
/paldi     → Lists turfs in Paldi
/bopal     → Lists turfs in Bopal
/thaltej   → Lists turfs in Thaltej
/satellite → Lists turfs in Satellite
```

Each command immediately returns a ranked turf list. No extra steps.

---

### 4.3 Turf Recommendation Logic

Turfs are ranked by: **Rating DESC → Price ASC** (lower price wins tie on equal rating).

Output format:
```
📍 Turfs in Paldi:

1. Blaster Arena  ⭐ 4.8 | ₹1200/hr | Slots: 6PM, 7PM, 9PM
2. CricBlaster    ⭐ 4.6 | ₹1000/hr | Slots: 5PM, 8PM

Reply with 1 or 2 to select.
```

Only turfs with `is_active = true` and at least one unbooked slot appear.

---

### 4.4 Smart Time Input

The AI accepts multiple time formats:
- `7pm` → 19:00
- `7:00 pm` → 19:00
- `19:00` → 19:00
- `evening` → suggests 6PM, 7PM options

Normalization happens server-side before any DB query.

---

### 4.5 Slot Conflict Handling

If the requested slot is unavailable (booked or locked):

```
⚠️ 7PM is already booked at Blaster Arena.

Nearest available slots:
• 6PM — available ✅
• 9PM — available ✅

Which works for you?
```

Suggestion logic: Sort available slots by `abs(requested_time - slot_time)` and return the 2 nearest.

---

### 4.6 Payment System

- Total: ₹1200/hr
- Advance (online, now): ₹600 via Razorpay
- Remaining (at turf, offline): ₹600

Payment is mandatory before confirmation. No "book now, pay later" loop.

**On payment success:** Booking status = `PARTIAL`, slot locked permanently.
**On payment failure/timeout:** Slot lock released after 5 minutes, slot opens for others.

---

### 4.7 Booking Confirmation

Sent immediately after Razorpay webhook confirms payment:

```
🎉 Booking Confirmed!

📋 Booking ID  : B123
🏟️ Turf        : Blaster Arena, Paldi
🕖 Slot        : 7:00 PM – 8:00 PM
💰 Total       : ₹1200
✅ Advance Paid: ₹600
⏳ Pay at turf : ₹600
📌 Status      : PARTIAL
```

---

### 4.8 Booking History

Users can type `/mybookings` to see past and upcoming bookings:

```
📋 Your Bookings:

1. Blaster Arena | 5 Apr | 7PM | PARTIAL
2. TurfX, Bopal  | 2 Apr | 6PM | FULLY PAID
```

---

### 4.9 Owner Dashboard

Live dashboard with:

- **Stats row:** Total Revenue | Today's Bookings | Pending Payments | Completed
- **Booking table:** User, Turf, Date, Slot, Advance Paid, Remaining, Status, Actions
- **Actions:** Mark Remaining as Paid | Cancel Booking
- **Turf panel:** Add / Edit / Delete turfs

All panels update via Supabase Realtime subscriptions — no manual refresh needed.

---

### 4.10 Turf Management

| Owner Action | System Behavior |
|-------------|----------------|
| Update price | New price reflects in AI responses instantly |
| Add new turf | Available in discovery immediately |
| Delete turf | Removed from listings; existing bookings preserved |
| Toggle slot | Specific slot marked unavailable |

---

### 4.11 Real-Time Sync

Every DB write triggers a Supabase Realtime event. Connected clients receive updates within ~500ms:

- New booking → Owner dashboard booking count increments
- Slot locked → Other users browsing same turf see slot as unavailable
- Price updated → Next AI response for that turf uses new price
- Payment marked complete → Dashboard row status updates live

---

## 5. User Flow (Step-by-Step)

```
Step 1: AREA SELECTION
  User: /paldi
  System: Queries turfs WHERE area='paldi' AND is_active=true
  AI: Returns ranked list of turfs with available slots

Step 2: TURF LISTING
  AI displays: name, rating, price, available slots
  Numbered list: 1, 2, 3...

Step 3: TURF SELECTION
  User: 1
  System: Maps to Blaster Arena, stores turf_id in session
  AI: Confirms selection, shows all available slots

Step 4: TIME INPUT
  User: 7pm
  System: Normalizes → 19:00

Step 5: SLOT VALIDATION
  System: Query bookings WHERE turf_id=x AND date=today AND slot='19:00'
          Query slot_locks WHERE turf_id=x AND slot='19:00' AND expires_at > NOW()
  Result: Available or Unavailable

Step 6: CONFLICT HANDLING
  If unavailable:
    System: Find 2 nearest open slots
    AI: Suggests alternatives
    User: Picks one
  If available:
    System: Creates slot_lock (TTL: 5 min)
    AI: Shows payment breakdown

Step 7: PAYMENT
  System: Creates Razorpay order for advance amount
  AI: Surfaces checkout link/widget in chat
  User: Completes payment

Step 8: BOOKING CONFIRMATION
  Razorpay: Fires payment.captured webhook
  System: Verifies HMAC → Creates booking record → Deletes slot_lock
  AI: Sends confirmation message to user

Step 9: DASHBOARD UPDATE
  Supabase Realtime: Broadcasts INSERT on bookings table
  Owner dashboard: Increments today_bookings, pending_payments
  Booking appears in table with status=PARTIAL
```

---

## 6. Success Metrics

| Metric | Target |
|--------|--------|
| Avg. booking completion time | < 2 minutes |
| Slot conflict rate | 0% |
| Payment capture rate | > 90% of initiated flows |
| Dashboard update latency | < 500ms |
| User drop-off at payment step | < 10% |
| AI intent recognition accuracy | > 95% for supported commands |
| Concurrent booking conflict | 0 successful double-bookings |

---

# PART 2 — TECHNICAL REQUIREMENTS DOCUMENT (TRD)

---

## 1. System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                          CLIENTS                                │
│                                                                 │
│   ┌─────────────────────┐      ┌──────────────────────────┐    │
│   │    Chat UI          │      │   Owner Dashboard        │    │
│   │    (React + Tailwind│      │   (React + Tailwind)     │    │
│   └──────────┬──────────┘      └────────────┬─────────────┘    │
└──────────────┼──────────────────────────────┼──────────────────┘
               │ REST + WebSocket             │ REST + Supabase RT
┌──────────────▼──────────────────────────────▼──────────────────┐
│                   API GATEWAY (Node.js / Express)               │
│                                                                 │
│   /api/chat     /api/bookings     /api/turfs     /api/dashboard │
└───────────┬───────────────────────────────────────────────────┘
            │
  ┌──────────▼──────────────────────────────────────────┐
  │                 CORE SERVICES                        │
  │                                                      │
  │  ┌─────────────┐  ┌──────────────┐  ┌────────────┐  │
  │  │  NLP Layer  │  │ Booking Svc  │  │ Payment Svc│  │
  │  │  (Intent +  │  │ (Conflict +  │  │ (Razorpay) │  │
  │  │   State)    │  │  Locking)    │  │            │  │
  │  └──────┬──────┘  └──────┬───────┘  └─────┬──────┘  │
  └─────────┼────────────────┼────────────────┼──────────┘
            │                │                │
  ┌─────────▼────────────────▼────────────────▼──────────┐
  │              AI ENGINE (Gemini / GPT-4)               │
  │  Prompt builder + context injection + response parser  │
  └─────────────────────────┬────────────────────────────┘
                            │
  ┌─────────────────────────▼────────────────────────────┐
  │                    SUPABASE                           │
  │   PostgreSQL DB  |  Realtime  |  Auth  |  Storage    │
  └──────────────────────────────────────────────────────┘
```

**Layer responsibilities:**

- **Chat UI:** Renders conversation, handles input, embeds Razorpay widget, subscribes to slot availability changes via Supabase Realtime.
- **Owner Dashboard:** Reads live booking + revenue data, subscribes to `bookings` table inserts/updates.
- **API Gateway:** Routes requests, enforces auth (JWT), validates input.
- **NLP Layer:** Classifies user intent, maintains session state per user.
- **Booking Service:** Slot validation, conflict detection, slot locking, booking creation.
- **Payment Service:** Creates Razorpay orders, verifies webhooks, updates booking status.
- **AI Engine:** Generates natural language responses using LLM with injected context.
- **Supabase:** Single source of truth. Handles persistence + real-time broadcasts.

---

## 2. Core Components

### 2.1 NLP Layer — Intent Detection

**Architecture:** Rule-based parser first, LLM fallback for free text.

**Rule-based patterns (fast, no LLM cost):**

```javascript
const INTENT_RULES = [
  { pattern: /^\/(area|paldi|bopal|thaltej|satellite)$/i, intent: 'AREA_COMMAND' },
  { pattern: /^[1-9]$/,                                   intent: 'SELECTION' },
  { pattern: /^(\d{1,2})(:\d{2})?\s*(am|pm)$/i,         intent: 'TIME_INPUT' },
  { pattern: /^(1[7-9]|2[0-3])(:00)?$/,                  intent: 'TIME_INPUT' },  // 24h
  { pattern: /^(yes|confirm|ok|book it|proceed)$/i,       intent: 'CONFIRM' },
  { pattern: /^(cancel|back|no|stop)$/i,                  intent: 'CANCEL' },
  { pattern: /^\/mybookings$/i,                            intent: 'BOOKING_HISTORY' },
  { pattern: /^\/help$/i,                                  intent: 'HELP' },
];

function detectIntent(message) {
  for (const rule of INTENT_RULES) {
    if (rule.pattern.test(message.trim())) return rule.intent;
  }
  return 'FREE_TEXT'; // → pass to LLM
}
```

**LLM fallback** handles queries like "show me turfs near paldi" or "I want to book for tomorrow evening" — LLM maps these to the correct intent + extracts entities.

---

### 2.2 State Manager

Each user session tracks a state machine. State is stored in Supabase `sessions` table (not in-memory, survives server restarts).

**Session schema:**
```json
{
  "session_id": "sess_dev_001",
  "user_id": "user_dev",
  "state": "SLOT_SELECTED",
  "context": {
    "area": "paldi",
    "turf_id": "turf_001",
    "turf_name": "Blaster Arena",
    "selected_slot": "19:00",
    "date": "2026-04-05",
    "lock_id": "lock_xyz"
  },
  "updated_at": "2026-04-03T14:00:00Z"
}
```

**State machine:**

```
IDLE
  ↓ /paldi
AREA_SELECTED
  ↓ "1"
TURF_SELECTED
  ↓ "7pm" + slot available
SLOT_SELECTED
  ↓ "confirm"
PAYMENT_INITIATED
  ↓ webhook: payment.captured
CONFIRMED → IDLE

Any state + "cancel" → IDLE (lock released if exists)
```

---

### 2.3 Recommendation Engine

**Input:** `area` string
**Output:** Turfs sorted by rating DESC, price ASC

```sql
SELECT id, name, area, rating, price_per_hour, available_slots
FROM turfs
WHERE area = $1
  AND is_active = true
ORDER BY rating DESC, price_per_hour ASC;
```

After fetching, filter `available_slots` to remove slots already in `bookings` or `slot_locks`:

```sql
-- Unavailable slots for today
SELECT time_slot FROM bookings
WHERE turf_id = $1
  AND booking_date = CURRENT_DATE
  AND status IN ('PARTIAL', 'FULLY_PAID')

UNION

SELECT time_slot FROM slot_locks
WHERE turf_id = $1
  AND expires_at > NOW();
```

Remove these from each turf's `available_slots` array before returning to AI.

---

### 2.4 Booking Engine

**Slot validation + locking (atomic):**

```sql
-- Run inside a transaction
BEGIN;

-- 1. Check no confirmed booking exists
SELECT 1 FROM bookings
WHERE turf_id = $1
  AND booking_date = $2
  AND time_slot = $3
  AND status IN ('PARTIAL', 'FULLY_PAID')
FOR UPDATE;

-- If row found → ABORT, return SLOT_TAKEN

-- 2. Check no active lock exists
SELECT 1 FROM slot_locks
WHERE turf_id = $1
  AND time_slot = $3
  AND expires_at > NOW()
FOR UPDATE;

-- If row found → ABORT, return SLOT_LOCKED

-- 3. Insert lock
INSERT INTO slot_locks (turf_id, time_slot, user_id, expires_at)
VALUES ($1, $3, $4, NOW() + INTERVAL '5 minutes');

COMMIT;
```

Using `FOR UPDATE` prevents race conditions when two transactions run simultaneously.

---

### 2.5 Payment Engine

**Order creation:**
```javascript
const order = await razorpay.orders.create({
  amount: advance_amount * 100,   // paise
  currency: 'INR',
  receipt: booking_id,
  notes: { turf_id, time_slot, user_id }
});
```

**Webhook verification:**
```javascript
const body = req.rawBody; // must be raw, not parsed
const signature = req.headers['x-razorpay-signature'];
const expected = crypto
  .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
  .update(body)
  .digest('hex');

if (expected !== signature) return res.status(400).end();
```

**On `payment.captured`:**
1. Verify signature
2. Extract `booking_id` from `receipt`
3. `INSERT INTO bookings (...)` with status `PARTIAL`
4. `DELETE FROM slot_locks WHERE turf_id=x AND time_slot=y`
5. Emit Supabase Realtime event (auto-triggered by DB insert)

---

### 2.6 Real-Time Engine

Supabase Realtime broadcasts PostgreSQL change events to subscribed clients.

**Client subscription (Owner Dashboard):**
```javascript
const channel = supabase
  .channel('bookings-live')
  .on('postgres_changes',
    { event: 'INSERT', schema: 'public', table: 'bookings' },
    (payload) => {
      updateDashboardStats(payload.new);
      appendBookingRow(payload.new);
    }
  )
  .on('postgres_changes',
    { event: 'UPDATE', schema: 'public', table: 'bookings' },
    (payload) => updateBookingRow(payload.new)
  )
  .subscribe();
```

**Client subscription (Chat UI — slot availability):**
```javascript
supabase
  .channel(`slots-${turf_id}-${date}`)
  .on('postgres_changes',
    { event: 'INSERT', schema: 'public', table: 'slot_locks',
      filter: `turf_id=eq.${turf_id}` },
    (payload) => markSlotUnavailable(payload.new.time_slot)
  )
  .subscribe();
```

---

## 3. Database Design (PostgreSQL via Supabase)

### 3.1 `turfs`

```sql
CREATE TABLE turfs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            TEXT NOT NULL,
  area            TEXT NOT NULL,
  rating          NUMERIC(2,1) NOT NULL CHECK (rating BETWEEN 0 AND 5),
  price_per_hour  INTEGER NOT NULL,
  available_slots TEXT[] NOT NULL DEFAULT '{}',
  owner_id        UUID REFERENCES owners(id),
  is_active       BOOLEAN NOT NULL DEFAULT true,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_turfs_area ON turfs(area) WHERE is_active = true;
```

---

### 3.2 `bookings`

```sql
CREATE TABLE bookings (
  id                  TEXT PRIMARY KEY,   -- e.g. B123
  turf_id             UUID REFERENCES turfs(id),
  user_id             UUID REFERENCES users(id),
  booking_date        DATE NOT NULL,
  time_slot           TIME NOT NULL,
  total_amount        INTEGER NOT NULL,
  advance_paid        INTEGER NOT NULL,
  remaining_amount    INTEGER NOT NULL,
  status              TEXT NOT NULL CHECK (status IN ('INITIATED','PARTIAL','FULLY_PAID','CANCELLED')),
  razorpay_order_id   TEXT,
  razorpay_payment_id TEXT,
  created_at          TIMESTAMPTZ DEFAULT NOW(),

  -- Hard constraint: no two confirmed bookings for same turf+date+slot
  UNIQUE (turf_id, booking_date, time_slot) DEFERRABLE INITIALLY DEFERRED
);
-- Note: UNIQUE constraint is the last line of defense. Slot locking is the first.

CREATE INDEX idx_bookings_turf_date ON bookings(turf_id, booking_date);
CREATE INDEX idx_bookings_user ON bookings(user_id);
```

---

### 3.3 `slot_locks`

```sql
CREATE TABLE slot_locks (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  turf_id     UUID REFERENCES turfs(id),
  time_slot   TIME NOT NULL,
  user_id     UUID REFERENCES users(id),
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE (turf_id, time_slot)  -- only one lock per slot at a time
);

-- Supabase scheduled function OR pg_cron to clean expired locks
CREATE OR REPLACE FUNCTION delete_expired_locks() RETURNS void AS $$
  DELETE FROM slot_locks WHERE expires_at < NOW();
$$ LANGUAGE sql;
```

---

### 3.4 `users`

```sql
CREATE TABLE users (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT,
  phone       TEXT UNIQUE,
  email       TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);
```

---

### 3.5 `sessions`

```sql
CREATE TABLE sessions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID REFERENCES users(id),
  state       TEXT NOT NULL DEFAULT 'IDLE',
  context     JSONB NOT NULL DEFAULT '{}',
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE UNIQUE INDEX idx_sessions_user ON sessions(user_id);
```

---

### 3.6 `owners`

```sql
CREATE TABLE owners (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT NOT NULL,
  email       TEXT UNIQUE NOT NULL,
  phone       TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);
```

---

## 4. Algorithms

### 4.1 Intent Detection Algorithm

```
INPUT: raw_message (string)

1. Trim whitespace, lowercase
2. Run through INTENT_RULES array in order
3. First matching pattern → return intent
4. No match → return 'FREE_TEXT'
5. FREE_TEXT → send to LLM with current session context
6. LLM returns structured JSON: { intent, entities }
7. Merge entities into session context
```

**Why rule-first:** Structured inputs (`/paldi`, `1`, `7pm`) hit 90% of cases. LLM only called for true natural language — reduces latency and API cost.

---

### 4.2 Recommendation Algorithm

```
INPUT: area (string), date (date)

1. SELECT turfs WHERE area=$1 AND is_active=true ORDER BY rating DESC, price ASC
2. For each turf:
   a. Fetch booked slots for date
   b. Fetch locked slots for date
   c. available = turf.available_slots - booked - locked
   d. If available is empty → skip turf
3. Return filtered, ranked list with available slots attached
```

---

### 4.3 Conflict Detection Algorithm

```
INPUT: turf_id, date, time_slot, user_id

BEGIN TRANSACTION (SERIALIZABLE isolation)

  check1 = SELECT COUNT(*) FROM bookings
           WHERE turf_id=$1 AND booking_date=$2 AND time_slot=$3
             AND status IN ('PARTIAL','FULLY_PAID')

  IF check1 > 0: ROLLBACK → return { conflict: true, reason: 'BOOKED' }

  check2 = SELECT COUNT(*) FROM slot_locks
           WHERE turf_id=$1 AND time_slot=$3 AND expires_at > NOW()

  IF check2 > 0: ROLLBACK → return { conflict: true, reason: 'LOCKED' }

  INSERT INTO slot_locks (turf_id, time_slot, user_id, expires_at)
  VALUES ($1, $3, $4, NOW() + '5 minutes')

COMMIT

return { conflict: false, lock_created: true }
```

---

### 4.4 Nearest Slot Algorithm

```
INPUT: requested_time (minutes from midnight), available_slots (array of times)

1. Convert requested_time to minutes: e.g., 7PM = 19*60 = 1140
2. For each slot in available_slots:
   slot_minutes = slot_hour * 60
   distance = abs(requested_time - slot_minutes)
3. Sort by distance ASC
4. Return top 2 results

Example:
  requested = 19:00 (1140 min)
  slots     = [18:00(1080), 21:00(1260)]
  distances = [60, 120]
  result    = [18:00, 21:00]  ← nearest first
```

---

### 4.5 Slot Locking

```
LOCK LIFECYCLE:

CREATE:  When user confirms slot selection, before payment
         expires_at = NOW() + 5 min
         UNIQUE constraint prevents two locks on same slot

EXTEND:  Not supported. User must restart if payment takes > 5 min.

RELEASE (automatic):
         pg_cron job runs every minute: DELETE WHERE expires_at < NOW()
         Supabase Realtime broadcasts DELETE → chat UI shows slot as available

RELEASE (manual):
         On payment failure webhook → DELETE lock immediately (don't wait for TTL)
         On user /cancel → DELETE lock for that user's session

CONVERT:
         On payment success → DELETE lock, INSERT booking
         Both in same transaction to prevent gap
```

---

## 5. Real-Time Data Flow

### 5.1 Booking → Dashboard Update

```
User pays ₹600 via Razorpay
       ↓
Razorpay fires webhook: POST /api/payment/webhook
       ↓
Server verifies HMAC signature
       ↓
Transaction: INSERT booking + DELETE slot_lock
       ↓
Supabase Realtime detects INSERT on bookings table
       ↓
Broadcasts to channel: 'bookings-live'
       ↓
Owner dashboard receives event (< 500ms)
       ↓
UI: today_bookings++, pending_payments++, new row appears in table
```

### 5.2 Turf Delete → Instant Removal from UI

```
Owner clicks Delete on Turf X
       ↓
PATCH /api/turfs/:id  →  SET is_active = false  (soft delete)
       ↓
Supabase Realtime: UPDATE on turfs
       ↓
Chat UI: Removes turf from current area listing
       ↓
If a user is mid-booking this turf:
  → System detects turf is_active=false at slot validation step
  → Returns: "This turf is no longer available. Here are alternatives."
  → Session reset to AREA_SELECTED state
```

### 5.3 Price Update → Immediate Reflection

```
Owner updates price of Blaster Arena: ₹1200 → ₹1400
       ↓
PATCH /api/turfs/:id  →  UPDATE price_per_hour = 1400
       ↓
Supabase Realtime: UPDATE on turfs
       ↓
Chat UI: Caches invalidated — next /paldi command returns ₹1400
       ↓
Users mid-flow (already selected turf):
  If at SLOT_SELECTED state → show updated price at payment step
  If already at PAYMENT_INITIATED → keep original price (order already created)
```

---

## 6. API Design

### 6.1 GET /api/turfs

```
GET /api/turfs?area=paldi&date=2026-04-05

Response 200:
[
  {
    "id": "turf_001",
    "name": "Blaster Arena",
    "area": "paldi",
    "rating": 4.8,
    "price_per_hour": 1200,
    "available_slots": ["18:00", "21:00"]  // 19:00 already filtered out
  },
  ...
]
```

---

### 6.2 POST /api/chat/message

```
POST /api/chat/message
Body: { "session_id": "sess_001", "user_id": "user_dev", "message": "/paldi" }

Response 200:
{
  "reply": "📍 Turfs in Paldi:\n1. Blaster Arena ⭐4.8...",
  "action": "SHOW_TURFS",
  "data": { "turfs": [...] },
  "new_state": "AREA_SELECTED"
}
```

---

### 6.3 POST /api/bookings/initiate

```
POST /api/bookings/initiate
Body: { "user_id": "user_dev", "turf_id": "turf_001", "time_slot": "19:00", "date": "2026-04-05" }

Response 200:
{
  "booking_id": "B123",
  "razorpay_order_id": "order_xyz",
  "amount": 600,
  "currency": "INR",
  "key_id": "rzp_live_xxx"
}

Response 409 (slot conflict):
{
  "error": "SLOT_UNAVAILABLE",
  "reason": "BOOKED",
  "alternatives": ["18:00", "21:00"]
}
```

---

### 6.4 POST /api/payment/webhook

```
POST /api/payment/webhook
Headers: x-razorpay-signature: <hmac>
Body: { "event": "payment.captured", "payload": { "payment": { ... } } }

Response 200: { "status": "ok" }
Response 400: { "error": "Invalid signature" }
Response 500: { "error": "Booking creation failed" }
```

---

### 6.5 POST /api/lock-slot

```
POST /api/lock-slot
Body: { "turf_id": "turf_001", "time_slot": "19:00", "user_id": "user_dev", "date": "2026-04-05" }

Response 200: { "lock_id": "lock_abc", "expires_at": "2026-04-03T14:05:00Z" }
Response 409: { "error": "SLOT_LOCKED", "retry_after_seconds": 240 }
```

---

### 6.6 DELETE /api/turfs/:id

```
DELETE /api/turfs/:id
Headers: Authorization: Bearer <owner_jwt>

Response 200: { "message": "Turf deactivated" }
Response 403: { "error": "Not your turf" }
Response 404: { "error": "Turf not found" }
```

---

### 6.7 PATCH /api/turfs/:id

```
PATCH /api/turfs/:id
Headers: Authorization: Bearer <owner_jwt>
Body: { "price_per_hour": 1400 }   // or any turf fields

Response 200: { "turf": { updated turf object } }
Response 403: { "error": "Not your turf" }
```

---

### 6.8 GET /api/dashboard/:owner_id

```
GET /api/dashboard/:owner_id
Headers: Authorization: Bearer <owner_jwt>

Response 200:
{
  "total_revenue": 50000,
  "today_bookings": 12,
  "pending_payments": 4800,
  "completed_payments": 45200,
  "bookings": [
    {
      "id": "B123",
      "user_name": "Dev",
      "turf_name": "Blaster Arena",
      "booking_date": "2026-04-05",
      "time_slot": "19:00",
      "advance_paid": 600,
      "remaining_amount": 600,
      "status": "PARTIAL"
    }
  ]
}
```

---

## 7. Edge Cases

### 7.1 User Errors

| Error | Detection | Response |
|-------|-----------|----------|
| Invalid command (`/xyz`) | Pattern mismatch | "Unknown command. Type /area to see locations." |
| Number out of range (`5` when only 2 turfs) | `index >= list.length` | "Please enter 1 or 2." |
| Wrong time format (`thirteen`) | Time parse fails | "I didn't catch that time. Try something like 7PM or 19:00." |
| Time outside operating hours (`3am`) | `slot < 06:00 OR slot > 23:00` | "Turfs operate 6AM–11PM. What time works?" |

---

### 7.2 Booking Issues

**Slot already booked:**
- System queries DB before any user-facing response
- Returns top 2 nearest alternatives immediately
- Never tells user "try again" without giving options

**Slot locked by another user:**
- Check `expires_at` — if < 2 min remaining, tell user: "This slot is being confirmed by another user. It may open up in ~2 minutes. Want me to check again or pick another slot?"
- Never expose other user's identity

**Turf deleted mid-booking:**
- At payment step, re-validate `is_active` before creating Razorpay order
- If inactive: cancel session, refund if order already created, suggest alternatives in same area

---

### 7.3 Payment Issues

| Scenario | Handling |
|----------|----------|
| Payment initiated, user closes browser | Slot lock holds for 5 min, then auto-releases |
| Payment failed (`payment.failed` webhook) | Delete slot_lock immediately, notify user, offer retry |
| Webhook delayed (> 10 min) | Slot lock already expired; re-check slot availability before confirming booking |
| Duplicate webhook (Razorpay retry) | Check `razorpay_payment_id` uniqueness before inserting booking |
| Webhook signature invalid | Reject with 400, log for audit, do NOT process |
| Razorpay API down | Surface human-readable error: "Payment system is temporarily unavailable. Your slot is held for 5 minutes." |

---

### 7.4 Database Issues

**Supabase connection failure:**
- API returns 503 with `retry_after: 30`
- Chat UI shows: "We're having a connectivity issue. Please try again in a moment."
- No partial state written — all operations in transactions

**Duplicate booking attempt (race condition — two simultaneous requests):**
1. Both hit `/api/lock-slot` simultaneously
2. DB transaction with `SERIALIZABLE` isolation + `UNIQUE(turf_id, time_slot)` on slot_locks
3. First transaction succeeds, second gets unique violation → returns 409
4. One user wins, other gets alternative suggestions
5. DB-level UNIQUE on bookings table is final backstop

---

### 7.5 Owner Conflicts

**Price changed while user is at payment step:**
- If Razorpay order already created → honor original price (order is immutable)
- If order not yet created → re-fetch price and show user: "Note: Price was just updated to ₹1400/hr. Advance: ₹700."

**Owner deletes turf while user is booking it:**
- User at SLOT_SELECTED: Notified at payment initiation step, session reset
- User at PAYMENT_INITIATED: Razorpay order already created with amount, let payment complete, then auto-cancel booking and trigger refund flag in dashboard
- Dashboard: Cancelled bookings show with `CANCELLED_BY_OWNER` tag

**Owner changes slot availability (closes a slot):**
- If that slot is currently locked by a user → do not remove; lock takes priority
- After lock expires, slot is closed

---

### 7.6 Concurrency (Multiple Users, Same Slot)

```
T=0ms:  User A and User B both see slot 19:00 as available
T=50ms: User A sends confirm → hits /api/lock-slot
T=55ms: User B sends confirm → hits /api/lock-slot

DB Transaction A:
  SELECT (no lock, no booking) → INSERT lock → COMMIT ✅

DB Transaction B (SERIALIZABLE, sees A's committed lock):
  SELECT → lock EXISTS → ROLLBACK ❌
  → Returns 409 → AI suggests 18:00 or 21:00 to User B
```

This is guaranteed by PostgreSQL `SERIALIZABLE` isolation. No application-level mutex needed.

---

## 8. Security + Performance

### 8.1 Security

| Concern | Mitigation |
|---------|-----------|
| Unauthorized owner actions | JWT with `owner_id` claim; all turf mutations verify `owner_id = turfs.owner_id` |
| Webhook spoofing | HMAC-SHA256 signature verification on every Razorpay webhook |
| SQL injection | All queries use parameterized statements (Supabase client) |
| Session hijacking | Session IDs are UUID v4; bound to `user_id` in DB |
| Slot lock abuse | One active lock per user enforced at DB level (`UNIQUE(user_id)` on slot_locks optional, or app-level check) |

### 8.2 Performance

| Optimization | Detail |
|-------------|--------|
| Intent parsing | Rule-based for 90% of inputs — zero LLM latency for structured commands |
| DB indexes | `idx_turfs_area`, `idx_bookings_turf_date`, `idx_bookings_user` |
| Supabase connection pooling | PgBouncer enabled on Supabase by default |
| Realtime subscriptions | Scoped by table + filter — not broadcasting all rows to all clients |
| LLM calls | Only on `FREE_TEXT` intent — all structured flows bypass LLM |
| Response caching | Turf list per area cached for 60 seconds (Redis or in-memory), invalidated on turf UPDATE |

---

## 9. Testing Strategy

### 9.1 Unit Tests

```
NLP Layer:
  ✓ /paldi → AREA_COMMAND
  ✓ "1" → SELECTION
  ✓ "7pm" → TIME_INPUT, normalized to 19:00
  ✓ "xyz" → FREE_TEXT
  ✓ "cancel" → CANCEL

Recommendation Engine:
  ✓ Returns turfs sorted by rating DESC, price ASC
  ✓ Excludes booked slots from available_slots
  ✓ Excludes inactive turfs
  ✓ Returns empty array for area with no active turfs

Nearest Slot Algorithm:
  ✓ 19:00 requested, [18:00, 21:00] available → [18:00, 21:00]
  ✓ 20:00 requested, [18:00, 21:00] available → [21:00, 18:00]
  ✓ Single slot available → returns that slot only

Payment:
  ✓ Advance = Math.floor(total / 2) for odd amounts
  ✓ Webhook signature verification (valid + invalid cases)
  ✓ Duplicate payment_id rejected
```

### 9.2 Integration Tests

```
Booking Flow:
  ✓ Full happy path: area → select → slot → lock → payment → confirmation
  ✓ Slot conflict: unavailable slot → alternatives returned
  ✓ Payment failure → slot lock deleted → slot available again
  ✓ Webhook delay > TTL → slot re-validated before booking creation

Concurrency:
  ✓ Simultaneous lock requests for same slot → only one succeeds
  ✓ Simultaneous booking inserts → UNIQUE constraint rejects second
  ✓ Lock expiry during payment → booking fails gracefully

Owner Dashboard:
  ✓ New booking appears in < 1 second via Realtime
  ✓ Mark as paid → status updates to FULLY_PAID in < 500ms
  ✓ Turf delete → removed from AI listings on next query
```

### 9.3 Real-Time Validation

```
WebSocket / Realtime:
  ✓ Two browser tabs open on same turf → Tab A books → Tab B sees slot disappear
  ✓ Owner updates price → Active chat session shows new price on next turf query
  ✓ Owner marks payment complete → Dashboard updates without refresh
  ✓ Slot lock expiry → Supabase DELETE event → UI re-marks slot as available
```

---

## 10. Demo Conversation Flow

```
USER:   /paldi

AI:     📍 Turfs in Paldi:

        1. Blaster Arena  ⭐ 4.8 | ₹1200/hr | Slots: 6PM, 7PM, 9PM
        2. CricBlaster    ⭐ 4.6 | ₹1000/hr | Slots: 5PM, 8PM

        Reply with 1 or 2 to select a turf.

─────────────────────────────────────────────────────────

USER:   1

AI:     ✅ You selected: Blaster Arena
        📍 Paldi | ⭐ 4.8 | ₹1200/hr

        Available slots today:
        • 6:00 PM
        • 7:00 PM
        • 9:00 PM

        Enter your preferred time:

─────────────────────────────────────────────────────────

USER:   7pm

        [System: Normalizes to 19:00]
        [System: Checks bookings + slot_locks → slot 19:00 AVAILABLE]
        [System: Creates slot_lock, expires in 5 min]

AI:     🔒 Slot locked for 5 minutes.

        📋 Booking Summary:
        🏟️  Blaster Arena, Paldi
        🕖  7:00 PM – 8:00 PM | April 5, 2026
        💰  Total: ₹1200
        ✅  Pay now (advance): ₹600
        ⏳  Pay at turf: ₹600

        Confirm and proceed to payment?
        Type YES to continue.

─────────────────────────────────────────────────────────

USER:   yes

        [System: Creates Razorpay order for ₹600]

AI:     💳 Complete your payment below:
        [Razorpay checkout widget renders inline]

─────────────────────────────────────────────────────────

        [User completes payment on Razorpay]
        [Razorpay fires webhook: payment.captured]
        [System: Verifies signature → Creates booking B123 → Deletes slot_lock]
        [Supabase Realtime: INSERT on bookings → Owner dashboard updates]

AI:     🎉 Booking Confirmed!

        📋 Booking ID  : B123
        🏟️  Turf        : Blaster Arena, Paldi
        🕖  Slot        : 7:00 PM – 8:00 PM | April 5, 2026
        💰  Total       : ₹1200
        ✅  Advance Paid: ₹600
        ⏳  Pay at turf : ₹600
        📌  Status      : PARTIAL

        See you on the turf! 🏏

─────────────────────────────────────────────────────────

OWNER DASHBOARD (simultaneously):
        Today's Bookings:  12 → 13
        Pending Payments:  ₹4800 → ₹5400
        New row appears:   Dev | Blaster Arena | 7PM | ₹600 paid | PARTIAL
```

---

## 11. Environment Variables

```env
# Supabase
SUPABASE_URL=https://xyz.supabase.co
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Razorpay
RAZORPAY_KEY_ID=rzp_live_xxx
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=

# AI
GEMINI_API_KEY=
# OR
OPENAI_API_KEY=

# Auth
JWT_SECRET=

# App
PORT=5000
FRONTEND_URL=https://turfaceai.vercel.app
NODE_ENV=production
```

---

## 12. Tech Stack Summary

| Layer | Technology | Why |
|-------|-----------|-----|
| Frontend | React.js + Tailwind CSS | Fast build, component-driven |
| Backend | Node.js + Express | Non-blocking I/O, ideal for real-time |
| Database | Supabase (PostgreSQL) | Built-in Realtime, Row Level Security, hosted |
| AI | Gemini Pro / GPT-4 | Natural language fallback + response generation |
| Real-Time | Supabase Realtime | Replaces Socket.IO — integrated with DB |
| Payment | Razorpay | India-first, webhook support, UPI/cards |
| Auth | Supabase Auth | JWT-based, built-in |
| Hosting | Vercel (FE) + Railway (BE) | Zero-config, fast deploy for hackathon |

---

## 13. MVP vs Full Product Scope

### MVP — Ship in 24–48 Hours

- Chat UI with command-based flow
- Turf listing + recommendation engine
- Slot selection + conflict detection + slot locking
- Razorpay 50% advance payment
- Booking confirmation
- Owner dashboard (live stats + booking list)
- Supabase Realtime for dashboard updates

### Post-Hackathon

- OTP-based phone auth for users
- SMS booking confirmation (MSG91 / Twilio)
- Multi-date + recurring bookings
- Turf reviews and ratings
- Analytics charts in dashboard
- Multi-owner support (SaaS model)
- React Native mobile app
- Refund automation via Razorpay Refunds API

---

*Document complete. Every section is implementation-ready. Build it.*
