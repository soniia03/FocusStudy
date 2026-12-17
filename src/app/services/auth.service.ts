import { Injectable, signal } from '@angular/core';
import {
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { Unsubscribe, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import { Perfil } from '../common/models/focusstudy.model';

@Injectable({ providedIn: 'root' })
export class AuthService {
  /** Usuario de Firebase Auth (null si no hay sesión). */
  readonly usuario = signal<User | null>(null);
  /** Documento users/{uid}: nombre, email y foto. Se actualiza en tiempo real. */
  readonly perfil = signal<Perfil | null>(null);
  /** Se resuelve cuando Firebase ya sabe si hay sesión o no (lo usan los guards). */
  readonly listo: Promise<void>;

  private unsubPerfil?: Unsubscribe;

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
            nombre: user.displayName ?? user.email?.split('@')[0] ?? 'Usuario',
            email: user.email ?? '',
            foto: '',
          });
          this.unsubPerfil = onSnapshot(
            doc(db, 'users', user.uid),
            (s) => {
              const d = s.data();
              this.perfil.set({
                uid: user.uid,
                nombre: d?.['nombre'] || user.displayName || user.email?.split('@')[0] || 'Usuario',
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
  }

  async entrar(email: string, password: string): Promise<void> {
    await signInWithEmailAndPassword(auth, email.trim(), password);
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
        return 'Correo o contraseña incorrectos.';
      case 'auth/email-already-in-use':
        return 'Ese correo ya está registrado.';
      case 'auth/weak-password':
        return 'La contraseña debe tener al menos 6 caracteres.';
      case 'auth/too-many-requests':
        return 'Demasiados intentos. Espera un momento.';
      case 'auth/network-request-failed':
        return 'Sin conexión con Firebase.';
      case 'auth/operation-not-allowed':
        return 'Activa "Correo/contraseña" en Firebase > Authentication.';
      default:
        return 'Ha ocurrido un error. Inténtalo de nuevo.';
    }
  }
}
