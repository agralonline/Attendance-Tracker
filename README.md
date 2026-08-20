# Staff Attendance Tracker

Firebase config is already filled in (js/firebase-config.js) — no editing needed.

## Deploy
1. Delete ALL files in your existing GitHub repo (attendance-tracker), so nothing old is left.
2. Upload this whole folder's contents (keep the `css/` and `js/` folders as-is).
3. Netlify will auto-redeploy from GitHub in 1-2 minutes.

## Admin login
- URL: yoursite.netlify.app/admin.html
- Email: agralonline@gmail.com
- Password: (the one you set in Firebase Authentication)

## Employee check-in
- URL: yoursite.netlify.app/index.html
- Add employees from Admin panel first (+ Add Employee), set their PIN there.

## Firestore setup needed (one-time, in Firebase Console)
1. Go to Firestore Database → Create database (if not already created) → Start in **production mode**.
2. Go to Firestore → Rules, and paste:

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
  }
}
```

Click Publish. This lets employees check in without logging in, but only admin (signed in) can add/edit/delete employees.
