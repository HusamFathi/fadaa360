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
| E3 | `door-code` | Edge Function | Door screen | Deployed (per room) |
| E4 | `door-check-in` | Edge Function | Attendee | Deployed (per room + location) |
| E5 | `chat-support` | Edge Function | Landing page visitor | Written, not deployed |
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
- **One QR per room.** Every room (space) has its own door and its own QR. The door screen is `/door/:spaceId`.
- **Caller:** the door screen, again each time the code expires (every 30 seconds). Input `{ space_id }`. Returns `{ code, expires_in_ms, space, session, next }`: the room, the session that is open in it now (or null), and the next one.
- **Who:** admins (after the 2-step login) and receptionists. Anyone else gets `forbidden`. An inactive room gets `space_inactive`.
- **The code** is stateless: `<slot>.<HMAC>` where slot = `floor(now / 30 s)` and the HMAC covers the room id + slot (`supabase/functions/_shared/doorCode.ts`). Nothing is stored. A code is accepted while its slot is the current or the previous one, so 30 to 60 seconds, and only for its own room.
- **Secret:** the Edge Function secret `DOOR_CODE_SECRET`. If it is not set, the service role key is used, so it works with no setup.

### E4. `door-check-in`  (`supabase/functions/door-check-in`)
- **Caller:** the attendee after scanning a room's QR (scan button in the app, or the phone camera opening `/app/check-in?sp=<room>&c=<code>`). The phone sends its position too.
- **Input:** `{ space_id, code, position: { lat, lng, accuracy } }`. **Answer:** HTTP 200 with `{ result: "accepted" | "rejected", reason?, name, at?, space, session }`. Extras: `wrong_session` returns `correct_session` (with its room), `session_not_open` returns `next_session`, `too_far` returns `distance_m`.
- **Accepts only if all hold,** checked in this order, first failure wins: code fresh and for this room (else `code_expired`) · **the phone is at the venue** (else `too_far`, or `location_unavailable` when there is no position or its accuracy is worse than 100 m) · a session is open in this room now (else `session_not_open`) · the person has a registration for it (else `not_registered`, or `wrong_session` if they are approved for a session open in another room) · it is `self_scan` and `approved` (else `session_not_open` / `not_approved`) · no check-in yet (else `already_checked_in` with the first time).
- **The venue** is the Tanmia 360 pin on Google Maps (place id `/g/11_1scsj66`, Al-Rahba, Benghazi): 32.0715527, 20.0733522, radius 50 m (`VENUE` in `_shared/doorCode.ts`; override with the secrets `DOOR_LAT`, `DOOR_LNG`, `DOOR_RADIUS_M`). The position comes from the phone, so it stops a QR photo being used from elsewhere but not someone who fakes their GPS.
- **Open window:** from 30 minutes before the session starts until it ends (`OPEN_BEFORE_MS`).
- **Saves** every try in `check_in_attempts` with the reason (when a session is known). If accepted, adds `check_ins` with method `self_scan` (identity check `basic`). Two scans at the same moment: the unique key on `registration_id` lets one win.
- **Note:** runs with the service key. A suspended or deleted profile gets `forbidden`.
- **Identity checks:** Photo and ID levels were removed (migration `20261209120000_27_remove_photo_and_id_identity_levels.sql`): every session is Basic. Check-in is at the room door (`self_scan`) or at the reception desk (`desk_scan`) for people without a smartphone. The `photos` table is left as it was.
- **Database:** migration `20261209100000_26_session_room_and_location_reasons.sql` adds `sessions.space_id` (the room of a session; backfilled from its booking) and the reasons `too_far` and `location_unavailable`.

### Screens that use them
- **Admin → Door QR** (`/admin/door`, admin only): one card per active room with its upcoming sessions, a self check-in switch per session and a button that opens the room's door screen in a new tab. Sessions without a room are listed on top with a room picker.
- **Door screen** (`/door/:spaceId`, admin and receptionist, no menu): the room name and floor, the session in it now (or "No session right now" and the next one), the QR, a countdown to the next code, how many are checked in, "Copy link". If the connection drops it keeps the last code and says so.
- **Attendee app:** a floating **Scan** button above the bottom bar on phones, and a button at the top of the navigation rail on larger screens. It opens the camera, reads the QR, asks for the phone's location, calls `door-check-in` and shows a green or red result with an icon, the room and a sentence. Opening the same link with the phone camera does the same on `/app/check-in`; if the person is signed out, the link is kept through sign-in. Location needs HTTPS and the person's permission.
### E5. `chat-support`  (`supabase/functions/chat-support`)
The help chat on the landing page (button in the corner; a side panel on the page, English and Arabic). Visitors have no account.

- **Call:** `supabase.functions.invoke('chat-support', { body: { messages: [{ role, content }...], lang } })`. The messages are the latest part of the conversation: at most 12, 600 characters each, 4,000 in total, starting and ending with the visitor.
- **Answer:** `{ reply }`, or `{ error }` with an HTTP status: `bad_request` 400, `forbidden` 403 (the call did not come from the app's own address), `visitor_limit` / `daily_limit` 429, `refused` 422, `busy` 503, `not_configured` 503 (no key, or the key was refused), `unavailable` 502/503.
- **Model:** Claude Sonnet 5.5 (`claude-sonnet-5-5`) through the Anthropic API (`@anthropic-ai/sdk`), low effort, answers up to 700 tokens. The server-side refusal fallback is on. The system prompt holds facts about the organization, how booking and check-in work, and the list of active spaces from the database (kept for 5 minutes). It tells the assistant not to invent prices, hours or contacts.
- **Why not the Claude Agent SDK or `CLAUDE_CODE_OAUTH_TOKEN`:** the Agent SDK starts the Claude Code program as a separate process (its Linux binary is 428 MB unpacked); an Edge Function cannot start processes and is limited to 20 MB. The OAuth token is a personal Claude subscription login, and Anthropic does not allow products to offer subscription logins or rate limits to their users. The function uses an API key from the Claude Console instead.
- **Protection (it is public, so `verify_jwt` is off):** only the app's own addresses may call it (plus `localhost` for development; more with the `CHAT_ALLOWED_ORIGINS` secret); the size limits above; and a counter per visitor and one for the whole site, per day in Benghazi time. The defaults are 30 messages per visitor and 1,500 per site; change them with the secrets `CHAT_VISITOR_DAILY_LIMIT` and `CHAT_SITE_DAILY_LIMIT`. The visitor is a hash of the IP address; the address itself is never stored.
- **Database:** migration `20261209130000_28_chat_usage.sql` adds the table `chat_usage` and the function `chat_hit` (service role only).
- **Secret:** `ANTHROPIC_API_KEY` (create it in the Claude Console, then add it as a Supabase Edge Function secret).
- **Not applied or deployed yet** (see `CLAUDE.md`): apply migration 28, add the `ANTHROPIC_API_KEY` secret, deploy with `verify_jwt = false` (`supabase functions deploy chat-support --no-verify-jwt`), then deploy the web app.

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
5. E3 `door-code` → E4 `door-check-in` (deployed) → E5 `chat-support` (written, waiting for the API key and deploy)
6. F1 / F2 / E2 (bookings and payments)
7. J1 / J2 and A2
