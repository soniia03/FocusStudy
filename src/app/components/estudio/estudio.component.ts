import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Examen, Ficha } from '../../common/models/focusstudy.model';
import { DataService } from '../../services/data.service';

@Component({
  selector: 'app-estudio',
  standalone: true,
  imports: [RouterLink],
  template: `
    @if (examen().guia?.length || modo() === 'pomodoro') {
      <section class="seccion">
        <h3>Cómo sacar este examen</h3>
        @for (t of examen().guia ?? []; track $index) {
          <details>
            <summary>{{ t.titulo }} ({{ t.pomodoros }} pomodoros)</summary>
            <p style="white-space: pre-line">{{ t.explicacion }}</p>
            @if (modo() === 'ficha') {
              <a routerLink="/pomodoro" [queryParams]="{ examen: examen().id, tarea: t.titulo }"
                >Estudiar con Pomodoro</a
              >
            }
          </details>
        }
        @if (!examen().guia?.length) {
          <p class="ayuda">
            Aún no hay guía. Sube un documento en la ficha del examen y dale a «Estudiar con Pomodoro».
          </p>
        }
      </section>
    }

    @if (modo() === 'pomodoro' && ficha(); as f) {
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
  /** 'ficha': solo la guía con enlaces al Pomodoro. 'pomodoro': guía y fichas para estudiar. */
  modo = input<'ficha' | 'pomodoro'>('ficha');
  private data = inject(DataService);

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
}
