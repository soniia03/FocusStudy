import { Component, inject, input, signal } from '@angular/core';

import type { Examen } from '../../common/models/focusstudy.model';
import { DataService } from '../../services/data.service';

const PLANTILLAS: Record<string, string[]> = {
  General: ['Leer el tema', 'Hacer un resumen', 'Hacer ejercicios', 'Simulacro de examen'],
  'Tipo test': ['Leer el tema', 'Subrayar lo importante', 'Hacer tests de práctica', 'Repasar los fallos'],
  Problemas: ['Repasar la teoría', 'Apuntar las fórmulas', 'Hacer problemas resueltos', 'Hacer problemas sin mirar'],
  Oral: ['Preparar el esquema', 'Ensayar en voz alta', 'Cronometrar la exposición', 'Preparar posibles preguntas'],
};

/** Añade de golpe las tareas típicas al checklist de un examen. */
@Component({
  selector: 'app-plantillas-checklist',
  standalone: true,
  template: `
    <div class="plantillas">
      <small>Añadir plantilla de tareas:</small>
      @for (n of nombres; track n) {
        <button type="button" [disabled]="guardando()" (click)="anadir(n)">{{ n }}</button>
      }
      @if (mensaje()) {
        <small class="mensaje">{{ mensaje() }}</small>
      }
    </div>
  `,
  styles: [
    `
      .plantillas {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        margin: 14px 0;
        color: var(--fs-texto, #0f1b3d);
      }
      button {
        border: 1px solid var(--fs-borde, #cbd5e1);
        background: var(--fs-tarjeta, #fff);
        color: inherit;
        border-radius: 999px;
        padding: 6px 12px;
      }
      .mensaje {
        width: 100%;
      }
    `,
  ],
})
export class PlantillasChecklistComponent {
  examen = input.required<Examen>();
  private data = inject(DataService);

  readonly nombres = Object.keys(PLANTILLAS);
  guardando = signal(false);
  mensaje = signal('');

  async anadir(nombre: string): Promise<void> {
    const e = this.examen();
    const ya = new Set(e.tareas.map((t) => t.texto.toLowerCase()));
    const nuevas = PLANTILLAS[nombre]
      .filter((texto) => !ya.has(texto.toLowerCase()))
      .map((texto) => ({ id: crypto.randomUUID(), texto, hecha: false }));
    if (!nuevas.length) {
      this.mensaje.set('Esas tareas ya están en tu checklist.');
      return;
    }
    this.guardando.set(true);
    this.mensaje.set('');
    try {
      await this.data.actualizarExamen(e.id, { tareas: [...e.tareas, ...nuevas] });
    } catch (err) {
      console.error(err);
      this.mensaje.set('No se pudieron añadir las tareas.');
    } finally {
      this.guardando.set(false);
    }
  }
}
