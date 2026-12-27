import { Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { IonContent } from '@ionic/angular/standalone';
import { AppHeaderComponent } from '../../components/app-header/app-header.component';
import { Ficha } from '../../common/models/focusstudy.model';
import { responderFicha } from '../../common/repaso';
import { fmtNota } from '../../common/utils';
import { DataService } from '../../services/data.service';
import { RegistroService } from '../../services/registro.service';

interface Pregunta {
  ficha: Ficha;
  elegida: number | null;
  texto: string;
  /** null = todavía sin corregir (preguntas abiertas). */
  acierto: boolean | null;
}

/** Examen de prueba con todas las fichas y el tiempo del examen de verdad. No enseña soluciones hasta el final. */
@Component({
  selector: 'app-simulacro',
  standalone: true,
  imports: [RouterLink, IonContent, AppHeaderComponent],
  styles: [
    `
      .crono {
        position: sticky;
        top: 0;
        z-index: 2;
        text-align: center;
        font-size: 28px;
        font-weight: 700;
        padding: 8px;
        background: var(--fs-tarjeta, #fff);
        border-radius: 12px;
      }
      textarea {
        width: 100%;
        box-sizing: border-box;
        min-height: 80px;
        border-radius: 10px;
        padding: 8px;
        font: inherit;
      }
    `,
  ],
  template: `
    <app-header titulo="Simulacro de examen"></app-header>
    <ion-content class="fondo-app">
      <div class="contenedor">
        @if (examen(); as e) {
          @if (!e.fichas?.length) {
            <p class="vacio">Este examen todavía no tiene fichas. Créalas con «Estudiar con Pomodoro».</p>
          } @else if (e.estado !== 'En preparación') {
            <p class="vacio">La ficha de este examen ya está cerrada.</p>
          } @else if (fase() === 'inicio') {
            <section class="seccion">
              <h3>{{ e.nombre }}</h3>
              <p>
                {{ e.fichas!.length }} preguntas. No verás las soluciones hasta que termines. Si sales de la pantalla,
                el simulacro se pierde.
              </p>
              <label
                >Duración (minutos)
                <input
                  type="number"
                  min="1"
                  inputmode="numeric"
                  [value]="minutos()"
                  (input)="elegidos.set(+$any($event.target).value)"
                />
              </label>
              <button type="button" class="opcion-repaso" (click)="empezar()">Empezar simulacro</button>
            </section>
          } @else {
            @if (fase() === 'haciendo') {
              <div class="crono" role="timer">{{ reloj() }}</div>
            } @else {
              <section class="seccion">
                <h3>Resultado</h3>
                @if (sinCorregir()) {
                  <p>Te quedan {{ sinCorregir() }} preguntas por corregir: compara tu respuesta con la solución.</p>
                } @else {
                  <p>
                    <strong>{{ aciertos() }} de {{ preguntas().length }}</strong> · nota {{ nota() }}
                  </p>
                }
                <p class="ayuda">Lo que falles pasa a «Repaso de fallos».</p>
              </section>
            }
            @for (p of preguntas(); track $index; let n = $index) {
              <section class="seccion">
                <p>
                  <strong>{{ n + 1 }}. {{ p.ficha.pregunta }}</strong>
                </p>
                @for (o of p.ficha.opciones; track $index) {
                  <button
                    type="button"
                    class="opcion-repaso"
                    [disabled]="fase() === 'fin'"
                    [class.marcada]="fase() === 'haciendo' && p.elegida === $index"
                    [class.bien]="fase() === 'fin' && $index === p.ficha.correcta"
                    [class.mal]="fase() === 'fin' && p.elegida === $index && $index !== p.ficha.correcta"
                    (click)="cambiar(n, { elegida: $index })"
                  >
                    {{ o }}
                  </button>
                }
                @if (!p.ficha.opciones.length) {
                  <textarea
                    aria-label="Tu respuesta"
                    [value]="p.texto"
                    [readOnly]="fase() === 'fin'"
                    (input)="cambiar(n, { texto: $any($event.target).value })"
                  ></textarea>
                }
                @if (fase() === 'fin') {
                  <p style="white-space: pre-line">{{ p.ficha.respuesta }}</p>
                  @if (p.acierto === null) {
                    <button type="button" class="opcion-repaso bien" (click)="corregir(n, true)">La tenía bien</button>
                    <button type="button" class="opcion-repaso mal" (click)="corregir(n, false)">La tenía mal</button>
                  } @else {
                    <p>{{ p.acierto ? '✅ Correcta' : '❌ Fallada' }}</p>
                  }
                }
              </section>
            }
            @if (fase() === 'haciendo') {
              <button type="button" class="opcion-repaso" (click)="terminar()">Entregar</button>
            } @else {
              <a class="btn-grande" [routerLink]="['/detalle-examen', e.id]">Volver a la ficha</a>
            }
          }
        } @else {
          <p class="vacio">No se encontró este examen.</p>
        }
      </div>
    </ion-content>
  `,
})
export class SimulacroPage implements OnDestroy {
  private data = inject(DataService);
  private registro = inject(RegistroService);
  private id = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';

  examen = computed(() => this.data.examenes().find((e) => e.id === this.id));
  elegidos = signal(0);
  minutos = computed(() => this.elegidos() || this.examen()?.duracionMin || 60);
  fase = signal<'inicio' | 'haciendo' | 'fin'>('inicio');
  preguntas = signal<Pregunta[]>([]);
  restante = signal(0);

  private inicio = 0;
  private fin = 0;
  private timer: ReturnType<typeof setInterval> | null = null;

  reloj = computed(() => {
    const s = this.restante();
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    return `${mm}:${String(s % 60).padStart(2, '0')}`;
  });
  sinCorregir = computed(() => this.preguntas().filter((p) => p.acierto === null).length);
  aciertos = computed(() => this.preguntas().filter((p) => p.acierto).length);
  nota = computed(() => fmtNota((10 * this.aciertos()) / Math.max(1, this.preguntas().length)));

  ngOnDestroy(): void {
    this.parar();
  }

  empezar() {
    const fichas = [...(this.examen()?.fichas ?? [])];
    for (let i = fichas.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [fichas[i], fichas[j]] = [fichas[j], fichas[i]];
    }
    this.preguntas.set(fichas.map((ficha) => ({ ficha, elegida: null, texto: '', acierto: null })));
    this.inicio = Date.now();
    this.fin = this.inicio + this.minutos() * 60000;
    this.restante.set(this.minutos() * 60);
    this.fase.set('haciendo');
    this.timer = setInterval(() => {
      this.restante.set(Math.max(0, Math.round((this.fin - Date.now()) / 1000)));
      if (!this.restante()) this.terminar();
    }, 1000);
  }

  cambiar(n: number, cambios: Partial<Pregunta>) {
    this.preguntas.update((l) => l.map((p, i) => (i === n ? { ...p, ...cambios } : p)));
  }

  /** Entrega: las tipo test se corrigen solas (en blanco = fallo). */
  terminar() {
    if (this.fase() !== 'haciendo') return;
    this.parar();
    this.fase.set('fin');
    const e = this.examen();
    if (!e) return;
    this.registro.apuntar((Math.min(Date.now(), this.fin) - this.inicio) / 60000, e.asignaturaId, e.id);
    const test = this.preguntas().map((p) =>
      p.ficha.opciones.length ? { ...p, acierto: p.elegida === p.ficha.correcta } : p,
    );
    this.preguntas.set(test);
    this.guardar(test.filter((p) => p.acierto !== null));
  }

  corregir(n: number, acierto: boolean) {
    this.cambiar(n, { acierto });
    this.guardar([this.preguntas()[n]]);
  }

  private guardar(corregidas: Pregunta[]) {
    const e = this.examen();
    if (!e?.fichas || !corregidas.length) return;
    const porPregunta = new Map(corregidas.map((p) => [p.ficha.pregunta, !p.acierto]));
    const fichas = e.fichas.map((f) => {
      const fallada = porPregunta.get(f.pregunta);
      return fallada === undefined ? f : responderFicha(f, fallada);
    });
    this.data.actualizarExamen(e.id, { fichas }).catch((err) => console.error(err));
  }

  private parar() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}
