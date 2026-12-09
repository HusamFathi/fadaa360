# PRD: Tanmia360 Digital Registration & Check-in

**Client:** [Tanmia 360 (تنمية 360)](https://www.tanmia360.org/ar), a Libyan NGO registered in Benghazi (founded 2018)
**Venue:** 360 Space (فضاء 360), Al-Rahba, Benghazi
**Date:** 2026-12-01
**Status:** Draft for POC decision

---

# Problem

At Tanmia360's reception, every attendee is checked by hand. Staff look up the person's name and email on a printed list, the person signs beside their name, and only then can they go into their space. Each check takes time, a line forms at start time, and paper can't stop unregistered people from getting in.

How it works today:

1. Staff print the list of registered people for the session.
2. The attendee arrives and gives their name.
3. The receptionist finds the name on paper and checks the email next to it.
4. The attendee signs beside their name and goes in.
5. After the event, someone types the signed sheets into a spreadsheet for the program report.

What this causes:

| Pain point | Effect |
| --- | --- |
| Manual lookup for every person | A line at start time, and sessions start late |
| Arabic name variants, people with the same name, bad handwriting | The wrong person gets marked, or a real attendee is missed |
| No hard stop for unregistered people | People who never registered get in, and capacity is exceeded |
| Everyone sees other people's names and emails on the sheet | Personal data is exposed at the desk |
| Sheets are retyped after the event | Staff hours lost, typos, and missing sheets |
| No live view of who is inside | No-shows are known only after the event |

Tanmia360's programs are funded by donors (EU, UNDP, GIZ, USAID and others are listed as partners), so the attendance record is evidence for donor reports. The replacement has to be at least as trustworthy as a signed sheet.

**Goal:** only registered or explicitly admitted people get in. Each check-in takes 10 seconds or less, and the attendance record is ready for donors the same day.

# Users

| User | Who they are | What they need |
| --- | --- | --- |
| Attendee | Trainees, beneficiaries and volunteers, mostly young Arabic speakers on Android phones | Register in Arabic in under 2 minutes, get a pass, and walk in without queuing. No app to install. |
| Receptionist | Front-desk staff or a volunteer, often new to the role | Scan, see a clear yes/no, and handle walk-ins and lost passes without calling anyone |
| Program coordinator | Runs a program or session | Create sessions, set capacity and the walk-in rule, approve registrations, and see who is inside now |
| M&E / grants officer | Prepares donor reports | Attendance per session, broken down by gender, age group and city, exported to Excel or PDF |
| Admin | IT staff | Manage staff accounts, roles and backups |

# Pages

| # | Page | Used by | Purpose |
| --- | --- | --- | --- |
| P1 | Public registration form | Attendee | Register for a program or session (Arabic, right-to-left) |
| P2 | Registration confirmation and pass | Attendee | Show the status (pending or approved) and the QR pass with its 6-character code |
| P3 | Staff login | All staff | Sign in with a role |
| P4 | Programs and sessions list | Coordinator | Create and edit programs and their sessions |
| P5 | Session settings | Coordinator | Date, time, capacity, approval on/off, walk-in rule, check-in mode |
| P6 | Registrations and approvals | Coordinator | Review, approve or reject registrations, and import a list from Excel |
| P7 | Check-in desk | Receptionist | Camera scanner, green/red result, the Basic identity check (name and last 3 digits), manual search, offline status |
| P8 | Walk-in form | Receptionist | Register a person at the desk in under 60 seconds |
| P9 | Live session dashboard | Coordinator | Registered, checked in, not yet arrived, walk-ins |
| P10 | Attendance report and export | M&E officer | Per-session list and breakdowns, exported to Excel or PDF |
| P11 | Staff and roles | Admin | Add and remove staff, assign roles |
| P12 | Audit log | Admin, M&E officer | Every check-in, edit and deletion, with who did it and when |
| P13 | Door QR screen | Coordinator, receptionist | Shows the changing QR for a self check-in session (F14) on a screen at the entrance |
| P14 | Self check-in | Attendee | Opened by scanning the door QR; shows accepted or rejected with the reason |
| P15 | Admin attendance list | Admin | Every check-in with the person, the room (with its floor) and the session. Filters: search by name or phone, period (all time, today, 7 days, 30 days), room, session. A count per room, 20 rows per page, CSV export of the current filter. Each row says how the person checked in: "Self check-in (door QR)" (`self_scan`), "Desk check-in (staff scanned the pass)" (`scan`) or "Added by staff" (`manual`) |

# Features

Priority: **Must** = in the MVP. **Should** = after the pilot.

### F1. Arabic registration (Must) · P1, P2

The attendee registers once as a person, then enrolls in sessions.

Acceptance criteria:
- [ ] The form loads in Arabic, right to left, with an English toggle.
- [ ] Required fields: full name (Arabic), mobile number, gender, age group, city, and a consent checkbox. Email is optional.
- [ ] The mobile number accepts `09XXXXXXXX` and `+2189XXXXXXXX` and is saved in one normalized format (`+2189XXXXXXXX`).
- [ ] The form can't be submitted without consent. The consent text says what data is collected and why.
- [ ] If the same mobile number **and** a matching name already exist, the existing person is reused and no duplicate is created.
- [ ] The same mobile number with a different name creates a second person (shared family phones).
- [ ] The page loads in under 3 seconds on a weak mobile connection.

### F2. Coordinator approval (Must) · P5, P6

Acceptance criteria:
- [ ] Approval is on or off per session.
- [ ] When approval is on, new registrations are `pending` and get no valid pass until approved.
- [ ] When the coordinator approves, the pass is sent. When they reject, the attendee is notified and no pass is issued.
- [ ] When approval is off, the registration is `approved` immediately.

### F3. Import existing lists (Must) · P6

Acceptance criteria:
- [ ] The coordinator can upload an `.xlsx` or `.csv` file with name, mobile, gender, age group and city columns.
- [ ] Rows with an invalid mobile number are listed as errors and are not imported.
- [ ] Duplicates follow the F1 matching rule.
- [ ] Every imported person gets a pass, the same as an online registrant.

### F4. QR pass delivery (Must) · P2

Acceptance criteria:
- [ ] Each approved registration gets a unique pass token (at least 128 bits of randomness) and a 6-character code (no 0/O or 1/I).
- [ ] The QR holds only the token. It contains no name, mobile number or email.
- [ ] The pass page opens from a link and works as a screenshot or a printout.
- [ ] The pass link is sent by email (if one was given), and the confirmation page has a "Send to WhatsApp" button with the link already filled in.
- [ ] A revoked or rejected pass shows as invalid at the desk.

### F5. Scan check-in (Must) · P7

Acceptance criteria:
- [ ] The desk scans the QR with the tablet camera in the browser. Nothing is installed from an app store.
- [ ] Scan to result takes 1 second or less, online and offline, with 500 registrants on the device.
- [ ] **Green** (valid pass, right session, not yet checked in): shows the name, the last 3 digits of the mobile number, and what to check for the Basic identity check (F13). The check-in is recorded, with the time and the staff member, when the receptionist taps **Confirm**.
- [ ] **Red** shows one reason: `Not registered`, `Not approved`, `Wrong session (shows the correct one)`, or `Already checked in at HH:MM`.
- [ ] Results use color, an icon and a sound, never color alone.
- [ ] The receptionist never sees the attendee's email or full mobile number.

### F6. Manual lookup (Must) · P7

Acceptance criteria:
- [ ] The receptionist can search by name, by mobile number (last 4+ digits), or by the 6-character code.
- [ ] Arabic search ignores spelling variants: ة/ه, ى/ي, أ/إ/آ/ا, a leading ال, diacritics and tatweel (ـ).
- [ ] Results show the name, the last 3 digits of the mobile number, and the registration status.
- [ ] A check-in from a **name** search needs a second proof: the attendee says their mobile number and the receptionist types the last 4 digits, or the attendee gives the 6-character code, or shows ID. Without one of these, check-in is blocked.
- [ ] Checking in from search records the method as `manual` and which proof was used.

### F7. Walk-ins (Must) · P5, P8

Acceptance criteria:
- [ ] Each session has a walk-in rule: `allowed`, `needs approval` or `blocked`.
- [ ] `allowed`: the receptionist registers the person (F1 fields) and checks them in. The record is labeled `walk-in`.
- [ ] `needs approval`: the walk-in waits as `pending` until a coordinator approves it on their phone.
- [ ] `blocked`: the desk shows "Walk-ins not allowed for this session", and the attempt is logged.
- [ ] If capacity is reached, walk-ins are blocked whatever the rule says.

### F8. Offline check-in (Must) · P7

Acceptance criteria:
- [ ] Before the session, the desk downloads the session roster. The screen shows when it was last synced.
- [ ] With no internet, F5, F6 and F7 (`allowed` rule) still work.
- [ ] Offline check-ins are stored on the device with the device time and device ID, and sync automatically when the connection returns.
- [ ] Sync is idempotent: sending the same check-in twice creates one record.
- [ ] If two desks check in the same pass while offline, the earliest wins and the other is flagged as a duplicate.
- [ ] No check-in is lost if the browser is closed or the tablet restarts.

### F9. Live session dashboard (Must) · P9

Acceptance criteria:
- [ ] Shows registered, checked in, not yet arrived and walk-ins for the session.
- [ ] Updates within 10 seconds of a synced check-in.
- [ ] After the session ends, everyone not checked in is shown as `absent`.

### F10. Attendance export (Must) · P10

Acceptance criteria:
- [ ] Export a session to `.xlsx` and `.pdf`.
- [ ] Columns: #, full name, gender, age group, city, type (pre-registered / walk-in), check-in time, method (scan / manual), checked in by.
- [ ] The PDF header shows the Tanmia360 logo, program, session, date, venue, and totals.
- [ ] Includes breakdowns by gender, age group and city.
- [ ] The mobile number is masked by default. Only an admin can export full numbers.
- [ ] The export for a 100-person session is ready in under 15 minutes of staff time after the session ends.

### F11. Audit log (Must) · P12

Acceptance criteria:
- [ ] Every check-in, manual edit, approval, rejection and deletion is logged with who, what, when and from which device.
- [ ] Log entries can't be edited or deleted by any role.
- [ ] Every red result and identity mismatch is logged with the pass (if any), session, staff member and device.
- [ ] A report shows, per session and per receptionist, the number of manual check-ins, walk-ins and identity mismatches, so unusual patterns stand out.

### F12. Staff roles (Must) · P3, P11

Acceptance criteria:
- [ ] Roles: `admin`, `coordinator`, `receptionist`, `m&e` (read-only).
- [ ] A receptionist can only reach P7 and P8.
- [ ] Admin accounts require two-step login.

### F13. Identity check at the door (Must) · P7

**Decision (9 December 2026): the Photo and ID levels were removed. Every session uses the Basic check.** There is no check-in desk at each room, only one at reception, so a photo or ID step would put a queue in front of that single desk. The coordinator no longer sets a level per session. The database allows only `basic` (migration `20261209120000_27_remove_photo_and_id_identity_levels.sql`).

A valid QR proves the pass is real. It doesn't prove the person holding it is the one who registered, because a screenshot or a forwarded link works for anyone. So, where staff are present, the receptionist checks the person with the Basic check: the attendee says their name and the last 3 digits of their mobile, and both match the screen. At the room door, self check-in (F14) relies on the person's own login and on their phone being at the venue.

Basic only discourages casual sharing. It won't stop someone the pass owner has told their name and digits. If a donor needs stronger proof, that is a new decision (see R9 and the open questions).

Fraud attempts covered by this feature together with F4, F5, F6, F11 and F14:

| Attempt | What stops it |
| --- | --- |
| A made-up or edited QR | The token is random and must exist in the roster (F4) → red `Not registered` |
| The same pass used twice | One check-in per pass per session (F5) → red `Already checked in at HH:MM` |
| Someone else uses a forwarded pass or a screenshot | The Basic check at the desk (this feature); at the door the person must be signed in to their own account (F14) |
| Someone gives a registered person's name and has no pass | A name search needs a second proof (F6) |
| A receptionist lets friends in | Every check-in is logged with the staff member, and manual check-ins are reported per receptionist (F11) |

Acceptance criteria:
- [ ] Every session uses the Basic check. There is no level to set.
- [ ] On a green result at the desk, the desk shows what to check: the name and the last 3 digits of the mobile. Check-in completes only when the receptionist taps **Matches**.
- [ ] Tapping **Doesn't match** doesn't check the person in. It logs an `identity mismatch` and alerts the coordinator on the live dashboard (P9). The pass stays valid for its real owner.
- [ ] Median check-in time at the desk, including this check, stays at 10 seconds or less.
- [ ] Nothing in the system takes a photo of a person or records an ID. The `photos` table still exists in the database, but nothing writes to it.

### F14. Self check-in at the door (Must) · P13, P14

For sessions where speed matters more than a staff check, the attendee checks in with their own phone. The server shows a QR at the door; the attendee scans it from their own account. The coordinator chooses the mode for each session.

Acceptance criteria:
- [ ] Each session has a check-in mode: `desk_scan` (the receptionist scans the pass, F5) or `self_scan` (the attendee scans the door QR). The default is `desk_scan`.
- [ ] At `self_scan`, the door screen (P13) shows a QR generated by the server for that session. It changes every 30 seconds, and a code is accepted for 60 seconds at most.
- [ ] Scanning the door QR with the phone camera opens P14. The attendee must be logged in to their own account; if not, they log in first and the check-in continues.
- [ ] The server accepts the check-in only if the code is fresh, the session is open now, the attendee's registration for that session is approved, and they are not already checked in.
- [ ] **Accepted** shows green, the attendee's name and the time. **Rejected** shows red with one reason: `Not registered`, `Not approved`, `Wrong session`, `Already checked in at HH:MM`, `Code expired: scan again` or `Session not open`.
- [ ] Every attempt, accepted or rejected, is saved with the person, session, time, result and reason, and the live dashboard (P9) counts them.
- [ ] An accepted self check-in is recorded with method `self_scan`.
- [ ] There is no check-in desk at each room. Check-in happens at the room door (`self_scan`) or at the reception desk (`desk_scan`) for people without a smartphone or mobile data.
- [ ] The phone must be at the venue (within 50 metres of the Tanmia 360 pin) or the try is rejected with `Too far` or `Location not available`. This stops a photo of the QR being used from elsewhere, but not someone who fakes their GPS.
- [ ] Attendees without a smartphone or mobile data can still check in at the desk (F5, F6).

### Should (after the pilot)

| Feature | Acceptance criterion |
| --- | --- |
| Capacity waitlist | When someone cancels, the first person on the waitlist is approved and sent a pass |
| SMS delivery | People without email or WhatsApp receive the pass link by SMS |
| 24-hour reminder | Every approved attendee gets a reminder with the pass link 24 hours before the session |
| On-screen signature | If enabled for a session, check-in records a finger signature that appears in the PDF export |
| Program attendance % | Each person's % of sessions attended across a program is shown and exportable |
| Data retention | The admin sets a retention period, and a person's data can be deleted on request |
| Shared-pass warning | If a pass link has been opened on 3 or more different devices, the desk shows an amber "Pass may be shared: check ID" warning |
| Phone confirmation | A one-time code sent by SMS or WhatsApp must be entered before a registration is saved, so fake or mistyped numbers are rejected |

# Data

Libya has [no general data protection law](https://www.dlapiperdataprotection.com/?c=LY&t=law). Electronic Transactions Law No. 6 of 2022 requires explicit consent to collect personal data (Art. 73) and appropriate protection for transfers abroad (Art. 78). Data is collected only for attendance and donor reporting. No photos of people and no ID numbers or ID images are collected (the Photo and ID levels of F13 were removed).

| Entity | Key fields | Notes |
| --- | --- | --- |
| `Person` | id, full_name_ar, full_name_en?, mobile (E.164), email?, gender, age_group, city, created_at | Unique on (mobile, normalized_name) |
| `Consent` | id, person_id, text_version, given_at, channel (web / desk / import) | One row per consent given |
| `Program` | id, name_ar, name_en, donor?, start_date, end_date | For example "Edrak 360 Youth" |
| `Session` | id, program_id, title, starts_at, ends_at, venue, capacity, approval_required (bool), walk_in_rule (allowed / needs_approval / blocked), identity_level (always basic), check_in_mode (desk_scan / self_scan) | A multi-day training = one session per day |
| `Registration` | id, person_id, session_id, status (pending / approved / rejected / cancelled), source (online / import / walk_in), created_at | Unique on (person_id, session_id) |
| `Pass` | id, registration_id, token (random, ≥128 bits), short_code (6 chars), revoked_at? | The QR encodes the token only |
| `Photo` | id, person_id, program_id, image (≤50 KB), taken_by (staff_id), taken_at, delete_after | No longer collected (F13 Photo level was removed). The table is kept; nothing writes to it |
| `CheckIn` | id, registration_id, checked_in_at, method (scan / manual / self_scan), proof (pass / phone / code / id), identity_check (always basic), staff_id, device_id, client_uuid, synced_at, duplicate_of? | client_uuid makes offline sync idempotent |
| `CheckInAttempt` | id, person_id, session_id, attempted_at, result (accepted / rejected), reason (not_registered / not_approved / wrong_session / already_checked_in / code_expired / session_not_open / too_far / location_unavailable)? | Every self check-in try (F14), so rejected tries can be counted per session |
| `Staff` | id, name, email, role, two_factor_enabled, active | |
| `AuditLog` | id, actor_id, action, entity, entity_id, before?, after?, device_id, at | Append-only |

Derived, not stored: `absent` = an approved registration with no `CheckIn` after `Session.ends_at`.

Red results and identity mismatches are written to `AuditLog` (action `check_in_denied` or `identity_mismatch`), so failed attempts can be counted per session and per receptionist.

# Out of scope

Not in the MVP. Each item needs a new decision to come in.

- Payments, paid tickets or fees
- Course content, quizzes or a learning platform
- Face recognition, fingerprints or any automatic biometric matching
- Photo and ID identity levels (removed on 9 December 2026, F13)
- Staff time-and-attendance or HR records
- A native mobile app for attendees or staff (everything runs in the browser)
- Certificates
- Storing national ID numbers or images of ID cards
- Rotating QR codes on the attendee's pass, or locking a pass to one phone (the door QR in F14 rotates; the pass does not): they would stop screenshot and printed passes, which attendees without a smartphone or mobile data rely on
- Programs outside Benghazi (for example Edrak 360 in Tripoli)
- Changes to the public tanmia360.org website beyond linking to the registration form
- Every item in the "Should" table above

# Risks

The proof of concept (POC) tests the risks that would sink the project. If the POC can't retire them, there's no point building the rest.

| # | Risk | Likelihood | Impact | Mitigation | Tested in POC? |
| --- | --- | --- | --- | --- | --- |
| R1 | Power or internet cuts out during check-in ([recurring power cuts in eastern Libya](https://globalvoices.org/2026/09/01/when-the-lights-go-out-in-libyas-cyrenaica/)) | High | High | Offline mode (F8), tablet plus power bank, and a printed name-only list as a last resort | **Yes:** run a full session with Wi-Fi off, then sync |
| R2 | Browser QR scanning is too slow on a low-cost tablet | Medium | High | Test on the actual desk tablet. Fall back to the 6-character code. | **Yes:** median scan-to-result time on the real device |
| R3 | Arabic name search misses people (spelling variants) | Medium | Medium | Normalization rules in F6, plus search by mobile and code | **Yes:** search 50 real names from past sheets with variant spellings |
| R4 | A donor won't accept a digital record without a signature | Medium | High | Confirm with the grants officer before building. Pull the on-screen signature into the MVP if needed. | **Yes:** show a sample export to the grants officer and record their answer |
| R5 | Attendees don't receive or can't open their pass | Medium | Medium | Email plus WhatsApp link, pass shown on the confirmation page, desk search fallback | Partly: pass delivery rate in the pilot |
| R6 | Several people share one phone number | Medium | Low | Match on mobile plus name (F1) | No, covered by design |
| R7 | Receptionists fall back to paper when it gets busy | Medium | Medium | One-page Arabic guide, a check-in screen with one main action, and paper formally retired only after the pilot | No, measured in the pilot |
| R8 | No developer is available to maintain a custom build | Unknown | High | Decide the owner (IT team or outside developer) before the build. Fallback: [pretix + pretixSCAN](https://pretix.eu/about/en/scan), which scans offline. | No, a business decision |
| R9 | Someone uses another person's pass (forwarded screenshot or link) or gives a registered person's name at the desk | Medium | High | The Basic check (F13), a second proof for name search (F6), a per-receptionist report (F11) | **Yes:** 10 planted attempts at the POC session |
| R10 | Someone sends a photo of the door QR to a friend who is not there, or logs in to another person's account | Medium | Medium | The door QR changes every 30 seconds and expires after 60 (F14); the phone must be at the venue, within 50 m (F14); a receptionist stays near the door | No, measured in the pilot |

## POC decision

**POC scope:** P7 check-in desk + F5, F6, F8 and F13 (the Basic check) against a roster imported with F3, run at one real session at 360 Space. Paper is kept in parallel as a backup.

**Go to full MVP build if all of these hold:**
- R1: the session is checked in fully offline, and 0 check-ins are lost after sync.
- R2: median scan to result is 1 second or less on the desk tablet.
- R3: at least 48 of 50 test names are found by Arabic search.
- R4: the grants officer confirms the export format is accepted, or names what's missing.
- R9: staff make 5 attempts with someone else's pass and 5 with a registered name and no pass. All 10 are stopped by the Basic check and the second proof for name search, and median check-in time including the identity step stays at 10 seconds or less.

**If R1 or R2 fails:** stop the custom build and evaluate pretix + pretixSCAN.
**If R4 fails:** add the on-screen signature to the MVP before building further.
**If R9 fails:** the Basic check is not enough. Photo and ID levels were removed, so a stronger check (for example ID shown at the reception desk) has to be decided again for sessions whose attendance goes into a donor report.

## Open questions

- [ ] How many attendees come to a session at peak, and how many sessions a week run at 360 Space?
- [ ] Which donors fund current programs, and what attendance evidence does each require?
- [ ] Where does the "سجل الآن" (Register now) button on tanmia360.org lead today, and what data already exists?
- [ ] Which channel reaches attendees most reliably: WhatsApp, Messenger, SMS or email?
- [ ] Can Tanmia360 pay for hosting or SMS in foreign currency?
- [ ] Who owns and maintains the system after launch?
- [ ] Which programs have stipends, certificates or limited seats, and so may need a stronger check than Basic (the Photo and ID levels were removed)?
- [ ] Do attendees usually bring a national ID card or passport to sessions?
