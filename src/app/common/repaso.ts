import { Ficha } from './models/focusstudy.model';
import { fechaISO, parseFecha } from './utils';

/** Días que pasan entre repaso y repaso de una ficha fallada. */
export const INTERVALOS = [1, 3, 7, 14];

function dentroDe(dias: number, desde: string): string {
  const d = parseFecha(desde)!;
  d.setDate(d.getDate() + dias);
  return fechaISO(d);
}

/** ¿Está la ficha pendiente de repaso hoy? Las falladas antiguas (sin fecha) cuentan como pendientes. */
export function tocaRepasar(f: Ficha, hoy: string = fechaISO()): boolean {
  return f.repaso ? f.repaso.proxima <= hoy : !!f.fallada;
}

/** Está en el ciclo de repaso, toque hoy o más adelante. */
export function enRepaso(f: Ficha): boolean {
  return !!f.repaso || !!f.fallada;
}

/**
 * Devuelve la ficha actualizada tras contestarla.
 * Fallo: vuelve al principio (mañana). Acierto cuando tocaba: sube un paso y, tras el último, sale del repaso.
 * Acertarla antes de tiempo no adelanta el ciclo. (Firestore no admite undefined: las claves se borran.)
 */
export function responderFicha(f: Ficha, fallada: boolean, hoy: string = fechaISO()): Ficha {
  if (fallada) return { ...f, fallada: true, repaso: { nivel: 0, proxima: dentroDe(INTERVALOS[0], hoy) } };
  if (!enRepaso(f) || !tocaRepasar(f, hoy)) return { ...f };
  const nivel = (f.repaso?.nivel ?? 0) + 1;
  if (nivel >= INTERVALOS.length) {
    const limpia: Ficha = { ...f, fallada: false };
    delete limpia.repaso;
    return limpia;
  }
  return { ...f, fallada: true, repaso: { nivel, proxima: dentroDe(INTERVALOS[nivel], hoy) } };
}
