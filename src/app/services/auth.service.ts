import { Injectable, inject, signal } from '@angular/core';
import { AlertController } from '@ionic/angular/standalone';
import type { User } from 'firebase/auth';
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  browserPopupRedirectResolver,
  createUserWithEmailAndPassword,
  linkWithCredential,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import type { Unsubscribe } from 'firebase/firestore';
import { doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore';

import type { Perfil } from '../common/models/focusstudy.model';

import { auth, db } from './firebase';

/** Nombre de la cuenta o, si no tiene, el principio del correo. */
const nombreDe = (u: User): string => u.displayName || u.email?.split('@')[0] || 'Usuario';

@Injectable({ providedIn: 'root' })
export class AuthService {
  /** Usuario de Firebase Auth (null si no hay sesión). */
  readonly usuario = signal<User | null>(null);
  /** Documento users/{uid}: nombre, email y foto. Se actualiza en tiempo real. */
  readonly perfil = signal<Perfil | null>(null);
  /** Se resuelve cuando Firebase ya sabe si hay sesión o no (lo usan los guards). */
  readonly listo: Promise<void>;

  private unsubPerfil?: Unsubscribe;
  private alertas = inject(AlertController);

  constructor() {
    this.listo = new Promise<void>((resolve) => {
      onAuthStateChanged(auth, (user) => {
        this.usuario.set(user);
        this.unsubPerfil?.();
        this.unsubPerfil = undefined;
        if (user) {
          // Perfil provisional con los datos de Auth: así nunca sale "Usuario" ni "?"
          // aunque Firestore tarde o aún no esté configurado.
          this.perfil.set({
            uid: user.uid,
            nombre: nombreDe(user),
            email: user.email ?? '',
            foto: '',
          });
          this.unsubPerfil = onSnapshot(
            doc(db, 'users', user.uid),
            (s) => {
              const d = s.data();
              this.perfil.set({
                uid: user.uid,
                nombre: d?.['nombre'] || nombreDe(user),
                email: d?.['email'] ?? user.email ?? '',
                foto: d?.['foto'] ?? '',
              });
            },
            (e) => console.error('perfil', e),
          );
        } else {
          this.perfil.set(null);
        }
        resolve();
      });
    });
  }

  async registrar(nombre: string, email: string, password: string): Promise<void> {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    await updateProfile(cred.user, { displayName: nombre.trim() });
    await setDoc(doc(db, 'users', cred.user.uid), {
      nombre: nombre.trim(),
      email: email.trim().toLowerCase(),
      foto: '',
      creado: Date.now(),
    });
    // Al verificar el correo, Google se puede unir a esta cuenta sin quitar la contraseña.
    try {
      auth.languageCode = 'es';
      await sendEmailVerification(cred.user);
    } catch (e) {
      console.error('verificación', e);
    }
  }

  async entrar(email: string, password: string): Promise<void> {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }

  /** Entra (o se registra la primera vez) con la cuenta de Google. */
  async entrarConGoogle(): Promise<void> {
    const proveedor = new GoogleAuthProvider();
    // Siempre enseña la lista de cuentas para elegir (si no, entra con la última usada).
    proveedor.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, proveedor, browserPopupRedirectResolver);
    const ref = doc(db, 'users', cred.user.uid);
    // Primera vez: se crea el perfil igual que en el registro normal.
    if (!(await getDoc(ref)).exists()) {
      await setDoc(ref, {
        nombre: nombreDe(cred.user),
        email: (cred.user.email ?? '').toLowerCase(),
        foto: '',
        creado: Date.now(),
      });
    }
    // Si esta cuenta todavía no tiene contraseña de FocusStudy, se ofrece crearla.
    if (!cred.user.providerData.some((p) => p.providerId === 'password')) {
      await this.pedirContrasena(cred.user);
    }
  }

  /** Añade una contraseña a la misma cuenta, para entrar también escribiendo el correo. */
  private async pedirContrasena(user: User): Promise<void> {
    const alerta = await this.alertas.create({
      header: 'Crea tu contraseña de FocusStudy',
      message: 'Así podrás entrar con Google o con tu correo. Mínimo 6 caracteres.',
      backdropDismiss: false,
      inputs: [{ name: 'clave', type: 'password', placeholder: 'Contraseña nueva' }],
      buttons: [
        { text: 'Ahora no', role: 'cancel' },
        {
          text: 'Guardar',
          handler: (datos: { clave: string }) => {
            if (datos.clave.length < 6) return false;
            void linkWithCredential(user, EmailAuthProvider.credential(user.email!, datos.clave)).catch((e) =>
              console.error('contraseña', e),
            );
            return true;
          },
        },
      ],
    });
    await alerta.present();
    await alerta.onDidDismiss();
  }

  async salir(): Promise<void> {
    await signOut(auth);
  }

  async recuperar(email: string): Promise<void> {
    await sendPasswordResetEmail(auth, email.trim());
  }

  /** Guarda (o borra con '') la foto de perfil. Todas las pantallas se actualizan solas. */
  async guardarFoto(dataUrl: string): Promise<void> {
    const u = this.usuario();
    if (!u) throw new Error('Sin sesión');
    const p = this.perfil();
    await setDoc(
      doc(db, 'users', u.uid),
      { foto: dataUrl, nombre: p?.nombre ?? u.displayName ?? '', email: p?.email ?? u.email ?? '' },
      { merge: true },
    );
  }

  /** Traduce los códigos de error de Firebase a mensajes en español. */
  mensajeError(e: unknown): string {
    const code = (e as { code?: string })?.code ?? '';
    switch (code) {
      case 'auth/invalid-email':
        return 'El correo no es válido.';
      case 'auth/missing-password':
        return 'Escribe la contraseña.';
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return 'Correo o contraseña incorrectos. Si te registraste con Google, usa "Continuar con Google".';
      case 'auth/email-already-in-use':
        return 'Ese correo ya está registrado. Inicia sesión o usa "Continuar con Google".';
      case 'auth/weak-password':
        return 'La contraseña debe tener al menos 6 caracteres.';
      case 'auth/too-many-requests':
        return 'Demasiados intentos. Espera un momento.';
      case 'auth/popup-closed-by-user':
      case 'auth/cancelled-popup-request':
        return '';
      case 'auth/popup-blocked':
        return 'El navegador ha bloqueado la ventana de Google. Permite las ventanas emergentes y vuelve a probar.';
      case 'auth/account-exists-with-different-credential':
        return 'Ese correo ya está registrado con contraseña. Entra con tu correo y contraseña.';
      case 'auth/unauthorized-domain':
        return 'Este dominio no está autorizado. Añádelo en Firebase > Authentication > Configuración > Dominios autorizados (por ejemplo localhost).';
      case 'auth/internal-error':
      case 'auth/configuration-not-found':
        return 'Google no está configurado en Firebase > Authentication > Método de acceso.';
      case 'permission-denied':
        return 'Has entrado con Google, pero Firestore ha rechazado guardar tu perfil. Revisa las reglas de Firestore.';
      case 'auth/network-request-failed':
        return 'Sin conexión con Firebase.';
      case 'auth/operation-not-allowed':
        return 'Activa este método de acceso en Firebase > Authentication.';
      default:
        console.error('Error de acceso:', e);
        return `Ha ocurrido un error${code ? ` (${code})` : ''}. Inténtalo de nuevo.`;
    }
  }
}
