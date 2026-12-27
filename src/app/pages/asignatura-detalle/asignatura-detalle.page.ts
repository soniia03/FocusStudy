import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  AlertController,
  IonAccordion,
  IonAccordionGroup,
  IonButton,
  IonContent,
  IonIcon,
  IonItem,
  IonLabel,
} from '@ionic/angular/standalone';
import { DataService } from '../../services/data.service';
import { EVALUACIONES, FILTROS, Filtro } from '../../common/models/focusstudy.model';
import { fmtNota, formatoFecha } from '../../common/utils';
import { AppHeaderComponent } from '../../components/app-header/app-header.component';
import { AsignaturaFormComponent } from '../../components/asignatura-form/asignatura-form.component';
import { CalculadoraNotaComponent } from '../../components/calculadora-nota/calculadora-nota.component';

const POR_DEFECTO = 2; // exámenes visibles por evaluación antes de "Ver más"

@Component({
  selector: 'app-asignatura-detalle',
  templateUrl: './asignatura-detalle.page.html',
  standalone: true,
  imports: [
    RouterLink,
    IonContent,
    IonIcon,
    IonButton,
    IonAccordionGroup,
    IonAccordion,
    IonItem,
    IonLabel,
    AppHeaderComponent,
    AsignaturaFormComponent,
    CalculadoraNotaComponent,
  ],
})
export class AsignaturaDetallePage {
  protected data = inject(DataService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private alerta = inject(AlertController);

  private params = toSignal(this.route.paramMap, { initialValue: this.route.snapshot.paramMap });
  private query = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });

  id = computed(() => this.params().get('id') ?? '');
  filtro = computed<Filtro>(() => {
    const f = this.query().get('filtro') ?? 'Todos';
    return (FILTROS as string[]).includes(f) ? (f as Filtro) : 'Todos';
  });

  asignatura = computed(() => this.data.asignatura(this.id()));
  editando = signal(false);
  evaluaciones = EVALUACIONES;
  expandidas = signal<Record<string, boolean>>({});

  // Paginación entre asignaturas (con el mismo filtro con el que entraste)
  lista = computed(() => {
    const f = this.filtro();
    const todas = [...this.data.asignaturas()].sort((a, b) => a.nombre.localeCompare(b.nombre));
    return f === 'Todos'
      ? todas
      : todas.filter((a) => this.data.examenes().some((e) => e.asignaturaId === a.id && e.estado === f));
  });
  indice = computed(() => this.lista().findIndex((a) => a.id === this.id()));

  examenesAsignatura = computed(() => this.data.examenes().filter((e) => e.asignaturaId === this.id()));

  media = computed(() => {
    const n = this.examenesAsignatura()
      .filter((e) => e.notaReal !== null)
      .map((e) => e.notaReal as number);
    return n.length ? n.reduce((x, y) => x + y, 0) / n.length : null;
  });

  colocada = computed(() => Object.values(this.data.horario().celdas).includes(this.id()));

  fmtNota = fmtNota;
  fecha = formatoFecha;

  deEvaluacion(ev: string) {
    return this.examenesAsignatura()
      .filter((e) => e.evaluacion === ev)
      .sort((a, b) => (a.fecha || '9999').localeCompare(b.fecha || '9999'));
  }

  visibles(ev: string) {
    const l = this.deEvaluacion(ev);
    return this.expandidas()[ev] ? l : l.slice(0, POR_DEFECTO);
  }

  masOcultos(ev: string): number {
    return Math.max(0, this.deEvaluacion(ev).length - POR_DEFECTO);
  }

  alternarVerMas(ev: string) {
    this.expandidas.update((m) => ({ ...m, [ev]: !m[ev] }));
  }

  ir(delta: number) {
    const otra = this.lista()[this.indice() + delta];
    if (!otra) return;
    this.router.navigate(['/asignatura-detalle', otra.id], {
      queryParams: { filtro: this.filtro() },
      replaceUrl: true,
    });
  }

  async eliminar() {
    const a = this.asignatura();
    if (!a) return;
    const n = this.examenesAsignatura().length;
    const al = await this.alerta.create({
      header: 'Eliminar asignatura',
      message: `Se borrará "${a.nombre}"${n ? ` y sus ${n} exámenes` : ''}. No se puede deshacer.`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Eliminar',
          role: 'destructive',
          handler: async () => {
            await this.data.eliminarAsignatura(a.id);
            await this.router.navigate(['/asignaturas'], { replaceUrl: true });
          },
        },
      ],
    });
    await al.present();
  }

  notaBaja(n: number | null): boolean {
    return (n ?? 0) < 5;
  }
}
