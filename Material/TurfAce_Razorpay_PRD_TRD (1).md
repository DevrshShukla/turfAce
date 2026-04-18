# TurfAce — Payment Integration PRD + TRD
**Version:** 1.0 | **Status:** Implementation-Ready | **Stack:** React · Supabase Edge Functions · Antigravity MCP · Razorpay

---

# PART 1 — PRODUCT REQUIREMENTS DOCUMENT (PRD)

---

## 1.1 Problem Statement

### Context
TurfAce is a sports turf booking platform. Without a secure, verified payment system, the following problems exist:

**Business-critical problems:**
- Users can "book" a slot with no payment commitment → no-shows, lost revenue.
- No atomic link between payment and booking → a slot can be double-booked if two users pay simultaneously and both write to the DB before either payment is verified.
- Turf owners cannot trust booking data — it's unverified intent, not confirmed revenue.
- No payment trail = zero dispute resolution capability.

**Security problems:**
- If payment flow lives on the frontend, the Razorpay key secret is exposed → order creation can be spoofed → fake bookings injected for ₹0.
- Without HMAC signature verification on the backend, payment success callbacks can be fabricated.

**Operational problems:**
- No payment state machine = no clarity on `pending`, `confirmed`, or `failed` bookings.
- No failure recovery = if payment succeeds but the booking DB write fails, money is collected but no booking exists.

---

## 1.2 Goals

| # | Goal | Measurable Outcome |
|---|------|--------------------|
| G1 | Secure payment flow | Zero Razorpay key secrets on the client; 100% HMAC-verified payments |
| G2 | Atomic booking | A slot is only marked `confirmed` after payment verification succeeds |
| G3 | Zero double bookings | DB-level unique constraint prevents concurrent duplicate slot writes |
| G4 | Real-time confirmation | Booking confirmation visible to user within 2 seconds of payment success |
| G5 | Failure handling | Every failure state (payment fail, DB fail, network drop) has a defined recovery path |
| G6 | Audit trail | Every payment attempt — success or failure — is logged with order_id, payment_id, and status |

---

## 1.3 User Flow (Detailed)

### Happy Path

```
1. User opens TurfAce → views available turfs

2. User clicks on a turf → turf detail page loads
   - Available slots are fetched from Supabase (real-time check)
   - Slots already booked (status = 'confirmed') are displayed as unavailable

3. User selects a slot (e.g., "Today 8:00 PM – 9:00 PM, Court A")
   - Slot is NOT reserved yet — just selected in UI state
   - UI shows: turf name, slot time, price, "Pay Now" button

4. User clicks "Pay Now"
   - Frontend calls MCP Agent with intent payload:
     { intent: "book_turf", turf_id, slot_time, user_id, amount }
   - Loading state shown on UI ("Preparing your booking…")

5. MCP Agent receives intent → validates slot availability via Supabase
   - If slot already taken → returns error immediately → UI shows "Slot unavailable"
   - If available → proceeds

6. MCP Agent calls POST /create-order (Supabase Edge Function)
   - Payload: { amount, turf_id, user_id, slot_time }
   - Edge Function: creates Razorpay Order → gets order_id
   - Edge Function: inserts booking record with status = 'pending' into DB
   - Returns: { order_id, amount, currency, booking_id }

7. MCP Agent returns { order_id, amount, currency, booking_id } to frontend

8. Frontend initialises Razorpay Checkout SDK with order_id
   - Razorpay modal opens
   - User sees: amount, turf name, payment methods (UPI, card, netbanking, wallet)

9. User completes payment inside Razorpay modal
   - On success: Razorpay returns { razorpay_payment_id, razorpay_order_id, razorpay_signature }
   - On failure: Razorpay returns error → frontend handles gracefully

10. On payment success callback:
    - Frontend calls MCP Agent with payment verification payload:
      { razorpay_payment_id, razorpay_order_id, razorpay_signature, booking_id }

11. MCP Agent calls POST /verify-payment (Supabase Edge Function)
    - Edge Function: recomputes HMAC SHA256 signature
    - Compares with received signature
    - If mismatch → returns { verified: false } → booking stays 'pending' → error shown

12. On successful verification:
    - Edge Function: calls POST /save-booking (or handles internally)
    - Updates booking status from 'pending' → 'confirmed'
    - Sets payment_id = razorpay_payment_id on the record

13. MCP Agent returns { confirmed: true, booking_id } to frontend

14. Frontend:
    - Hides loading state
    - Shows confirmation screen:
      - Turf name, slot time, booking ID, payment reference
      - "Add to Calendar" option (optional v2)
    - Slot is now locked — no other user can book it
```

