import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { Examen, Ficha } from '../../common/models/focusstudy.model';
import { responderFicha } from '../../common/repaso';
import { DataService } from '../../services/data.service';

@Component({
  selector: 'app-estudio',
  standalone: true,
  imports: [RouterLink],
  styles: [
    `
      .opcion,
      .accion,
      .flecha {
        display: block;
        width: 100%;
        margin: 8px 0;
        padding: 12px 14px;
        border: 1px solid var(--fs-borde-fuerte);
        border-radius: 10px;
        background: var(--fs-tarjeta);
        color: var(--fs-texto);
        font-size: 15px;
        text-align: left;
        cursor: pointer;
      }
      .accion,
      .flecha {
        text-align: center;
        font-weight: 600;
      }
      .navegacion {
        display: flex;
        gap: 8px;
        margin-top: 8px;
      }
      .flecha:disabled {
        opacity: 0.4;
        cursor: default;
      }
      .opcion:disabled {
        cursor: default;
      }
      .bien {
        background: var(--fs-ok-suave);
        color: var(--fs-texto);
        border-color: var(--fs-verde);
      }
      .mal {
        background: var(--fs-mal-suave);
        color: var(--fs-texto);
        border-color: var(--fs-rojo);
      }
      .solucion {
        white-space: pre-line;
      }
    `,
  ],
  template: `
    @if (examen().guia?.length || modo() === 'pomodoro') {
      <section class="seccion">
        <h3>Cómo sacar este examen</h3>
        @for (t of examen().guia ?? []; track $index) {
          <details>
            <summary>{{ t.titulo }} ({{ t.pomodoros }} pomodoros)</summary>
            <p style="white-space: pre-line">{{ t.explicacion }}</p>
            @if (modo() === 'ficha' && examen().estado === 'En preparación') {
              <a routerLink="/pomodoro" [queryParams]="{ examen: examen().id, tarea: t.titulo }"
                >Estudiar con Pomodoro</a
              >
            }
          </details>
        }
        @if (!examen().guia?.length) {
          <p class="ayuda">Aún no hay guía. Sube un documento en la ficha del examen y dale a «Crear guía y fichas».</p>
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
          <button
            type="button"
            class="opcion"
            [class.bien]="elegida() !== null && $index === f.correcta"
            [class.mal]="elegida() === $index && $index !== f.correcta"
            [disabled]="elegida() !== null"
            (click)="elegir($index)"
          >
            {{ o }}
          </button>
        }
        @if (elegida() !== null) {
          <p class="solucion">{{ f.respuesta }}</p>
          @if (!f.opciones.length) {
            <button type="button" class="accion bien" (click)="marcar(false); siguiente()">La sabía</button>
            <button type="button" class="accion mal" (click)="marcar(true); siguiente()">No la sabía</button>
          }
        } @else if (!f.opciones.length) {
          <button type="button" class="accion" (click)="elegida.set(0)">Ver respuesta</button>
        }
        <div class="navegacion">
          <button type="button" class="flecha" [disabled]="pos() === 0" (click)="anterior()">← Anterior</button>
          <button type="button" class="flecha" (click)="siguiente()">Siguiente →</button>
        </div>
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
  private clave = computed(
    () =>
      `${this.examen().id}|${
        this.examen()
          .fichas?.map((f) => f.pregunta)
          .join('|') ?? ''
      }`,
  );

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

  elegir(i: number): void {
    this.elegida.set(i);
    void this.marcar(i !== this.ficha()!.correcta);
  }

  async marcar(fallada: boolean): Promise<void> {
    const i = this.orden()[this.pos()];
    const fichas = this.examen().fichas!.map((f, k) => (k === i ? responderFicha(f, fallada) : f));
    await this.data.actualizarExamen(this.examen().id, { fichas });
  }

  anterior(): void {
    if (this.pos() === 0) return;
    this.pos.update((p) => p - 1);
    this.elegida.set(null);
  }

  siguiente(): void {
    if (this.pos() + 1 >= this.orden().length) return this.nuevaRonda();
    this.pos.update((p) => p + 1);
    this.elegida.set(null);
  }
}
