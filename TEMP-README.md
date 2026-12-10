# Admin side: redesign proposal (temporary, for discussion)

This file is for talking things through. Section 0 says what we have **done so far**. The sections after it are the original proposal, kept for reference; where they differ from section 0, **section 0 wins**. Items marked **❓** need your decision. When we agree, I will turn the result into the real README.

> **We are going step by step.** One step per conversation, nothing built until you say "go". The steps are listed in section 6. **Step 1 (the frame), step 3 (Spaces) and the new admin Overview home with the Users tab (see 0.3b) are built and live. Next: step 2, the login screens** (still waiting for your answers, see 0.6).

**How to read it:** section 0 is what exists now, section 1 is the big picture, section 2 is page by page, section 3 is the visual rules, section 4 is the shopping list, section 5 is the decisions. Skip to section 0 if you are short on time.

---

## 0. What we have done so far

### 0.1 Stack and hosting

- **Backend:** Supabase (project `guyzttmwjxqbqnjtnfhs`), Postgres with row-level security on every table.
- **Web app (`web/`):** React 19, Vite, TypeScript, Tailwind v4, shadcn/ui. Arabic (right to left) is the default, English is the other language. Forms use plain state, text comes from `src/locales/ar.json` and `en.json`, data from TanStack Query.
- **Repo:** private GitHub `HusamFathi/fadaa360`, branch `main`. Latest commit: run `git log -1` (this file is not updated on every commit).
- **Live site:** https://space360-8d911.web.app (Firebase Hosting, project `space360-8d911`). Release with `cd web && npm run deploy` (checks, push dev, fast-forward main, build, Firebase deploy; add `-- --dry-run` to only check and build). There is no GitHub Actions workflow any more.
- **Rule:** nothing is deployed or pushed until you ask for it (written in `CLAUDE.md`). This covers `git push`, the Firebase deploy, Supabase edge functions and migrations on the live project.

### 0.2 Step 1: the admin frame (built)

Sidebar, header, breadcrumbs, role-based menu, Arabic/English switch. Commit `f811777`.

### 0.3 Step 3: Spaces (built, was done before the login screens)

The Spaces page (admin only, `/admin/spaces`) has two tabs and two "Add" buttons. We changed the design several times while building it; this is where it ended.

**Rooms and meeting rooms** (for organizations):
- Added and edited in a centered dialog, with an option to create several at once ("Room 1", "Room 2"...).
- Fields: name, floor (basement −5 up to 100), seat counts, up to 8 pictures (drop area, first one is the cover), extras (whiteboard, projector, screen, video conference, Wi-Fi, A/C, power, printer, copy machine, coffee break, water, locker), opening and closing time, minimum hours per day, active switch.
- **Seats are plain numbers, not records.** Each room has a count per seat type: desk (desk and chair for your own laptop), desktop (desk with a computer), cozy chair (comfortable chair, small low table), outdoor seat (outside the building), and chair only. **Capacity is the total** and the database works it out, so it cannot disagree.
- **Booked by the day** within opening hours: an hourly price (required) and an optional full-day price that caps the cost. The dialog shows a live example ("5 days, 4 hours a day = ...").

**Shared spaces** (for individuals, new table `shared_spaces`):
- A named place such as "Open Space". People book **one seat at a time**.
- **Exactly one seat type and one seat count** per shared space. For another type, add another shared space. No plain chairs here.
- Its **own extras** (Wi-Fi, A/C, power, printer, copy machine, coffee break, water, locker), its own opening and closing time, floor, pictures, active switch.
- **One price for every seat**, per hour, per day and per month (leave a period empty if it is not offered).
- The earlier idea of one global extras list for all shared spaces was dropped.

**Everywhere:** prices are in **LYD**. Turning a space off while people have future bookings asks first and shows how many.

### 0.3b Overview home and Users tab (built, 8 December)

**Overview** (`/admin`, the admin landing page, replaces "Today"; other roles still see only a welcome line until their pages exist). Everything loads in one request from a new database function, `admin_overview()`, which refuses anyone who is not an admin.
- **Needs attention:** organizations, bookings and registrations waiting for approval, switched-off spaces that still have bookings, suspended users. Shows "nothing needs attention" when empty.
- **Eight number cards:** users (new this week, with an account), organizations (pending, verified), spaces (rooms, shared), seats, bookings (not yet confirmed), revenue this month in LYD, staff, upcoming sessions (check-ins today). Users, Spaces and Staff cards link to their pages.
- **Charts and lists:** new users per week (last 8 weeks), bookings by status, users by gender, age group and city, and the latest 10 changes from the audit log.
- Every part has loading, empty and error states. It refreshes by itself every minute.
- Most numbers read 0 today because there is almost no data yet (2 staff, 0 users, 0 organizations, 0 spaces, 0 bookings).