### Failure Paths (see also §1.7)

```
Payment Failure:
  Step 9 fails → Razorpay returns error → booking remains 'pending'
  → Frontend shows "Payment failed. Try again."
  → 'pending' booking record is cleaned up by a scheduled job (TTL: 15 min)

Verification Failure:
  Step 11 fails (signature mismatch) → booking stays 'pending'
  → Frontend shows "Payment could not be verified. Contact support."
  → Razorpay dashboard can be checked manually; auto-refund policy applies

DB Write Failure:
  Verification passes but Step 12 DB update fails
  → booking stays 'pending', payment_id is set
  → Retry logic in Edge Function (3 retries, exponential backoff)
  → If all retries fail: alert is logged, support is notified
  → Manual recovery process: payment_id exists, so booking can be confirmed manually

Network Failure During Payment:
  User loses connection mid-payment
  → Razorpay handles idempotent retries internally
  → If payment went through: Razorpay webhook fires to /webhook endpoint (see TRD §2.2)
  → Webhook verifies and confirms booking server-side without requiring frontend callback
```

---

## 1.4 User Roles

| Role | Description | Capabilities |
|------|-------------|--------------|
| Player/User | End user booking a turf | Browse turfs, select slots, pay, view booking confirmation |
| Turf Owner | Optional in v1 | Views confirmed bookings for their turf. No payment initiation. |
| System (MCP + Backend) | Automated orchestration | Order creation, payment verification, booking persistence, failure recovery |
| Admin | Internal | Override bookings, trigger refunds, view full audit log |

---

## 1.5 Functional Requirements

### FR-01: Slot Selection System
- Display available slots for a given turf and date.
- A slot is "available" only if no `confirmed` booking exists for that (turf_id, slot_time) pair.
- Slots with `pending` status older than 15 minutes are treated as available (TTL expiry).
- Real-time slot refresh: if another user confirms a slot while this user is viewing, the slot must update (Supabase Realtime subscription or re-fetch on Pay button click).

### FR-02: Order Creation System
- Order creation happens exclusively on the backend (Supabase Edge Function).
- Input validation: amount must be positive integer (paise), turf_id must exist, user must be authenticated.
- A `pending` booking record is created atomically with the Razorpay order.
- Returns: { order_id, booking_id, amount, currency: "INR" }.

### FR-03: Payment Initiation
- Frontend loads Razorpay Checkout.js from CDN.
- Checkout is initialised only with data returned from backend (never with hardcoded amounts or DIY order IDs).
- Razorpay key_id (publishable) is the only Razorpay config on the frontend. key_secret never touches the frontend.

### FR-04: Payment Verification
- Backend receives { razorpay_payment_id, razorpay_order_id, razorpay_signature }.
- Recomputes signature: HMAC-SHA256(razorpay_order_id + "|" + razorpay_payment_id, key_secret).
- Exact string match with received signature → verified.
- Any mismatch → reject, log the attempt.

### FR-05: Booking Persistence
- Booking is updated to `confirmed` only after verification passes.
- payment_id is stored alongside booking.
- The DB enforces a unique constraint on (turf_id, slot_time) where status = 'confirmed'.

### FR-06: Failure Handling
- Razorpay webhook endpoint handles cases where the frontend never fires the success callback.
- Pending bookings older than 15 minutes are expired by a scheduled Supabase job.
- All failure states are logged to a `payment_logs` table.

---

## 1.6 Non-Functional Requirements

| Category | Requirement |
|----------|-------------|
| Security | key_secret never on client. All order creation and verification on backend only. |
| Scalability | Edge Functions are stateless. Can handle concurrent booking attempts. DB constraints are the concurrency guard, not application code. |
| Latency | /create-order < 800ms. /verify-payment < 500ms. Total perceived flow < 2s after payment. |
| Reliability | Razorpay webhook as fallback for all payment confirmations. Retry logic on DB writes. |
| Observability | All payment lifecycle events logged. Errors surfaced to monitoring (e.g., Sentry or Supabase logs). |
| Idempotency | /verify-payment is idempotent on order_id — calling it twice with the same verified payment does not create duplicate bookings. |

---

## 1.7 Edge Cases

