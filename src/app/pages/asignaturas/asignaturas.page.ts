import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { IonButton, IonContent, IonIcon } from '@ionic/angular/standalone';
import { DataService } from '../../services/data.service';
import { Asignatura, FILTROS, Filtro } from '../../common/models/focusstudy.model';
import { fmtNota } from '../../common/utils';
import { AppHeaderComponent } from '../../components/app-header/app-header.component';
import { AsignaturaFormComponent } from '../../components/asignatura-form/asignatura-form.component';

@Component({
  selector: 'app-asignaturas',
  templateUrl: './asignaturas.page.html',
  standalone: true,
  imports: [RouterLink, IonContent, IonIcon, IonButton, AppHeaderComponent, AsignaturaFormComponent],
})
export class AsignaturasPage {
  protected data = inject(DataService);
  private route = inject(ActivatedRoute);

  filtros = FILTROS;
  filtro = signal<Filtro>('Todos');

  private query = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });
  /** Se abre sola con ?nueva=1 (desde el menú de usuario). */
  creando = linkedSignal(() => this.query().get('nueva') === '1');

  lista = computed(() => this.filtradas(this.filtro()));

  etiqueta(f: Filtro): string {
    return f === 'Finalizado' ? 'Finalizadas' : f;
  }

  filtradas(f: Filtro): Asignatura[] {
    const todas = [...this.data.asignaturas()].sort((a, b) => a.nombre.localeCompare(b.nombre));
    if (f === 'Todos') return todas;
    return todas.filter((a) => this.data.examenes().some((e) => e.asignaturaId === a.id && e.estado === f));
  }

  contar(f: Filtro): number {
    return this.filtradas(f).length;
  }

  numExamenes(a: Asignatura): number {
    return this.data.examenes().filter((e) => e.asignaturaId === a.id).length;
  }

  /** Media de las notas reales de la asignatura (null si aún no hay ninguna). */
  media(a: Asignatura): number | null {
    const n = this.data
      .examenes()
      .filter((e) => e.asignaturaId === a.id && e.notaReal !== null)
      .map((e) => e.notaReal as number);
    return n.length ? n.reduce((x, y) => x + y, 0) / n.length : null;
  }

  colocada(a: Asignatura): boolean {
    return Object.values(this.data.horario().celdas).includes(a.id);
  }

  fmtNota = fmtNota;
}
