# Staff Attendance Tracker — V2 (Full)

Firebase config already filled in — no editing needed.

## What's included
- Employee PIN check-in/out + leave marking (premium redesigned UI)
- Admin dashboard: today's live log, present/late/absent counts
- Employee management: add/edit/soft-delete (history kept forever)
- Reports: today / week / month / year / custom range, single or multiple
  employees, per-employee totals + comparison, CSV export
- Payroll: monthly hours + auto overtime calculation, salary slip generation,
  saved permanently (never deleted), printable/PDF
- Attendance correction: admin can manually add/edit any past date, with a
  required reason — every edit is logged (who, when, why) for dispute proof
- PWA: installable, works offline (check-ins queue and sync when back online)

## Deploy
1. In your GitHub repo, delete ALL existing files.
2. Upload this whole folder's contents (keep `css/`, `js/`, `icons/` as folders).
3. Netlify auto-redeploys in 1-2 minutes.

## One-time Firestore setup (Firebase Console)
Firestore → Rules → paste:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /employees/{doc} {
      allow read: if true;
      allow write: if request.auth != null;
    }
    match /attendance/{doc} {
      allow read, write: if true;
    }
    match /payroll/{doc} {
      allow read, write: if request.auth != null;
    }
  }
}
```
Click Publish.

## Admin login
- URL: yoursite.netlify.app/admin.html
- Email: agralonline@gmail.com
- Password: set in Firebase Authentication → Users

## Employee check-in
- URL: yoursite.netlify.app/index.html
- Add employees first from Admin → Employees tab (set PIN + shift start time
  there — shift start is used to auto-flag late arrivals).

## Install as an app (PWA)
On phone: open the site in Chrome/Safari → menu → "Add to Home Screen".
It'll open full-screen like a real app and work even with a bad connection.

## Notes for future you
- Attendance doc ID = `employeeId_YYYY-MM-DD` (one doc per employee per day).
- Payroll doc ID = `employeeId_YYYY-MM` (one doc per employee per month) —
  saving again for the same month overwrites, so recalculate before re-saving
  if attendance was corrected after the fact.
- Deleting an employee is a soft-delete (`active:false`) — their attendance
  and payroll records are never removed, so past reports stay accurate.