| # | Scenario | Handling |
|---|----------|----------|
| EC-01 | Payment fails in Razorpay modal | Razorpay SDK fires onDismiss/error callback. Frontend shows retry option. Pending booking record TTL handles cleanup. |
| EC-02 | Payment succeeds, /verify-payment DB write fails | 3 retries. If all fail: alert logged. Razorpay webhook fires independently and retries. Manual recovery via payment_id. |
| EC-03 | User clicks "Pay" twice | Second click is disabled while first request is in-flight (UI loading state). Even if both fire: DB unique constraint on (turf_id, slot_time, status='confirmed') blocks the second write. |
| EC-04 | Slot taken between selection and payment | /create-order checks slot availability before creating Razorpay order. If taken → returns 409 Conflict. Frontend shows "Slot just got booked." |
| EC-05 | Network drops after payment, before callback | Razorpay fires webhook to /webhook (server-to-server). Verification and booking confirmation happen server-side. User sees confirmed state on next app load. |
| EC-06 | Duplicate webhook from Razorpay | /webhook is idempotent. If booking already 'confirmed', it skips the update and returns 200. |
| EC-07 | Signature replay attack | Signatures are tied to a specific order_id + payment_id pair. Reuse of a signature for a different booking is detectable and rejected. |
| EC-08 | Amount tampering by client | Amount in /create-order is looked up from the DB (turf pricing table), not trusted from client input. |

---

## 1.8 Success Criteria

| Metric | Target |
|--------|--------|
| Payment verification rate | 100% of completed payments are verified before booking confirmation |
| Double booking rate | 0 — enforced by DB unique constraint |
| Booking confirmation time | < 2 seconds after Razorpay success callback |
| Failed payment recovery | Pending bookings auto-expire within 15 minutes |
| Webhook fallback coverage | 100% of payments captured even without frontend callback |

---
---

# PART 2 — TECHNICAL REQUIREMENTS DOCUMENT (TRD)

---

## 2.1 System Architecture

```
┌─────────────────────────────────────────────────────────┐
│                  React Frontend (TurfAce)               │
│  - Slot selection UI                                    │
│  - Razorpay Checkout.js (CDN)                           │
│  - Calls MCP Agent for all booking operations           │
└─────────────────────┬───────────────────────────────────┘
                      │ HTTP (intent-based calls)
                      ▼
┌─────────────────────────────────────────────────────────┐
│            Antigravity MCP Agent                        │
│  - Receives natural-language or structured intent       │
│  - Resolves turf, slot, user context                   │
│  - Orchestrates Edge Function calls                     │
│  - Returns structured data back to frontend             │
└─────────────────────┬───────────────────────────────────┘
                      │ HTTPS
                      ▼
┌─────────────────────────────────────────────────────────┐
│          Supabase Edge Functions (Deno)                 │
│  POST /create-order   → creates Razorpay order          │
│  POST /verify-payment → HMAC verification               │
│  POST /save-booking   → updates DB                      │
│  POST /webhook        → Razorpay server-to-server       │
└──────────┬──────────────────────────┬───────────────────┘
           │                          │
           ▼                          ▼
┌─────────────────┐       ┌──────────────────────────────┐
│  Razorpay API   │       │     Supabase Database        │
│  (order create, │       │  bookings, turfs, users,     │
│   payment fetch)│       │  payment_logs tables         │
└─────────────────┘       └──────────────────────────────┘
```

**Layer Responsibilities:**

| Layer | Owns |
|-------|------|
| React Frontend | UI state, Razorpay SDK init, user interaction, display confirmation |
| MCP Agent | Intent parsing, context resolution, Edge Function orchestration, response routing |
| Supabase Edge Functions | All sensitive operations: order creation, payment verification, DB writes |
| Razorpay | Payment processing, payment_id generation, webhook notifications |
| Supabase DB | Persistent state: bookings, turf data, payment logs, user records |

---

## 2.2 API Design

### Endpoint 1: POST /create-order

**Purpose:** Create a Razorpay order and a pending booking record.

**Authentication:** Supabase JWT (user must be authenticated)

**Request:**
```json
{
  "turf_id": "uuid",
  "slot_time": "2025-04-10T20:00:00Z",
  "user_id": "uuid"
}
```
> Note: `amount` is NOT trusted from client. It is fetched from `turfs` table using `turf_id`.

