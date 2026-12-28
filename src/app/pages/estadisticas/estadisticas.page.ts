import { Component, computed, inject, signal } from '@angular/core';
import { IonContent } from '@ionic/angular/standalone';

import { lunesDe, minutosPorAsignatura, minutosPorSemana, textoHoras } from '../../common/estadisticas';
import { fechaISO, formatoFecha } from '../../common/utils';
import { AppHeaderComponent } from '../../components/app-header/app-header.component';
import { DataService } from '../../services/data.service';
import { RegistroService } from '../../services/registro.service';

@Component({
  selector: 'app-estadisticas',
  standalone: true,
  imports: [IonContent, AppHeaderComponent],
  styles: [
    `
      .fila {
        margin: 10px 0;
      }
      .fila > div:first-child {
        display: flex;
        justify-content: space-between;
        gap: 8px;
      }
      .barra-h {
        height: 10px;
        border-radius: 5px;
        margin-top: 4px;
        min-width: 2px;
      }
      button.fila {
        display: block;
        width: 100%;
        background: none;
        color: inherit;
        border: 0;
        padding: 4px;
        text-align: left;
        font: inherit;
      }
      button.fila.activa {
        font-weight: 700;
      }
    `,
  ],
  template: `
    <app-header titulo="Estadísticas"></app-header>
    <ion-content class="fondo-app">
      <div class="contenedor">
        <section class="seccion">
          <h3>🔥 Racha de estudio</h3>
          <p>
            <strong>{{ racha().actual }} {{ racha().actual === 1 ? 'día seguido' : 'días seguidos' }}</strong> · tu
            récord:
            {{ racha().mejor }}
          </p>
          <p class="ayuda">
            {{ racha().hoyHecho ? 'Hoy ya cuenta.' : 'Haz un Pomodoro o un simulacro hoy para sumar un día.' }} Los días
            que marcas como «no puedo» en el plan no rompen la racha.
          </p>
        </section>

        <section class="seccion">
          <h3>Horas por semana</h3>
          @for (s of semanas(); track s.lunes) {
            <button type="button" class="fila" [class.activa]="lunes() === s.lunes" (click)="lunes.set(s.lunes)">
              <div>
                <span>Semana del {{ fecha(s.lunes) }}</span
                ><span>{{ horas(s.minutos) }}</span>
              </div>
              <div
                class="barra-h"
                style="background: var(--fs-primario)"
                [style.width.%]="(100 * s.minutos) / maxSemana()"
              ></div>
            </button>
          }
        </section>

        <section class="seccion">
          <h3>Por asignatura · semana del {{ fecha(lunes()) }}</h3>
          @for (a of asignaturas(); track a.asignaturaId) {
            <div class="fila">
              <div>
                <span>{{ a.asignaturaId ? data.nombreAsignatura(a.asignaturaId) : 'Pomodoro libre' }}</span>
                <span>{{ horas(a.minutos) }}</span>
              </div>
              <div
                class="barra-h"
                [style.background]="data.color(a.asignaturaId)"
                [style.width.%]="(100 * a.minutos) / asignaturas()[0].minutos"
              ></div>
            </div>
          } @empty {
            <p class="vacio">No hay tiempo apuntado esa semana.</p>
          }
        </section>
      </div>
    </ion-content>
  `,
})
export class EstadisticasPage {
  protected data = inject(DataService);
  private registro = inject(RegistroService);

  fecha = formatoFecha;
  horas = textoHoras;
  racha = this.registro.racha;
  lunes = signal(lunesDe(fechaISO()));
  semanas = computed(() => minutosPorSemana(this.registro.registros(), 8).reverse());
  maxSemana = computed(() => Math.max(1, ...this.semanas().map((s) => s.minutos)));
  asignaturas = computed(() => minutosPorAsignatura(this.registro.registros(), this.lunes()));
}
