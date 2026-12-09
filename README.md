# 360 Space: endpoints

Working list of every endpoint in the design (`design.md` section 1), with what is already built in the database and what is still open. We go through them one by one; each has a status and the questions to settle.

Status: `DB ready` = tables, constraints and RLS exist · `TODO` = not written yet · `Decide` = needs a decision before writing.

**Database state:** 16 tables, RLS on all of them, triggers and guards in place (migrations 01 to 05). No database function and no Edge Function exists yet. Writes to registrations, passes, check-ins, bookings and attempts are meant to go through the functions below, so the app cannot write those tables directly yet.

---

## Summary

| # | Endpoint | Kind | Caller | Status |
|---|---|---|---|---|
| A1 | Sign up / log in | Auth | Everyone | Decide |
| A2 | 2-step login (TOTP) | Auth | Admin | TODO |
| R1 | `spaces`, `space_prices` | REST | Admin writes, all read | DB ready |
| R2 | `programs`, `sessions` | REST | Admin/coordinator write, all read | DB ready |
| R3 | Other tables read through REST | REST | Mixed | DB ready |
| F1 | `create_booking` | DB function | Subscriber | TODO |
| F2 | `approve_booking` | DB function | Admin | TODO |
| F3 | `register` | DB function | Attendee | TODO |
| F4 | `approve_registration` | DB function | Coordinator | TODO |
| F5 | `check_in` | DB function | Receptionist | TODO |
| F6 | `search_attendees` | DB function | Receptionist | TODO |
| F7 | `add_walk_in` | DB function | Receptionist | TODO |
| F8 | `import_list` | DB function | Coordinator | TODO |
| E1 | `send-pass-email` | Edge Function | After approval | TODO |
| E2 | `payment-webhook` | Edge Function | Payment gateway | TODO |
| E3 | `door-code` | Edge Function | Door screen | Written, not deployed |
| E4 | `door-check-in` | Edge Function | Attendee | Written, not deployed |
| J1 | `release_expired_holds` | Cron job | pg_cron, every 5 min | Function ready, not scheduled |
| J2 | `purge_expired_photos` | Cron job | pg_cron, nightly | Function ready, not scheduled |

---

## Auth

### A1. Sign up / log in
- **Who:** everyone. The registration form is the sign-up form (design D1).
- **Open:** how is `profiles` created? The database has no auto-profile trigger on purpose: a new sign-up must not silently take over an imported person with the same phone and name (phones are not verified yet). Proposal: `register` (F3) creates or links the profile.
- **Open:** login by email, phone, or magic link? Attendees may have no email (PRD: email optional).
- **Open:** the first admin has to be set by hand (`is_team_member = true`, `team_role = 'admin'`).

### A2. 2-step login (TOTP)
- **Who:** admins (PRD F12). Supabase MFA, enforced for the `admin` role.
- **Open:** enforce in RLS (`aal2` check on admin policies) or only in the screens?

---

## REST (auto API, protected by RLS)

### R1. `spaces`, `space_prices`
- Everyone reads (anonymous sees active spaces only). Admin writes.
- Rules in the database: capacity above 0, a seat sits at most one level inside a room, price amount `numeric(12,3)` in LYD.
- **Open:** are prices per period stacked (hour + day + month), and what does the booking total use when a booking spans several periods?

### R2. `programs`, `sessions`
- Everyone reads. Admin and coordinator write.
- Per session: capacity, approval on/off, walk-in rule, identity level, check-in mode. `photo` and `id` levels cannot use `self_scan`.
- **Open:** should anonymous visitors see all sessions, or only sessions open for registration?

### R3. Who can read what through REST

| Table | Reads | Writes through REST |
|---|---|---|
| `profiles` | own row; admin, coordinator all | own row; admin all |
| `consents` | own; admin, coordinator | insert own |
| `organizations` | creator, members; admin, coordinator | insert as `pending`; admin/coordinator verify |
| `org_members` | self, org owner, admin, coordinator | org owner, admin, coordinator |
| `bookings` | own, org members; admin, coordinator, receptionist | admin only |
| `payments` | own booking; admin, receptionist | admin, receptionist insert (cash) |
| `registrations` | own; all four staff roles | admin, coordinator update |
| `passes` | own; admin, coordinator, receptionist | none |
| `check_ins` | own; all four staff roles | none |
| `check_in_attempts` | own; all four staff roles | none |
| `photos` | admin, receptionist | admin, receptionist insert; admin delete |
| `audit_log` | admin, M&E | none (triggers only) |