**Processing (inside Edge Function):**
```
1. Validate JWT → extract user_id → verify matches payload user_id
2. Fetch turf from DB → get price_per_slot (in paise)
3. Check if booking exists: SELECT * FROM bookings WHERE turf_id = ? AND slot_time = ? AND status = 'confirmed'
   → If exists: return 409 { error: "SLOT_UNAVAILABLE" }
4. Call Razorpay Orders API:
   POST https://api.razorpay.com/v1/orders
   Body: { amount, currency: "INR", receipt: `booking_${uuid}` }
   Auth: Basic(RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET)
5. Insert into bookings:
   { user_id, turf_id, slot_time, order_id: razorpay_order_id, status: 'pending' }
6. Return response
```

**Response (200):**
```json
{
  "order_id": "order_XXXXXXXXXX",
  "booking_id": "uuid",
  "amount": 50000,
  "currency": "INR",
  "key_id": "rzp_live_XXXX"
}
```

**Error Responses:**
```json
409: { "error": "SLOT_UNAVAILABLE", "message": "This slot is already booked." }
400: { "error": "INVALID_TURF", "message": "Turf not found." }
401: { "error": "UNAUTHORIZED" }
500: { "error": "ORDER_CREATION_FAILED", "message": "Razorpay order creation failed." }
```

---

### Endpoint 2: POST /verify-payment

**Purpose:** Verify Razorpay payment signature and confirm booking.

**Authentication:** Supabase JWT

**Request:**
```json
{
  "razorpay_order_id": "order_XXXXXXXXXX",
  "razorpay_payment_id": "pay_XXXXXXXXXX",
  "razorpay_signature": "abc123...",
  "booking_id": "uuid"
}
```

**Processing (inside Edge Function):**
```
1. Validate JWT
2. Fetch booking by booking_id → verify order_id matches razorpay_order_id
3. Check idempotency: if booking.status = 'confirmed' already → return 200 { verified: true, booking_id }
4. Recompute signature:
   body = razorpay_order_id + "|" + razorpay_payment_id
   expected_signature = HMAC-SHA256(body, RAZORPAY_KEY_SECRET)
5. Compare expected_signature === razorpay_signature (constant-time comparison)
   → Mismatch: log to payment_logs, return 400 { verified: false, error: "SIGNATURE_MISMATCH" }
6. Update booking:
   UPDATE bookings SET status='confirmed', payment_id=razorpay_payment_id WHERE id=booking_id
7. Log to payment_logs: { order_id, payment_id, status: 'success', verified_at }
8. Return 200 { verified: true, booking_id }
```

**Response (200):**
```json
{
  "verified": true,
  "booking_id": "uuid",
  "status": "confirmed"
}
```

**Error Responses:**
```json
400: { "verified": false, "error": "SIGNATURE_MISMATCH" }
404: { "error": "BOOKING_NOT_FOUND" }
409: { "error": "ORDER_ID_MISMATCH" }
```

---

### Endpoint 3: POST /webhook (Razorpay Server-to-Server)

**Purpose:** Fallback for when frontend doesn't fire verification (network drop, tab close, etc.)

**Authentication:** Razorpay-Signature header (webhook secret, separate from key_secret)

**Request:** Razorpay standard webhook payload
```json
{
  "event": "payment.captured",
  "payload": {
    "payment": {
      "entity": {
        "id": "pay_XXXXXXXXXX",
        "order_id": "order_XXXXXXXXXX",
        "amount": 50000,
        "status": "captured"
      }
    }
  }
}
```

**Processing:**
```
1. Validate webhook signature using RAZORPAY_WEBHOOK_SECRET (not key_secret)
   body = raw request body string
   expected = HMAC-SHA256(body, RAZORPAY_WEBHOOK_SECRET)
   Compare with X-Razorpay-Signature header
2. Filter event: only process "payment.captured"
3. Extract order_id, payment_id from payload
4. Find booking by order_id
5. Idempotency: if already 'confirmed' → return 200 immediately
6. Update booking: status='confirmed', payment_id=payment_id
7. Log to payment_logs
8. Return 200
```

---

### Endpoint 4: POST /save-booking (Internal — called within Edge Function)

This is not a separate HTTP endpoint. It's an internal Supabase DB operation (can be a Postgres function/RPC) called within /verify-payment. It exists as a named concept in the TRD for clarity.

**Operation:**
```sql
UPDATE bookings
SET status = 'confirmed', payment_id = $payment_id, confirmed_at = NOW()
WHERE id = $booking_id
  AND order_id = $razorpay_order_id
  AND status = 'pending';
```
If 0 rows updated (already confirmed or booking_id wrong) → idempotency handled.

---

## 2.3 MCP Agent Role

The Antigravity MCP Agent acts as the intelligent orchestration layer between the frontend and the Supabase Edge Functions. It abstracts multi-step workflows so the frontend never needs to directly chain API calls.

