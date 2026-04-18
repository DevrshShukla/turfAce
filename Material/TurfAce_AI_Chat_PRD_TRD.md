# TurfAce AI Agent — PRD + TRD
**Version:** 1.0 | **Status:** Implementation-Ready
**Stack:** React · Supabase Edge Functions · GPT-4o-mini · Razorpay · Redis · Supabase PostgreSQL

---

# PART 1 — PRODUCT REQUIREMENTS DOCUMENT (PRD)

---

## 1. Problem Statement

### The Current Reality of Turf Booking in India

Sports turf booking today is broken at every step:

**No centralized discovery.** There is no single place where a player can see all available turfs in their area with real-time availability. Players call 3–5 turfs, get busy signals, ask WhatsApp groups, and often give up. Turfs lose bookings to this friction every day.

**Multi-step booking friction.** The manual process involves: search Google → find number → call → check availability → negotiate price → confirm verbally → share UPI → wait for confirmation. That is 8–12 friction points before a booking is made. Most players drop off before completing this.

**No real-time availability.** A turf owner with 3 courts and 14 available slots has no way to broadcast real-time availability. A caller booking Court A at 7 PM doesn't know Court B is free. A player calling at 6:59 PM may book a slot already verbally committed to someone else.

**Double booking.** Verbal booking without atomically locking a slot means the same slot gets promised to two players. This damages trust, causes conflict, and costs the turf owner both bookings.

**No intelligent recommendations.** Even if a player finds a turf listing, there is no system that understands "I want a 5-a-side football turf under ₹800 in Andheri at 8 PM on Friday" and returns ranked, available results.

---

## 2. Product Objectives

| # | Objective | Measurable Target |
|---|-----------|-------------------|
| O1 | Reduce booking time | < 60 seconds from first message to payment confirmation |
| O2 | Enable AI-based discovery | Natural language queries resolve to ranked turf results in < 2s |
| O3 | Prevent double booking | 0 double bookings via Redis slot lock + DB atomic constraint |
| O4 | Owner visibility | Turf owners see all confirmed bookings in real-time dashboard |
| O5 | Payment integration | 100% of bookings paid and verified via Razorpay before confirmation |

---

## 3. User Types

### 3.1 Players (Primary Users)

**Who they are:** Amateur and recreational sports players, aged 18–35, looking to book a turf for football, cricket, badminton, or box cricket with friends or a team.

**Goals:**
- Find an available turf near them at a specific time without calling multiple places.
- Book and pay in one flow, in under a minute.
- Get a confirmation they can show at the venue.
- Reschedule or cancel without calling anyone.

**Pain points:**
- Don't know which turfs are available right now.
- Hate calling and being put on hold.
- Fear double bookings after paying.
- No receipt or booking reference after verbal confirmation.

**Expected behavior in TurfAce:**
- Opens chat, types intent in plain language.
- Selects from ranked options.
- Pays via Razorpay.
- Receives email confirmation.
- Done.

---

### 3.2 Turf Owners

**Who they are:** Individuals or businesses that own and operate one or more sports turfs. Typically non-technical. Currently manage bookings via WhatsApp, phone calls, or a physical register.

**Goals:**
- Never miss a booking or double-book a slot.
- See all upcoming bookings in one place.
- Collect payment upfront — no no-shows.
- List their turf with minimal setup.

**Pain points:**
- Managing 3–4 courts across a full day manually is error-prone.
- No way to see real-time booking status across courts.
- Collecting payment after the fact leads to no-shows.
- No analytics on peak hours, popular sports, or revenue.

**Expected behavior in TurfAce:**
- Registers turf via owner onboarding form.
- Configures courts, time slots, sports, pricing.
- Monitors bookings via owner dashboard (no chat needed).
- Gets notified when a booking is confirmed.

---

## 4. User Journey (Detailed)

### 4.1 Player Booking Journey

```
Step 1: Entry
  User opens TurfAce web app → lands on chat interface
  System greets: "Hey! Where do you want to play, and when?"

Step 2: Intent Collection
  User types: "football turf in Bandra tomorrow at 7pm, under 600"
  AI parses: area=Bandra, sport=football, date=tomorrow, time=19:00, budget=600
  System replies: "Got it — looking for football turfs in Bandra available at 7 PM tomorrow…"

Step 3: Turf Fetch + Ranking
  Backend queries DB: turfs WHERE area=Bandra AND sport INCLUDES football
  Slot availability checked for date=tomorrow, time=19:00–20:00
  Ranking engine scores each result
  System returns top 3 ranked options with name, price, rating, distance

Step 4: Turf Selection
  System displays: "Here are your top options:"
  [1] GreenField Sports — ₹550/hr ⭐ 4.7 — Bandra West
  [2] PlayZone Court A — ₹600/hr ⭐ 4.5 — Bandra East
  [3] AceArena — ₹500/hr ⭐ 4.2 — Khar

  User replies: "1" or "GreenField"
  AI classifies intent: SELECT_TURF, selection=1

Step 5: Slot Confirmation
  Backend checks: is GreenField, football court, 7–8 PM tomorrow still available?
  → Available: Redis lock placed (TTL: 10 minutes)
  System replies: "GreenField Sports is available at 7–8 PM tomorrow for ₹550.
                  Shall I confirm this booking?"

Step 6: Booking Confirmation
  User: "Yes, confirm"
  AI classifies: CONFIRM_BOOKING
  Backend: creates booking record (status='pending'), creates Razorpay order
  System: "Perfect. Tap below to pay ₹550 and lock your slot."
  [Pay Now] button rendered in chat

Step 7: Payment
  User taps Pay Now → Razorpay modal opens
  User pays via UPI / card / wallet
  Razorpay fires success callback → frontend calls /payments/verify

Step 8: Verification + Confirmation
  Backend: HMAC verified → booking updated to status='confirmed'
  Redis lock released (slot now permanently claimed in DB)
  Email sent to user (booking invoice)
  Chat updates: "✅ Booked! GreenField Sports, 7–8 PM tomorrow. Booking ID: #TRF-2891"

Step 9: Done
  Total elapsed time: < 60 seconds
```

