import { Component, computed, inject, linkedSignal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { IonContent, IonIcon, IonProgressBar } from '@ionic/angular/standalone';
import { DataService } from '../../services/data.service';
import { ESTADOS, FILTROS, Filtro } from '../../common/models/focusstudy.model';
import { diasHasta, formatoFecha, textoDias } from '../../common/utils';
import { AppHeaderComponent } from '../../components/app-header/app-header.component';

@Component({
  selector: 'app-lista-examenes',
  templateUrl: './lista-examenes.page.html',
  standalone: true,
  imports: [RouterLink, IonContent, IonIcon, IonProgressBar, AppHeaderComponent],
})
export class ListaExamenesPage {
  protected data = inject(DataService);
  private route = inject(ActivatedRoute);

  filtros = FILTROS;
  private params = toSignal(this.route.paramMap, { initialValue: this.route.snapshot.paramMap });

  /** Filtro activo: arranca con el de la URL (p. ej. al venir de un contador) y se puede cambiar con los botones. */
  filtro = linkedSignal<Filtro>(() => {
    const p = this.params().get('filtro') ?? 'Todos';
    if (p === 'Finalizados') return 'Finalizado';
    return (FILTROS as string[]).includes(p) ? (p as Filtro) : 'Todos';
  });

  lista = computed(() => this.data.examenesFiltro(this.filtro()));

  etiqueta(f: Filtro): string {
    return f === 'Finalizado' ? 'Finalizados' : f;
  }

  dias(fecha: string): string {
    return textoDias(diasHasta(fecha));
  }

  urgente(fecha: string, estado: string): boolean {
    const d = diasHasta(fecha);
    return estado !== 'Finalizado' && d !== null && d <= 3;
  }

  fecha = formatoFecha;
  estados = ESTADOS;
}
