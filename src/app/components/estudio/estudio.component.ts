import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Examen, Ficha, Tema } from '../../common/models/focusstudy.model';
import { DataService } from '../../services/data.service';
import { IaService } from '../../services/ia.service';

@Component({
  selector: 'app-estudio',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="seccion">
      <h3>Cómo sacar este examen</h3>
      @for (t of examen().guia ?? []; track $index) {
        <details>
          <summary>{{ t.titulo }} ({{ t.pomodoros }} pomodoros)</summary>
          <p style="white-space: pre-line">{{ t.explicacion }}</p>
          <a routerLink="/pomodoro" [queryParams]="{ examen: examen().id, tarea: t.titulo }">Estudiar con Pomodoro</a>
        </details>
      }
      @if (examen().estado === 'En preparación') {
        <p class="ayuda">Sube el PDF del temario (máx. 14 MB) y se crean la guía y las fichas.</p>
        <label class="btn-subir">
          {{ cargando() ? 'Leyendo tu documento…' : examen().guia ? 'Rehacer con otro PDF' : 'Elegir PDF y preparar' }}
          <input type="file" accept="application/pdf" hidden [disabled]="cargando()" (change)="preparar($event)" />
        </label>
        @if (error()) {
          <p class="ayuda" role="alert">{{ error() }}</p>
        }
      }
    </section>

    @if (ficha(); as f) {
      <section class="seccion">
        <h3>Fichas: {{ pos() + 1 }} de {{ orden().length }}</h3>
        <p>
          <strong>{{ f.pregunta }}</strong>
        </p>
        @for (o of f.opciones; track $index) {
          <p>
            <button type="button" [disabled]="elegida() !== null" (click)="elegir($index)">
              {{ o }} {{ elegida() === null ? '' : $index === f.correcta ? '✓' : $index === elegida() ? '✗' : '' }}
            </button>
          </p>
        }
        @if (elegida() !== null) {
          <p>{{ f.respuesta }}</p>
          @if (!f.opciones.length) {
            <button type="button" (click)="marcar(false); siguiente()">La sabía</button>
            <button type="button" (click)="marcar(true); siguiente()">No la sabía</button>
          } @else {
            <button type="button" (click)="siguiente()">Siguiente</button>
          }
        } @else if (!f.opciones.length) {
          <button type="button" (click)="elegida.set(0)">Ver respuesta</button>
        }
      </section>
    }
  `,
})
export class EstudioComponent {
  examen = input.required<Examen>();
  private data = inject(DataService);
  private ia = inject(IaService);

  cargando = signal(false);
  error = signal('');
  orden = signal<number[]>([]);
  pos = signal(0);
  elegida = signal<number | null>(null);
  ficha = computed<Ficha | undefined>(() => this.examen().fichas?.[this.orden()[this.pos()]]);
  private clave = computed(() => `${this.examen().id}|${this.examen().fichas?.length ?? 0}`);

  constructor() {
    effect(() => {
      this.clave();
      untracked(() => this.nuevaRonda());
    });
  }

  /** Las fichas falladas salen primero. */
  private nuevaRonda() {
    const f = this.examen().fichas ?? [];
    this.orden.set(f.map((_, i) => i).sort((a, b) => Number(!!f[b].fallada) - Number(!!f[a].fallada)));
    this.pos.set(0);
    this.elegida.set(null);
  }

  elegir(i: number) {
    this.elegida.set(i);
    void this.marcar(i !== this.ficha()!.correcta);
  }

  async marcar(fallada: boolean) {
    const i = this.orden()[this.pos()];
    const fichas = this.examen().fichas!.map((f, k) => (k === i ? { ...f, fallada } : f));
    await this.data.actualizarExamen(this.examen().id, { fichas });
  }

  siguiente() {
    if (this.pos() + 1 >= this.orden().length) return this.nuevaRonda();
    this.pos.update((p) => p + 1);
    this.elegida.set(null);
  }

  async preparar(ev: Event) {
    const campo = ev.target as HTMLInputElement;
    const pdf = campo.files?.[0];
    campo.value = '';
    if (!pdf) return;
    if (!pdf.name.toLowerCase().endsWith('.pdf')) return this.error.set('El archivo tiene que ser un PDF.');
    if (pdf.size > 14 * 1024 * 1024) return this.error.set('El PDF pesa más de 14 MB. Divídelo y vuelve a probar.');
    const e = this.examen();
    this.error.set('');
    this.cargando.set(true);
    try {
      const test = (e.formato ?? 'Tipo test') === 'Tipo test';
      const r = await this.ia.desdePdf<{ temas: Tema[]; fichas: Ficha[] }>(
        pdf,
        `Eres un profesor particular. Usa solo el contenido del PDF y escribe en español.
Asignatura: ${this.data.nombreAsignatura(e.asignaturaId)}. Examen: ${e.nombre}, formato ${e.formato ?? 'Tipo test'}.
Al alumno: ${e.dificultad ?? 'Normal'} (si le cuesta, explica paso a paso y con ejemplos).
Devuelve JSON: {"temas":[{"titulo":"","explicacion":"cómo entenderlo y cómo preparar este formato","pomodoros":1}],
"fichas":[{"pregunta":"","opciones":[],"correcta":0,"respuesta":"explicación breve"}]}.
De 3 a 6 temas, de 1 a 4 pomodoros cada uno, y 10 fichas.
${test ? 'Cada ficha tiene 4 opciones y "correcta" es su índice.' : '"opciones" va vacío y las preguntas imitan el formato del examen.'}`,
      );
      if (!r.temas?.length || !r.fichas?.length) throw new Error('respuesta incompleta');
      const fichas = r.fichas.map((f) => ({ ...f, opciones: f.opciones ?? [] }));
      const nuevas = r.temas
        .map((t) => `Repasar: ${t.titulo}`)
        .filter((texto) => !e.tareas.some((x) => x.texto === texto))
        .map((texto) => ({ id: crypto.randomUUID(), texto, hecha: false }));
      await this.data.actualizarExamen(e.id, { guia: r.temas, fichas, tareas: [...e.tareas, ...nuevas] });
    } catch (err) {
      console.error(err);
      this.error.set('Error: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      this.cargando.set(false);
    }
  }
}
