import { Injectable, signal } from '@angular/core';

/** auto = cambia solo según la hora · claro = siempre claro · descanso = siempre en modo descanso. */
export type Apariencia = 'auto' | 'claro' | 'descanso';

/** Entre estas horas (inclusive la primera, sin incluir la segunda) se activa el modo descanso. */
export const DESCANSO_DESDE = 21;
export const DESCANSO_HASTA = 7;

const CLAVE = 'fs-apariencia';

@Injectable({ providedIn: 'root' })
export class TemaService {
  /** Lo que ha elegido la persona. */
  readonly preferencia = signal<Apariencia>(this.leer());
  /** Si ahora mismo se está viendo el modo descanso. */
  readonly oscuro = signal(false);

  constructor() {
    this.aplicar();
    // Comprueba la hora cada minuto y al volver a la app, para cambiar sin recargar.
    setInterval(() => this.aplicar(), 60_000);
    document.addEventListener('visibilitychange', () => this.aplicar());
  }

  elegir(p: Apariencia): void {
    this.preferencia.set(p);
    try {
      localStorage.setItem(CLAVE, p);
    } catch {
      /* nada */
    }
    this.aplicar();
  }

  private esDeNoche(): boolean {
    const h = new Date().getHours();
    return h >= DESCANSO_DESDE || h < DESCANSO_HASTA;
  }

  private aplicar() {
    const p = this.preferencia();
    const oscuro = p === 'descanso' || (p === 'auto' && this.esDeNoche());
    this.oscuro.set(oscuro);
    const html = document.documentElement;
    html.classList.toggle('tema-oscuro', oscuro);
    html.classList.toggle('ion-palette-dark', oscuro);
  }

  private leer(): Apariencia {
    try {
      const v = localStorage.getItem(CLAVE);
      return v === 'claro' || v === 'descanso' ? v : 'auto';
    } catch {
      return 'auto';
    }
  }
}
