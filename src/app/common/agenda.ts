import { MESES, fechaISO } from './utils';

const DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];

/** Minúsculas y sin tildes, pero con la misma longitud (para poder recortar el texto original). */
const sinTildes = (s: string): string =>
  s
    .toLowerCase()
    .replace(/[áàä]/g, 'a')
    .replace(/[éèë]/g, 'e')
    .replace(/[íìï]/g, 'i')
    .replace(/[óòö]/g, 'o')
    .replace(/[úùü]/g, 'u');

/**
 * Entiende frases como "el viernes repasar el tema 3".
 * Reconoce: hoy, mañana, pasado mañana, días de la semana, "el 23" y "8 de enero".
 * Si no dice ningún día, pone hoy.
 */
export function entenderAgenda(entrada: string, base: Date): { texto: string; fecha: string; detectada: boolean } {
  const hoyD = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  const n = sinTildes(entrada);
  const dia = (d: Date, mas: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + mas);
  let fecha: Date | null = null;
  let m: RegExpExecArray | null;
  let trozo: [number, number] | null = null;

  const marca = (r: RegExpExecArray) => {
    trozo = [r.index, r.index + r[0].length];
  };

  if ((m = new RegExp(`\\b(\\d{1,2})\\s+de\\s+(${MESES.join('|')})(?:\\s+(?:de\\s+)?(\\d{4}))?\\b`).exec(n))) {
    const d = Number(m[1]);
    const mes = MESES.indexOf(m[2]);
    const anio = m[3] ? Number(m[3]) : hoyD.getFullYear();
    let f = new Date(anio, mes, d);
    if (f.getMonth() === mes) {
      if (!m[3] && f < hoyD) f = new Date(anio + 1, mes, d);
      fecha = f;
      marca(m);
    }
  } else if ((m = /\bpasado\s+ma[ñn]ana\b/.exec(n))) {
    fecha = dia(hoyD, 2);
    marca(m);
  } else if ((m = /(?<!la\s)(?<!esta\s)\bma[ñn]ana\b/.exec(n))) {
    fecha = dia(hoyD, 1);
    marca(m);
  } else if ((m = /\bhoy\b/.exec(n))) {
    fecha = hoyD;
    marca(m);
  } else if (
    (m = /\b(?:(?:el|este)\s+)?(?:(proximo)\s+)?(lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b/.exec(n))
  ) {
    const objetivo = DIAS.indexOf(m[2]);
    let diff = (objetivo - hoyD.getDay() + 7) % 7;
    if (diff === 0 && m[1]) diff = 7;
    fecha = dia(hoyD, diff);
    marca(m);
  } else if ((m = /\bel\s+(\d{1,2})\b(?!\s*(?:de\b|:|h\b|horas))/.exec(n))) {
    const d = Number(m[1]);
    if (d >= 1 && d <= 31) {
      for (let k = 0; k < 13 && !fecha; k++) {
        const f = new Date(hoyD.getFullYear(), hoyD.getMonth() + k, d);
        if (f.getDate() === d && f >= hoyD) fecha = f;
      }
      if (fecha) marca(m);
    }
  }

  if (!fecha || !trozo) return { texto: entrada.trim(), fecha: fechaISO(hoyD), detectada: false };
  const [a, b] = trozo as [number, number];
  let texto = (entrada.slice(0, a) + ' ' + entrada.slice(b)).replace(/\s+/g, ' ').trim();
  texto = texto
    .replace(/^(?:para|de|que)\s+/i, '')
    .replace(/^[,;:.\-\s]+|[,;:\-\s]+$/g, '')
    .trim();
  return { texto: texto || entrada.trim(), fecha: fechaISO(fecha), detectada: true };
}
