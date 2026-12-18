import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { collection, doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { AuthService } from './auth.service';
import { db } from './firebase';

export interface Apunte {
  id: string;
  texto: string;
  fecha: string; // yyyy-mm-dd
  hecho: boolean;
}

const iso = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Recordatorios de la agenda (hoy y atrasados), compartidos por la campana y Notificaciones. */
@Injectable({ providedIn: 'root' })
export class AgendaAvisosService {
  private auth = inject(AuthService);

  apuntes = signal<Apunte[]>([]);
  error = signal('');
  hoy = signal(iso(new Date()));

  manana = computed(() => {
    const [y, m, d] = this.hoy().split('-').map(Number);
    return iso(new Date(y, m - 1, d + 1));
  });

  /** Sin hacer y con fecha de hoy o anterior. */
  visibles = computed(() =>
    this.apuntes()
      .filter((a) => !a.hecho && a.fecha && a.fecha <= this.hoy())
      .sort((a, b) => a.fecha.localeCompare(b.fecha)),
  );

  constructor() {
    effect((onCleanup) => {
      const u = this.auth.usuario();
      if (!u) {
        this.apuntes.set([]);
        return;
      }
      const off = onSnapshot(
        collection(db, 'users', u.uid, 'agenda'),
        (s) =>
          this.apuntes.set(
            s.docs.map((d) => ({
              id: d.id,
              texto: d.data()['texto'] ?? '',
              fecha: d.data()['fecha'] ?? '',
              hecho: !!d.data()['hecho'],
            })),
          ),
        (e) => console.error('recordatorios', e),
      );
      onCleanup(off);
    });
  }

  /** Por si la app lleva abierta desde ayer. */
  actualizarHoy() {
    this.hoy.set(iso(new Date()));
  }

  etiqueta(f: string): string {
    const [y, m, d] = f.split('-').map(Number);
    if (!y || !m || !d) return 'sin fecha';
    return new Date(y, m - 1, d).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
  }

  /** Marca la tarea como hecha: en el calendario se queda, pero tachada. */
  async hecha(a: Apunte) {
    await this.cambiar(a, { hecho: true });
  }

  /** "Recordar para otro día": cambia la fecha de la tarea (y así se mueve también en el calendario). */
  async mover(a: Apunte, fecha: string) {
    if (!fecha) return;
    await this.cambiar(a, { fecha });
  }

  private async cambiar(a: Apunte, cambios: Partial<Apunte>) {
    const u = this.auth.usuario();
    if (!u) return;
    this.error.set('');
    try {
      await updateDoc(doc(db, 'users', u.uid, 'agenda', a.id), { ...cambios });
    } catch (e) {
      console.error(e);
      this.error.set('No se pudo guardar el cambio.');
    }
  }
}