### Intent: "Book Turf"

**Trigger:** User initiates booking (from UI button OR natural-language prompt like "Book me Court A at 8 PM tonight")

**MCP Actions:**
```
1. Parse intent → extract { turf_id | turf_name, slot_time, user_id }
2. If turf_name (not ID): resolve turf_id via Supabase query
3. Validate slot_time format → convert to ISO 8601 UTC
4. Call POST /create-order with resolved { turf_id, slot_time, user_id }
5. Receive { order_id, booking_id, amount, currency, key_id }
6. Return structured payload to frontend:
   { order_id, booking_id, amount, currency, key_id, turf_name, slot_display }
```

### Intent: "Verify Payment"

**Trigger:** Frontend fires after Razorpay success callback

**MCP Actions:**
```
1. Receive { razorpay_payment_id, razorpay_order_id, razorpay_signature, booking_id }
2. Call POST /verify-payment
3. Receive { verified, booking_id, status }
4. If verified: return confirmation payload to frontend
5. If not verified: return error with support instructions
```

**What MCP does NOT do:**
- Does NOT call Razorpay directly (no Razorpay SDK in MCP layer)
- Does NOT store any secrets
- Does NOT hold any booking state between calls
- Does NOT retry internally — retries are the Edge Function's responsibility

---

## 2.4 Razorpay Integration Flow

### Order Creation (Backend-Only)

```
Amount: Turf price in ₹ × 100 = paise (integer, no decimals)
Example: ₹500 → 50000 paise

Razorpay API Call:
POST https://api.razorpay.com/v1/orders
Authorization: Basic base64(KEY_ID:KEY_SECRET)
Content-Type: application/json

{
  "amount": 50000,
  "currency": "INR",
  "receipt": "turfbooking_<booking_id>",
  "notes": {
    "turf_id": "<turf_id>",
    "user_id": "<user_id>",
    "slot_time": "2025-04-10T20:00:00Z"
  }
}

Response:
{
  "id": "order_XXXXXXXXXX",  ← this is razorpay_order_id
  "amount": 50000,
  "currency": "INR",
  "status": "created"
}
```

### Frontend Checkout Initialisation

```javascript
const options = {
  key: key_id,           // from backend response — NEVER hardcoded
  amount: amount,        // from backend — NOT client-calculated
  currency: currency,
  order_id: order_id,    // from backend
  name: "TurfAce",
  description: `Booking: ${turf_name} — ${slot_display}`,
  handler: function (response) {
    // This fires on payment success
    // response = { razorpay_payment_id, razorpay_order_id, razorpay_signature }
    handlePaymentSuccess(response, booking_id);
  },
  prefill: {
    name: user.name,
    email: user.email,
    contact: user.phone
  },
  theme: { color: "#10b981" }
};

const rzp = new window.Razorpay(options);
rzp.on('payment.failed', handlePaymentFailure);
rzp.open();
```

### HMAC Signature Verification

```
Input:
  razorpay_order_id = "order_XXXXXXXXXX"
  razorpay_payment_id = "pay_XXXXXXXXXX"
  razorpay_signature = received from frontend

Computation (Deno Edge Function):
  const body = `${razorpay_order_id}|${razorpay_payment_id}`;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(RAZORPAY_KEY_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  const expectedSignature = Array.from(new Uint8Array(signature))
    .map(b => b.toString(16).padStart(2, '0')).join('');

Verification:
  expectedSignature === razorpay_signature  → VERIFIED
  Any other result → REJECTED, log and return 400
```

**Why this matters:** Without this verification, any HTTP request claiming payment success is trusted. An attacker can fake a payment by calling /verify-payment with a made-up payment_id. The HMAC is only computable if you have the key_secret, which only the backend holds.

---

## 2.5 Database Design (Supabase)

### Table: `bookings`

```sql
CREATE TABLE bookings (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES auth.users(id),
  turf_id       UUID NOT NULL REFERENCES turfs(id),
  slot_time     TIMESTAMPTZ NOT NULL,
  payment_id    TEXT,                          -- razorpay payment_id, set on confirmation
  order_id      TEXT NOT NULL UNIQUE,          -- razorpay order_id
  status        TEXT NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending', 'confirmed', 'failed', 'expired')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  confirmed_at  TIMESTAMPTZ,
  expires_at    TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '15 minutes')
);

-- CRITICAL: Prevent double booking at DB level
CREATE UNIQUE INDEX idx_bookings_no_double
  ON bookings (turf_id, slot_time)
  WHERE status = 'confirmed';

-- Index for slot availability queries
CREATE INDEX idx_bookings_slot_lookup
  ON bookings (turf_id, slot_time, status);

-- Index for pending booking cleanup
CREATE INDEX idx_bookings_expires
  ON bookings (expires_at)
  WHERE status = 'pending';
```