- **Open:** receptionist and M&E cannot read `profiles` directly, so they get names, city and so on only through functions or views. Which view does the reports page (`/reports`) read?

---

## Database functions (`supabase.rpc`)

Each runs in one transaction, so the rules cannot be broken by two people acting at once. Each must check the caller's role itself.

### F1. `create_booking`
- **Input:** space, start, end, payment method, optional org.
- **Does:** checks the time is free (the `bookings_guard` trigger and an exclusion constraint already back this up), computes the total from `space_prices`, saves the booking. `online` starts as `pending_payment` with `hold_expires_at`; `cash` and `free` start as `pending_approval`.
- **Open:** hold length for online payment (15 minutes?). Who can pick `free`?

### F2. `approve_booking`
- **Input:** booking id, approve or reject. **Caller:** admin.
- **Does:** moves `pending_approval` to `approved` or `rejected`. For cash, reception records the payment row.

### F3. `register`
- **Input:** session id, plus the person's fields (name, mobile, gender, age group, city, email?) and the consent text version.
- **Does:** normalizes the mobile to `+2189XXXXXXXX`, finds or creates the profile (same phone and same name = same person), saves the consent, creates the registration (`approved` or `pending` by `sessions.approval_required`), checks capacity.
- **Open:** names are now matched exactly as typed, with no normalizing. Is that acceptable for "same person" detection?
- **Open:** when is the pass created: at approval only, or at registration when approval is off?

### F4. `approve_registration`
- **Input:** registration id, approve or reject. **Caller:** coordinator.
- **Does:** sets the status, creates the pass on approval (random token, store only its hash, 6-character short code), then triggers `send-pass-email`.
- **Open:** where does the plain token go? It is shown once, so the email and the pass page must receive it at creation time. Do we also let the attendee re-issue a pass link?

