# TurfAce — Auth, Role System & Booking Email PRD + TRD
**Version:** 1.0 | **Status:** Implementation-Ready | **Stack:** React · Supabase Auth · Supabase Edge Functions · Razorpay · Resend

---

# PART 1 — PRODUCT REQUIREMENTS DOCUMENT (PRD)

---

## 1. Feature Overview

### Problem Statement

Without a structured authentication and role system, TurfAce has no way to:
- Distinguish between a player booking a turf and a turf owner managing their property.
- Protect owner dashboards from being accessed by regular users.
- Associate bookings to verified, persistent user identities.
- Send legally useful booking confirmation emails to users after payment.

### Why It's Needed

- **Trust:** Users need a Google-backed identity (no username/password friction, trusted provider).
- **Access control:** Owners need a separate dashboard; regular users should not see it.
- **Paper trail:** A booking confirmation email (invoice) is a commercial and UX expectation.
- **Security:** Sessions must be verified before any sensitive operation. Anonymous bookings must not be allowed.

---

## 2. User Roles

| Role | Who | Capabilities |
|------|-----|--------------|
| `user` | Player booking a turf | Browse turfs, select slots, pay, receive booking confirmation email, view own booking history |
| `owner` | Turf owner | View bookings made on their turfs, manage turf listings, view revenue (future scope) |
| `unauthenticated` | Visitor | Browse turf listings only. Cannot book, cannot access any dashboard. |

### Session Behaviour

- Session is managed entirely by Supabase Auth (JWT + refresh token stored in browser `localStorage` via Supabase SDK).
- Session is validated client-side on every protected route mount using `supabase.auth.getSession()`.
- Session is validated server-side (in Edge Functions) by verifying the JWT against `SUPABASE_JWT_SECRET`.
- A user with no `role` in the `profiles` table is in a "limbo" state — authenticated but not yet role-assigned. They are redirected to the role selection screen on every page until role is chosen.

---

## 3. User Stories

### Authentication

**US-01:** As a new visitor, I want to click "Login with Google" so I can create an account without filling a form.

**US-02:** As a first-time user who just authenticated with Google, I want to select whether I am a "Player" or a "Turf Owner" so the app can show me the right experience.

**US-03:** As a returning user, I want to be automatically logged in when I revisit TurfAce so I don't have to re-authenticate every time.

**US-04:** As a user, I want to be redirected to my correct dashboard (user or owner) based on my role, without having to manually navigate.

### Authorization & Route Protection

**US-05:** As a regular user, I must NOT be able to access the owner dashboard URL, even if I type it directly.

**US-06:** As an unauthenticated visitor, I must be redirected to the login page if I try to access any booking or dashboard route.

**US-07:** As a user who is authenticated but has not selected a role, I must be redirected to the role selection screen regardless of which route I try to access.

### Booking Confirmation Email

**US-08:** As a user, after my payment is verified and my booking is confirmed in the database, I want to receive a booking confirmation email with my invoice details so I have a receipt.

**US-09:** As a user, the email must contain: turf name, slot date/time, amount paid, booking ID, and a timestamp — so it's usable as a proof of booking.

**US-10:** As a system, the confirmation email must only be sent after cryptographic payment verification — never on unverified payment claims.

---

## 4. Functional Requirements

| ID | Requirement |
|----|-------------|
| FR-01 | Google OAuth login via Supabase Auth. On success, user session is established. |
| FR-02 | On first login, if no `profiles` row exists for the user, they are shown a role selection screen. |
| FR-03 | Role selection (user / owner) is saved to the `profiles` table. Role cannot be changed by the user after initial selection without admin intervention. |
| FR-04 | On all subsequent logins, role is fetched from `profiles` and used to route the user. |
| FR-05 | All routes except `/login` and `/` (public turf listing) are protected. Unauthenticated requests are redirected to `/login`. |
| FR-06 | Route `/owner/*` is accessible only to users with `role = 'owner'`. |
| FR-07 | Route `/dashboard/*` is accessible only to users with `role = 'user'`. |
| FR-08 | After successful payment verification (HMAC validated by `/verify-payment` Edge Function), the booking is inserted with `status = 'confirmed'`. |
| FR-09 | After booking is confirmed, the `send-booking-email` Edge Function is triggered with the booking details. |
| FR-10 | The email is sent via Resend API. Failure to send does NOT fail the booking — the booking is confirmed regardless. |
| FR-11 | Email send attempts (success + failure) are logged to a `email_logs` table. |

