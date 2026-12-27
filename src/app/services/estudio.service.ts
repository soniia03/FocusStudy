import { Injectable, inject } from '@angular/core';
import { doc, getDoc } from 'firebase/firestore';
import { getBytes, ref } from 'firebase/storage';
import { Documento, Examen, Ficha, Tema } from '../common/models/focusstudy.model';
import { diasHasta, intentosRestantes } from '../common/utils';
import { AuthService } from './auth.service';
import { DataService } from './data.service';
import { db, storage } from './firebase';
import { IaService } from './ia.service';

@Injectable({ providedIn: 'root' })
export class EstudioService {
  private data = inject(DataService);
  private ia = inject(IaService);
  private auth = inject(AuthService);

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

  private rangoFichas(dificultad: string): { min: number; max: number } {
    switch (dificultad) {
      case 'Me cuesta mucho':
        return { min: 15, max: 40 };
      case 'Me cuesta poco':
        return { min: 8, max: 20 };
      default:
        return { min: 10, max: 30 };
    }
  }

  private instruccionesFormato(formato: string): string {
    const f = formato.toLowerCase();
    if (f.includes('test'))
      return 'Todas las fichas son tipo test: "opciones" tiene exactamente 4 respuestas, "correcta" es el índice (0 a 3) de la buena y "respuesta" explica por qué.';
    if (f.includes('problema'))
      return 'Todas las fichas son problemas o ejercicios prácticos para resolver: "pregunta" es el enunciado con sus datos, "opciones" va vacío y "respuesta" es la solución paso a paso.';
    return '"opciones" va vacío, las preguntas imitan el formato del examen y "respuesta" es la solución modelo.';
  }

  /** Vuelve a leer un documento ya guardado para poder enviarlo a la IA. */
  private async leerDocumento(d: Documento): Promise<File> {
    const partes: BlobPart[] = [];
    if (d.local) {
      const uid = this.auth.usuario()?.uid;
      if (!uid) throw new Error('Sin sesión');
      const id = d.ruta.replace('archivos/', '');
      for (let i = 0; i < (d.trozos ?? 1); i++) {
        const s = await getDoc(doc(db, 'users', uid, 'archivos', `${id}_${i}`));
        const datos = s.data()?.['datos'] as string | undefined;
        if (!datos) throw new Error(`No he podido leer «${d.nombre}». Bórralo y súbelo otra vez.`);
        partes.push(Uint8Array.from(atob(datos), (c) => c.charCodeAt(0)));
      }
    } else {
      partes.push(await getBytes(ref(storage, d.ruta)));
    }
    return new File(partes, d.nombre, { type: d.tipo ?? this.tipoPorNombre(d.nombre) });
  }

  private tipoPorNombre(nombre: string): string {
    const ext = nombre.toLowerCase().split('.').pop() ?? '';
    if (ext === 'pdf') return 'application/pdf';
    if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
    if (['png', 'webp', 'heic'].includes(ext)) return `image/${ext}`;
    return 'application/octet-stream';
  }

  /**
   * Crea la guía, las fichas y el checklist con todos los documentos del examen.
   * Devuelve el título del primer tema para abrir el Pomodoro con él.
   */
  async preparar(e: Examen, reciente: File | null, dificultad: string): Promise<string> {
    if (intentosRestantes(e.intentosIA ?? 0, diasHasta(e.fecha)) <= 0)
      throw new Error(
        'Ya no te quedan intentos de IA para este examen. Usa «Ir a Pomodoro» con lo que tienes guardado.',
      );
    const archivos: File[] = reciente ? [reciente] : [];
    for (const d of e.documentos) {
      if (d.nombre !== reciente?.name) archivos.push(await this.leerDocumento(d));
    }
    if (!archivos.length) throw new Error('Sube al menos un documento.');
    if (archivos.reduce((total, a) => total + a.size, 0) > 14 * 1024 * 1024)
      throw new Error('Entre todos los documentos pesan más de 14 MB. Quita alguno y vuelve a probar.');

    const asignatura = this.data.nombreAsignatura(e.asignaturaId);
    const formato = e.formato ?? 'Tipo test';
    const { min, max } = this.rangoFichas(dificultad);
    const r = await this.ia.desdeArchivos<{ temas: Tema[]; fichas: Ficha[] }>(
      archivos,
      `Eres un profesor particular. Usa solo el contenido de los documentos y escribe en español.
Asignatura: ${asignatura}. Examen: ${e.nombre}, formato ${formato}.
Dificultad para el alumno: ${dificultad}. ${this.ayudaDificultad(dificultad)}
Adapta el vocabulario, los ejemplos y el tipo de ejercicios a la asignatura (${asignatura}).
Devuelve JSON: {"temas":[{"titulo":"","explicacion":"cómo entenderlo y cómo preparar este formato","pomodoros":1}],
"fichas":[{"pregunta":"","opciones":[],"correcta":0,"respuesta":""}]}.
De 3 a 6 temas, de 1 a 4 pomodoros cada uno.
Hay ${archivos.length} documento(s). Decide el número de fichas según todo su contenido: entre ${min} y ${max}.
Con poco contenido acércate a ${min}; con mucho, a ${max}. Cubre todos los documentos sin repetir preguntas.
${this.instruccionesFormato(formato)}`,
    );
    if (!r.temas?.length || !r.fichas?.length)
      throw new Error('La IA devolvió una respuesta incompleta. Inténtalo otra vez.');
    const fichas = r.fichas.map((f) => ({ ...f, opciones: f.opciones ?? [] }));
    const nuevas = r.temas
      .map((t) => `Repasar: ${t.titulo}`)
      .filter((texto) => !e.tareas.some((x) => x.texto === texto))
      .map((texto) => ({ id: crypto.randomUUID(), texto, hecha: false }));
    await this.data.actualizarExamen(e.id, {
      guia: r.temas,
      fichas,
      dificultad,
      tareas: [...e.tareas, ...nuevas],
      intentosIA: (e.intentosIA ?? 0) + 1,
    });
    return r.temas[0].titulo;
  }
}
