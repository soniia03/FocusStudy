import { RegistroEstudio } from './models/focusstudy.model';
import { fechaISO, parseFecha } from './utils';

function sumarDias(fecha: string, n: number): string {
  const d = parseFecha(fecha)!;
  d.setDate(d.getDate() + n);
  return fechaISO(d);
}

/** Lunes de la semana de esa fecha. */
export function lunesDe(fecha: string): string {
  return sumarDias(fecha, -((parseFecha(fecha)!.getDay() + 6) % 7));
}

/**
 * Días seguidos estudiando. Hoy todavía no rompe la racha (queda el resto del día),
 * y los días marcados como «no puedo» en el plan de estudio tampoco.
 */
export function calcularRacha(
  registros: Pick<RegistroEstudio, 'fecha'>[],
  diasNo: string[] = [],
  hoy: string = fechaISO(),
): { actual: number; mejor: number; hoyHecho: boolean } {
  const estudiados = new Set(registros.map((r) => r.fecha).filter((f) => f <= hoy));
  const libres = new Set(diasNo);
  const primero = [...estudiados].sort()[0];
  let actual = 0;
  let mejor = 0;
  for (let f = primero; f && f <= hoy; f = sumarDias(f, 1)) {
    if (estudiados.has(f)) mejor = Math.max(mejor, ++actual);
    else if (!libres.has(f) && f !== hoy) actual = 0;
  }
  return { actual, mejor, hoyHecho: estudiados.has(hoy) };
}

/** Minutos por asignatura en la semana que empieza en `lunes`, de más a menos. */
export function minutosPorAsignatura(registros: RegistroEstudio[], lunes: string) {
  const fin = sumarDias(lunes, 6);
  const total = new Map<string, number>();
  for (const r of registros) {
    if (r.fecha < lunes || r.fecha > fin) continue;
    total.set(r.asignaturaId, (total.get(r.asignaturaId) ?? 0) + r.minutos);
  }
  return [...total].map(([asignaturaId, minutos]) => ({ asignaturaId, minutos })).sort((a, b) => b.minutos - a.minutos);
}

/** Total de las últimas `n` semanas (la actual la última). */
export function minutosPorSemana(registros: RegistroEstudio[], n: number, hoy: string = fechaISO()) {
  return Array.from({ length: n }, (_, i) => {
    const lunes = sumarDias(lunesDe(hoy), -7 * (n - 1 - i));
    const minutos = minutosPorAsignatura(registros, lunes).reduce((t, x) => t + x.minutos, 0);
    return { lunes, minutos };
  });
}

export function textoHoras(min: number): string {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`;
}
