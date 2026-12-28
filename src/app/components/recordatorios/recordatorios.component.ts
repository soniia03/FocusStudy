import { Component, inject, input } from '@angular/core';

import { etiquetaDia } from '../../common/utils';
import { AgendaAvisosService } from '../../services/agenda-avisos.service';

/** Recordatorios de la agenda: lo de hoy y lo que se te ha pasado. */
@Component({
  selector: 'app-recordatorios',
  standalone: true,
  imports: [],
  styles: [
    `
      .rec {
        background: var(--fs-tarjeta);
        border: 1px solid var(--fs-borde);
        border-radius: 16px;
        padding: 14px 16px;
        margin-bottom: 16px;
      }
      h3 {
        margin: 0 0 8px;
        font-size: 16px;
        color: var(--fs-texto);
      }
      ul {
        list-style: none;
        margin: 0;
        padding: 0;
      }
      li {
        padding: 10px 0;
        border-top: 1px solid var(--fs-borde);
        border-left: 4px solid var(--fs-primario);
        padding-left: 10px;
        margin-top: 8px;
      }
      li.atrasada {
        border-left-color: var(--fs-rojo);
      }
      .info strong {
        display: block;
        color: var(--fs-texto);
      }
      .info small {
        color: var(--fs-gris);
      }
      li.atrasada .info small {
        color: var(--fs-rojo);
      }
      .acciones {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
        margin-top: 8px;
      }
      button {
        padding: 8px 12px;
        border: 1px solid var(--fs-borde-fuerte);
        border-radius: 10px;
        background: var(--fs-tarjeta);
        color: var(--fs-texto);
        font-size: 14px;
        cursor: pointer;
      }
      button.ok {
        background: var(--fs-verde);
        border-color: var(--fs-verde);
        color: var(--fs-sobre-color);
        font-weight: 600;
      }
      .otro {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 14px;
        color: var(--fs-gris);
      }
      .otro input {
        background: var(--fs-tarjeta);
        color: var(--fs-texto);
        padding: 6px 8px;
        border: 1px solid var(--fs-borde-fuerte);
        border-radius: 10px;
        font-size: 14px;
      }
      .vacio {
        margin: 0;
        color: var(--fs-gris);
        font-size: 14px;
      }
      .error {
        color: var(--fs-rojo);
        font-size: 14px;
      }
    `,
  ],
  template: `
    @if (!ocultarVacio() || avisos.visibles().length > 0) {
      <section class="rec">
        <h3>📝 Recordatorios de tu agenda</h3>
        @if (avisos.visibles().length === 0) {
          <p class="vacio">Nada pendiente para hoy 🎉</p>
        }
        @if (avisos.error()) {
          <p class="error" role="alert">{{ avisos.error() }}</p>
        }
        <ul>
          @for (a of avisos.visibles(); track a.id) {
            <li [class.atrasada]="a.fecha < avisos.hoy()">
              <div class="info">
                <strong>{{ a.texto }}</strong>
                <small>{{ a.fecha === avisos.hoy() ? 'Para hoy' : 'Se te pasó · ' + etiqueta(a.fecha) }}</small>
              </div>
              <div class="acciones">
                <button type="button" class="ok" (click)="avisos.hecha(a)">✓ Hecha</button>
                <button type="button" (click)="avisos.mover(a, avisos.manana())">Recordar mañana</button>
                <label class="otro">
                  Otro día
                  <input type="date" [min]="avisos.hoy()" (change)="avisos.mover(a, $any($event.target).value)" />
                </label>
              </div>
            </li>
          }
        </ul>
      </section>
    }
  `,
})
export class RecordatoriosComponent {
  protected avisos = inject(AgendaAvisosService);
  protected etiqueta = etiquetaDia;
  /** En la campana no se enseña el recuadro si no hay nada pendiente. */
  ocultarVacio = input(false);

  constructor() {
    this.avisos.actualizarHoy();
  }
}
