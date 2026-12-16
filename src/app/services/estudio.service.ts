import { Injectable, inject } from '@angular/core';
import { Examen, Ficha, Tema } from '../common/models/focusstudy.model';
import { DataService } from './data.service';
import { IaService } from './ia.service';

@Injectable({ providedIn: 'root' })
export class EstudioService {
  private data = inject(DataService);
  private ia = inject(IaService);

  private ayudaDificultad(dificultad: string): string {
    switch (dificultad) {
      case 'Me cuesta mucho':
        return 'A este alumno la asignatura le cuesta mucho: empieza por lo básico, explica paso a paso con ejemplos sencillos, reparte la materia en más Pomodoros por tema y ordena las fichas de fáciles a difíciles.';
      case 'Me cuesta poco':
        return 'A este alumno la asignatura le cuesta poco: ve al grano, profundiza en lo que suele caer en examen, usa 1 o 2 Pomodoros por tema y haz fichas exigentes con trampas habituales.';
      default:
        return 'Nivel normal: explicación clara y equilibrada, con algún ejemplo, y fichas de dificultad variada.';
    }
  }

  /**
   * Crea la guía, las fichas y el checklist a partir de un PDF, una foto o un Word.
   * Devuelve el título del primer tema para abrir el Pomodoro con él.
   */
  async preparar(e: Examen, archivo: File, dificultad: string): Promise<string> {
    if (archivo.size > 14 * 1024 * 1024) throw new Error('El archivo pesa más de 14 MB. Divídelo y vuelve a probar.');
    const asignatura = this.data.nombreAsignatura(e.asignaturaId);
    const test = (e.formato ?? 'Tipo test') === 'Tipo test';
    const r = await this.ia.desdeArchivo<{ temas: Tema[]; fichas: Ficha[] }>(
      archivo,
      `Eres un profesor particular. Usa solo el contenido del documento y escribe en español.
Asignatura: ${asignatura}. Examen: ${e.nombre}, formato ${e.formato ?? 'Tipo test'}.
Dificultad para el alumno: ${dificultad}. ${this.ayudaDificultad(dificultad)}
Adapta el vocabulario, los ejemplos y el tipo de ejercicios a la asignatura (${asignatura}).
Devuelve JSON: {"temas":[{"titulo":"","explicacion":"cómo entenderlo y cómo preparar este formato","pomodoros":1}],
"fichas":[{"pregunta":"","opciones":[],"correcta":0,"respuesta":"explicación breve"}]}.
De 3 a 6 temas, de 1 a 4 pomodoros cada uno, y 10 fichas.
${test ? 'Cada ficha tiene 4 opciones y "correcta" es su índice.' : '"opciones" va vacío y las preguntas imitan el formato del examen.'}`,
    );
    if (!r.temas?.length || !r.fichas?.length)
      throw new Error('La IA devolvió una respuesta incompleta. Inténtalo otra vez.');
    const fichas = r.fichas.map((f) => ({ ...f, opciones: f.opciones ?? [] }));
    const nuevas = r.temas
      .map((t) => `Repasar: ${t.titulo}`)
      .filter((texto) => !e.tareas.some((x) => x.texto === texto))
      .map((texto) => ({ id: crypto.randomUUID(), texto, hecha: false }));
    await this.data.actualizarExamen(e.id, { guia: r.temas, fichas, dificultad, tareas: [...e.tareas, ...nuevas] });
    return r.temas[0].titulo;
  }
}
