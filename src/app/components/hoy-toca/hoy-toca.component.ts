import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { diasHasta, textoDias } from '../../common/utils';
import { DataService } from '../../services/data.service';

/** Las tres tareas sin hacer de los exámenes más cercanos. */
@Component({
  selector: 'app-hoy-toca',
  standalone: true,
  imports: [RouterLink],
  template: `
    @if (tareas().length) {
      <h3 class="titulo-bloque">Hoy toca</h3>
      <div class="caja">
        @for (t of tareas(); track t.id) {
          <a [routerLink]="['/detalle-examen', t.examenId]">
            <strong>{{ t.texto }}</strong>
            <small>{{ t.examen }} · {{ t.cuando }}</small>
          </a>
        }
      </div>
    }
  `,
  styles: [
    `
      .caja {
        border: 1px solid var(--fs-borde, #e2e8f0);
        background: var(--fs-tarjeta, #fff);
        border-radius: 12px;
        overflow: hidden;
      }
      a {
        display: block;
        padding: 10px 14px;
        text-decoration: none;
        color: var(--fs-texto, #0f1b3d);
      }
      a + a {
        border-top: 1px solid var(--fs-borde, #e2e8f0);
      }
      small {
        display: block;
        opacity: 0.7;
      }
    `,
  ],
})
export class HoyTocaComponent {
  private data = inject(DataService);

  tareas = computed(() =>
    this.data
      .examenes()
      .filter((e) => e.estado === 'En preparación' && (diasHasta(e.fecha) ?? -1) >= 0)
      .sort((a, b) => a.fecha.localeCompare(b.fecha))
      .flatMap((e) =>
        e.tareas
          .filter((t) => !t.hecha)
          .map((t) => ({
            id: e.id + t.id,
            texto: t.texto,
            examenId: e.id,
            examen: e.nombre,
            cuando: textoDias(diasHasta(e.fecha)),
          })),
      )
      .slice(0, 3),
  );
}
