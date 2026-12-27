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

const DIAS_SEMANA = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
const NOMBRES_MES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

/** Busca el día en un texto ("mañana", "el viernes", "el 23", "3/1", "8 de enero"). Null si no lo dice. */
export function detectarFecha(texto: string, desde: Date = new Date()): string | null {
  const t = texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const base = new Date(desde.getFullYear(), desde.getMonth(), desde.getDate());
  const sumar = (n: number) => fechaISO(new Date(base.getFullYear(), base.getMonth(), base.getDate() + n));
  // Fecha sin año: si ya ha pasado, es del año que viene
  const conMes = (dia: number, mes: number, anio?: number): string | null => {
    let d = new Date(anio ?? base.getFullYear(), mes, dia);
    if (anio === undefined && d < base) d = new Date(base.getFullYear() + 1, mes, dia);
    return d.getDate() === dia && d.getMonth() === mes ? fechaISO(d) : null;
  };

  const larga = t.match(new RegExp(`\\b(\\d{1,2}) de (${NOMBRES_MES.join('|')})(?: de (\\d{4}))?`));
  if (larga) return conMes(+larga[1], NOMBRES_MES.indexOf(larga[2]), larga[3] ? +larga[3] : undefined);

  const corta = t.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\b/);
  if (corta) return conMes(+corta[1], +corta[2] - 1, corta[3] ? +corta[3] : undefined);

  if (/\bpasado manana\b/.test(t)) return sumar(2);
  if (/\bmanana\b(?! por)/.test(t.replace(/\b(por|de) la manana\b/g, ''))) return sumar(1);
  if (/\bhoy\b/.test(t)) return sumar(0);

  const semana = DIAS_SEMANA.findIndex((d) => new RegExp(`\\b${d}\\b`).test(t));
  if (semana >= 0) return sumar((semana - base.getDay() + 7) % 7 || 7);

  // "el 23" o "día 23": este mes o, si ya pasó, el siguiente
  const suelto = t.match(/\b(?:el|dia) (\d{1,2})\b/);
  if (suelto) {
    const dia = +suelto[1];
    for (let i = 0; i < 3; i++) {
      const d = new Date(base.getFullYear(), base.getMonth() + i, dia);
      if (d.getDate() === dia && d >= base) return fechaISO(d);
    }
  }
  return null;
}
/**
 * Cuántas veces en total se puede usar la IA para crear el estudio de un examen.
 * Cuanto más cerca está el examen, menos intentos: ya toca repasar con lo que tienes.
 * Para cambiar los números, toca solo esta función.
 */
export function intentosPermitidos(dias: number | null): number {
  if (dias === null || dias >= 14) return 5;
  if (dias >= 7) return 4;
  if (dias >= 3) return 3;
  if (dias >= 1) return 2;
  return 1;
}

/** Intentos de IA que le quedan a un examen. */
export function intentosRestantes(usados: number, dias: number | null): number {
  return Math.max(0, intentosPermitidos(dias) - usados);
}
