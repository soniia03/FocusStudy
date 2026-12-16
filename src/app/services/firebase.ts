import { initializeApp } from 'firebase/app';
import { browserSessionPersistence, initializeAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import { getAI, getGenerativeModel, GoogleAIBackend } from 'firebase/ai';
import { environment } from '../../environments/environment';

export const firebaseApp = initializeApp(environment.firebaseConfig);
// Persistencia por sesión: al abrir la app en una pestaña nueva siempre pide iniciar sesión.
export const auth = initializeAuth(firebaseApp, { persistence: browserSessionPersistence });
export const db = getFirestore(firebaseApp);
export const storage = getStorage(firebaseApp);

// App Check: obligatorio para usar la IA. Pon tu clave en environment.recaptchaKey.
if (environment.recaptchaKey) {
  if (!environment.production) Object.assign(self, { FIREBASE_APPCHECK_DEBUG_TOKEN: true });
  initializeAppCheck(firebaseApp, {
    provider: new ReCaptchaEnterpriseProvider(environment.recaptchaKey),
    isTokenAutoRefreshEnabled: true,
  });
}

// IA (Firebase AI Logic con Gemini). Va después de crear firebaseApp.
const ai = getAI(firebaseApp, { backend: new GoogleAIBackend() });
// Si este modelo da error, cambia el nombre por el que indique la documentación de Firebase AI Logic.
export const modeloIA = getGenerativeModel(ai, { model: 'gemini-3.8-flash' });