---

## 5. Functional Requirements

| ID | Requirement |
|----|-------------|
| FR-01 | Natural language chat interface processes booking intent in < 2 seconds |
| FR-02 | AI returns structured JSON with intent, params, and reply — no free-form text output to backend |
| FR-03 | Turf search filters by area, sport, date/time, and budget |
| FR-04 | Search results are ranked by rating (40%), price factor (35%), availability (25%) |
| FR-05 | Slot availability is checked in real-time before presenting options |
| FR-06 | A Redis lock is placed on a selected slot for 10 minutes during payment flow |
| FR-07 | Booking is only confirmed after Razorpay HMAC signature verification |
| FR-08 | Booking confirmation email is sent asynchronously after payment verification |
| FR-09 | Owner dashboard shows all confirmed bookings for their turfs in real-time |
| FR-10 | Duplicate booking attempts are rejected at DB level (unique constraint on confirmed slots) |
| FR-11 | All protected routes require authenticated session (JWT) |
| FR-12 | Conversation state is maintained per session using a state machine (IDLE → SUCCESS) |

---

## 6. Non-Functional Requirements

| Category | Requirement |
|----------|-------------|
| Latency | AI response < 1.5s. /chat/message E2E < 2s. Payment verification < 500ms. |
| Availability | 99.9% uptime. Supabase Edge Functions are globally distributed. |
| Scalability | Stateless backend. Redis handles concurrent slot locks. DB handles concurrent writes via constraints. |
| Security | No Razorpay secrets on frontend. JWT on all authenticated routes. Rate limiting on /chat. |
| Reliability | Razorpay webhook as fallback for all payment confirmations. Email failure never blocks booking. |
| Observability | All chat sessions, intent classifications, booking events, and payment events logged. |

---

## 7. Success Metrics

| Metric | Target | How Measured |
|--------|--------|--------------|
| Booking success rate | > 85% of initiated bookings complete | bookings WHERE status='confirmed' / total sessions with CONFIRM_BOOKING intent |
| Avg booking time | < 60 seconds | Timestamp from first message to booking confirmation |
| AI intent accuracy | > 92% | Human-labeled test set; weekly eval |
| Double booking rate | 0 | DB constraint violations logged |
| DAU (at scale) | — | Auth session count per day |
| Email delivery rate | > 98% | Resend delivery logs |

---

## 8. Future Scope

| Feature | Description |
|---------|-------------|
| WhatsApp Bot | Same AI agent via WhatsApp Business API — zero app install required |
| AI Recommendations | "You usually book at 7 PM on weekends — want me to find a turf for this Saturday?" |
| Subscriptions | Weekly/monthly slot reservations for regular players or teams |
| Multi-city Expansion | Geo-based turf discovery beyond current city |
| Owner Analytics | Revenue by court, peak hours, sport breakdown, cancellation rate |
| Cancellation + Refunds | Razorpay refund API integration, policy enforcement |
| Team Booking | One player books for a team; others split payment via UPI collect |

---
---

# PART 2 — TECHNICAL REQUIREMENTS DOCUMENT (TRD)

---

## 1. System Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│                 React Frontend                                   │
│  Chat UI · Dashboard (User) · Dashboard (Owner)                 │
│  Razorpay Checkout.js (CDN)                                      │
└─────────────────────┬────────────────────────────────────────────┘
                      │ HTTPS
                      ▼
┌──────────────────────────────────────────────────────────────────┐
│             Supabase Edge Functions (Deno Runtime)               │
│                                                                  │
│  /chat/message      → Command Parser → AI Layer → Logic Engine  │
│  /turfs/search      → DB Query → Ranking Engine                 │
│  /bookings          → Booking CRUD                              │
│  /payments/create-order → Razorpay API                          │
│  /payments/verify   → HMAC Verify → DB Update → Email Trigger   │
│  /webhook           → Razorpay server-to-server fallback        │
└──────┬────────────────┬──────────────────────────┬──────────────┘
       │                │                          │
       ▼                ▼                          ▼
┌────────────┐  ┌───────────────┐      ┌──────────────────────────┐
│ OpenAI API │  │  Redis        │      │  Supabase PostgreSQL     │
│ GPT-4o-mini│  │  Slot locks   │      │  users, profiles, turfs, │
│ Intent+JSON│  │  Session state│      │  bookings, payments,     │
└────────────┘  └───────────────┘      │  email_logs              │
                                       └──────────────────────────┘
                                                 │
                                                 ▼
                                       ┌──────────────────────────┐
                                       │ Razorpay + Resend        │
                                       └──────────────────────────┘