**Users** (`/admin/users`, admin only). It lists every profile that is **not** a team member: attendees, subscribers, organization members, walk-ins. It is a different list from **Staff**, which stays on its own page. Organization membership is shown inside a user's detail.
- **List:** tabs (All, With account, No account, Suspended), search by name, phone or email, gender and city filters, 20 per page, status badge with icon and word, organizations, registration and booking counts. Full phone numbers are shown (admin only).
- **Detail panel** (opens from the row): details, organizations, registrations with check-in, bookings, consent record, and what admins did to this record.
- **Admin actions:** edit details (phone accepts `09XXXXXXXX` or `+2189XXXXXXXX`), reset password (temporary password shown once), suspend and reactivate (also blocks login in Auth), make staff (admin, receptionist or M&E), **remove personal data** (anonymize), export CSV of the current filter.
- **Remove personal data** erases the name, phone, email, gender, age group, city, photos, organization links and the login, for good. The row stays so registrations and bookings keep their records, without a name. This replaces a hard delete.
- Every action asks first where it matters and is recorded in the audit log with who did it (no personal data in the log).

**Behind it:**
- Migration `24_admin_overview_and_user_status`: new `profiles.is_active` and `profiles.anonymized_at`, only an admin can change them (a suspended person cannot switch themselves back on), and the `admin_overview()` function. Saved in the repo at `supabase/migrations/`.
- The `staff-admin` function (now version 2) has three new actions: reset a user's password, set active, anonymize.
- New shadcn pieces: `chart`, `pagination`, `progress`, `sonner` (toasts).
- The sidebar was then: Overview, Spaces, Users, Staff. Door QR and Attendance were added later (see 0.3c).

### 0.3c Attendance tab, clearer check-in names, Photo and ID removed, chat tried and removed (9 December)

**Admin menu now:** Overview, Spaces, Door QR, Attendance, Users, Staff (Door QR, Attendance, Users and Staff are admin only).

**Attendance** (`/admin/attendance`, admin only, built and live). All check-ins in one list: the person, the space (room and floor) and the session. Filters for name or phone, period, space and session; a count per space; 20 per page; Export CSV. Details are in `README.md` (screens that use E3/E4) and `PRD.md` (P15).
- **Check-in names changed** because "Scanned the QR" and "Scanned at the desk" were confusing: **Self check-in (door QR)** (the person scanned the door QR), **Desk check-in (staff scanned the pass)**, **Added by staff** (typed in by hand).

**Photo and ID levels removed** (migration 27, applied and live). There is no check-in desk at each room, only one at reception, so a photo or ID step would queue everyone at one desk. Every session is now Basic; the database refuses any other level. Check-in is at the room door (self check-in) or at the reception desk (for people without a smartphone). The Door QR page lost its "basic only" note, and `PRD.md`, `design.md` and `README.md` were updated. The `photos` table is kept but nothing writes to it. **Open question for you:** if a donor needs proof of who attended, what stronger check can reception do?

**Landing-page help chat: built, deployed, then removed.** We built a floating chat button on the landing page, answered through the Claude API from a Supabase Edge Function, with built-in quick answers as a fallback. We then removed all of it (website, function, database counter). Why, so nobody has to rediscover it:
- You wanted it to run on the Claude Agent SDK with your Claude subscription token (`CLAUDE_CODE_OAUTH_TOKEN`). The Agent SDK starts a 400 MB+ program, and an Edge Function can neither start processes nor hold a file over 20 MB.
- Anthropic's terms do not allow a public product or another person (a teacher included) to be served through a personal subscription login. Real AI answers on a public link need an API key from the Claude Console, which you chose not to use.
- Removed: the chat code and texts, the `chat-support` function (deleted from Supabase), and the `chat_usage` table with `chat_hit()` (migration 28 added them, migration 29 dropped them). The landing page is back to how it was.

### 0.4 Security rules we put in the database

