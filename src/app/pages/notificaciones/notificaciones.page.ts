import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular/standalone';

import type { Filtro } from '../../common/models/focusstudy.model';
import { FILTROS } from '../../common/models/focusstudy.model';
import { formatoFecha, porFecha } from '../../common/utils';
import { AppHeaderComponent } from '../../components/app-header/app-header.component';
import { RecordatoriosComponent } from '../../components/recordatorios/recordatorios.component';
import { SesionesComponent } from '../../components/sesiones/sesiones.component';
import { DataService } from '../../services/data.service';

@Component({
  selector: 'app-notificaciones',
  templateUrl: './notificaciones.page.html',
  standalone: true,
  imports: [RouterLink, IonContent, IonIcon, AppHeaderComponent, SesionesComponent, RecordatoriosComponent],
})
export class NotificacionesPage {
  protected data = inject(DataService);

  filtros = FILTROS;
  filtro = signal<Filtro>('Todos');
  orden = signal<'asc' | 'desc'>('asc');

  lista = computed(() => {
    const l = this.data
      .examenes()
      .filter((e) => this.filtro() === 'Todos' || e.estado === this.filtro())
      .sort(porFecha);
    return this.orden() === 'asc' ? l : l.reverse();
  });

  cuantos(nivel: string): number {
    return this.data.examenes().filter((e) => this.data.nivelAviso(e) === nivel).length;
  }

  etiqueta(f: Filtro): string {
    return f === 'Finalizado' ? 'Finalizados' : f;
  }

  fecha = formatoFecha;
}
