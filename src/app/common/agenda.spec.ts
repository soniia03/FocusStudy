import { entenderAgenda } from './agenda';

describe('entenderAgenda', () => {
  const lunes = new Date(2027, 0, 4);
  const casos: [string, string, string][] = [
    ['el viernes repasar el tema 3', 'repasar el tema 3', '2027-01-08'],
    ['mañana hacer ejercicios', 'hacer ejercicios', '2027-01-05'],
    ['pasado mañana leer', 'leer', '2027-01-06'],
    ['resumen el miércoles', 'resumen', '2027-01-06'],
    ['entregar trabajo el 2', 'entregar trabajo', '2027-02-02'],
    ['examen 8 de enero', 'examen', '2027-01-08'],
  ];
  for (const [frase, texto, fecha] of casos)
    it(frase, () => expect(entenderAgenda(frase, lunes)).toEqual({ texto, fecha, detectada: true }));

  it('sin día, lo pone hoy', () => {
    expect(entenderAgenda('repasar', lunes)).toEqual({ texto: 'repasar', fecha: '2027-01-04', detectada: false });
  });
});
