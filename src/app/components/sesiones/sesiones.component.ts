import { Component, computed, inject, input } from '@angular/core';

import type { Examen, Sesion } from '../../common/models/focusstudy.model';
import { fechaISO, formatoFecha } from '../../common/utils';
import { DataService } from '../../services/data.service';

/**
 * Sesiones de estudio.
 *  - Sin examenId: las de HOY (campana y notificaciones).
 *  - Con examenId: todas las que quedan de ese examen (ficha).
 */
@Component({
  selector: 'app-sesiones',
  standalone: true,
  template: `
    @if (lista().length) {
      <div class="caja">
        <h4>{{ examenId() ? 'Mis días de estudio' : 'Hoy toca estudiar' }}</h4>
        @for (x of lista(); track x.examen.id + x.sesion.fecha) {
          <div class="sesion" [class.cancelada]="x.sesion.estado === 'cancelada'">
            <strong>{{
              examenId()
                ? fecha(x.sesion.fecha)
                : data.nombreAsignatura(x.examen.asignaturaId) + ' · ' + x.examen.nombre
            }}</strong>
            <label>
              Hora
              <input type="time" [value]="x.sesion.hora" (change)="cambiarHora(x.examen, x.sesion, $event)" />
              @if (x.examen.minutosDia) {
                <span>{{ x.examen.minutosDia }} min</span>
              }
            </label>
            <div class="botones">
              <button
                type="button"
                class="si"
                [class.activo]="x.sesion.estado === 'aceptada'"
                (click)="cambiar(x.examen, x.sesion, { estado: 'aceptada' })"
              >
                {{ x.sesion.estado === 'aceptada' ? 'Aceptado ✓' : 'Aceptar' }}
              </button>
              <button type="button" class="no" (click)="cambiar(x.examen, x.sesion, { estado: 'cancelada' })">
                {{ x.sesion.estado === 'cancelada' ? 'Cancelado' : 'No puedo' }}
              </button>
            </div>
          </div>
        }
      </div>
    }
  `,
  styles: [
    `
      .caja {
        background: var(--fs-tarjeta);
        color: var(--fs-texto);
        border: 1px solid var(--fs-borde);
        border-radius: 14px;
        padding: 12px;
        margin-bottom: 12px;
      }
      h4 {
        margin: 0 0 8px;
        font-weight: 700;
      }
      .sesion {
        padding: 10px 0;
        border-top: 1px solid var(--fs-borde);
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .cancelada strong {
        text-decoration: line-through;
        opacity: 0.6;
      }
      label {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      input {
        padding: 6px 8px;
        border: 1px solid var(--fs-borde-fuerte);
        border-radius: 10px;
        background: var(--fs-tarjeta);
        color: var(--fs-texto);
      }
      .botones {
        display: flex;
        gap: 8px;
      }
      button {
        flex: 1;
        padding: 8px;
        border-radius: 10px;
        font-weight: 600;
      }
      .si {
        background: var(--fs-ok-suave);
        color: var(--fs-verde);
      }
      .si.activo {
        background: var(--fs-verde);
        color: var(--fs-sobre-color);
      }
      .no {
        background: var(--fs-borde);
        color: var(--fs-texto-suave);
      }
    `,
  ],
})
export class SesionesComponent {
  protected data = inject(DataService);
  examenId = input<string>('');
  fecha = formatoFecha;

  lista = computed(() => {
    const id = this.examenId();
    const hoy = fechaISO();
    return this.data
      .examenes()
      .filter((e) => e.estado === 'En preparación' && (!id || e.id === id))
      .flatMap((examen) =>
        (examen.sesiones ?? [])
          .filter((s) => (id ? s.fecha >= hoy : s.fecha === hoy))
          .map((sesion) => ({ examen, sesion })),
      )
      .sort((a, b) => (a.sesion.fecha + a.sesion.hora).localeCompare(b.sesion.fecha + b.sesion.hora));
  });

  cambiarHora(e: Examen, s: Sesion, ev: Event): void {
    const hora = (ev.target as HTMLInputElement).value;
    if (hora) this.cambiar(e, s, { hora });
  }

  async cambiar(e: Examen, s: Sesion, cambios: Partial<Sesion>): Promise<void> {
    const sesiones = (e.sesiones ?? []).map((x) => (x.fecha === s.fecha ? { ...x, ...cambios } : x));
    try {
      await this.data.actualizarExamen(e.id, { sesiones });
    } catch (err) {
      console.error(err);
    }
  }
}
