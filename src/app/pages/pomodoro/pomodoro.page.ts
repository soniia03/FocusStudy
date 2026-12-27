import { Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { IonContent } from '@ionic/angular/standalone';
import { DataService } from '../../services/data.service';
import { IaService } from '../../services/ia.service';
import { RegistroService } from '../../services/registro.service';
import { AppHeaderComponent } from '../../components/app-header/app-header.component';
import { EstudioComponent } from '../../components/estudio/estudio.component';

type Fase = 'inicio' | 'trabajando' | 'pregunta' | 'respuesta' | 'descanso' | 'fin';
type Mood = 'concentrado' | 'enfadado' | 'contento' | 'esperando' | 'descanso';

@Component({
  selector: 'app-pomodoro',
  templateUrl: './pomodoro.page.html',
  standalone: true,
  imports: [FormsModule, IonContent, AppHeaderComponent, EstudioComponent],
})
export class PomodoroPage implements OnDestroy {
  protected data = inject(DataService);
  private ia = inject(IaService);
  private registro = inject(RegistroService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  // Ajustes (por defecto 25 min de trabajo y 5 de descanso; se recuerdan)
  trabajoMin = this.leer('fs-pomo-trabajo', 25);
  descansoMin = this.leer('fs-pomo-descanso', 5);
  tarea = '';
  examenId = '';
  /** Asignatura del Pomodoro libre, para las estadísticas. */
  asignaturaLibre = '';
  /** Minutos todavía sin apuntar del Pomodoro en marcha. */
  private enCurso: { asignaturaId: string; examenId: string } | null = null;
  /** 'elegir': pantalla inicial · 'libre': sin examen · 'examen': con las fichas de un examen. */
  modo = signal<'elegir' | 'libre' | 'examen'>('elegir');

  fase = signal<Fase>('inicio');
  mood = signal<Mood>('contento');
  mensaje = signal('¡Hola! Elige una tarea y empezamos cuando quieras.');
  restante = signal(0);
  total = signal(0);
  distracciones = signal(0);
  mitadDicha = false;

  private fin = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private onVisible = () => this.visibilidad();

  constructor() {
    // Si venimos de la ficha del examen, ya llegan el examen y la tarea elegidos.
    const q = this.route.snapshot.queryParamMap;
    this.examenId = q.get('examen') ?? '';
    this.tarea = q.get('tarea') ?? '';
    if (this.examenId) this.modo.set('examen');
    else if (q.get('libre')) this.modo.set('libre');
    else this.mensaje.set('¿Cómo quieres estudiar hoy? Pomodoro libre o con las fichas de un examen.');
    if (this.examenId && this.tarea)
      this.mensaje.set(`Vamos con ${this.tarea}. Lee la teoría, practica con las fichas y dale a empezar.`);
    document.addEventListener('visibilitychange', this.onVisible);
  }

  ngOnDestroy(): void {
    document.removeEventListener('visibilitychange', this.onVisible);
    this.apuntarTiempo();
    this.parar();
  }

  examenActual() {
    return this.data.examenes().find((e) => e.id === this.examenId);
  }

  examenesActivos = computed(() => this.data.examenes().filter((e) => e.estado === 'En preparación'));

  /** Exámenes en preparación que ya tienen fichas creadas. */
  examenesConFichas = computed(() => this.examenesActivos().filter((e) => (e.fichas?.length ?? 0) > 0));

  elegirLibre() {
    this.examenId = '';
    this.tarea = '';
    this.modo.set('libre');
    this.mood.set('contento');
    this.mensaje.set('Pomodoro libre: dime qué vas a hacer y empezamos cuando quieras.');
  }

  elegirExamen(id: string) {
    const e = this.data.examenes().find((x) => x.id === id);
    if (!e) return;
    this.examenId = id;
    this.tarea = e.guia?.[0]?.titulo ?? '';
    this.modo.set('examen');
    this.mood.set('contento');
    this.mensaje.set(`Vamos con ${e.nombre}. Lee la teoría, practica con las fichas y dale a empezar.`);
  }

  cambiarModo() {
    this.examenId = '';
    this.tarea = '';
    this.modo.set('elegir');
    this.mood.set('contento');
    this.mensaje.set('¿Cómo quieres estudiar hoy? Pomodoro libre o con las fichas de un examen.');
  }

  /** Con la nota pensada confirmada, ese examen ya no se puede estudiar. */
  bloqueado(): boolean {
    const e = this.examenActual();
    return !!e && e.estado !== 'En preparación';
  }

  progreso = computed(() => (this.total() ? Math.round((1 - this.restante() / this.total()) * 100) : 0));

  reloj = computed(() => {
    const s = Math.max(0, this.restante());
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  });

  nombreTarea(): string {
    const t = this.tarea.trim();
    if (t) return t;
    const e = this.data.examenes().find((x) => x.id === this.examenId);
    return e ? `estudiar ${e.nombre}` : 'tu tarea';
  }

  /** Al elegir examen, si dura X minutos se sugiere cuántos Pomodoros hacen falta. */
  sugerencia(): string {
    const e = this.data.examenes().find((x) => x.id === this.examenId);
    if (!e?.minutosDia) return '';
    const n = Math.max(1, Math.round(e.minutosDia / Math.max(1, this.trabajoMin)));
    return `Quieres dedicar ${e.minutosDia} min al día: son unos ${n} Pomodoro${n > 1 ? 's' : ''} de ${this.trabajoMin} min.`;
  }

  empezar() {
    if (this.bloqueado()) return;
    this.guardarAjustes();
    this.distracciones.set(0);
    this.mitadDicha = false;
    this.apuntarTiempo();
    this.arrancar(Math.max(1, Number(this.trabajoMin)) * 60, 'trabajando');
    const ex = this.examenActual();
    this.enCurso = { asignaturaId: ex?.asignaturaId ?? this.asignaturaLibre, examenId: ex?.id ?? '' };
    this.mood.set('concentrado');
    this.mensaje.set(`Vamos con ${this.nombreTarea()}. ¡Yo te vigilo!`);
  }

  /** Apunta lo trabajado (entero o hasta donde se haya llegado) una sola vez. */
  private apuntarTiempo() {
    if (!this.enCurso) return;
    const hechos = this.total() - Math.max(0, (this.fin - Date.now()) / 1000);
    this.registro.apuntar(hechos / 60, this.enCurso.asignaturaId, this.enCurso.examenId);
    this.enCurso = null;
  }

  terminarAntes() {
    this.apuntarTiempo();
    this.parar();
    this.fase.set('inicio');
    this.mood.set('contento');
    this.mensaje.set('Lo dejamos aquí. Cuando quieras, volvemos a empezar.');
  }

  async responder(r: 'si' | 'casi' | 'no') {
    // Con un examen elegido, tras responder te llevamos a su ficha para marcar el checklist.
    if (this.examenId) {
      await this.router.navigate(['/detalle-examen', this.examenId], {
        queryParams: { pomo: r, tarea: this.tarea.trim() || null },
      });
      return;
    }
    this.fase.set('respuesta');
    const respaldo =
      r === 'si'
        ? `¡Genial! Has terminado ${this.nombreTarea()} a tiempo. Te mereces un descanso de ${this.descansoMin} min.`
        : r === 'casi'
          ? 'Casi lo tienes. Haz un descanso corto y luego otro Pomodoro para rematar.'
          : 'No pasa nada, a veces cuesta. Descansa un poco y lo dividimos en un paso más pequeño.';
    this.mood.set(r === 'si' ? 'contento' : r === 'casi' ? 'concentrado' : 'esperando');
    this.mensaje.set(respaldo); // se muestra al momento; la IA lo mejora si responde

    const e = this.data.examenes().find((x) => x.id === this.examenId);
    const contexto = e
      ? `Examen: ${e.nombre}, fecha ${e.fecha}, dura ${e.duracionMin ?? '?'} min, quiere estudiar ${e.minutosDia ?? '?'} min al día.`
      : 'Sin examen concreto.';
    const texto = await this.ia.texto(
      `Eres Foco, una mascota de estudio amable. Responde en español, máximo 2 frases, con ánimo y sin regañar.
Tarea: ${this.nombreTarea()}. ${contexto}
Pomodoro de ${this.trabajoMin} min, distracciones: ${this.distracciones()}.
La persona dice que terminó la tarea: ${r === 'si' ? 'sí' : r === 'casi' ? 'casi' : 'no'}.
Motívala y sugiere si hacer el descanso de ${this.descansoMin} min.`,
      respaldo,
    );
    this.mensaje.set(texto);
  }

  irFicha(id: string) {
    void this.router.navigate(['/detalle-examen', id]);
  }

  empezarDescanso() {
    this.arrancar(Math.max(1, Number(this.descansoMin)) * 60, 'descanso');
    this.mood.set('descanso');
    this.mensaje.set('Descanso: bebe agua, estira y mira lejos de la pantalla.');
  }

  otroPomodoro() {
    this.fase.set('inicio');
    this.mood.set('contento');
    this.mensaje.set('¿Otra ronda? Pulsa empezar cuando estés listo/a.');
  }

  private arrancar(segundos: number, fase: Fase) {
    this.parar();
    this.total.set(segundos);
    this.restante.set(segundos);
    this.fin = Date.now() + segundos * 1000;
    this.fase.set(fase);
    this.timer = setInterval(() => this.tick(), 1000);
  }

  private parar() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  private tick() {
    const resto = Math.max(0, Math.round((this.fin - Date.now()) / 1000));
    this.restante.set(resto);
    // Al llegar al 50 % del tiempo de trabajo, el muñeco te anima
    if (this.fase() === 'trabajando' && !this.mitadDicha && this.progreso() >= 50 && this.mood() !== 'enfadado') {
      this.mitadDicha = true;
      this.mensaje.set('¡Ya vas por la mitad! Sigue así, estás muy concentrado/a.');
      this.mood.set('contento');
    }
    if (resto <= 0) {
      this.parar();
      if (this.fase() === 'trabajando') {
        this.apuntarTiempo();
        this.fase.set('pregunta');
        this.mood.set('esperando');
        this.mensaje.set(`¡Tiempo! ¿Te ha dado tiempo a hacer ${this.nombreTarea()}?`);
      } else {
        this.fase.set('fin');
        this.mood.set('contento');
        this.mensaje.set('Descanso terminado. ¿Empezamos otra vez?');
      }
    }
  }

  /** Si sales de la app o cambias de pestaña mientras trabajas, el muñeco se enfada. */
  private visibilidad() {
    if (this.fase() !== 'trabajando') return;
    if (document.visibilityState === 'hidden') {
      this.distracciones.update((n) => n + 1);
      this.mood.set('enfadado');
      this.mensaje.set(`¡Eh! Estabas con ${this.nombreTarea()}. Vuelve y sigue, que el tiempo corre.`);
    } else {
      this.tick();
    }
  }

  private guardarAjustes() {
    try {
      localStorage.setItem('fs-pomo-trabajo', String(this.trabajoMin));
      localStorage.setItem('fs-pomo-descanso', String(this.descansoMin));
    } catch {
      /* nada */
    }
  }

  private leer(clave: string, defecto: number): number {
    try {
      const v = Number(localStorage.getItem(clave));
      return v > 0 ? v : defecto;
    } catch {
      return defecto;
    }
  }
}