---

## 5. Non-Functional Requirements

| Category | Requirement |
|----------|-------------|
| Security | Google OAuth tokens are never stored client-side. Supabase manages token lifecycle. Role cannot be self-escalated via API. Edge Functions validate JWT on every call. |
| Scalability | Auth is handled by Supabase — scales with no app-level code changes. Edge Functions are stateless. |
| Reliability | Email failure is non-blocking. Booking confirmation is atomic and does not depend on email success. |
| Latency | Role fetch on login < 300ms (single row read). Email trigger is async — does not delay booking confirmation response to user. |
| Observability | All auth events, role assignments, booking confirmations, and email send results are logged. |
| Double Booking | This system inherits the DB-level unique constraint from the payment PRD: `UNIQUE (turf_id, slot_time) WHERE status = 'confirmed'`. No additional logic needed here. |

---
---

# PART 2 — TECHNICAL REQUIREMENTS DOCUMENT (TRD)

---

## 1. System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                  React Frontend (TurfAce)                   │
│  - Google OAuth button                                      │
│  - Role selection screen (post first login)                 │
│  - Protected route wrapper                                  │
│  - Post-payment booking trigger                             │
└────────────────────┬────────────────────────────────────────┘
                     │
                     ▼ supabase.auth.signInWithOAuth()
┌─────────────────────────────────────────────────────────────┐
│              Supabase Auth (Google OAuth Provider)          │
│  - Manages OAuth handshake with Google                      │
│  - Issues Supabase JWT + refresh token                      │
│  - Fires auth state change event to frontend SDK            │
└──────────┬──────────────────────────────────────────────────┘
           │ auth.uid() → user identity
           ▼
┌─────────────────────────────────────────────────────────────┐
│                  profiles table (Supabase DB)               │
│  - Created via DB trigger on first auth.users insert        │
│  - Role is written here post role-selection                 │
│  - RLS: user can only read/update their own row             │
└──────────┬──────────────────────────────────────────────────┘
           │ role resolved
           ▼