```

**Layer Responsibilities:**

| Layer | Owns |
|-------|------|
| React Frontend | Chat UI rendering, Razorpay SDK init, session management, dashboard display |
| Edge Functions | All server-side logic: AI orchestration, booking operations, payment processing |
| OpenAI GPT-4o-mini | Intent classification + parameter extraction + reply generation ONLY |
| Redis | Temporary slot locks (TTL), chat session state cache |
| Supabase DB | Persistent data: users, turfs, bookings, payments, logs |
| Razorpay | Payment processing |
| Resend | Transactional email delivery |

---

## 2. AI Chatbot Design

### 2.1 Model Choice: GPT-4o-mini

**Why GPT-4o-mini, not GPT-4o or Claude:**
- **Latency:** Avg response time 400–700ms vs 1.5–3s for larger models. Chatbot feel requires sub-second AI response.
- **Cost:** ~$0.00015/1K input tokens vs $0.005 for GPT-4o — 33× cheaper. A chat session with 10 messages costs < $0.001.
- **Sufficient capability:** Intent classification and parameter extraction from sports booking queries does not need frontier reasoning. GPT-4o-mini handles this with > 92% accuracy when given a tight system prompt.
- **JSON mode:** Supports `response_format: { type: "json_object" }` — enforces structured output without parsing hacks.

### 2.2 AI Responsibilities

**AI is responsible for:**
- Classifying user message into one of the defined intents.
- Extracting structured parameters (area, sport, date, time, budget, selection index).
- Generating the `reply` field — the human-readable response shown in chat.
- Handling ambiguity (asking follow-up questions if required params are missing).
- Generating FALLBACK responses for off-topic queries.

**AI is NOT responsible for:**
- Database queries.
- Booking creation or modification.
- Payment operations.
- Slot availability checks.
- Any stateful side effects.

This separation is strict. The AI returns JSON. The backend Logic Engine acts on that JSON.

### 2.3 Intent System

| Intent | Trigger | Required Params |
|--------|---------|-----------------|
| `SEARCH_TURF` | User describes location, sport, time, budget | area, sport, date, time |
| `SELECT_TURF` | User picks from a list ("1", "first one", "GreenField") | selection (index or name) |
| `CONFIRM_BOOKING` | User confirms the slot ("yes", "book it", "confirm") | none (session state holds context) |
| `CANCEL_BOOKING` | User cancels ("cancel", "never mind", "stop") | none |
| `GET_HELP` | "how does this work", "what can you do" | none |
| `FALLBACK` | Anything not matching above | none |

### 2.4 AI Output Format (Strict JSON)

The system prompt instructs the model to ALWAYS return valid JSON matching this schema. No preamble, no markdown, no explanation outside the JSON.

```typescript
// TypeScript interface for AI output
interface AIOutput {
  intent: "SEARCH_TURF" | "SELECT_TURF" | "CONFIRM_BOOKING" | "CANCEL_BOOKING" | "GET_HELP" | "FALLBACK";
  params: {
    area: string | null;          // "Bandra", "Andheri West", etc.
    sport: string | null;         // "football", "cricket", "badminton"
    date: string | null;          // ISO date: "2025-04-11"
    time: string | null;          // 24h format: "19:00"
    duration: number | null;      // in hours: 1, 1.5, 2
    budget: number | null;        // in ₹: 600
    selection: number | null;     // 1-based index from displayed list
  };
  reply: string;                  // Human-readable text shown to user
  needs_clarification: boolean;   // true if AI is asking a follow-up
}
```

**Example outputs:**

Input: `"football in bandra tomorrow 7pm"`
```json
{
  "intent": "SEARCH_TURF",
  "params": {
    "area": "Bandra",
    "sport": "football",
    "date": "2025-04-11",
    "time": "19:00",
    "duration": 1,
    "budget": null,
    "selection": null
  },
  "reply": "Looking for football turfs in Bandra at 7 PM tomorrow…",
  "needs_clarification": false
}
```

Input: `"book the second one"`
```json
{
  "intent": "SELECT_TURF",
  "params": {
    "area": null, "sport": null, "date": null, "time": null,
    "duration": null, "budget": null, "selection": 2
  },
  "reply": "Got it — let me check if that slot is still available…",
  "needs_clarification": false
}
```

Input: `"what's the weather like"`
```json
{
  "intent": "FALLBACK",
  "params": { "area": null, "sport": null, "date": null, "time": null, "duration": null, "budget": null, "selection": null },
  "reply": "I can help you find and book sports turfs. Try: 'football turf in Andheri at 7pm tomorrow'",
  "needs_clarification": false
}
```

### 2.5 System Prompt (Canonical)

```
You are TurfAce, an AI assistant that helps users book sports turfs.
Your ONLY job is to classify the user's message and extract booking parameters.
You MUST always respond with valid JSON matching this exact schema — no other text.

Today's date is {CURRENT_DATE}. The user's timezone is Asia/Kolkata (IST).

Intents:
- SEARCH_TURF: user wants to find turfs (needs area + sport + date + time)
- SELECT_TURF: user is picking from a list shown to them
- CONFIRM_BOOKING: user is confirming a slot that's been offered
- CANCEL_BOOKING: user wants to cancel or stop
- GET_HELP: user wants to know how the system works
- FALLBACK: anything else

