import { Component, inject, input } from '@angular/core';
import { AgendaAvisosService } from '../../services/agenda-avisos.service';

/** Recordatorios de la agenda: lo de hoy y lo que se te ha pasado. */
@Component({
  selector: 'app-recordatorios',
  standalone: true,
  imports: [],
  styles: [
    `
      .rec {
        background: #fff;
        border: 1px solid #e2e8f0;
        border-radius: 16px;
        padding: 14px 16px;
        margin-bottom: 16px;
      }
      h3 {
        margin: 0 0 8px;
        font-size: 16px;
        color: #111c3d;
      }
      ul {
        list-style: none;
        margin: 0;
        padding: 0;
      }
      li {
        padding: 10px 0;
        border-top: 1px solid #e2e8f0;
        border-left: 4px solid #2563eb;
        padding-left: 10px;
        margin-top: 8px;
      }
      li.atrasada {
        border-left-color: #dc2626;
      }
      .info strong {
        display: block;
        color: #111c3d;
      }
      .info small {
        color: #64748b;
      }
      li.atrasada .info small {
        color: #dc2626;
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
        border: 1px solid #cbd5e1;
        border-radius: 10px;
        background: #fff;
        color: #111c3d;
        font-size: 14px;
        cursor: pointer;
      }
      button.ok {
        background: #16a34a;
        border-color: #16a34a;
        color: #fff;
        font-weight: 600;
      }
      .otro {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 14px;
        color: #475569;
      }
      .otro input {
        padding: 6px 8px;
        border: 1px solid #cbd5e1;
        border-radius: 10px;
        font-size: 14px;
      }
      .vacio {
        margin: 0;
        color: #64748b;
        font-size: 14px;
      }
      .error {
        color: #dc2626;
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
                <small>{{ a.fecha === avisos.hoy() ? 'Para hoy' : 'Se te pasó · ' + avisos.etiqueta(a.fecha) }}</small>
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
  /** En la campana no se enseña el recuadro si no hay nada pendiente. */
  ocultarVacio = input(false);

  constructor() {
    this.avisos.actualizarHoy();
  }
}