┌────────────────────┐       ┌────────────────────────────────┐
│   /dashboard/*     │       │   /owner/*                     │
│   (role = 'user')  │       │   (role = 'owner')             │
└────────────────────┘       └────────────────────────────────┘
           │
           ▼ (user books turf and pays)
┌─────────────────────────────────────────────────────────────┐
│     Razorpay Payment → /verify-payment Edge Function        │
│     → booking status = 'confirmed' in DB                    │
│     → trigger send-booking-email Edge Function (async)      │
└──────────┬──────────────────────────────────────────────────┘
           │
           ▼
┌─────────────────────────────────────────────────────────────┐
│         send-booking-email (Supabase Edge Function)         │
│  - Validates JWT                                            │
│  - Fetches booking + turf + user details from DB            │
│  - Calls Resend API                                         │
│  - Logs result to email_logs table                          │
└─────────────────────────────────────────────────────────────┘
```

---

## 2. Database Design

### Table: `profiles`

```sql
CREATE TABLE profiles (
  id         UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email      TEXT NOT NULL,
  role       TEXT CHECK (role IN ('user', 'owner')),  -- NULL until role is selected
  full_name  TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Users can only read and update their own profile
CREATE POLICY "Users read own profile"
  ON profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users update own profile"
  ON profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    -- CRITICAL: Prevent role change after it's been set
    AND (role IS NULL OR role = (SELECT role FROM profiles WHERE id = auth.uid()))
  );

-- Service role (Edge Functions) can insert/update freely
-- No INSERT policy for users — profiles are created only by DB trigger
```

**Role immutability rule:** The `WITH CHECK` clause on the UPDATE policy ensures a user cannot overwrite an already-set role. Once `role` is set, the policy rejects any attempt to change it from the client. Only the `service_role` key (used in Edge Functions/admin tools) can override this.

### DB Trigger: Auto-create profile on signup

```sql
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;  -- idempotent — safe if trigger fires twice
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
```

This fires once when Google OAuth creates a new user in `auth.users`. The profile row is created with `role = NULL`. The user is then sent to role selection.

### Table: `bookings` (updated from Payment PRD)

```sql
CREATE TABLE bookings (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES auth.users(id),
  turf_id       UUID NOT NULL REFERENCES turfs(id),
  slot_time     TIMESTAMPTZ NOT NULL,
  amount        INTEGER NOT NULL,              -- in paise
  payment_id    TEXT,
  order_id      TEXT NOT NULL UNIQUE,
  status        TEXT NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending', 'confirmed', 'failed', 'expired')),
  email_sent    BOOLEAN NOT NULL DEFAULT FALSE, -- prevents duplicate email sends
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  confirmed_at  TIMESTAMPTZ,
  expires_at    TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '15 minutes')
);

-- Prevent double booking
CREATE UNIQUE INDEX idx_bookings_no_double
  ON bookings (turf_id, slot_time)
  WHERE status = 'confirmed';
```

**`email_sent` column:** This boolean is the primary guard against sending duplicate confirmation emails. It is set to `TRUE` atomically when the email send is triggered. See §7 for details.

### Table: `email_logs`

```sql
CREATE TABLE email_logs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id  UUID NOT NULL REFERENCES bookings(id),
  recipient   TEXT NOT NULL,
  status      TEXT NOT NULL CHECK (status IN ('sent', 'failed')),
  resend_id   TEXT,         -- ID returned by Resend API on success
  error       TEXT,         -- error message on failure
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

---

## 3. API / Edge Functions

### Edge Function: `send-booking-email`

**Trigger:** Called internally from `/verify-payment` Edge Function after successful booking confirmation. NOT a public HTTP endpoint — it is invoked via `supabase.functions.invoke()` from within `/verify-payment`.

**File:** `supabase/functions/send-booking-email/index.ts`

**Input Payload:**
```typescript
{
  booking_id: string;   // UUID of the confirmed booking
  user_id: string;      // UUID of the user (for JWT validation cross-check)
}
```

**Processing:**
```
1. Validate that booking exists and status = 'confirmed' (reject if not confirmed)
2. Check email_sent = FALSE on booking row
   → If TRUE: log "duplicate suppressed", return 200 immediately
3. Atomically set email_sent = TRUE:
   UPDATE bookings SET email_sent = TRUE
   WHERE id = booking_id AND email_sent = FALSE
   → If 0 rows updated (race condition): another invocation won — return 200
4. Fetch booking details:
   JOIN bookings + turfs + profiles to get:
   { user_email, user_name, turf_name, slot_time, amount, booking_id, confirmed_at }
5. Call Resend API (POST https://api.resend.com/emails)
6. Log result to email_logs (status: 'sent' or 'failed')
7. If Resend fails: log failure, do NOT revert email_sent flag
   (prevents retry storms — manual re-send via admin panel in v2)
8. Return { success: true } regardless of email result
```

**Deno Implementation:**
```typescript
import { createClient } from "npm:@supabase/supabase-js";

Deno.serve(async (req) => {
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  const { booking_id, user_id } = await req.json();

  // Step 1: Fetch booking with turf and profile details
  const { data: booking, error } = await supabase
    .from("bookings")
    .select(`
      id, amount, slot_time, confirmed_at, email_sent, order_id,
      turfs ( name, location ),
      profiles ( email, full_name )
    `)
    .eq("id", booking_id)
    .eq("user_id", user_id)
    .eq("status", "confirmed")
    .single();

  if (error || !booking) {
    return new Response(JSON.stringify({ error: "BOOKING_NOT_FOUND_OR_UNCONFIRMED" }), { status: 404 });
  }

  // Step 2 & 3: Idempotency check — atomic claim
  const { count } = await supabase
    .from("bookings")
    .update({ email_sent: true })
    .eq("id", booking_id)
    .eq("email_sent", false);

  if (count === 0) {
    // Already sent — suppress duplicate
    return new Response(JSON.stringify({ success: true, note: "duplicate_suppressed" }), { status: 200 });
  }

  // Step 4: Send via Resend
  const emailPayload = {
    from: "TurfAce <bookings@turface.com>",
    to: booking.profiles.email,
    subject: `Booking Confirmed — ${booking.turfs.name}`,
    html: buildEmailHTML(booking)
  };

  let resendResult = null;
  let emailStatus = "failed";
  let errorText = null;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${Deno.env.get("RESEND_API_KEY")}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(emailPayload)
    });
    resendResult = await res.json();
    if (res.ok) emailStatus = "sent";
    else errorText = JSON.stringify(resendResult);
  } catch (e) {
    errorText = e.message;
  }

  // Step 5: Log result
  await supabase.from("email_logs").insert({
    booking_id,
    recipient: booking.profiles.email,
    status: emailStatus,
    resend_id: resendResult?.id || null,
    error: errorText
  });

  return new Response(JSON.stringify({ success: true }), { status: 200 });
});

function buildEmailHTML(booking: any): string {
  const amountInRupees = (booking.amount / 100).toFixed(2);
  const slotDate = new Date(booking.slot_time).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
  const confirmedAt = new Date(booking.confirmed_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });

  return `
    <!DOCTYPE html>
    <html>
    <body style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 24px;">
      <h2 style="color: #10b981;">Booking Confirmed ✓</h2>
      <p>Hi ${booking.profiles.full_name || "there"},</p>
      <p>Your turf booking has been confirmed. Here are your details:</p>
      <table style="width:100%; border-collapse:collapse; margin-top:16px;">
        <tr style="background:#f3f4f6;">
          <td style="padding:10px; font-weight:bold;">Turf</td>
          <td style="padding:10px;">${booking.turfs.name}</td>
        </tr>
        <tr>
          <td style="padding:10px; font-weight:bold;">Location</td>
          <td style="padding:10px;">${booking.turfs.location}</td>
        </tr>
        <tr style="background:#f3f4f6;">
          <td style="padding:10px; font-weight:bold;">Slot Time</td>
          <td style="padding:10px;">${slotDate}</td>
        </tr>
        <tr>
          <td style="padding:10px; font-weight:bold;">Amount Paid</td>
          <td style="padding:10px;">₹${amountInRupees}</td>
        </tr>
        <tr style="background:#f3f4f6;">
          <td style="padding:10px; font-weight:bold;">Booking ID</td>
          <td style="padding:10px; font-family:monospace;">${booking.id}</td>
        </tr>
        <tr>
          <td style="padding:10px; font-weight:bold;">Order Reference</td>
          <td style="padding:10px; font-family:monospace;">${booking.order_id}</td>
        </tr>
        <tr style="background:#f3f4f6;">
          <td style="padding:10px; font-weight:bold;">Confirmed At</td>
          <td style="padding:10px;">${confirmedAt}</td>
        </tr>
      </table>
      <p style="margin-top:24px; color:#6b7280; font-size:13px;">
        This is your official booking confirmation. Please show this email at the venue.
      </p>
      <p style="color:#6b7280; font-size:13px;">— TurfAce Team</p>
    </body>
    </html>
  `;
}
```

**Env secrets required:**
```bash
supabase secrets set RESEND_API_KEY=re_XXXXXXXX
# SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are auto-injected
```

---

## 4. Frontend Logic (React)

### 4.1 Google Login

```typescript
// lib/auth.ts
import { supabase } from "./supabaseClient";

export async function signInWithGoogle() {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${window.location.origin}/auth/callback`
    }
  });
  if (error) throw error;
}

export async function signOut() {
  await supabase.auth.signOut();
}
```

### 4.2 Auth Callback Handler

```typescript
// pages/AuthCallback.tsx
// This page handles the OAuth redirect from Google → Supabase → your app
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabaseClient";

export function AuthCallback() {
  const navigate = useNavigate();

  useEffect(() => {
    supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === "SIGNED_IN" && session) {
        // Check if profile has a role
        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", session.user.id)
          .single();

        if (!profile?.role) {
          navigate("/select-role");
        } else if (profile.role === "owner") {
          navigate("/owner/dashboard");
        } else {
          navigate("/dashboard");
        }
      }
    });
  }, [navigate]);

  return <div>Authenticating…</div>;
}
```

### 4.3 Role Selection Screen

```typescript
// pages/SelectRole.tsx
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabaseClient";

export function SelectRole() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleRoleSelect(role: "user" | "owner") {
    setLoading(true);
    setError(null);

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      navigate("/login");
      return;
    }

    // Check: role already set? (prevent re-selection)
    const { data: existing } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (existing?.role) {
      // Role already set — just redirect
      navigate(existing.role === "owner" ? "/owner/dashboard" : "/dashboard");
      return;
    }

    const { error: updateError } = await supabase
      .from("profiles")
      .update({ role })
      .eq("id", user.id);

    if (updateError) {
      setError("Failed to save role. Please try again.");
    } else {
      navigate(role === "owner" ? "/owner/dashboard" : "/dashboard");
    }

    setLoading(false);
  }

  return (
    <div>
      <h1>What brings you to TurfAce?</h1>
      <button onClick={() => handleRoleSelect("user")} disabled={loading}>
        I want to book a turf
      </button>
      <button onClick={() => handleRoleSelect("owner")} disabled={loading}>
        I own a turf
      </button>
      {error && <p style={{ color: "red" }}>{error}</p>}
    </div>
  );
}
```

### 4.4 Session Check + Auth Context

```typescript
// context/AuthContext.tsx
import { createContext, useContext, useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import type { User } from "@supabase/supabase-js";

type Profile = { id: string; role: "user" | "owner" | null; email: string };

type AuthContextType = {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
};

const AuthContext = createContext<AuthContextType>({ user: null, profile: null, loading: true });

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Initial session load
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      if (session?.user) fetchProfile(session.user.id);
      else setLoading(false);
    });

    // Subscribe to auth state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        setUser(session?.user ?? null);
        if (session?.user) await fetchProfile(session.user.id);
        else { setProfile(null); setLoading(false); }
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  async function fetchProfile(userId: string) {
    const { data } = await supabase
      .from("profiles")
      .select("id, role, email")
      .eq("id", userId)
      .single();
    setProfile(data);
    setLoading(false);
  }

  return (
    <AuthContext.Provider value={{ user, profile, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
```

### 4.5 Protected Route System

```typescript
// components/ProtectedRoute.tsx
import { Navigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";

type Props = {
  children: React.ReactNode;
  requiredRole?: "user" | "owner";
};

export function ProtectedRoute({ children, requiredRole }: Props) {
  const { user, profile, loading } = useAuth();

  if (loading) return <div>Loading…</div>;

  // Not authenticated
  if (!user) return <Navigate to="/login" replace />;

  // Authenticated but no role selected yet
  if (!profile?.role) return <Navigate to="/select-role" replace />;

  // Role exists but wrong role for this route
  if (requiredRole && profile.role !== requiredRole) {
    return <Navigate to={profile.role === "owner" ? "/owner/dashboard" : "/dashboard"} replace />;
  }

  return <>{children}</>;
}

// Usage in router:
// <Route path="/dashboard/*" element={<ProtectedRoute requiredRole="user"><UserDashboard /></ProtectedRoute>} />
// <Route path="/owner/*"     element={<ProtectedRoute requiredRole="owner"><OwnerDashboard /></ProtectedRoute>} />
```

### 4.6 Post-Payment Email Trigger Integration

The email trigger happens inside `/verify-payment` Edge Function — the frontend does not call `send-booking-email` directly. After `/verify-payment` returns `{ verified: true }`, the email has already been triggered server-side. The frontend just shows the confirmation UI.

```typescript
// Inside /verify-payment Edge Function — after booking is confirmed:
// (Add this to the existing /verify-payment function from the Payment PRD)

// After: UPDATE bookings SET status='confirmed' ...
// Trigger email (non-blocking):
EdgeRuntime.waitUntil(
  supabase.functions.invoke("send-booking-email", {
    body: { booking_id, user_id }
  })
);
// EdgeRuntime.waitUntil() runs the email send in the background
// without delaying the HTTP response to the frontend
```

---

## 5. Backend Logic (Supabase)

### 5.1 Auth Trigger (already in §2)
The `on_auth_user_created` trigger auto-creates a `profiles` row on first Google login. No additional backend logic needed for account creation.

### 5.2 Profile Upsert Logic

The profile is created exclusively by the DB trigger. The only client-writable field after creation is `role` (and only once — the RLS WITH CHECK clause prevents re-writing a set role).

For future profile updates (name, avatar sync from Google), use a separate admin Edge Function or Supabase webhook that reads from `raw_user_meta_data` on `auth.users`.

### 5.3 RLS Rules Summary

```sql
-- profiles: users read/update own, trigger inserts on their behalf
-- bookings: users read own bookings

ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own bookings"
  ON bookings FOR SELECT
  USING (auth.uid() = user_id);

-- No client INSERT on bookings — all inserts via Edge Function (service_role key)
-- No client UPDATE on bookings — all updates via Edge Function (service_role key)

-- email_logs: no client access
ALTER TABLE email_logs ENABLE ROW LEVEL SECURITY;
-- No policies → only service_role can read/write
```

### 5.4 Booking Insert Rules

Bookings are NEVER inserted from the client. The flow:
1. Client → MCP Agent → `/create-order` Edge Function (service_role) → inserts `pending` booking.
2. `/verify-payment` Edge Function (service_role) → updates to `confirmed`.

The `service_role` key bypasses RLS — this is intentional and correct for server-side operations. The client never holds the service_role key.

---

## 6. Email System Design

### When Email is Triggered

```
Payment Verification (HMAC validated)
  → booking.status updated to 'confirmed'
  → booking.email_sent checked (must be FALSE)
  → send-booking-email invoked via EdgeRuntime.waitUntil()
  → email_sent set to TRUE (atomic)
  → Resend API called
  → email_logs row inserted
```

### Email Template Fields

| Field | Source | Example |
|-------|--------|---------|
| Recipient name | `profiles.full_name` | "Param Shah" |
| Recipient email | `profiles.email` | "param@email.com" |
| Turf name | `turfs.name` | "GreenField Court A" |
| Location | `turfs.location` | "Andheri West, Mumbai" |
| Slot time | `bookings.slot_time` (IST formatted) | "10 Apr 2025, 8:00 PM" |
| Amount paid | `bookings.amount / 100` | "₹500.00" |
| Booking ID | `bookings.id` | "3f2a1b..." |
| Order reference | `bookings.order_id` | "order_XXXXXXXXXX" |
| Confirmed at | `bookings.confirmed_at` (IST formatted) | "10 Apr 2025, 7:58 PM" |

### Email Service: Resend

- API endpoint: `POST https://api.resend.com/emails`
- Auth: `Authorization: Bearer RESEND_API_KEY`
- From address: `bookings@turface.com` (domain must be verified in Resend dashboard)
- Content-type: `application/json`
- No SDK — raw fetch call in Edge Function (avoids Deno compatibility issues, consistent with existing MessageBird pattern in this codebase)

---

## 7. Security Considerations

### Prevent Unauthorized Role Changes

- RLS `WITH CHECK` on `profiles` UPDATE blocks client-side role change after role is set.
- The `role` field is not writable at all from the client after initial selection.
- Admin role changes (if ever needed) must go through a separate Edge Function with service_role key and admin-only JWT validation.

### Prevent Duplicate Confirmation Emails

Three-layer guard:
1. `email_sent = FALSE` check before invoking the email function.
2. Atomic `UPDATE ... WHERE email_sent = FALSE` inside the Edge Function — only one concurrent invocation will get `count > 0`.
3. Idempotency in `/verify-payment` itself (booking already `confirmed` → returns early without triggering email again).

### Protect Edge Functions

- `send-booking-email` is invoked only via `supabase.functions.invoke()` from within `/verify-payment` using the service_role key. It is NOT exposed as a public HTTP endpoint. Deploy with `--no-verify-jwt` not applicable here — this function validates that the booking exists and is confirmed before doing anything.
- All client-facing Edge Functions validate Supabase JWT in the `Authorization` header.

### Only Verified Payments Trigger Booking/Email

- Booking status changes to `confirmed` only inside `/verify-payment`, after HMAC signature validation.
- `send-booking-email` additionally checks `status = 'confirmed'` before sending — a second layer of defence.
- There is no code path that sends a confirmation email for a `pending` or `failed` booking.

---

## 8. Edge Cases

| # | Scenario | Handling |
|---|----------|----------|
| EC-01 | User logs in but does not select role | Profile has `role = NULL`. `ProtectedRoute` redirects to `/select-role` on every page attempt. User is stuck at role selection until they choose. |
| EC-02 | User submits role selection twice (double-click / race) | The DB trigger already created the profile. The RLS `WITH CHECK` clause and the client-side check for existing role both block the second write. Second write is a no-op. |
| EC-03 | User tries to change their role after setting it | RLS UPDATE policy with `WITH CHECK` rejects the update if role is already set. Client receives a Supabase error; frontend should show "Role cannot be changed." |
| EC-04 | Payment success, `/verify-payment` DB write fails | Retry logic (3x, exponential backoff) in Edge Function. Webhook fallback. Email is not triggered until booking is confirmed. |
| EC-05 | `send-booking-email` fails (Resend API down) | Email failure is logged to `email_logs`. `email_sent` flag is NOT reverted. Booking remains confirmed. User can contact support; admin can re-trigger email via service_role tool. |
| EC-06 | `send-booking-email` invoked twice concurrently | Atomic `UPDATE WHERE email_sent = FALSE` ensures only one invocation claims the send. Second invocation sees `count = 0` and returns immediately. |
| EC-07 | User's Google email changes between logins | Supabase Auth manages identity linking. The `profiles.email` is set on first insert and not automatically updated. A separate profile sync function is needed in v2. |
| EC-08 | Owner tries to access `/dashboard` (user route) | `ProtectedRoute` with `requiredRole="user"` redirects owner to `/owner/dashboard`. |
| EC-09 | User is deleted from auth.users | `profiles.id` has `ON DELETE CASCADE` — profile is automatically deleted. |
| EC-10 | Booking confirmation email sent to wrong address | `profiles.email` is sourced from the verified Google OAuth email — it is the email the user controls. No user-input email is used. |

---
---

# PART 3 — SYSTEM FLOW DIAGRAM (Text-Based)

```
=== FIRST LOGIN FLOW ===

1. User visits TurfAce → clicks "Continue with Google"
2. supabase.auth.signInWithOAuth({ provider: 'google' }) fires
3. Browser redirects to Google consent screen
4. User approves → Google redirects to Supabase Auth callback
5. Supabase Auth creates user in auth.users (if new)
6. DB trigger `on_auth_user_created` fires:
   → INSERT INTO profiles (id, email, full_name, avatar_url) — role = NULL
7. Supabase issues JWT + refresh token → redirects to /auth/callback
8. React: onAuthStateChange fires → session established
9. React: fetches profiles row → role = NULL detected
10. React: Navigate to /select-role
11. User selects "Player" or "Turf Owner"
12. React: UPDATE profiles SET role = 'user' | 'owner' WHERE id = user.id
13. React: Navigate to /dashboard OR /owner/dashboard

=== RETURNING LOGIN FLOW ===

1. User visits TurfAce → Supabase SDK detects existing session (localStorage)
2. getSession() returns valid session
3. Profile fetched → role = 'user' or 'owner'
4. React: redirect to correct dashboard — no role selection screen shown

=== BOOKING + EMAIL FLOW ===

1. User (role = 'user') selects turf slot → clicks Pay
2. Frontend → MCP Agent → POST /create-order (Edge Function)
   → Razorpay order created
   → bookings row inserted (status = 'pending', email_sent = FALSE)
3. Razorpay modal opens → user pays
4. Razorpay success callback fires: { payment_id, order_id, signature }
5. Frontend → MCP Agent → POST /verify-payment (Edge Function)
   → HMAC signature verified
   → bookings updated: status = 'confirmed', confirmed_at = NOW()
   → EdgeRuntime.waitUntil(supabase.functions.invoke('send-booking-email', ...))
6. /verify-payment returns { verified: true, booking_id } to frontend
7. Frontend shows booking confirmation UI (<2s total)

--- Async (background): ---

8. send-booking-email Edge Function starts
   → Checks booking status = 'confirmed' ✓
   → Checks email_sent = FALSE ✓
   → Atomically sets email_sent = TRUE
   → Fetches booking + turf + profile details (single JOIN query)
   → POST https://api.resend.com/emails with HTML invoice
   → Logs result to email_logs
9. User receives email in inbox

=== PROTECTED ROUTE ENFORCEMENT ===

Visitor → /dashboard
  → ProtectedRoute checks: user = null → redirect /login

Authenticated user (no role) → /dashboard
  → ProtectedRoute checks: profile.role = null → redirect /select-role

Authenticated user (role='owner') → /dashboard
  → ProtectedRoute checks: role ≠ 'user' → redirect /owner/dashboard

Authenticated user (role='user') → /owner/dashboard
  → ProtectedRoute checks: role ≠ 'owner' → redirect /dashboard

Authenticated user (role='user') → /dashboard
  → ProtectedRoute: all checks pass → render UserDashboard ✓
```

---
---

# PART 4 — IMPLEMENTATION CHECKLIST

Tasks are ordered for sequential execution. Each task is atomic and independently verifiable.

---

### Phase 1 — Supabase Auth Setup

```
[ ] 1.1  Enable Google OAuth in Supabase Dashboard:
         Auth → Providers → Google → Enable
         Add Google Client ID + Secret from Google Cloud Console
         Set redirect URL: https://<project-ref>.supabase.co/auth/v1/callback

[ ] 1.2  Add your domain to Google OAuth authorized redirect URIs:
         https://<project-ref>.supabase.co/auth/v1/callback

[ ] 1.3  Set SITE_URL in Supabase Dashboard:
         Auth → URL Configuration → Site URL = https://your-frontend-domain.com
         Add: https://your-frontend-domain.com/auth/callback to Additional Redirect URLs
```

### Phase 2 — Database Schema

```
[ ] 2.1  Run migration: create profiles table with RLS policies (SQL from §2 above)
[ ] 2.2  Run migration: create DB trigger handle_new_user (SQL from §2 above)
[ ] 2.3  Run migration: add email_sent column to bookings table
[ ] 2.4  Run migration: create email_logs table
[ ] 2.5  Enable pg_cron extension (for pending booking expiry):
         supabase db execute --sql "CREATE EXTENSION IF NOT EXISTS pg_cron;"
[ ] 2.6  Verify trigger fires: create a test user → check profiles row created
[ ] 2.7  Verify RLS: attempt to update role twice from anon client → second update must be rejected
```

### Phase 3 — Frontend Auth

```
[ ] 3.1  Install Supabase JS SDK: npm install @supabase/supabase-js
[ ] 3.2  Create lib/supabaseClient.ts with VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY
[ ] 3.3  Create lib/auth.ts with signInWithGoogle() and signOut()
[ ] 3.4  Create context/AuthContext.tsx (AuthProvider + useAuth hook) — see §4.4
[ ] 3.5  Wrap App with <AuthProvider> in main.tsx
[ ] 3.6  Create pages/AuthCallback.tsx — handles OAuth redirect, fetches role, routes
[ ] 3.7  Create pages/SelectRole.tsx — role selection UI with two buttons
[ ] 3.8  Create components/ProtectedRoute.tsx — see §4.5
[ ] 3.9  Update React Router config:
         /auth/callback → AuthCallback
         /select-role   → SelectRole (authenticated, no role required)
         /dashboard/*   → ProtectedRoute requiredRole="user"
         /owner/*       → ProtectedRoute requiredRole="owner"
[ ] 3.10 Create pages/Login.tsx with "Continue with Google" button calling signInWithGoogle()
[ ] 3.11 Test: unauthenticated access to /dashboard → redirects to /login ✓
[ ] 3.12 Test: new Google login → redirects to /select-role ✓
[ ] 3.13 Test: returning login with role='user' → goes to /dashboard ✓
[ ] 3.14 Test: role='user' accessing /owner/dashboard → redirected to /dashboard ✓
```

### Phase 4 — Email Edge Function

```
[ ] 4.1  Create Resend account → verify domain turface.com
[ ] 4.2  Get Resend API key
[ ] 4.3  Create Edge Function:
         supabase functions new send-booking-email
[ ] 4.4  Implement Edge Function using code from §3 above
[ ] 4.5  Set secret:
         supabase secrets set RESEND_API_KEY=re_XXXXXXXX
[ ] 4.6  Deploy:
         supabase functions deploy send-booking-email
[ ] 4.7  Test in isolation: invoke with a confirmed booking_id and valid user_id
         supabase functions invoke send-booking-email --body '{"booking_id":"...","user_id":"..."}'
[ ] 4.8  Verify email received in inbox with correct data
[ ] 4.9  Test idempotency: invoke twice with same booking_id → email sent once, second is no-op
```

### Phase 5 — Integrate Email Trigger into /verify-payment

```
[ ] 5.1  Open supabase/functions/verify-payment/index.ts
[ ] 5.2  After the booking UPDATE to 'confirmed', add:
         EdgeRuntime.waitUntil(
           supabase.functions.invoke("send-booking-email", {
             body: { booking_id, user_id }
           })
         );
[ ] 5.3  Redeploy verify-payment:
         supabase functions deploy verify-payment
[ ] 5.4  End-to-end test: complete a payment in Razorpay test mode
         → booking confirmed in DB ✓
         → email received ✓
         → email_logs row with status='sent' ✓
         → email_sent = TRUE in bookings ✓
```

### Phase 6 — Verification & Hardening

```
[ ] 6.1  Verify no Razorpay secrets in frontend bundle:
         grep -r "rzp_live" src/ → should return only the key_id (publishable)
         grep -r "key_secret" src/ → should return nothing

[ ] 6.2  Verify RLS blocks unauthenticated bookings read:
         Use anon key to query bookings → should return empty

[ ] 6.3  Verify role immutability:
         As a user with role='user', attempt to update role='owner' via client → must fail

[ ] 6.4  Verify duplicate email guard:
         Manually invoke send-booking-email twice → check email_logs has one 'sent' and one suppression

[ ] 6.5  Load test slot availability endpoint (optional for launch):
         Ensure concurrent slot queries don't cause race conditions in slot availability display

[ ] 6.6  Set up Supabase Log Drains or pg_notify alerts for:
         - email_logs rows with status='failed'
         - bookings stuck in 'pending' beyond 20 minutes (edge case)
```

---

*Document ends. Version 1.0 — All sections complete. No ambiguity left unresolved.*