Date parsing rules:
- "tomorrow" = {TOMORROW_DATE}
- "this weekend" = nearest Saturday = {NEXT_SATURDAY}
- "tonight" = {TODAY_DATE}
- Always output dates as ISO 8601: YYYY-MM-DD
- Always output time in 24h: HH:MM

If a required parameter is missing, set needs_clarification=true and ask ONE specific question in the reply field.
Never ask for multiple parameters in one message.
```

### 2.6 Hybrid System Design

```
User Message
     │
     ▼
Command Parser (fast path — regex)
     │
     ├── Matches /^\d+$/ → SELECT_TURF (no AI call)
     ├── Matches /^(yes|confirm|ok|book it)$/i → CONFIRM_BOOKING (no AI call)
     ├── Matches /^(cancel|stop|no)$/i → CANCEL_BOOKING (no AI call)
     │
     └── No match → AI Layer (GPT-4o-mini)
              │
              ▼
         Structured JSON returned
              │
              ▼
         Logic Engine (backend)
         executes based on intent + params
```

**The command parser handles ~40% of messages without an AI call,** reducing latency and cost significantly. Simple responses ("1", "yes", "cancel") do not need LLM processing.

---

## 3. Chatbot Workflow (Full Pipeline)

```
User types message
        │
        ▼
1. Frontend sends POST /chat/message:
   { message, session_id, user_id }
        │
        ▼
2. Edge Function: load session state from Redis
   state = Redis.get(`session:${session_id}`)
   → { conversationState, lastTurfResults, selectedTurf, selectedSlot }
        │
        ▼
3. Command Parser (regex fast path)
   → If matched: return intent directly
   → If not: call OpenAI GPT-4o-mini
        │
        ▼
4. AI Layer returns AIOutput JSON
        │
        ▼
5. Logic Engine routes by intent:

   SEARCH_TURF
     → call /turfs/search with extracted params
     → Ranking Engine scores results
     → Format top 3 for display
     → Update Redis session: { state: TURF_SELECTED, lastTurfResults: [...] }
     → Return chat response with turf cards

   SELECT_TURF
     → Read lastTurfResults from Redis session
     → Get turf at selection index
     → Check slot availability in DB (real-time)
     → If available: place Redis slot lock (TTL: 10 min)
     → Update Redis session: { state: SLOT_CONFIRMED, selectedTurf, selectedSlot }
     → Return: "GreenField Sports is available at 7 PM. Confirm?"

   CONFIRM_BOOKING
     → Read selectedTurf + selectedSlot from Redis
     → Verify Redis lock still valid
     → Create Razorpay order (POST /payments/create-order)
     → Insert booking record (status='pending')
     → Update session: { state: PAYMENT_FLOW }
     → Return: payment button + order data

   CANCEL_BOOKING
     → Release Redis slot lock if held
     → Reset session state: { state: IDLE }
     → Return: "Booking cancelled. Start again anytime."

   FALLBACK / GET_HELP
     → Return AI-generated reply
     → No state change
        │
        ▼
6. Response sent to frontend
   { reply, chatState, turfCards?, paymentData?, bookingConfirmation? }
        │
        ▼
7. Frontend renders response
   → Text message | Turf cards | Pay button | Confirmation screen
```

---

## 4. State Machine

### States

| State | Description |
|-------|-------------|
| `IDLE` | No active booking flow. Waiting for initial intent. |
| `SEARCHING` | AI has parsed SEARCH_TURF intent; DB query in progress. |
| `TURF_SELECTED` | Turf options displayed. Waiting for user selection. |
| `SLOT_CONFIRMED` | Slot available; Redis lock placed. Awaiting user confirmation. |
| `BOOKING_PENDING` | User confirmed; Razorpay order created; awaiting payment. |
| `PAYMENT_FLOW` | Razorpay modal open. User is on payment screen. |
| `SUCCESS` | Payment verified; booking confirmed in DB. Terminal state. |
| `FAILED` | Payment failed or slot taken. Returns to IDLE. |

### Transitions

```
IDLE
  → SEARCHING       [trigger: SEARCH_TURF intent]
  → IDLE            [trigger: FALLBACK, GET_HELP — no state change]

SEARCHING
  → TURF_SELECTED   [trigger: results returned successfully]
  → IDLE            [trigger: no turfs found]

TURF_SELECTED
  → SLOT_CONFIRMED  [trigger: SELECT_TURF intent, slot available, lock placed]
  → TURF_SELECTED   [trigger: SELECT_TURF but slot taken — show error, keep results]
  → SEARCHING       [trigger: SEARCH_TURF (user wants different options)]

SLOT_CONFIRMED
  → BOOKING_PENDING [trigger: CONFIRM_BOOKING intent]
  → IDLE            [trigger: CANCEL_BOOKING or Redis lock expired]

BOOKING_PENDING
  → PAYMENT_FLOW    [trigger: Razorpay order created, frontend opens modal]

PAYMENT_FLOW
  → SUCCESS         [trigger: /payments/verify returns verified=true]
  → FAILED          [trigger: payment failure or /payments/verify returns false]

SUCCESS
  → IDLE            [trigger: user starts new session or new search]

