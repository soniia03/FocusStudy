import type { Examen } from './models/focusstudy.model';
import { fechaISO, parseFecha } from './utils';

/** Días antes del examen en los que se avisa (calendario y notificaciones del móvil). */
export const DIAS_AVISO = [7, 3, 1];

const escapar = (t: string) =>
  t
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/([,;])/g, '\\$1');

/** Las líneas de un .ics no pueden pasar de 75 bytes: las siguientes empiezan con un espacio. */
function plegar(linea: string): string {
  const bytes = new TextEncoder();
  let res = '';
  let largo = 0;
  for (const c of linea) {
    const n = bytes.encode(c).length;
    if (largo + n > 75) {
      res += '\r\n ';
      largo = 1;
    }
    res += c;
    largo += n;
  }
  return res;
}

const dia = (d: Date) => fechaISO(d).replace(/-/g, '');
const hora = (d: Date) =>
  `${dia(d)}T${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}00`;

/**
 * Calendario con los exámenes (todo el día, con avisos 7, 3 y 1 días antes a las 9:00)
 * y las sesiones de estudio futuras que no hayas cancelado.
 */
export function crearIcs(examenes: Examen[], asignatura: (id: string) => string, ahora = new Date()): string {
  const sello = `${ahora.toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`;
  const l = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//FocusStudy//ES', 'CALSCALE:GREGORIAN'];
  for (const e of examenes) {
    const inicio = parseFecha(e.fecha);
    if (!inicio) continue;
    const fin = new Date(inicio);
    fin.setDate(fin.getDate() + 1);
    const titulo = escapar(`Examen: ${e.nombre} (${asignatura(e.asignaturaId)})`);
    l.push('BEGIN:VEVENT', `UID:examen-${e.id}@focusstudy`, `DTSTAMP:${sello}`);
    l.push(`DTSTART;VALUE=DATE:${dia(inicio)}`, `DTEND;VALUE=DATE:${dia(fin)}`, `SUMMARY:${titulo}`);
    for (const n of DIAS_AVISO) {
      // Relativo a las 00:00 del día del examen: (n días - 9 h) antes.
      l.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${titulo}`, `TRIGGER:-P${n - 1}DT15H`, 'END:VALARM');
    }
    l.push('END:VEVENT');

    for (const s of e.sesiones ?? []) {
      const d = parseFecha(s.fecha);
      if (!d || s.estado === 'cancelada' || s.fecha < fechaISO(ahora)) continue;
      const [h, m] = s.hora.split(':').map(Number);
      d.setHours(h || 0, m || 0, 0, 0);
      const final = new Date(d.getTime() + (e.minutosDia || 60) * 60000);
      l.push('BEGIN:VEVENT', `UID:sesion-${e.id}-${s.fecha}@focusstudy`, `DTSTAMP:${sello}`);
      l.push(`DTSTART:${hora(d)}`, `DTEND:${hora(final)}`, `SUMMARY:${escapar(`Estudiar ${e.nombre}`)}`);
      l.push('END:VEVENT');
    }
  }
  l.push('END:VCALENDAR');
  return l.map(plegar).join('\r\n') + '\r\n';
}
