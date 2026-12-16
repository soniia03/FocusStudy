import { initializeApp } from 'firebase/app';
import { browserSessionPersistence, initializeAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { environment } from '../../environments/environment';

export const firebaseApp = initializeApp(environment.firebaseConfig);
// Persistencia por sesión: al abrir la app en una pestaña nueva siempre pide iniciar sesión.
export const auth = initializeAuth(firebaseApp, { persistence: browserSessionPersistence });
export const db = getFirestore(firebaseApp);
export const storage = getStorage(firebaseApp);