### Table: `turfs`

```sql
CREATE TABLE turfs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            TEXT NOT NULL,
  location        TEXT,
  price_per_slot  INTEGER NOT NULL,  -- in paise (e.g., 50000 = ₹500)
  owner_id        UUID REFERENCES auth.users(id),
  created_at      TIMESTAMPTZ DEFAULT NOW()
);
```

### Table: `payment_logs`

```sql
CREATE TABLE payment_logs (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id    UUID REFERENCES bookings(id),
  order_id      TEXT NOT NULL,
  payment_id    TEXT,
  event         TEXT NOT NULL,  -- 'order_created', 'verified', 'failed', 'webhook_received'
  details       JSONB,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### RLS Policies

```sql
-- Users can only read their own bookings
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own bookings"
  ON bookings FOR SELECT
  USING (auth.uid() = user_id);

-- Edge Functions use service_role key → bypass RLS
-- Never use anon key in Edge Functions for write operations
```

### Pending Booking Cleanup (Scheduled Job)

```sql
-- Supabase pg_cron job: run every 5 minutes
SELECT cron.schedule(
  'expire-pending-bookings',
  '*/5 * * * *',
  $$
    UPDATE bookings
    SET status = 'expired'
    WHERE status = 'pending'
      AND expires_at < NOW();
  $$
);
```

---

## 2.6 Frontend Design (React)

### Required Setup

```html
<!-- In index.html — load Razorpay SDK -->
<script src="https://checkout.razorpay.com/v1/checkout.js"></script>
```

### Component: `BookingFlow.jsx`

```javascript
import { useState } from "react";
import { mcpAgent } from "@/lib/mcpClient";  // your MCP client wrapper

