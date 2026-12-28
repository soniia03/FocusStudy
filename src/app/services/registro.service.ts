import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { addDoc, collection, onSnapshot } from 'firebase/firestore';

import { calcularRacha } from '../common/estadisticas';
import type { RegistroEstudio } from '../common/models/focusstudy.model';
import { fechaISO } from '../common/utils';

import { AuthService } from './auth.service';
import { DataService } from './data.service';
import { db } from './firebase';

/** Ratos estudiados del usuario: estadísticas y racha. */
@Injectable({ providedIn: 'root' })
export class RegistroService {
  private auth = inject(AuthService);
  private data = inject(DataService);

  readonly registros = signal<RegistroEstudio[]>([]);
  readonly racha = computed(() => calcularRacha(this.registros(), this.data.plan().diasNo));

  constructor() {
    effect((onCleanup) => {
      const u = this.auth.usuario();
      if (!u) {
        this.registros.set([]);
        return;
      }
      onCleanup(
        onSnapshot(
          collection(db, 'users', u.uid, 'estudio'),
          (s) => this.registros.set(s.docs.map((d) => ({ ...d.data(), id: d.id }) as RegistroEstudio)),
          (e) => console.error('estudio', e),
        ),
      );
    });
  }

  /** No se espera al servidor: sin conexión se guarda en el móvil y se sube después. */
  apuntar(minutos: number, asignaturaId: string, examenId = ''): void {
    const u = this.auth.usuario();
    const m = Math.round(minutos);
    if (!u || m < 1) return;
    addDoc(collection(db, 'users', u.uid, 'estudio'), {
      fecha: fechaISO(),
      asignaturaId,
      examenId,
      minutos: m,
      creado: Date.now(),
    }).catch((e) => console.error('estudio', e));
  }
}
