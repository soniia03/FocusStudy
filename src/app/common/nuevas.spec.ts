import type { Examen, Ficha, RegistroEstudio } from '../common/models/focusstudy.model';

import { avisosDeExamenes } from './avisos';
import { leerCodigo, prepararCompartida } from './compartir';
import { calcularRacha, lunesDe, minutosPorAsignatura } from './estadisticas';
import { crearIcs } from './ics';
import { responderFicha, tocaRepasar } from './repaso';

const ficha: Ficha = { pregunta: 'p', opciones: [], correcta: 0, respuesta: 'r' };
const examen = {
  id: 'e1',
  asignaturaId: 'a1',
  nombre: 'Tema 1, repaso; final',
  evaluacion: '1ª Evaluación',
  fecha: '2027-01-20',
  estado: 'En preparación',
  tareas: [],
  documentos: [],
  notas: 'privado',
  notaReal: 7,
  fichas: [{ ...ficha, fallada: true, repaso: { nivel: 1, proxima: '2027-01-01' } }],
} as unknown as Examen;

describe('repaso de fallos', () => {
  it('programa 1, 3, 7 y 14 días y después la saca', () => {
    let f = responderFicha(ficha, true, '2027-01-01');
    expect(f.repaso).toEqual({ nivel: 0, proxima: '2027-01-02' });
    expect(tocaRepasar(f, '2027-01-01')).toBe(false);
    for (const [hoy, proxima] of [
      ['2027-01-02', '2027-01-05'],
      ['2027-01-05', '2027-01-12'],
      ['2027-01-12', '2027-01-26'],
    ]) {
      f = responderFicha(f, false, hoy);
      expect(f.repaso?.proxima).toBe(proxima);
    }
    f = responderFicha(f, false, '2027-01-26');
    expect(f.repaso).toBeUndefined();
    expect(f.fallada).toBe(false);
  });

  it('acertar antes de tiempo no adelanta, y las falladas antiguas tocan ya', () => {
    const f = responderFicha(ficha, true, '2027-01-01');
    expect(responderFicha(f, false, '2027-01-01')).toEqual(f);
    expect(tocaRepasar({ ...ficha, fallada: true }, '2027-01-01')).toBe(true);
  });
});

describe('estadísticas y racha', () => {
  const r = (fecha: string, minutos = 25, asignaturaId = 'a1') => ({ fecha, minutos, asignaturaId }) as RegistroEstudio;

  it('cuenta días seguidos, sin romperse hoy ni en días libres', () => {
    const l = [r('2027-01-01'), r('2027-01-02'), r('2027-01-04')];
    expect(calcularRacha(l, [], '2027-01-05')).toEqual({ actual: 1, mejor: 2, hoyHecho: false });
    expect(calcularRacha(l, ['2027-01-03'], '2027-01-05').actual).toBe(3);
    expect(calcularRacha(l, [], '2027-01-06').actual).toBe(0);
    expect(calcularRacha([], [], '2027-01-06').actual).toBe(0);
  });

  it('suma por asignatura dentro de la semana (lunes a domingo)', () => {
    expect(lunesDe('2027-01-10')).toBe('2027-01-04');
    const l = [r('2027-01-03'), r('2027-01-04'), r('2027-01-10', 50, 'a2')];
    expect(minutosPorAsignatura(l, '2027-01-04')).toEqual([
      { asignaturaId: 'a2', minutos: 50 },
      { asignaturaId: 'a1', minutos: 25 },
    ]);
  });
});

describe('calendario y avisos', () => {
  it('escapa texto, pone tres alarmas y no pasa de 75 bytes por línea', () => {
    const ics = crearIcs([examen], () => 'Matemáticas '.repeat(10), new Date(2027, 0, 1));
    expect(ics).toContain('DTSTART;VALUE=DATE:20270120');
    expect(ics.replace(/\r\n /g, '')).toContain('Tema 1\\, repaso\\; final');
    expect(ics.match(/BEGIN:VALARM/g)).toHaveLength(3);
    expect(ics).toContain('TRIGGER:-P6DT15H');
    for (const l of ics.split('\r\n')) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
  });

  it('programa solo avisos futuros de exámenes en preparación', () => {
    const avisos = avisosDeExamenes([examen], new Date(2027, 0, 15));
    expect(avisos.map((a) => a.at.getDate())).toEqual([17, 19]);
    expect(avisosDeExamenes([{ ...examen, estado: 'Finalizado' }], new Date(2027, 0, 1))).toEqual([]);
  });
});

describe('compartir', () => {
  it('no incluye notas ni fallos y entiende enlaces', () => {
    const c = prepararCompartida(examen, { nombre: 'Mates', color: '#000' }, 'yo');
    expect(JSON.stringify(c)).not.toMatch(/privado|fallada|repaso"|notaReal/);
    expect(leerCodigo('https://x.web.app/importar/abcd2345?x=1')).toBe('ABCD2345');
  });
});
