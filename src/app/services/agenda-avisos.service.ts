import { Injectable, computed, inject, signal } from '@angular/core';

import type { Apunte } from '../common/models/focusstudy.model';
import { fechaISO, porFecha, sumarDias } from '../common/utils';

import { DataService } from './data.service';

/** Recordatorios de la agenda (hoy y atrasados), compartidos por la campana y Notificaciones. */
@Injectable({ providedIn: 'root' })
export class AgendaAvisosService {
  private data = inject(DataService);

  error = signal('');
  hoy = signal(fechaISO());
  manana = computed(() => sumarDias(this.hoy(), 1));

  /** Sin hacer y con fecha de hoy o anterior. */
  visibles = computed(() =>
    this.data
      .agenda()
      .filter((a) => !a.hecho && a.fecha && a.fecha <= this.hoy())
      .sort(porFecha),
  );

  /** Sin hacer y para más adelante. */
  proximos = computed(() =>
    this.data
      .agenda()
      .filter((a) => !a.hecho && a.fecha > this.hoy())
      .sort(porFecha),
  );

  /** Devuelve false si no se ha podido guardar. */
  async crear(texto: string, fecha: string): Promise<boolean> {
    this.error.set('');
    try {
      await this.data.crearApunte(texto, fecha);
      return true;
    } catch (e) {
      console.error(e);
      this.error.set('No se pudo guardar. Revisa tu conexión.');
      return false;
    }
  }

  async borrar(a: Apunte): Promise<void> {
    this.error.set('');
    try {
      await this.data.borrarApunte(a);
    } catch (e) {
      console.error(e);
      this.error.set('No se pudo borrar.');
    }
  }

  /** Por si la app lleva abierta desde ayer. */
  actualizarHoy(): void {
    this.hoy.set(fechaISO());
  }

  /** Marca la tarea como hecha: en el calendario se queda, pero tachada. */
  async hecha(a: Apunte): Promise<void> {
    await this.cambiar(a, { hecho: true });
  }

  /** "Recordar para otro día": cambia la fecha de la tarea (y así se mueve también en el calendario). */
  async mover(a: Apunte, fecha: string): Promise<void> {
    if (!fecha) return;
    await this.cambiar(a, { fecha });
  }

  private async cambiar(a: Apunte, cambios: Partial<Apunte>): Promise<void> {
    this.error.set('');
    try {
      await this.data.cambiarApunte(a, cambios);
    } catch (e) {
      console.error(e);
      this.error.set('No se pudo guardar el cambio.');
    }
  }
}
