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

## Receipts, online payments and defaulter reports
Install the new package: `npm i pdf-lib`. Then add the new settings from `.env.example`.

### Counter receipts (PDF)
- Every payment has a receipt: **Receipt (PDF)** appears after recording a payment, in the student's statement, in the Receipts register, and on the parent's payments list.
- One A4 page with a Parent copy and an Office copy: school name, receipt number, student, class, what the payment was applied to (grouped by fee head), amount in figures and words, payment mode and reference, and the balance after the payment. Cancelled (reversed) payments are stamped CANCELLED.
- What a payment was applied to is worked out as the books stood when it was taken (oldest due first), so an old receipt doesn't change when later things happen.
- Receipts use the PDF standard fonts, so amounts show as "Rs." and only Western characters print (Hindi or other scripts appear as "?"). Names in English print fine.
- **Receipts register** (`/dashboard/fees/receipts`): the day book. Pick dates to see every payment, totals by payment mode, and print it for the cash book. Cancelled receipts are shown struck through and not counted.
- Who can open a receipt: admins, and the parents or the student the payment belongs to. Nobody else.

### Online payments (Razorpay)
1. Create a Razorpay account. In **Test mode**, create API keys and put the key id and secret in `.env`.
2. In the Razorpay dashboard, go to Webhooks, add `https://YOUR-DOMAIN/api/webhooks/razorpay`, choose a secret (put it in `.env` as `RAZORPAY_WEBHOOK_SECRET`) and tick the events **payment.captured**, **order.paid** and **payment.failed**.
3. In Razorpay's payment capture settings choose **automatic capture**. This system only records payments the gateway reports as captured.
4. Testing on your own computer needs a tunnel (for example ngrok) so Razorpay can reach the webhook. Use Razorpay's test cards and test UPI.
5. Parents open **Fees and payments**, choose an amount (due now, full balance or another amount) and pay in the Razorpay window. The receipt appears straight away.

How it stays safe:
- The server decides the amount and creates the gateway order. The browser can't change it.
- A payment is recorded only after the signature checks out **and** the gateway confirms it was captured, in INR, for exactly that amount.
- Two things report each payment: the parent's browser and the webhook. Whichever comes first records it; the other does nothing. The same payment can never be recorded twice, even if the gateway repeats a notification.
- Webhooks are checked with the raw-body signature. Wrong or missing signatures are rejected. If something goes wrong on our side the gateway retries for up to 24 hours.
- **Online payments** page (`/dashboard/fees/online`) lists every attempt and anything that needs a person (amount mismatch, unexpected status).
- Refunds: refund in the Razorpay dashboard first, then reverse the payment in the student's ledger. The system doesn't move money back by itself.
- Go live only after a full test-mode run: successful payment, failed payment, closing the window, and the webhook arriving before and after the browser.

### Defaulter reports
- `/dashboard/fees/defaulters`: students whose fees are past their due date today. Filter by academic year, class, how long overdue (30, 60 or 90+ days), minimum amount, or search by name or admission number.
- Shows overdue amount, number of overdue instalments, oldest due date, ageing buckets (1-30, 31-60, 61-90, 90+ days), parent contact, and last payment. Payments are applied to the oldest instalments first, so the ageing reflects what is really still unpaid.
- **Download CSV** (opens in Excel, includes both parents' phone numbers) and **Print report** keep your current filters. Fees not yet due are never counted.
