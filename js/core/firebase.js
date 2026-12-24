// Satu pintu untuk seluruh Firebase SDK (CDN resmi Google, tanpa build step).
import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.15.0/firebase-app.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/12.15.0/firebase-auth.js';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc }
  from 'https://www.gstatic.com/firebasejs/12.15.0/firebase-firestore.js';
import { firebaseConfig } from '../config/firebase-config.js';

export * from 'https://www.gstatic.com/firebasejs/12.15.0/firebase-auth.js';
export * from 'https://www.gstatic.com/firebasejs/12.15.0/firebase-firestore.js';

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

export const ROOM = 'main';
export const roomRef = () => doc(db, 'rooms', ROOM);
export const col = (name) => collection(db, 'rooms', ROOM, name);
export const ref = (name, id) => doc(db, 'rooms', ROOM, name, id);
export const userRef = (uid) => doc(db, 'users', uid);