- **All admin data can only be changed by an admin, and only after the 2-step code** (the database checks the session is `aal2`). This covers spaces, prices, staff and bookings.
- **Audit trigger** records changes on the space tables, and on people, organizations, bookings, payments, registrations, check-ins and the rest (personal fields are never copied into the log).
- **User status:** only an admin can change `is_active` and `anonymized_at` (see 0.3b).
- **Coordinator role:** it still exists but **grants nothing special**; coordinators are treated as normal users and it is not offered when adding staff. This replaces the coordinator row in section 1.1.
- **Pictures** live in the public storage bucket `space-images` (5 MB, JPEG, PNG or WebP); only admins can upload or delete.
- The security check shows one warning, "leaked password protection is off", which is a dashboard setting (see 0.6).

### 0.5 Hosting problem we fixed

The deploy showed Firebase's "Hosting Setup Complete" page because `firebase.json` had `"public": " web/dist"` with a **leading space**, so it published a stray folder instead of the build. Fixed to `web/dist`, the stray folder deleted, redeployed, and the real app now loads.

Repo housekeeping: `firebase.json` and `.firebaserc` are tracked; `.firebase/`, `firebase-debug.log`, `.agents/` and `.claude/skills/` are git-ignored (installed agent skills, restorable from the tracked `skills-lock.json`); `dist` was already ignored.

### 0.6 Still to do (not done yet)

- **Supabase dashboard (only you can do it):** add `https://space360-8d911.web.app/**` to the Auth redirect URLs (and set the Site URL), minimum password length 10, turn on leaked-password protection. Until the redirect is added, login and reset links go to `localhost`.
- **Step 2, login screens:** red panel plus form, 6-box code input that submits by itself. Waiting for your answers (decisions ❓4 and ❓5 below).
- **Save the database migrations in the repo.** Migrations 07–23 were applied straight to Supabase and are not saved as files (the Supabase CLI is not installed here). Migration 24 is saved in `supabase/migrations/`.
- **Demo data (applied on 8 December, on the live project):** `supabase/seed-demo.sql` filled every table with fake data, and `supabase/seed-demo-remove.sql` removes all of it again. Names carry "(demo)" and the rest is linked to them. It holds 60 users (3 suspended, none with a login), 8 organizations (5 verified, 2 pending, 1 rejected) with 32 members, 6 rooms (one switched off but booked) with prices, 5 shared spaces, 40 bookings in every status, 23 payments, 4 programs, 16 sessions (one live now), 432 registrations with passes, 178 check-ins, 68 self check-in tries, 18 placeholder photos and 60 consents. It was inserted with the audit triggers off, so the audit log was not touched. Delete it before the real pilot.
- **Overview gaps:** space occupancy needs shared-space bookings linked (see the next item); "last login" needs a small view over Auth; revenue stays 0 until the booking screens exist. A suspended person's open session can last up to an hour, because tokens already issued stay valid until they expire.
- **Organizations page:** the Overview shows organizations waiting for approval but there is no page to accept them yet (step 4), so that line has no link.
- **Individual bookings of shared spaces:** bookings currently link to rooms only; a booking of a shared space (space + seat type + number of seats) needs its own link.
- **Later:** Organizations review (step 4), Programs and sessions, Registrations, Today / People inside, Reports, Audit log, Staff polish, scheduled jobs, the email sender, update the real README.
- **Not checked by me:** I cannot sign in as admin, so I have not seen the Spaces, Overview or Users screens, or the live site after login. The code typechecks, lints and builds. Please click through them in Arabic and English and tell me what looks wrong.

---

## 1. The big picture

### 1.1 Who uses the admin, and what they see

| Role | Lands on | Can open | Cannot open |
|---|---|---|---|
| Admin | Overview (was "Today", see 0.3b) | Everything | none |
| Coordinator (*no special rights now, see 0.4*) | Today | Today, Programs, Registrations, Organizations, People inside, Reports | Staff, Spaces, Audit log |
| M&E officer | Reports | Reports, Audit log (read only, phone numbers masked) | everything else |
| Receptionist | The check-in desk (not the admin) | Desk and walk-in form only | the whole admin |

### 1.2 The menu (sidebar)

```
Overview              ← built: platform totals, needs attention, latest activity (admin)
Users                 ← built: all non-staff people with admin actions (admin only)
Today                 ← what is happening now (sessions, later; coordinators)
People inside         ← who is in the place right now
Programs & sessions   ← create and set up sessions
Registrations  (3)    ← people waiting for approval, as a number badge
Organizations  (2)    ← organizations waiting to be accepted
Spaces                ← rooms, desks and seats, with prices (admin only)
Reports               ← attendance, breakdowns, export
Audit log             ← who did what
Staff                 ← admin only
─────────────
Later: Bookings & payments
```

