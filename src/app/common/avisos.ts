import { DIAS_AVISO } from './ics';
import type { Examen } from './models/focusstudy.model';
import { parseFecha } from './utils';

export interface AvisoProgramado {
  id: number;
  title: string;
  body: string;
  at: Date;
  examenId: string;
}

/** Número estable a partir del examen y los días (las notificaciones usan ids numéricos de 32 bits). */
function idAviso(examenId: string, dias: number): number {
  let h = 0;
  for (const c of `${examenId}:${dias}`) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0;
  return Math.abs(h) || 1;
}

/** Notificaciones futuras, a las 9:00, de los exámenes en preparación. iOS admite como mucho 64. */
export function avisosDeExamenes(examenes: Examen[], ahora = new Date()): AvisoProgramado[] {
  const res: AvisoProgramado[] = [];
  for (const e of examenes) {
    if (e.estado !== 'En preparación') continue;
    for (const n of DIAS_AVISO) {
      const at = parseFecha(e.fecha);
      if (!at) continue;
      at.setDate(at.getDate() - n);
      at.setHours(9, 0, 0, 0);
      if (at <= ahora) continue;
      const cuando = n === 1 ? 'Mañana es' : `Faltan ${n} días para`;
      res.push({ id: idAviso(e.id, n), title: 'FocusStudy', body: `${cuando} ${e.nombre}`, at, examenId: e.id });
    }
  }
  return res.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, 60);
}
