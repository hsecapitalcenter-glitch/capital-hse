// الربط مع Firebase (الحسابات وقاعدة البيانات).
// ADMIN_EMAIL هو الإيميل الوحيد اللي يقدر يدخل لوحة التحكم.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult,
  onAuthStateChanged, signOut as fbSignOut, reauthenticateWithPopup
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {
  getFirestore, doc, getDoc, setDoc, updateDoc, addDoc, deleteDoc, collection, query, where,
  orderBy, limit, getDocs, serverTimestamp, runTransaction, writeBatch, getCountFromServer, Timestamp, Bytes
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

export const firebaseConfig = {
  apiKey: 'AIzaSyD_mgNvSkXCUoo7kR3m-cffSTrN9u5tGMg',
  authDomain: 'capital-center-hse.firebaseapp.com',
  projectId: 'capital-center-hse',
  storageBucket: 'capital-center-hse.firebasestorage.app',
  messagingSenderId: '427500451185',
  appId: '1:427500451185:web:6b25bc0e9dd4516572b2d0'
};
export const ADMIN_EMAIL = 'hsecapitalcenter@gmail.com';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const fs = {
  doc, getDoc, setDoc, updateDoc, addDoc, deleteDoc, collection, query, where, orderBy, limit,
  getDocs, serverTimestamp, runTransaction, writeBatch, getCountFromServer, Timestamp, Bytes
};

export async function signIn() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    return await signInWithPopup(auth, provider);
  } catch (e) {
    if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) {
      return signInWithRedirect(auth, provider);
    }
    throw e;
  }
}
// صلاحية رفع الملفات على جوجل درايف بتاع المركز (للوحة التحكم بس)
let driveTok = null, driveExp = 0;
export async function driveToken() {
  if (driveTok && Date.now() < driveExp) return driveTok;
  const p = new GoogleAuthProvider();
  p.addScope('https://www.googleapis.com/auth/drive.file');
  const r = await reauthenticateWithPopup(auth.currentUser, p);
  driveTok = GoogleAuthProvider.credentialFromResult(r).accessToken;
  driveExp = Date.now() + 50 * 60 * 1000;
  return driveTok;
}
export function signOut() { return fbSignOut(auth); }
// الإشعارات على الموبايل/اللاب (Web Push)
export const VAPID_KEY = 'BHLnrMWlIsIWU0tNoB9HbH7PDMEnReAekT7gzJxQrrwexR3Yqr8rVX4VnoVcD3wkHQT82EhafjFfJ1UHTshS53I';
export async function enablePush(uid, ask) {
  try {
    if (!('serviceWorker' in navigator) || !('Notification' in window) || !VAPID_KEY || VAPID_KEY.indexOf('__') === 0) return 'unsupported';
    const m = await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging.js');
    if (!(await m.isSupported())) return 'unsupported';
    let perm = Notification.permission;
    if (perm === 'default' && ask) perm = await Notification.requestPermission();
    if (perm !== 'granted') return perm;
    const reg = await navigator.serviceWorker.ready;
    const token = await m.getToken(m.getMessaging(app), { vapidKey: VAPID_KEY, serviceWorkerRegistration: reg });
    if (!token) return 'error';
    await setDoc(doc(db, 'pushTokens', token), { uid: uid || '', ua: navigator.userAgent.slice(0, 120), updatedAt: serverTimestamp() });
    try { localStorage.setItem('cc_push', '1'); } catch (e) {}
    return 'granted';
  } catch (e) { console.warn('push', e); return 'error'; }
}
export function isAdmin(u) { return !!u && u.email === ADMIN_EMAIL && u.emailVerified; }

getRedirectResult(auth).catch(() => {});

window.FB = { auth, db, fs, signIn, signOut, isAdmin, enablePush, ADMIN_EMAIL, apiKey: firebaseConfig.apiKey, user: null, ready: false };
onAuthStateChanged(auth, (u) => {
  window.FB.user = u;
  window.FB.ready = true;
  window.dispatchEvent(new CustomEvent('fb-auth', { detail: u }));
});
window.dispatchEvent(new Event('fb-ready'));