### F5. `check_in`
- **Input:** pass token or registration id, method (`scan` / `manual`), proof, identity result (Matches / Doesn't match), photo if needed.
- **Does:** checks the pass, the session, the status and the identity level. Refuses a second check-in and returns the time of the first. Saves the photo at Photo level. Logs an `identity_mismatch` or `check_in_denied` in the audit log.
- **Open:** the audit log is written by row triggers only. Denied attempts and mismatches create no row change, so this function must write them to `audit_log` itself, but the API cannot write there. Needs a decision (a security-definer insert inside this function).

### F6. `search_attendees`
- **Input:** a name, the last 4+ digits of a mobile, or a 6-character code; session id.
- **Returns:** name, last 3 digits of the mobile, registration status. Never the email or the full number.
- **Open:** with no name normalizing, what does name search do: plain `ILIKE`, or something looser?
- **Rule:** a check-in found by name needs a second proof (phone, code or id).

### F7. `add_walk_in`
- **Input:** session id plus the person's fields.
- **Does:** follows `walk_in_rule` (`allowed`, `needs_approval`, `blocked`); always blocked when the session is full; capacity is checked in the same transaction.

### F8. `import_list`
- **Input:** rows read from Excel in the browser (name, mobile, gender, age group, city), session id.
- **Returns:** imported count and an error list (bad mobiles are not imported).
- **Open:** do imported people get consent `channel = 'import'` automatically, or is that a legal problem without their own consent?

---

## Edge Functions (`supabase.functions.invoke`)

### E1. `send-pass-email`
- **Does:** emails the pass link through the email provider (Resend).
- **Open:** how is it triggered after approval: a database webhook, or the client calling it?

### E2. `payment-webhook`
- **Caller:** the payment gateway. Verifies the signature, marks the payment `paid`, approves the booking.
- **Decide:** which Libyan payment gateway? The contract is still to confirm.

### E3. `door-code`  (`supabase/functions/door-code`)
- **Caller:** the door screen (`/door/:sessionId`), again each time the code expires (every 30 seconds). Returns `{ code, expires_in_ms }`.
- **Who:** admins (after the 2-step login) and receptionists. Anyone else gets `forbidden`.
- **Refuses** a session that is not set to `self_scan` (`not_self_scan`) or has ended (`session_ended`).
- **The code** is stateless: `<slot>.<HMAC>` where slot = `floor(now / 30 s)` and the HMAC covers session id + slot (`supabase/functions/_shared/doorCode.ts`). Nothing is stored. A code is accepted while its slot is the current or the previous one, so 30 to 60 seconds, and only for its own session.
- **Secret:** the Edge Function secret `DOOR_CODE_SECRET`. If it is not set, the service role key is used, so it works with no setup.

### E4. `door-check-in`  (`supabase/functions/door-check-in`)
- **Caller:** the attendee after scanning the door QR (scan button in the app, or the phone camera opening `/app/check-in?s=<session>&c=<code>`).
- **Input:** `{ session_id, code }`. **Answer:** HTTP 200 with `{ result: "accepted" | "rejected", reason?, name, at?, session }`; `wrong_session` also returns `correct_session`.
- **Accepts only if all hold,** checked in this order, first failure wins: code fresh and for this session (else `code_expired`) · session is `self_scan` and open now (else `session_not_open`) · the person has a registration for it (else `not_registered`, or `wrong_session` if they are approved for another session open now) · it is `approved` (else `not_approved`) · no check-in yet (else `already_checked_in` with the first time).
- **Open window:** from 30 minutes before the session starts until it ends (`OPEN_BEFORE_MS` in `_shared/doorCode.ts`).
- **Saves** every try in `check_in_attempts` with the reason. If accepted, adds `check_ins` with method `self_scan` (identity check `basic`). Two scans at the same moment: the unique key on `registration_id` lets one win, the other gets `already_checked_in`.
- **Note:** runs with the service key, because attendees cannot write `check_in_attempts` or `check_ins` directly. A suspended or deleted profile gets `forbidden`.

### Screens that use them
- **Admin → Door QR** (`/admin/door`, admin only): lists sessions that have not ended, a switch turns self check-in on or off per session (Photo and ID sessions cannot, the database refuses), and a button opens the door screen in a new tab.
- **Door screen** (`/door/:sessionId`, admin and receptionist, no menu): the QR, a countdown to the next code, how many are checked in (refreshes every 10 s), "Copy link". If the connection drops it keeps the last code and says so.
- **Attendee app:** a floating **Scan** button above the bottom bar on phones, and a button at the top of the navigation rail on larger screens. It opens the camera (native `BarcodeDetector`, or the `barcode-detector` ponyfill where it is missing), reads the QR, calls `door-check-in` and shows a green or red result with an icon and a sentence. Opening the same link with the phone camera does the same on `/app/check-in`; if the person is signed out, the link is kept through sign-in.
- Not applied or deployed yet (see `CLAUDE.md`): deploy with `supabase functions deploy door-code door-check-in`.

---

## Cron jobs

| Job | Function | Schedule | Status |
|---|---|---|---|
| J1 | `private.release_expired_holds()` | every 5 minutes | Function ready, not scheduled |
| J2 | `private.purge_expired_photos()` | every night at 03:00 | Function ready, not scheduled |

Scheduling needs `pg_cron`:

```sql
create extension if not exists pg_cron;
select cron.schedule('release-expired-holds', '*/5 * * * *', 'select private.release_expired_holds()');
select cron.schedule('purge-expired-photos', '0 3 * * *', 'select private.purge_expired_photos()');
```

---

## Suggested order

1. A1 and the first admin (nothing else can be tested without a login)
2. F3 `register` → F4 `approve_registration` → E1 `send-pass-email`
3. F5 `check_in` → F6 `search_attendees` → F7 `add_walk_in`
4. F8 `import_list`
5. E3 `door-code` → E4 `door-check-in` (written, waiting to deploy)
6. F1 / F2 / E2 (bookings and payments)
7. J1 / J2 and A2
