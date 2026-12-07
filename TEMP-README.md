# Admin side: redesign proposal (temporary, for discussion)

Nothing here is built yet. This file is only so we can talk it through. Items marked **❓** need your decision. When we agree, I will turn the result into the real README and start building.

> **We are going step by step.** One step per conversation, nothing built until you say "go". The steps are listed in section 6. **Step 1 (the frame) is built. Current step: 2, the login screens.** Everything below is the full picture for reference; you only need to read the part for the current step.

**How to read it:** section 1 is the big picture, section 2 is page by page, section 3 is the visual rules, section 4 is the list of decisions. Skip to section 4 if you are short on time.

---

## 1. The big picture

### 1.1 Who uses the admin, and what they see

| Role | Lands on | Can open | Cannot open |
|---|---|---|---|
| Admin | Today | Everything | none |
| Coordinator | Today | Today, Programs, Registrations, Organizations, People inside, Reports | Staff, Spaces, Audit log |
| M&E officer | Reports | Reports, Audit log (read only, phone numbers masked) | everything else |
| Receptionist | The check-in desk (not the admin) | Desk and walk-in form only | the whole admin |

### 1.2 The menu (sidebar)

```
Today                 ← what is happening now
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
