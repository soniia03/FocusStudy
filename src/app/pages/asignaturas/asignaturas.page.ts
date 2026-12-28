import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { IonButton, IonContent, IonIcon } from '@ionic/angular/standalone';

import type { Asignatura, Filtro } from '../../common/models/focusstudy.model';
import { FILTROS } from '../../common/models/focusstudy.model';
import { fmtNota, mediaNotas } from '../../common/utils';
import { AppHeaderComponent } from '../../components/app-header/app-header.component';
import { AsignaturaFormComponent } from '../../components/asignatura-form/asignatura-form.component';
import { DataService } from '../../services/data.service';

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

  lista = computed(() => this.data.asignaturasFiltro(this.filtro()));

  etiqueta(f: Filtro): string {
    return f === 'Finalizado' ? 'Finalizadas' : f;
  }

  contar(f: Filtro): number {
    return this.data.asignaturasFiltro(f).length;
  }

  numExamenes(a: Asignatura): number {
    return this.data.examenesDe(a.id).length;
  }

  /** Media de las notas reales de la asignatura (null si aún no hay ninguna). */
  media(a: Asignatura): number | null {
    return mediaNotas(this.data.examenesDe(a.id));
  }

  fmtNota = fmtNota;
}