export function BookingFlow({ turf, selectedSlot, user }) {
  const [bookingState, setBookingState] = useState("idle");
  // states: idle | creating_order | awaiting_payment | verifying | confirmed | failed

  const [bookingResult, setBookingResult] = useState(null);
  const [error, setError] = useState(null);

  // Step 1: User clicks Pay → create order via MCP
  async function handleBookTurf() {
    if (bookingState !== "idle") return;  // prevent double-click
    setBookingState("creating_order");
    setError(null);

    try {
      const orderData = await mcpAgent.call({
        intent: "book_turf",
        turf_id: turf.id,
        slot_time: selectedSlot.isoTime,
        user_id: user.id
      });
      // orderData = { order_id, booking_id, amount, currency, key_id }

      setBookingState("awaiting_payment");
      openRazorpayCheckout(orderData);

    } catch (err) {
      if (err.code === "SLOT_UNAVAILABLE") {
        setError("This slot was just booked by someone else.");
      } else {
        setError("Failed to initiate booking. Please try again.");
      }
      setBookingState("idle");
    }
  }

  // Step 2: Open Razorpay modal
  function openRazorpayCheckout({ order_id, booking_id, amount, currency, key_id }) {
    const options = {
      key: key_id,
      amount,
      currency,
      order_id,
      name: "TurfAce",
      description: `${turf.name} — ${selectedSlot.displayTime}`,
      handler: (response) => {
        // Payment success callback
        handlePaymentSuccess({ ...response, booking_id });
      },
      prefill: { name: user.name, email: user.email, contact: user.phone },
      theme: { color: "#10b981" },
      modal: {
        ondismiss: () => {
          // User closed modal without paying
          setBookingState("idle");
        }
      }
    };

    const rzp = new window.Razorpay(options);
    rzp.on("payment.failed", (response) => {
      handlePaymentFailure(response);
    });
    rzp.open();
  }

  // Step 3: Verify payment via MCP
  async function handlePaymentSuccess({
    razorpay_payment_id,
    razorpay_order_id,
    razorpay_signature,
    booking_id
  }) {
    setBookingState("verifying");

    try {
      const result = await mcpAgent.call({
        intent: "verify_payment",
        razorpay_payment_id,
        razorpay_order_id,
        razorpay_signature,
        booking_id
      });

      if (result.verified) {
        setBookingState("confirmed");
        setBookingResult(result);
      } else {
        setBookingState("failed");
        setError("Payment verification failed. Contact support with your payment ID.");
      }

    } catch (err) {
      setBookingState("failed");
      setError("Verification error. If money was deducted, contact support.");
    }
  }

  function handlePaymentFailure(response) {
    setBookingState("idle");
    setError(`Payment failed: ${response.error.description}. Please try again.`);
  }

  // Render
  return (
    <div>
      {bookingState === "idle" && (
        <button onClick={handleBookTurf}>
          Pay ₹{turf.priceDisplay} — Book Now
        </button>
      )}
      {bookingState === "creating_order" && <Spinner label="Preparing booking…" />}
      {bookingState === "awaiting_payment" && <Spinner label="Waiting for payment…" />}
      {bookingState === "verifying" && <Spinner label="Confirming booking…" />}
      {bookingState === "confirmed" && <ConfirmationScreen result={bookingResult} />}
      {bookingState === "failed" && <ErrorScreen message={error} />}
      {error && bookingState === "idle" && <ErrorBanner message={error} />}
    </div>
  );
}
```

---

## 2.7 Security Model

### Why Secrets Must Be Backend-Only

| Secret | Location | Reason |
|--------|----------|--------|
| RAZORPAY_KEY_SECRET | Supabase Edge Function env only | Used for order creation (Razorpay API auth) and HMAC signature computation. If exposed client-side, anyone can create fake orders and spoof payment verifications. |
| RAZORPAY_WEBHOOK_SECRET | Supabase Edge Function env only | Used to verify Razorpay webhook authenticity. If exposed, attacker can send fake webhook events to confirm bookings without payment. |
| RAZORPAY_KEY_ID | Frontend (safe) | Publishable. Used only to initialise the Razorpay checkout modal. Razorpay designed this to be public. Cannot be used to create orders or verify payments. |

### Signature Verification Importance
Without HMAC verification in /verify-payment, an attacker can:
1. Create a legitimate order (via the normal flow).
2. Not pay.
3. Fabricate a POST /verify-payment request with a random payment_id.
4. Get a confirmed booking for free.

The HMAC ensures only a payment that Razorpay actually processed can produce the correct signature. The signature is cryptographically bound to both the order_id and payment_id.

### Additional Security Measures

```
- All Edge Functions validate Supabase JWT before any processing.
- Amount is fetched from DB, never trusted from client.
- booking_id is verified to belong to the authenticated user.
- All verification failures are logged with IP and timestamp.
- Constant-time string comparison for HMAC (prevents timing attacks).
- service_role key is used only in Edge Functions, never exposed to client.
```

---

## 2.8 Failure Handling Strategy

### Retry Logic (in Edge Functions)

```javascript
async function withRetry(fn, maxRetries = 3, baseDelayMs = 200) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt === maxRetries) throw err;
      const delay = baseDelayMs * Math.pow(2, attempt - 1); // exponential backoff
      await new Promise(r => setTimeout(r, delay));
    }
  }
}

// Usage in /verify-payment:
await withRetry(() => supabase
  .from("bookings")
  .update({ status: "confirmed", payment_id })
  .eq("id", booking_id)
);
```

### Idempotency on /verify-payment

```javascript
// At the start of /verify-payment:
const { data: booking } = await supabase
  .from("bookings")
  .select("status, payment_id")
  .eq("id", booking_id)
  .single();

if (booking.status === "confirmed") {
  // Already confirmed — idempotent success
  return new Response(JSON.stringify({ verified: true, booking_id, status: "confirmed" }), { status: 200 });
}
```

### Rollback Strategy

There is no atomic rollback needed. The design prevents it:
- Booking is `pending` until verified — not confirmed prematurely.
- If payment fails, booking stays `pending` and expires in 15 minutes.
- The DB unique constraint only blocks on `confirmed` status — so a failed/expired booking on a slot does not block future bookings for that slot.

### Failure State Matrix

| Event | Booking Status After | Recovery |
|-------|---------------------|----------|
| /create-order Razorpay API fails | No booking created | Frontend retries |
| /create-order DB write fails | No booking created | Frontend retries |
| Payment abandoned in modal | pending → expires in 15 min | Auto-cleanup |
| Payment fails in Razorpay | pending → expires in 15 min | User retries |
| /verify-payment signature mismatch | pending → expires | Support investigation |
| /verify-payment DB update fails (all retries) | pending (with payment) | Webhook fallback fires; manual review via payment_logs |
| Webhook arrives, booking already confirmed | confirmed | Idempotent no-op |

---

## 2.9 Performance Optimisation

### Slot Availability (Read-Heavy)

```javascript
// Cache turf slot availability — invalidate on booking confirmation
// Use Supabase Realtime for live updates
const channel = supabase
  .channel(`turf-${turf_id}-slots`)
  .on('postgres_changes', {
    event: 'UPDATE',
    schema: 'public',
    table: 'bookings',
    filter: `turf_id=eq.${turf_id}`
  }, (payload) => {
    if (payload.new.status === 'confirmed') {
      markSlotUnavailable(payload.new.slot_time);
    }
  })
  .subscribe();