In Arabic the sidebar sits on the **right**. On a phone it becomes a slide-out menu.

### 1.3 Every screen follows the same frame

```
┌───────────────────────────────────────────────────────────┐
│ ☰  Breadcrumb: Programs › Edrak 360 › Session 3   AR/EN 👤 │  ← header
├──────────────┬────────────────────────────────────────────┤
│  Logo        │  Page title                  [Main action] │
│              │  ───────────────────────────────────────   │
│  Menu        │  Content                                   │
│              │                                            │
│  ─────       │                                            │
│  Name · role │                                            │
└──────────────┴────────────────────────────────────────────┘
```

One main action per page, always in the top corner (for example "Add session").

---

## 2. Page by page, with the shadcn pieces

For each page: what it is for, how it looks, and which shadcn components make it.

### 2.1 Login screens (redesign of what exists today)

**Now:** a plain centered card on a cream background.
**Proposed:** a two-column page. Left: the form. Right: a panel in the Tanmia 360 red with the logo and one line ("Staff area"). On a phone the red panel disappears and only the form shows.

- Components: **login-02 block** as the starting point, `Card`, `Field`, `Input`, `Button`, `Alert`.
- **2-step code screen:** the 6 separate boxes for the code use **`InputOTP`**. It auto-submits when the 6th digit is typed and works with the phone's "paste code" suggestion.
- Same look for: forgot password, reset password, change password.

### 2.2 Today (home)

**For:** a coordinator or admin who opens the app in the morning and wants to know what needs attention.

```
Today · Tuesday 8 December

┌─ Needs attention ─────────────────────────────────────┐
│ ⚠ 2 identity mismatches at 10:40 (Session 3)  [View]  │
│ ● 3 registrations waiting for approval        [Review]│
└───────────────────────────────────────────────────────┘

┌ Session 3 · Edrak 360 · 10:00–13:00 ────── LIVE ──────┐
│  80 registered   52 checked in   28 not yet   4 walk- │
│  ▓▓▓▓▓▓▓▓▓▓▓▓▓░░░░░░░ 65% of 80 (capacity 100)        │
│                                        [Open live view]│
└───────────────────────────────────────────────────────┘
┌ Session 4 · Digital skills · 14:00 ───── Starts 14:00 ┐
│  40 registered  0 checked in                          │
└───────────────────────────────────────────────────────┘
```

- Components: `Card` (one per session), `Progress` (capacity bar), `Badge` (LIVE, Starts at…), `Alert` (needs attention), `Skeleton` (while loading), `Empty` ("No sessions today" with a button to create one).
- Different roles see different cards (M&E never sees this page).

### 2.3 Programs & sessions

**List:** a table of programs; open one to see its sessions.

- Components: `Table`, `Badge` (status: upcoming, live, finished), `DropdownMenu` (row actions), `Breadcrumb`, `Pagination`, `Empty`.

**Create / edit session (PRD P5):** a form with the session rules. The important choices become clear controls instead of dropdowns:

| Setting | Control |
|---|---|
| Date, time | `Calendar` in a `Popover` + time inputs |
| Capacity | `Input` (number) |
| Approval required | `Switch` |
| Walk-in rule: allowed / needs approval / blocked | `RadioGroup` with one-line explanations |
| Identity check: Basic / Photo / ID | `RadioGroup` (with the PRD warning that Basic is weak) |
| Check-in mode: desk scan / self scan | `ToggleGroup`; self scan is disabled when Photo or ID is chosen |

- Components: `Field` (label + help text + error), `Input`, `Switch`, `RadioGroup`, `ToggleGroup`, `Calendar`, `Popover`, `Button`.
- On save a `Sonner` toast says "Session saved" (no blocking dialog).

### 2.4 Registrations & approvals

**For:** the coordinator approving people, often from a phone.

```
Registrations   [Search name or phone…]  [Session ▾] [Export]
┌ Pending (3) │ Approved (77) │ Rejected (1) │ Cancelled ┐
 ──────────────────────────────────────────────────────────
 Name            City     Source    Date     
 Ahmed Salem     Benghazi Online    Today     [Approve][Reject]
 …
```