FAILED
  → IDLE            [trigger: automatic; user shown error message]
```

**Redis session state schema:**
```json
{
  "conversationState": "SLOT_CONFIRMED",
  "lastTurfResults": [...],
  "selectedTurf": { "id": "uuid", "name": "GreenField", "price": 550 },
  "selectedSlot": { "date": "2025-04-11", "time": "19:00", "duration": 1 },
  "lockKey": "lock:turf_uuid:2025-04-11:19:00",
  "pendingBookingId": "uuid",
  "userId": "uuid"
}
```
TTL on session key: 30 minutes (resets on each message).

---

## 5. Turf Discovery + Ranking

### 5.1 Search Filters

```sql
SELECT t.*,
  -- slot availability subquery
  NOT EXISTS (
    SELECT 1 FROM bookings b
    WHERE b.turf_id = t.id
      AND b.slot_date = :date
      AND b.slot_time = :time
      AND b.status = 'confirmed'
  ) AS is_available
FROM turfs t
WHERE
  t.area ILIKE :area             -- case-insensitive area match
  AND :sport = ANY(t.sports)     -- sport is in the turf's sports array
  AND t.price_per_hour <= :budget -- if budget provided
  AND is_available = TRUE
ORDER BY ranking_score DESC
LIMIT 10;
```

### 5.2 Ranking Formula

```
score =
  (normalized_rating  * 0.40) +
  (price_factor       * 0.35) +
  (availability_score * 0.25)

Where:
  normalized_rating  = turf.rating / 5.0   (0 to 1)

  price_factor = 1 - (turf.price - min_price) / (max_price - min_price)
    → cheaper turfs score higher within search results
    → if only one result: price_factor = 1.0

  availability_score = confirmed_bookings_today / total_slots_today
    → inverted: fewer bookings today = higher score
    → gives a small boost to less-busy turfs
    → this prevents all traffic going to one highly-rated turf
