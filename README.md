# School ERP (JavaScript)

Node 22.11.0 · Next.js (App Router) · MongoDB + Mongoose · jose (JWT cookie) · bcryptjs · zod

## Setup
```bash
npx create-next-app@latest school-erp --js --app --eslint --no-tailwind --import-alias "@/*"
cd school-erp
npm i mongoose bcryptjs jose zod server-only
```
Copy these files over the project (replace app/layout.jsx, app/page.jsx, app/globals.css, jsconfig.json), then:

```bash
cp .env.example .env     # set MONGODB_URI and SESSION_SECRET
npm run seed
npm run dev
```
Add to package.json scripts: `"seed": "node --env-file=.env scripts/seed.js"`

Test logins (password `Welcome@123`): admin@school.test, teacher@school.test, student@school.test

## Notes
- Next 15 users: rename proxy.js to middleware.js and the exported function to `middleware`.
- Always re-check the session inside pages/actions with `await requireSession()`; the proxy is only a first gate.
- Locks an account for 15 min after 5 failed attempts.
- Atlas users: allow your IP in Network Access, or the connection will time out.

## Classes module (admin only)
- `/dashboard/classes`: list, `/new`: add, `/[id]/edit`: edit, delete from the list.
- Fields: class, section, academic year (e.g. 2026-27), class teacher (users with role TEACHER), room, capacity.
- A class + section + academic year combination must be unique.
- A class with students can't be deleted. The list shows active students against capacity.

## Staff designations module (admin only)
- `/dashboard/designations`: list, `/new`: add, `/[id]/edit`: edit, delete from the list.
- Fields: name (unique, ignoring case), category (Teaching / Administrative / Support), description, active flag.
- `npm run seed` adds 10 common designations (Principal, Teacher, Accountant, Driver, ...). Safe to re-run.
- A designation is a job title. It is separate from the login role (ADMIN / TEACHER / STUDENT / PARENT).
- TODO: block deleting a designation that staff use, once the Staff module exists.

## Parents module (admin only)
- `/dashboard/parents`: list with search by name or phone, `/new`: add, `/[id]/edit`: edit, delete from the list.
- Fields: name, relation (Father / Mother / Guardian), phone, email, occupation, address, active flag.
- Optional login: tick "Create a login" and set a temporary password. This creates a User with role PARENT, using the parent's email.
- Editing a parent keeps the login in step (name, email, active flag). Entering a new password resets it and clears any lockout.
- Deleting a parent also deletes their login.
- The list shows how many children are linked. A parent with linked children can't be deleted.
- Note: a deactivated user's existing session stays valid until it expires (8 hours). Add a DB check in requireSession() if you need instant cut-off.

## Students module (admin only)
- `/dashboard/students`: list with search (name or admission number) and class filter, `/new`: add, `/[id]/edit`: edit, delete from the list.
- Fields: admission number (unique), name, gender, date of birth, admission date, class, roll number, blood group, address, email, 1-4 linked parents or guardians, active flag.
- Adding or moving an active student to a class that is already at capacity is blocked.
- Optional login (role STUDENT), same as parents: tick "Create a login", set a temporary password. Edits keep the login in step; a new password clears any lockout.
- Deleting a student also deletes their login. Later modules (attendance, fees) should block deletion and use "Inactive" instead.

### CSV bulk import (admin only)
- `/dashboard/students/import`: download the template, upload your CSV, choose "Check file", then "Import".
- Required columns: admissionNo, name, gender, dateOfBirth, class (e.g. 5-A), academicYear (e.g. 2026-27). Optional: admissionDate, rollNo, bloodGroup, address, email, parent1/parent2 Name, Relation, Phone.
- All-or-nothing: every problem row is listed with its row number, and nothing is saved until the whole file is clean. Up to 1,000 rows per file.
- Parents are matched by phone + name, so siblings in the file (and parents already in the system) share one parent record instead of creating duplicates.

### Parent portal
- A parent with a login sees `/dashboard/children`: every active child linked to their parent record, siblings included. Create the login from the parent's edit page.

## Attendance engine
Install the new package: `npm i web-push`. Then add the new settings from `.env.example`.

**Teacher screen** (`/dashboard/attendance`): teachers see their own classes (the ones where they are the class teacher). Everyone starts as Present; the teacher flips the exceptions (Absent, Late, Leave), adds an optional note, and submits. Admins see all classes and can pick any past date.