```

### Minimising API Calls

- Slot availability: single query for all slots in a date range, not per-slot.
- /create-order includes key_id in response → no separate config fetch needed.
- MCP Agent batches context resolution (turf lookup + slot check) before calling /create-order.

### Lazy Loading Booking UI

```javascript
// Load Razorpay SDK only when user clicks "Pay" — not on page load
function loadRazorpay() {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve();
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = resolve;
    document.body.appendChild(script);
  });
}

async function handleBookTurf() {
  await loadRazorpay();  // loads script only when needed
  // ... rest of flow
}
```

---

## 2.10 Deployment Flow

### Supabase Edge Functions

```bash
# 1. Initialise functions (if not done)
supabase functions new create-order
supabase functions new verify-payment
supabase functions new webhook

# 2. Deploy all functions
supabase functions deploy create-order --no-verify-jwt  # JWT verified inside function
supabase functions deploy verify-payment
supabase functions deploy webhook --no-verify-jwt       # Razorpay webhooks have no JWT

# 3. Set environment secrets (NEVER commit to git)
supabase secrets set RAZORPAY_KEY_ID=rzp_live_XXXX
supabase secrets set RAZORPAY_KEY_SECRET=your_secret_here
supabase secrets set RAZORPAY_WEBHOOK_SECRET=your_webhook_secret_here

# 4. Verify secrets are set
supabase secrets list
```

### Razorpay Webhook Configuration

```
Razorpay Dashboard → Settings → Webhooks → Add New Webhook

Webhook URL:
  https://<your-project-ref>.supabase.co/functions/v1/webhook

Events to subscribe:
  ✅ payment.captured

Secret:
  Same value as RAZORPAY_WEBHOOK_SECRET set above

Active: ✅
```

### Frontend Environment Variables

```bash
# .env (committed — this is safe, key_id is publishable)
VITE_RAZORPAY_KEY_ID=rzp_live_XXXX
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your_anon_key_here
VITE_MCP_AGENT_URL=https://your-mcp-agent-url
```

### MCP Agent Integration Steps

```
1. Deploy MCP Agent with access to:
   - Supabase URL + service_role key (for slot resolution queries)
   - Edge Function URLs for /create-order and /verify-payment

2. Register two tools in MCP Agent:
   a. "book_turf" → calls POST /create-order
   b. "verify_payment" → calls POST /verify-payment

3. MCP Agent passes Supabase JWT from frontend in Authorization header
   when calling Edge Functions (agent acts as a proxy, not a re-authenticator)

4. Test end-to-end in Razorpay test mode before switching to live keys:
   Test card: 4111 1111 1111 1111 | Expiry: any future | CVV: any 3 digits
```

### Database Migration

```bash
# Apply migrations before deploying functions
supabase db push

# Verify tables exist
supabase db execute --sql "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public';"

# Enable pg_cron for pending booking cleanup
supabase db execute --sql "CREATE EXTENSION IF NOT EXISTS pg_cron;"
```

---

## Appendix: Environment Variables Reference

| Variable | Location | Description |
|----------|----------|-------------|
| `RAZORPAY_KEY_ID` | Edge Function secret | Publishable key — Razorpay API auth |
| `RAZORPAY_KEY_SECRET` | Edge Function secret | Private key — order creation + HMAC |
| `RAZORPAY_WEBHOOK_SECRET` | Edge Function secret | Webhook signature verification |
| `SUPABASE_URL` | Edge Function env (auto) | Auto-injected by Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Edge Function env (auto) | Auto-injected — bypasses RLS |
| `VITE_RAZORPAY_KEY_ID` | Frontend .env | Safe to expose — used by Razorpay SDK |
| `VITE_SUPABASE_URL` | Frontend .env | Safe to expose |
| `VITE_SUPABASE_ANON_KEY` | Frontend .env | Safe to expose — RLS enforced |

---

*Document ends. Version 1.0 — Implementation-ready. No sections skipped.*