```

**Implementation:**
```typescript
function rankTurfs(turfs: Turf[], budget?: number): RankedTurf[] {
  const prices = turfs.map(t => t.price_per_hour);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const priceRange = maxPrice - minPrice || 1;

  return turfs.map(t => ({
    ...t,
    score:
      (t.rating / 5.0) * 0.40 +
      (1 - (t.price_per_hour - minPrice) / priceRange) * 0.35 +
      (1 - t.today_booking_ratio) * 0.25
  }))
  .sort((a, b) => b.score - a.score)
  .slice(0, 3); // return top 3
}
```

---

## 6. Database Design

### Table: `users` (managed by Supabase Auth)

Supabase handles `auth.users`. The `profiles` table extends it.

### Table: `profiles`

```sql
CREATE TABLE profiles (
  id         UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email      TEXT NOT NULL,
  full_name  TEXT,
  role       TEXT NOT NULL CHECK (role IN ('user', 'owner')) DEFAULT 'user',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### Table: `turfs`

```sql
CREATE TABLE turfs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id        UUID NOT NULL REFERENCES auth.users(id),
  name            TEXT NOT NULL,
  area            TEXT NOT NULL,          -- "Bandra West", "Andheri"
  city            TEXT NOT NULL DEFAULT 'Mumbai',
  location_text   TEXT,                   -- full address
  sports          TEXT[] NOT NULL,        -- ['football', 'cricket']
  price_per_hour  INTEGER NOT NULL,       -- in ₹ (not paise — display currency)
  rating          NUMERIC(2,1) DEFAULT 4.0 CHECK (rating BETWEEN 0 AND 5),
  total_courts    INTEGER NOT NULL DEFAULT 1,
  images          TEXT[],                 -- CDN URLs
  amenities       TEXT[],                 -- ['parking', 'floodlights', 'washroom']
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_turfs_area ON turfs (area);
CREATE INDEX idx_turfs_sports ON turfs USING GIN (sports);
CREATE INDEX idx_turfs_city ON turfs (city);
```

### Table: `bookings`

```sql
CREATE TABLE bookings (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES auth.users(id),
  turf_id       UUID NOT NULL REFERENCES turfs(id),
  slot_date     DATE NOT NULL,
  slot_time     TIME NOT NULL,           -- 19:00:00
  duration_hrs  NUMERIC(3,1) NOT NULL DEFAULT 1,
  amount        INTEGER NOT NULL,        -- in ₹ (human readable)
  order_id      TEXT NOT NULL UNIQUE,    -- Razorpay order_id
  payment_id    TEXT,                    -- Razorpay payment_id (set on success)
  status        TEXT NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending', 'confirmed', 'failed', 'expired', 'cancelled')),
  email_sent    BOOLEAN NOT NULL DEFAULT FALSE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  confirmed_at  TIMESTAMPTZ,
  expires_at    TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '15 minutes')
);

-- CRITICAL: prevent double booking at DB level
CREATE UNIQUE INDEX idx_bookings_no_double
  ON bookings (turf_id, slot_date, slot_time)
  WHERE status = 'confirmed';

CREATE INDEX idx_bookings_user ON bookings (user_id, status);
CREATE INDEX idx_bookings_turf ON bookings (turf_id, slot_date, status);
CREATE INDEX idx_bookings_expires ON bookings (expires_at) WHERE status = 'pending';
```

### Table: `payments`

```sql
CREATE TABLE payments (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id      UUID NOT NULL REFERENCES bookings(id),
  user_id         UUID NOT NULL REFERENCES auth.users(id),
  razorpay_order_id   TEXT NOT NULL,
  razorpay_payment_id TEXT,
  razorpay_signature  TEXT,
  amount          INTEGER NOT NULL,     -- in ₹
  currency        TEXT NOT NULL DEFAULT 'INR',
  status          TEXT NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending', 'captured', 'failed', 'refunded')),
  method          TEXT,                 -- 'upi', 'card', 'netbanking', 'wallet'
  failure_reason  TEXT,
  webhook_verified BOOLEAN DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_payments_booking ON payments (booking_id);
CREATE INDEX idx_payments_order ON payments (razorpay_order_id);
```

### Table: `chat_sessions`

```sql
CREATE TABLE chat_sessions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID REFERENCES auth.users(id),
  session_key     TEXT NOT NULL UNIQUE,     -- maps to Redis key
  final_state     TEXT,
  message_count   INTEGER DEFAULT 0,
  booking_id      UUID REFERENCES bookings(id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at        TIMESTAMPTZ
);
```

### Table: `email_logs`

```sql
CREATE TABLE email_logs (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id   UUID NOT NULL REFERENCES bookings(id),
  recipient    TEXT NOT NULL,
  status       TEXT NOT NULL CHECK (status IN ('sent', 'failed')),
  resend_id    TEXT,
  error        TEXT,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

---

## 7. Double Booking Prevention

Three-layer defence:

### Layer 1: Pre-selection Check
Before placing a Redis lock, the backend queries the DB:
```sql
SELECT 1 FROM bookings
WHERE turf_id = :turf_id
  AND slot_date = :date
  AND slot_time = :time
  AND status = 'confirmed'
LIMIT 1;
```
If exists → return "Slot just got taken" to user.

### Layer 2: Redis Slot Lock (during payment window)

```typescript
const lockKey = `lock:${turf_id}:${slot_date}:${slot_time}`;
const lockAcquired = await redis.set(lockKey, session_id, {
  NX: true,    // Set only if key does NOT exist
  EX: 600      // TTL: 10 minutes
});

if (!lockAcquired) {
  // Another session holds the lock
  return { available: false, error: "Slot is being booked by another user." };
}
// Lock acquired — this session owns this slot for 10 minutes
```

Lock is released when:
- Payment succeeds (slot now permanently claimed in DB — lock is redundant, but explicitly deleted).
- User cancels.
- 10-minute TTL expires.
- Payment fails.

### Layer 3: DB Unique Constraint (final guard)

```sql
CREATE UNIQUE INDEX idx_bookings_no_double
  ON bookings (turf_id, slot_date, slot_time)
  WHERE status = 'confirmed';
```

Even if Redis fails and two requests reach the DB simultaneously, only one INSERT will succeed. The second gets a unique constraint violation and returns an error. This is the inviolable last line of defence.

---

## 8. Payment System (Razorpay)

### Full Flow

```
1. CONFIRM_BOOKING intent received
        │
        ▼
2. POST /payments/create-order (Edge Function)
   - Verify Redis lock still valid
   - Fetch turf price from DB (never trust client amount)
   - Call Razorpay API: POST /v1/orders
     { amount: price_in_paise, currency: "INR", receipt: booking_id }
   - Insert booking (status='pending', order_id=razorpay_order_id)
   - Insert payment record (status='pending')
   - Return: { order_id, amount, currency, key_id, booking_id }
        │
        ▼
3. Frontend opens Razorpay Checkout modal
   (key_id from backend — amount from backend — never client-calculated)
        │
        ▼
4. User pays → Razorpay fires handler callback:
   { razorpay_payment_id, razorpay_order_id, razorpay_signature }
        │
        ▼
5. POST /payments/verify (Edge Function)
   - Idempotency: if booking already 'confirmed' → return 200 immediately
   - HMAC verification:
     body = `${razorpay_order_id}|${razorpay_payment_id}`
     expected = HMAC-SHA256(body, RAZORPAY_KEY_SECRET)
     Compare with razorpay_signature
   - If mismatch → return 400, log failure
   - If match:
     UPDATE bookings SET status='confirmed', payment_id, confirmed_at
     UPDATE payments SET status='captured', razorpay_payment_id, razorpay_signature
     DELETE Redis lock (cleanup)
     Trigger send-booking-email (async, non-blocking)
   - Return: { verified: true, booking_id }
        │
        ▼
6. Razorpay Webhook (POST /webhook) — fallback
   - Fires server-to-server for payment.captured event
   - Validates X-Razorpay-Signature using RAZORPAY_WEBHOOK_SECRET
   - Idempotent: if booking already 'confirmed' → return 200
   - Same update logic as step 5
   - Handles cases where frontend never fired step 4 (network drop, tab close)
```

### API Definitions

#### POST /chat/message

**Auth:** JWT required

**Request:**
```json
{
  "message": "football in bandra tomorrow 7pm",
  "session_id": "sess_abc123"
}
```

**Response:**
```json
{
  "reply": "Here are the top football turfs in Bandra at 7 PM tomorrow:",
  "chatState": "TURF_SELECTED",
  "turfCards": [
    {
      "index": 1,
      "name": "GreenField Sports",
      "area": "Bandra West",
      "price_per_hour": 550,
      "rating": 4.7,
      "sports": ["football", "cricket"],
      "score": 0.87
    }
  ],
  "paymentData": null,
  "bookingConfirmation": null
}
```

---

#### POST /turfs/search

**Auth:** JWT required

**Request:**
```json
{
  "area": "Bandra",
  "sport": "football",
  "date": "2025-04-11",
  "time": "19:00",
  "duration": 1,
  "budget": 600
}
```

**Response:**
```json
{
  "results": [
    {
      "id": "uuid",
      "name": "GreenField Sports",
      "price_per_hour": 550,
      "rating": 4.7,
      "area": "Bandra West",
      "sports": ["football"],
      "score": 0.87,
      "is_available": true
    }
  ],
  "total": 3
}
```

---

#### POST /payments/create-order

**Auth:** JWT required

**Request:**
```json
{
  "turf_id": "uuid",
  "slot_date": "2025-04-11",
  "slot_time": "19:00",
  "duration": 1,
  "session_id": "sess_abc123"
}
```

**Response (200):**
```json
{
  "order_id": "order_XXXXXXXXXX",
  "booking_id": "uuid",
  "amount": 55000,
  "currency": "INR",
  "key_id": "rzp_live_XXXX"
}
```

**Error responses:**
```json
409: { "error": "SLOT_UNAVAILABLE" }
409: { "error": "SLOT_LOCK_HELD" }
400: { "error": "LOCK_EXPIRED" }
```

---

#### POST /payments/verify

**Auth:** JWT required

**Request:**
```json
{
  "razorpay_order_id": "order_XXXXXXXXXX",
  "razorpay_payment_id": "pay_XXXXXXXXXX",
  "razorpay_signature": "abc123...",
  "booking_id": "uuid"
}
```

**Response (200):**
```json
{
  "verified": true,
  "booking_id": "uuid",
  "status": "confirmed"
}
```

---

#### POST /bookings

**Auth:** JWT required

**GET /bookings** (user's booking history):

**Response:**
```json
{
  "bookings": [
    {
      "id": "uuid",
      "turf_name": "GreenField Sports",
      "slot_date": "2025-04-11",
      "slot_time": "19:00",
      "amount": 550,
      "status": "confirmed",
      "booking_ref": "TRF-2891"
    }
  ]
}
```

---

#### POST /webhook

**Auth:** X-Razorpay-Signature header (webhook secret — no JWT)

**Request:** Standard Razorpay webhook payload (event: payment.captured)

**Response:** 200 OK (always — Razorpay retries on non-200)

---

## 9. Frontend Design (React)

### Component Structure

```
App
├── AuthProvider (session context)
├── Router
│   ├── /login               → LoginPage (Google OAuth)
│   ├── /select-role         → SelectRolePage
│   ├── /auth/callback       → AuthCallbackPage
│   ├── /chat                → ChatPage (ProtectedRoute: role=user)
│   │   ├── ChatWindow
│   │   │   ├── MessageList
│   │   │   ├── TurfCardList    (renders when chatState=TURF_SELECTED)
│   │   │   ├── PayButton       (renders when chatState=BOOKING_PENDING)
│   │   │   └── ConfirmBanner   (renders when chatState=SUCCESS)
│   │   └── ChatInput
│   ├── /dashboard           → UserDashboard (ProtectedRoute: role=user)
│   └── /owner               → OwnerDashboard (ProtectedRoute: role=owner)
```

### Chat State Rendering Logic

```typescript
function ChatWindow({ messages, chatState, turfCards, paymentData, bookingConfirmation }) {
  return (
    <div className="chat-window">
      <MessageList messages={messages} />

      {chatState === "TURF_SELECTED" && turfCards && (
        <TurfCardList cards={turfCards} onSelect={handleSelect} />
      )}

      {chatState === "BOOKING_PENDING" && paymentData && (
        <PayButton
          orderData={paymentData}
          onSuccess={handlePaymentSuccess}
          onFailure={handlePaymentFailure}
        />
      )}

      {chatState === "SUCCESS" && bookingConfirmation && (
        <ConfirmBanner booking={bookingConfirmation} />
      )}
    </div>
  );
}
```

### Razorpay Integration in Chat

```typescript
async function handlePaymentSuccess(response: RazorpaySuccessResponse) {
  // response = { razorpay_payment_id, razorpay_order_id, razorpay_signature }
  setChatState("verifying");

  const result = await fetch("/payments/verify", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${session.access_token}`
    },
    body: JSON.stringify({ ...response, booking_id: currentBookingId })
  }).then(r => r.json());

  if (result.verified) {
    setChatState("SUCCESS");
    addMessage({ role: "assistant", text: `✅ Booked! Booking ID: ${result.booking_id}. Check your email for the invoice.` });
  } else {
    setChatState("FAILED");
    addMessage({ role: "assistant", text: "Payment could not be verified. If money was deducted, contact support." });
  }
}
```

---

## 10. Security Model

| Threat | Mitigation |
|--------|------------|
| Razorpay key_secret exposed | Never sent to frontend. Only in Edge Function env secrets. |
| Fake payment verification | HMAC SHA256 mandatory. No HMAC = rejected. |
| Fake webhook events | Webhook secret separate from key_secret. X-Razorpay-Signature validated. |
| Amount tampering | Amount fetched from DB using turf_id. Client-provided amount ignored. |
| Slot manipulation via API | Slot lock held in Redis. DB constraint as final guard. |
| Unauthorized booking access | RLS: users can only read their own bookings. Service_role in Edge Functions. |
| Role escalation | RLS WITH CHECK prevents client-side role change. |
| AI prompt injection | System prompt is server-side. User message is user-role content only. AI output is parsed as JSON — malicious text in reply field has no execution path. |
| Rate limiting | /chat/message limited to 30 req/min per user. /payments/* limited to 10 req/min per user. |
| JWT bypass | All Edge Functions validate Authorization header before processing. |

---

## 11. Performance & Scaling

### Caching Strategy

```
Turf listings (area + sport):
  Cache key: `turfs:${city}:${area}:${sport}`
  TTL: 5 minutes
  Invalidate on: turf update, new turf added

Slot availability for a date:
  Cache key: `slots:${turf_id}:${date}`
  TTL: 60 seconds
  Invalidate on: booking confirmed or expired for that turf+date

User session state:
  Cache key: `session:${session_id}`
  TTL: 30 minutes (rolling)
```

### DB Indexing (summary)

All indexes defined in schema above. Key ones:
- `idx_turfs_area` — area-based turf search
- `idx_turfs_sports` (GIN) — array sport filter
- `idx_bookings_no_double` (partial unique) — double booking prevention
- `idx_bookings_turf` — owner dashboard slot queries

### Stateless Backend

Edge Functions hold zero in-memory state. All session state is in Redis. All persistent state is in PostgreSQL. Any Edge Function instance can handle any request. Horizontal scaling is automatic.

---

## 12. Deployment

| Component | Platform | Notes |
|-----------|----------|-------|
| Frontend (React) | Vercel | Auto-deploy on push to main. Edge network. |
| Backend (Edge Functions) | Supabase | Globally distributed Deno runtime. |
| Database | Supabase PostgreSQL | Managed, with connection pooling via PgBouncer. |
| Redis | Upstash Redis | Serverless Redis — pay-per-request. Compatible with Deno. |
| Email | Resend | Domain verified. |
| AI | OpenAI API | GPT-4o-mini. API key in Edge Function secrets. |

### Environment Variables

```bash
# Supabase Edge Function secrets
supabase secrets set RAZORPAY_KEY_ID=rzp_live_XXXX
supabase secrets set RAZORPAY_KEY_SECRET=your_secret
supabase secrets set RAZORPAY_WEBHOOK_SECRET=your_webhook_secret
supabase secrets set OPENAI_API_KEY=sk-XXXX
supabase secrets set RESEND_API_KEY=re_XXXX
supabase secrets set UPSTASH_REDIS_REST_URL=https://...
supabase secrets set UPSTASH_REDIS_REST_TOKEN=...

# Frontend (.env)
VITE_SUPABASE_URL=https://xxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGc...
```

### Deployment Steps

```bash
# 1. Deploy DB migrations
supabase db push

# 2. Deploy all Edge Functions
supabase functions deploy chat-message
supabase functions deploy turfs-search
supabase functions deploy bookings
supabase functions deploy payments-create-order
supabase functions deploy payments-verify
supabase functions deploy webhook --no-verify-jwt
supabase functions deploy send-booking-email

# 3. Set all secrets (see above)

# 4. Deploy frontend
vercel --prod

# 5. Configure Razorpay webhook
Dashboard → Settings → Webhooks
URL: https://xxx.supabase.co/functions/v1/webhook
Event: payment.captured
Secret: RAZORPAY_WEBHOOK_SECRET value
```

---

## 13. Testing Plan

| Test Case | Input | Expected Output | Pass Condition |
|-----------|-------|-----------------|----------------|
| T-01: Successful booking | Valid slot, card payment | Booking confirmed, email received | status='confirmed', email_sent=TRUE |
| T-02: Failed payment | Valid slot, declined card | Booking stays 'pending', expires in 15 min | status stays 'pending', no confirmation email |
| T-03: Duplicate booking | Two users, same slot, concurrent | First succeeds, second gets SLOT_UNAVAILABLE or SLOT_LOCK_HELD | DB unique constraint catches concurrent writes |
| T-04: Slot expired mid-payment | Redis lock expires during payment (> 10 min) | User receives LOCK_EXPIRED error | Create-order rejects with 400 |
| T-05: Webhook delay | Frontend never fires verify, webhook arrives 30s later | Booking confirmed via webhook | status='confirmed', webhook_verified=TRUE |
| T-06: Fake signature | Tampered razorpay_signature in /verify-payment | 400 SIGNATURE_MISMATCH, booking not confirmed | Logged to payments table, no booking update |
| T-07: Role access guard | User (role='user') hits /owner route | Redirect to /dashboard | ProtectedRoute blocks access |
| T-08: AI fallback | "what's the weather" | FALLBACK intent, helpful message | No booking state change |
| T-09: Duplicate email | send-booking-email invoked twice | Email sent once | email_sent=TRUE blocks second send |
| T-10: Budget filter | Search with budget=500, turfs priced 400, 600, 800 | Only ₹400 turf returned | Price filter applied correctly |

---

*Document ends. Version 1.0 — Implementation-ready. Zero ambiguity.*