- Components: `Tabs` (by status, with counts), `Table`, `Badge`, `Button`, `AlertDialog` (confirm reject), `Sheet` (side panel with a person's details), `Command`/`Input` (search).
- **On a phone** the table turns into a list of cards, each with big Approve and Reject buttons. This is the screen that must work well on mobile.
- Import from Excel (PRD F3): a button that opens a `Dialog` with a file drop area, then a result table showing which rows failed (bad mobile number).

### 2.5 Live session view (PRD P9)

**For:** watching one session while it runs. Refreshes every few seconds.

```
Session 3 · Edrak 360          [Open door QR] [Export]
┌────────┬────────┬────────┬────────┐
│ 80     │ 52     │ 28     │ 4      │
│ regist.│ in     │ not yet│ walk-in│
└────────┴────────┴────────┴────────┘
Capacity  ▓▓▓▓▓▓▓▓▓▓░░░░░  52 / 100

┌ Alerts ─────────────────┐ ┌ Latest check-ins ──────────┐
│ ⚠ Identity mismatch     │ │ 10:52 Sara A.  scan  Reem   │
│   10:40 · desk 1        │ │ 10:51 Omar K.  manual Reem  │
└─────────────────────────┘ └────────────────────────────┘
Tabs:  Arrived │ Not yet arrived │ Walk-ins │ Absent (after the session ends)
```

- Components: `Card` (the four numbers), `Progress`, `Alert` (mismatches), `ScrollArea` + list (live feed), `Tabs` + `Table`, `Badge`, `Tooltip`.
- Numbers and results always use an icon and words, never color alone (PRD F5).

### 2.6 Reports (PRD P10)

**For:** the M&E officer preparing a donor report.

```
Reports   Program [Edrak 360 ▾]  Session [All ▾]  Dates [Dec 1–8]   [Excel] [PDF]

 Attendance by gender     Attendance by age group     Attendance by city
  (bar chart)               (bar chart)                 (bar chart)

 Table: #, Name, Gender, Age group, City, Type, Check-in time, Method, By
```

- Components: `Chart` (bar charts), `Card`, `Select`/`Combobox` filters, `Table`, `Pagination`, `Button`.
- The export buttons are the main action. Phone numbers are masked (only an admin can export full numbers).

### 2.7 Staff and roles (exists today, to be polished)

- Add: `Avatar` with initials, a `Badge` per role, a `DropdownMenu` per row (Reset password, later Deactivate), `AlertDialog` for the reset confirmation, `Sonner` toast after copying a password.
- The temporary password dialog stays, with a clear "shown once" warning.

### 2.8 Audit log (PRD P12)

- Components: `Table`, filter bar (`Select` for action, person and date range), `Badge` for the action, `Sheet` that shows the before and after of a change, `Pagination`.
- Read only. Nobody can edit or delete (enforced in the database already).

### 2.9 Door QR screen (PRD P13)

- Full screen, almost nothing else: a big changing QR, the session name, a small timer ring. No sidebar.
- Components: `Card` (centered), `Badge`. Opened in its own window from the live view.

### 2.10 Spaces: add rooms, desks and seats (new)

> **Built differently from this sketch, see 0.3.** There are no seat or desk records and no nesting: rooms have seat counts, and individuals book **shared spaces**. The mock-up below is the original idea only.

**For:** the admin setting up what 360 Space can offer. Everything is a "space": a room, a meeting room, a desk or a seat. A seat or desk can sit inside a room.

```
Spaces                                         [+ Add space]
┌────────────────────────────────────────────────────────────┐
│ ▾ Training Room A     Room       cap 30   Orgs + people  ●  │
│     Seat 1            Seat       cap 1    People only    ●  │
│     Seat 2            Seat       cap 1    People only    ●  │
│ ▸ Meeting Room 1      Meeting    cap 8    Orgs only      ●  │
│ ▾ Open Space                                                │
│     Desk 1 … Desk 10                                        │
└────────────────────────────────────────────────────────────┘
```

**Add / edit space** opens in a side panel:

| Field | Control |
|---|---|
| Type: room, meeting room, desk, seat | `Select` |
| Name | `Input` |
| Inside which room (optional) | `Select` (only rooms are offered; seats cannot be nested deeper) |
| Capacity | `Input` (number, above 0) |
| Who can rent it: orgs only, people only, both | `RadioGroup` |
| Active (can be booked) | `Switch` |
| Prices: per hour, per day, per month, in LYD, with valid-from / valid-to dates | A small `Table` of price rows with an "Add price" button |

**Add many at once:** a "Create several" option (for example "10 desks named Desk 1 to Desk 10 inside Open Space") so the admin does not fill the form ten times.

- Components: `Table` with expandable rows (`Collapsible`), `Sheet` (the form), `Field`, `Input`, `Select`, `RadioGroup`, `Switch`, `Badge` (active / inactive, who can rent), `AlertDialog`.
- Deactivating a space that has future bookings asks first and lists them.
- Only an admin can change spaces and prices (this matches the database rules today).

### 2.11 Organizations: accept submitted organizations (new)

**How it works:** a user submits their organization from their own account (name and who they are). It starts as **Pending**. Only a **Verified** organization can book an "orgs only" space, and the database already enforces that.

```
Organizations          [Pending (2)] [Verified (14)] [Rejected (1)]
┌──────────────────────────────────────────────────────────────┐
│ Hope Youth Initiative     Submitted by Sara A.   Today        │
│                                    [Review]                   │
└──────────────────────────────────────────────────────────────┘
```

**Review** opens a side panel: organization name, who submitted it and their contact details, the members listed, and the submission date. Two buttons: **Accept** and **Reject**. Reject asks for a short reason, so the person is told why.

- Components: `Tabs` (with counts), `Table`, `Sheet` (review panel), `Button`, `AlertDialog` (confirm), `Textarea` (reason), `Badge`, `Sonner` toast.
- The sidebar shows a number badge with the pending count.
- Admin and coordinator can accept or reject (matches the database rules).
- **Needs a new public page** in the user side: "Register my organization" (not part of the admin, but without it nothing arrives here).

### 2.12 People inside now: who is in the place (new)

**For:** the coordinator or reception wanting to know who is in the building right now, across all rooms, not only in one session.

```
People inside now: 47            Updated 5 seconds ago   [Search name]
┌ By space ──────────────────────────────────────────────────┐
│ Training Room A   Session 3 · Edrak 360      32 / 40        │
│ Meeting Room 1    Hope Youth Initiative      8 / 8  FULL    │
│ Open Space        Desks                      7 / 10         │
└────────────────────────────────────────────────────────────┘
Tabs:  Everyone │ Session attendees │ Desk & seat users │ Organization guests
 Name         Where             Arrived   Type
 Sara A.      Training Room A   10:52     Session · scan
```

- Components: `Card` (per space with a `Progress` bar), `Badge` (FULL), `Tabs`, `Table`, `Input` (search), `Tooltip`.
- Refreshes every few seconds like the live session view.
- The receptionist never sees this with full phone numbers (PRD privacy rule).

**Important: today's database cannot fully answer "who is inside".** See the gaps below.

### 2.13 Later (not in the first build)

- **Bookings & payments**: the booking list, approving cash or free bookings, and online payment status. Same patterns (`Table`, `Tabs`, `Sheet`, `Dialog`).

### 2.14 What the database can and cannot do for these three pages

| Need | Today | Gap |
|---|---|---|
| Add rooms, desks, seats and prices | Tables, rules and permissions exist | Nothing missing |
| Accept or reject organizations | Status `pending / verified / rejected` exists | **No place to store the rejection reason**; a small column would be added |
| Users submit an organization | Users can already create one as `pending` | A public page for it |
| People inside, **session attendees** | Check-ins exist (name, time, method) | Nobody records leaving |
| People inside, **desk and seat users** | Bookings exist | **Nobody records that a desk user arrived**; check-ins only link to session registrations |
| "Inside now" overall | None | There is no "left the building" record |

**What "inside now" could mean:**
- **Option A (simple):** a person counts as inside from check-in until the session ends. No new work at the door, but people who leave early still count.
- **Option B (accurate):** the desk also scans people **out**. Needs a check-out scan and a small change to the database.
- For **desk and seat users**, option A or B both need a way to check them in on arrival (a booking check-in), which does not exist yet.

---

## 3. Visual rules (apply to every page)

1. **Right to left first.** Use shadcn's `Direction` component at the root and logical spacing everywhere, so the whole layout mirrors by itself when the language switches. Email addresses, numbers and the 6-digit code stay left to right.
2. **Color.** Cream background and brown text from your theme. The Tanmia red is for the main button, the active menu item and focus. It is not used for decoration.
3. **Status colors (from your theme).** Green = success, amber = warning, red = error, blue = info. Always together with an icon and a word.
4. **Arabic font.** The current font has no Arabic letters, so Arabic falls back to the system font. We should pick one real Arabic font (see decisions).
5. **Every page has four states:** loading (`Skeleton`), empty (`Empty` with a next step), error (`Alert` with a retry), and normal. No blank screens.
6. **Feedback.** Small confirmations as `Sonner` toasts; dangerous or irreversible actions (reject, reset password, delete) always ask first in an `AlertDialog`.
7. **Phone friendly.** The sidebar becomes a `Sheet`, tables become card lists where it matters (approvals, live view).

---

## 4. shadcn shopping list

Already in the project: `button`, `card`, `input`, `label`, `alert`, `dialog`, `table`, `select`.

To add: `sidebar`, `breadcrumb`, `badge`, `tabs`, `progress`, `chart`, `avatar`, `dropdown-menu`, `sheet`, `skeleton`, `empty`, `sonner`, `switch`, `radio-group`, `toggle-group`, `field`, `input-otp`, `pagination`, `calendar`, `popover`, `command`, `tooltip`, `alert-dialog`, `scroll-area`, `separator`, `direction`, `collapsible`, `textarea`.

Ready-made blocks to start from instead of designing from nothing: **dashboard-01** (sidebar + charts + data table), **sidebar-01** (grouped menu), **login-02** (two-column login).

---

## 5. Decisions for you

| # | Question | My recommendation |
|---|---|---|
| ❓1 | You asked for spaces, organizations and "people inside" too. So the first build is: attendance (programs, sessions, approvals, live view, reports, audit) **plus** Spaces, Organizations and People inside. Bookings and payments stay for later. OK? | Yes, with the order in section 6. |
| ❓2 | One "Today" home for everyone with different cards, or a different home per role? | One page, different cards. Less to build. |
| ❓3 | Gender choices. The database and PRD allow only male and female. Donor guides sometimes want more (for example "prefer not to say"). | Ask the grants officer before the registration form is built. |
| ❓4 | Login look: the two-column page with a red panel, or keep the simple centered card? | Two-column on a laptop, centered on a phone. |
| ❓5 | Arabic font. For example IBM Plex Sans Arabic, Cairo or Noto Sans Arabic. | Pick one; I can show the three side by side. |
| ❓6 | Is the check-in desk part of this admin app (same menu), or its own full-screen screen? | Own full-screen screen: a receptionist should never see the menu. |
| ❓7 | Which numbers go in the four big boxes on the live view? | Registered, Checked in, Not yet arrived, Walk-ins (as in the PRD). |
| ❓8 | Do you want attendance % across a whole program on the reports page now? (The PRD lists it under "Should".) | Not in the first build. |
| ❓9 | "People inside now": option A (inside from check-in until the session ends) or option B (the desk also scans people out)? | Start with A; add B only if the pilot shows people leave early often. |
| ❓10 | Desk and seat users: should the receptionist check them in when they arrive (a booking check-in), so they show up in "People inside"? | Yes, with the same QR pass idea, but as a later step after bookings exist. |
| ❓11 | Organization rejected: do we send the reason to the person? Does the person get an email when accepted or rejected? | Yes to both. Email needs the email sender we have not connected yet, so for now only a message inside the app. |
| ❓12 | Who can add spaces and prices: admin only (today's rule), or coordinators too? | Admin only. |
| ❓13 | Seats: do you want "create several at once" in the first version? | Yes, it saves a lot of typing. |
| ❓14 | How do users submit an organization: a page on the user side linked from the registration, or only from their account after login? | After login, from their account (needs a verified person). |

## 6. Suggested build order

1. The frame: sidebar, header, breadcrumbs, role-based menu, Arabic/English switch, new font.
2. Restyle login and the password screens (including `InputOTP`).
3. **Spaces** (list, add and edit, prices, add several at once).
4. **Organizations** (review, accept, reject), after a small database change for the rejection reason.
5. Programs & sessions (list and the session settings form).
6. Registrations & approvals (including the phone layout).
7. Today, the live session view and **People inside**.
8. Reports and export.
9. Audit log and the door QR screen.
10. Staff page polish.

Bookings, payments and desk check-in come after these ten steps.

Tell me which parts you agree with, which you want changed, and your answers to section 5. I will then update the real README and start step 1.
