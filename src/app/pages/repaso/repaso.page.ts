import { Component, computed, inject, signal } from '@angular/core';
import { IonContent } from '@ionic/angular/standalone';

import { enRepaso, responderFicha, tocaRepasar } from '../../common/repaso';
import { fechaISO, formatoFecha } from '../../common/utils';
import { AppHeaderComponent } from '../../components/app-header/app-header.component';
import { DataService } from '../../services/data.service';

/** Solo pregunta las fichas falladas que tocan hoy. */
@Component({
  selector: 'app-repaso',
  standalone: true,
  imports: [IonContent, AppHeaderComponent],
  template: `
    <app-header titulo="Repaso de fallos"></app-header>
    <ion-content class="fondo-app">
      <div class="contenedor">
        @if (actual(); as c) {
          <p class="ayuda">{{ pendientes().length }} por repasar hoy</p>
          <section class="seccion">
            <p class="t-asig">{{ data.nombreAsignatura(c.examen.asignaturaId) }} · {{ c.examen.nombre }}</p>
            <p>
              <strong>{{ c.ficha.pregunta }}</strong>
            </p>
            @for (o of c.ficha.opciones; track $index) {
              <button
                type="button"
                class="opcion-repaso"
                [disabled]="vista()"
                [class.bien]="vista() && $index === c.ficha.correcta"
                [class.mal]="elegida() === $index && $index !== c.ficha.correcta"
                (click)="elegida.set($index); vista.set(true)"
              >
                {{ o }}
              </button>
            }
            @if (vista()) {
              <p style="white-space: pre-line">{{ c.ficha.respuesta }}</p>
              @if (c.ficha.opciones.length) {
                <button type="button" class="opcion-repaso" (click)="contestar(elegida() !== c.ficha.correcta)">
                  Siguiente →
                </button>
              } @else {
                <button type="button" class="opcion-repaso bien" (click)="contestar(false)">La sabía</button>
                <button type="button" class="opcion-repaso mal" (click)="contestar(true)">No la sabía</button>
              }
            } @else if (!c.ficha.opciones.length) {
              <button type="button" class="opcion-repaso" (click)="vista.set(true)">Ver respuesta</button>
            }
          </section>
        } @else {
          <p class="vacio">Hoy no tienes fallos que repasar 🎉</p>
          @if (proxima()) {
            <p class="ayuda">El siguiente repaso es el {{ fecha(proxima()) }}.</p>
          }
        }
        <p class="nota-pie">
          Cada ficha fallada vuelve al día siguiente; si la aciertas, a los 3, 7 y 14 días, y después sale del repaso.
        </p>
      </div>
    </ion-content>
  `,
})
export class RepasoPage {
  protected data = inject(DataService);
  fecha = formatoFecha;
  elegida = signal<number | null>(null);
  vista = signal(false);

  private fichas = computed(() =>
    this.data
      .examenes()
      .filter((e) => e.estado === 'En preparación')
      .flatMap((examen) => (examen.fichas ?? []).map((ficha, i) => ({ examen, ficha, i }))),
  );
  pendientes = computed(() => this.fichas().filter((x) => tocaRepasar(x.ficha)));
  actual = computed(() => this.pendientes()[0]);
  proxima = computed(
    () =>
      this.fichas()
        .filter((x) => enRepaso(x.ficha) && x.ficha.repaso && x.ficha.repaso.proxima > fechaISO())
        .map((x) => x.ficha.repaso!.proxima)
        .sort()[0] ?? '',
  );

  contestar(fallada: boolean): void {
    const c = this.actual();
    if (!c) return;
    this.elegida.set(null);
    this.vista.set(false);
    const fichas = c.examen.fichas!.map((f, k) => (k === c.i ? responderFicha(f, fallada) : f));
    this.data.actualizarExamen(c.examen.id, { fichas }).catch((e) => console.error(e));
  }
}
