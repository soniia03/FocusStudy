import { Capacitor } from '@capacitor/core';
import { getAI, getGenerativeModel, GoogleAIBackend, ThinkingLevel } from 'firebase/ai';
import { initializeApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import { browserSessionPersistence, indexedDBLocalPersistence, initializeAuth } from 'firebase/auth';
import {
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

import { environment } from '../../environments/environment';

export const firebaseApp = initializeApp(environment.firebaseConfig);
// En la app instalada (móvil o PWA) la sesión y los datos se guardan para poder consultarlos sin internet.
// En una pestaña normal se sigue pidiendo iniciar sesión y no se deja nada guardado (ordenadores compartidos).
const instalada = Capacitor.isNativePlatform() || !!window.matchMedia?.('(display-mode: standalone)').matches;
export const auth = initializeAuth(firebaseApp, {
  persistence: instalada ? indexedDBLocalPersistence : browserSessionPersistence,
});
export const db = initializeFirestore(firebaseApp, {
  localCache: instalada ? persistentLocalCache({ tabManager: persistentMultipleTabManager() }) : memoryLocalCache(),
});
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

const MODELO = 'gemini-3.8-flash'; // Si da error, cambia el nombre por el que indique Firebase AI Logic.

// Por defecto el SDK espera 3 minutos; lo subimos a 5 para documentos largos.
const peticion = { timeout: 5 * 60 * 1000 };

// Razonamiento corto: la IA contesta antes. Si el modelo se queja de "thinking", borra la línea thinkingConfig.
const razonar = { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } };

/** Para textos cortos (los mensajes de Foco). */
export const modeloIA = getGenerativeModel(ai, { model: MODELO, generationConfig: { ...razonar } }, peticion);

/** Para crear guía y fichas: la respuesta viene directamente como JSON. */
export const modeloEstudio = getGenerativeModel(
  ai,
  { model: MODELO, generationConfig: { responseMimeType: 'application/json', ...razonar } },
  peticion,
);
