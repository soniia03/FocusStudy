import type { Examen, Ficha, Tema } from './models/focusstudy.model';

/** Lo que viaja al compartir: nunca notas, apuntes personales, documentos ni tus fallos. */
export interface FichaCompartida {
  de: string;
  creado: number;
  asignatura: { nombre: string; color: string };
  examen: {
    nombre: string;
    evaluacion: Examen['evaluacion'];
    fecha: string;
    formato: string;
    duracionMin: number | null;
    peso: number;
    notaMinima: number;
    tareas: string[];
    guia: Tema[];
    fichas: Ficha[];
  };
}

export function prepararCompartida(
  e: Examen,
  asignatura: { nombre: string; color: string },
  uid: string,
  ahora = Date.now(),
): FichaCompartida {
  return {
    de: uid,
    creado: ahora,
    asignatura: { nombre: asignatura.nombre, color: asignatura.color },
    examen: {
      nombre: e.nombre,
      evaluacion: e.evaluacion,
      fecha: e.fecha,
      formato: e.formato ?? 'Tipo test',
      duracionMin: e.duracionMin ?? null,
      peso: e.peso,
      notaMinima: e.notaMinima,
      tareas: e.tareas.map((t) => t.texto),
      guia: e.guia ?? [],
      fichas: (e.fichas ?? []).map(({ pregunta, opciones, correcta, respuesta }) => ({
        pregunta,
        opciones,
        correcta,
        respuesta,
      })),
    },
  };
}

/** Sin 0/O ni 1/I/L, para que el código se pueda dictar. */
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function crearCodigo(): string {
  return [...crypto.getRandomValues(new Uint8Array(8))].map((n) => LETRAS[n % LETRAS.length]).join('');
}

/** Acepta el código suelto o el enlace entero. */
export function leerCodigo(texto: string): string {
  const ultimo = texto.trim().split(/[?#]/)[0].replace(/\/+$/, '').split('/').pop() ?? '';
  return ultimo.toUpperCase().replace(/[^A-Z0-9]/g, '');
}
