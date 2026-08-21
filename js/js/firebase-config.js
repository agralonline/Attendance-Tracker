// Firebase configuration — already filled in, do not need to edit
const firebaseConfig = {
  apiKey: "AIzaSyB_SlR_qBwXGCCfkNmy4zz7ZjoY0oUeIU8",
  authDomain: "agralonline-apps.firebaseapp.com",
  projectId: "agralonline-apps",
  storageBucket: "agralonline-apps.firebasestorage.app",
  messagingSenderId: "742972120760",
  appId: "1:742972120760:web:cc1382551d18bd5576de4d"
};

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

// Enable offline cache so a bad connection doesn't block check-ins
db.enablePersistence({ synchronizeTabs: true }).catch(() => {});
