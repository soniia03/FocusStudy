import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular/standalone';

import type { Filtro } from '../../common/models/focusstudy.model';
import { FILTROS, leerFiltro } from '../../common/models/focusstudy.model';
import { diasHasta, formatoFecha, textoDias } from '../../common/utils';
import { AnilloComponent } from '../../components/anillo/anillo.component';
import { AppHeaderComponent } from '../../components/app-header/app-header.component';
import { CalendarioService } from '../../services/calendario.service';
import { DataService } from '../../services/data.service';

@Component({
  selector: 'app-lista-examenes',
  templateUrl: './lista-examenes.page.html',
  standalone: true,
  imports: [RouterLink, IonContent, IonIcon, AnilloComponent, AppHeaderComponent],
})
export class ListaExamenesPage {
  protected data = inject(DataService);
  private calendario = inject(CalendarioService);

  private route = inject(ActivatedRoute);

  filtros = FILTROS;
  private params = toSignal(this.route.paramMap, { initialValue: this.route.snapshot.paramMap });

  /** Filtro activo: arranca con el de la URL (p. ej. al venir de un contador) y se puede cambiar con los botones. */
  filtro = linkedSignal<Filtro>(() => {
    const p = this.params().get('filtro');
    return leerFiltro(p === 'Finalizados' ? 'Finalizado' : p);
  });

  /** Texto del buscador. */
  busqueda = signal('');

  /** Busca en el nombre, la asignatura, las tareas y los documentos. */
  lista = computed(() => {
    const examenes = this.data.examenesFiltro(this.filtro());
    const q = this.limpiar(this.busqueda().trim());
    if (!q) return examenes;
    return examenes.filter((e) =>
      [
        e.nombre,
        this.data.nombreAsignatura(e.asignaturaId),
        ...e.tareas.map((t) => t.texto),
        ...e.documentos.map((d) => d.nombre),
      ].some((texto) => this.limpiar(texto).includes(q)),
    );
  });

  /** Sin mayúsculas ni tildes, para que "matematicas" encuentre "Matemáticas". */
  private limpiar(texto: string): string {
    return texto
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase();
  }

  etiqueta(f: Filtro): string {
    return f === 'Finalizado' ? 'Finalizados' : f;
  }

  /** Exporta todos los exámenes sin finalizar. */
  exportar(): void {
    this.calendario
      .exportar(this.data.examenes().filter((e) => e.estado !== 'Finalizado'))
      .catch((e) => console.error(e));
  }

  dias(fecha: string): string {
    return textoDias(diasHasta(fecha));
  }

  urgente(fecha: string, estado: string): boolean {
    const d = diasHasta(fecha);
    return estado !== 'Finalizado' && d !== null && d <= 3;
  }

  fecha = formatoFecha;
}
