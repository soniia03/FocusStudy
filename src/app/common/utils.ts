import { Horario } from './models/focusstudy.model';

export function hoy(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export function parseFecha(f: string): Date | null {
  if (!f) return null;
  const [y, m, d] = f.split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

export function diasHasta(f: string): number | null {
  const d = parseFecha(f);
  if (!d) return null;
  return Math.round((d.getTime() - hoy().getTime()) / 86400000);
}

export function textoDias(n: number | null): string {
  if (n === null) return 'Sin fecha';
  if (n === 0) return '¡Es hoy!';
  if (n === 1) return 'Mañana';
  if (n > 1) return `Faltan ${n} días`;
  if (n === -1) return 'Fue ayer';
  return `Hace ${-n} días`;
}

export function formatoFecha(f: string): string {
  const d = parseFecha(f);
  if (!d) return 'Sin fecha';
  return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function fmtNota(n: number | null | undefined): string {
  if (n === null || n === undefined) return '–';
  return String(Math.round(n * 10) / 10).replace('.', ',');
}

export function mensajeNota(n: number): string {
  if (n < 2) return 'Todavía estás a tiempo: un buen plan de repaso lo cambia todo.';
  if (n < 3.5) return 'Cada tarea del checklist te acerca al aprobado. ¡Tú puedes!';
  if (n < 5) return 'Estás muy cerca del aprobado, ¡un último empujón!';
  if (n < 7) return '¡Aprobado a la vista! Sigue repasando con constancia.';
  if (n < 9) return '¡Gran objetivo! Tu esfuerzo se va a notar.';
  return '¡Vas a por la excelencia! Confía en tu preparación.';
}

/** Recorta al centro y reduce la imagen para guardarla como avatar (data URL pequeña). */
export function redimensionarImagen(file: File, lado = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const s = Math.min(img.width, img.height);
      const sx = (img.width - s) / 2;
      const sy = (img.height - s) / 2;
      const canvas = document.createElement('canvas');
      canvas.width = lado;
      canvas.height = lado;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('Canvas no disponible'));
        return;
      }
      ctx.drawImage(img, sx, sy, s, s, 0, 0, lado, lado);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('No se pudo leer la imagen'));
    };
    img.src = url;
  });
}

// ---------- Horario ----------
export interface Fila {
  tipo: 'clase' | 'recreo';
  ini: string;
  fin: string;
}

const aMin = (h: string): number => {
  const [a, b] = h.split(':').map(Number);
  return (a || 0) * 60 + (b || 0);
};
const aHora = (m: number): string =>
  `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

export function generarFilas(h: Horario): Fila[] {
  const filas: Fila[] = [];
  let t = aMin(h.inicio);
  const fin = aMin(h.fin);
  const dur = Math.max(10, Number(h.duracion) || 55);
  const ri = h.recreo ? aMin(h.recreoInicio) : -1;
  const rf = h.recreo ? aMin(h.recreoFin) : -1;
  let guarda = 0;
  while (t < fin && guarda++ < 60) {
    if (ri >= 0 && rf > ri && t >= ri && t < rf) {
      filas.push({ tipo: 'recreo', ini: aHora(t), fin: aHora(rf) });
      t = rf;
      continue;
    }
    let fi = t + dur;
    if (ri >= 0 && rf > ri && t < ri && fi > ri) fi = ri;
    if (fi > fin) fi = fin;
    filas.push({ tipo: 'clase', ini: aHora(t), fin: aHora(fi) });
    t = fi;
  }
  return filas;
}

/** Fecha local en formato yyyy-mm-dd. */
export function fechaISO(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
