import { Component, computed, input, signal } from '@angular/core';

import type { Examen } from '../../common/models/focusstudy.model';
import { fmtNota } from '../../common/utils';

/** "¿Qué nota necesito?" con el peso (%) de los exámenes de una asignatura. */
@Component({
  selector: 'app-calculadora-nota',
  standalone: true,
  template: `
    <div class="caja">
      <h3>¿Qué nota necesito?</h3>
      <label>
        Quiero sacar de media
        <input
          type="number"
          min="0"
          max="10"
          step="0.5"
          inputmode="decimal"
          [value]="objetivo()"
          (input)="cambiar($event)"
        />
      </label>
      <p class="resultado">{{ mensaje() }}</p>
      @if (suspendidos().length > 0) {
        <p class="aviso">No llegaste al mínimo en: {{ suspendidos().join(', ') }}. Puede que tengas que recuperarlo.</p>
      }
      <small>No cuenta los exámenes de Recuperación ni Extraordinaria.</small>
    </div>
  `,
  styles: [
    `
      .caja {
        border: 1px solid var(--fs-borde, #e2e8f0);
        background: var(--fs-tarjeta, #fff);
        color: var(--fs-texto, #0f1b3d);
        border-radius: 12px;
        padding: 14px;
        margin: 14px 0;
      }
      h3 {
        margin: 0 0 8px;
        font-size: 1rem;
      }
      input {
        width: 70px;
        margin-left: 8px;
        padding: 4px 8px;
      }
      .resultado {
        font-weight: 700;
      }
      .aviso {
        color: #b45309;
      }
    `,
  ],
})
export class CalculadoraNotaComponent {
  examenes = input.required<Examen[]>();
  objetivo = signal(5);

  private normales = computed(() =>
    this.examenes().filter((e) => e.evaluacion !== 'Recuperación' && e.evaluacion !== 'Extraordinaria'),
  );

  suspendidos = computed(() =>
    this.normales()
      .filter((e) => e.notaReal !== null && e.notaReal < e.notaMinima)
      .map((e) => e.nombre),
  );

  mensaje = computed(() => {
    const lista = this.normales();
    const pesoTotal = lista.reduce((s, e) => s + e.peso, 0);
    if (pesoTotal === 0) return 'Pon en tus exámenes cuánto cuentan (%) para poder calcularlo.';
    if (pesoTotal > 100) return `Los pesos suman ${pesoTotal} %. Revísalos: no pueden pasar de 100.`;

    const hechos = lista.filter((e) => e.notaReal !== null);
    const pesoHecho = hechos.reduce((s, e) => s + e.peso, 0);
    const puntos = hechos.reduce((s, e) => s + (e.notaReal as number) * e.peso, 0) / 100;
    const queda = 100 - pesoHecho;
    const falta = this.objetivo() - puntos;

    if (falta <= 0.0001) return `¡Ya tienes los puntos para un ${fmtNota(this.objetivo())}!`;
    if (queda <= 0) return `Ya no queda nada por puntuar. Te quedas en un ${fmtNota(puntos)}.`;

    // Se redondea hacia arriba para no quedarse corto.
    const necesaria = Math.ceil((falta / (queda / 100)) * 10 - 0.0001) / 10;
    if (necesaria > 10) return `Con el ${queda} % que queda ya no se llega a un ${fmtNota(this.objetivo())}.`;
    return `Necesitas un ${fmtNota(necesaria)} de media en el ${queda} % que queda.`;
  });

  cambiar(ev: Event): void {
    const n = Number((ev.target as HTMLInputElement).value);
    this.objetivo.set(Math.min(10, Math.max(0, n)));
  }
}