**Locking rules** (in `lib/attendance-rules.js`, enforced on the server):
- No future dates and no weekly-off days (`WEEKLY_OFF_DAYS`).
- Teachers: today only. They can edit for `ATTENDANCE_EDIT_WINDOW_MINUTES` (default 60) after the first submission, then the sheet locks. Past days are always locked.
- Admins: can fill a missed day, or correct a locked sheet with a written reason. Every save is recorded in the sheet's history (who, when, action, reason).
- Locks are worked out from timestamps, so no scheduled job is needed.

**Instant absent alerts:** when a sheet is saved for today, parents of students newly marked absent are alerted straight away (sent in the background after the teacher's save returns). A student already alerted for that day is never alerted twice, even if the sheet is edited. Past-day corrections do not send alerts. Results are listed at `/dashboard/attendance/alerts`, where admins can retry failures.

**WhatsApp setup** (Meta WhatsApp Business Cloud API):
1. Create a WhatsApp Business account and phone number in Meta's developer dashboard; put the token, phone number ID and API version in `.env`.
2. Create a Utility template named `absence_alert` (or change `WHATSAPP_TEMPLATE_ABSENT`) with this body, and wait for approval:
   `Dear {{1}}, {{2}} of class {{3}} was marked absent on {{4}}. Please contact the school if this is unexpected. - {{5}}`
3. Only message parents who agreed to receive WhatsApp messages from the school (collect this at admission).

**App notifications (Web Push):** generate VAPID keys, put them in `.env`. A parent with a login opens "My children" and taps "Turn on alerts" on each device. iPhone needs the site added to the Home Screen first. Push needs HTTPS (localhost works for testing).

## Fee engine (admin only)
Set up in this order: **Fee heads** -> **Fee calendar** -> **Fee structures** -> **Generate fees**. Then add **Concessions** and record payments in **Student ledgers**. Everything starts from `/dashboard/fees`.

- **Fee heads:** kinds of fee (Tuition, Transport...). A head used anywhere can't be deleted, only made inactive.
- **Fee calendar** (per academic year): first month of monthly fees, monthly due day (1-28), up to 6 named terms with due dates, and a one-time due date.
- **Fee structure** (per class): lines of fee head + amount + frequency. Monthly = 12 instalments, Per term = one per calendar term, One-time = once.
- **Generate fees** (per class): creates each active student's charges. Run it again any time; only missing charges are added and existing ones never change. Instalments due before the student's admission month are skipped (one-time fees are not).
- **Concessions:** percentage (of the full fee) or flat amount off each instalment, for chosen fee heads or all. Percentage ones apply first, then flat, oldest first, and the discount never exceeds the fee. Added to existing charges immediately and to later ones automatically. They can't be edited: revoke and add a new one.
- **Ledger:** append-only entries (charge, concession, concession revoked, payment, payment reversed). Balance = sum of entries. Payments are applied to the oldest due instalment first. Status per instalment: Paid, Overdue, Due today, Upcoming, Waived. Mistakes are corrected by reversal, never by editing or deleting.
- **Payments:** manual recording only (cash, UPI, cheque, bank transfer, other) with a receipt number per academic year (like 2026-27/00012). A payment can't exceed the outstanding balance.
- All money is stored as whole paise, so there are no rounding drifts. Percentages are rounded to the nearest paisa per instalment.

## Dashboard menus and summary blocks
- `app/dashboard/layout.jsx` wraps every dashboard page with a sidebar menu for the signed-in role. Menus are defined in `lib/nav.js`: add a page there to show it in the menu. On phones the menu opens from a "Menu" button.
- Home page (`/dashboard`) shows different blocks per role:
  - **Admin:** needs-attention list; attendance today (present, absent, on leave, not marked yet); fees (collected today, collected this month, pending, overdue); school totals.
  - **Teacher:** my classes with today's attendance status and a "Take attendance" button; pending classes; absent students today.
  - **Parent:** each child's attendance today and fee status (overdue, to pay later, or no dues).
  - **Student:** class, admission number, attendance today.
- Numbers come from `lib/dashboard-stats.js`. "Present today" counts Present and Late. Fee blocks use the current academic year (April start), or the latest year that has fees. "Collected" is by the date the money was received, minus reversed payments. Overdue and pending are worked out in a few database queries, and match the full ledger calculation.
