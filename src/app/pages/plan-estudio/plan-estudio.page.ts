import { Component, computed, inject, signal } from '@angular/core';
import { IonContent, IonIcon } from '@ionic/angular/standalone';

import { textoHoras } from '../../common/estadisticas';
import { diasHasta, fechaISO, formatoFecha, nombreMes } from '../../common/utils';
import { AppHeaderComponent } from '../../components/app-header/app-header.component';
import { DataService } from '../../services/data.service';

interface Celda {
  fecha: string;
  numero: number;
  pasado: boolean;
  no: boolean;
  examen: boolean;
}

@Component({
  selector: 'app-plan-estudio',
  templateUrl: './plan-estudio.page.html',
  standalone: true,
  imports: [IonContent, IonIcon, AppHeaderComponent],
})
export class PlanEstudioPage {
  protected data = inject(DataService);
  fecha = formatoFecha;

  mes = signal(new Date(new Date().getFullYear(), new Date().getMonth(), 1));

  nombreMes = computed(() => nombreMes(this.mes()));

  /** Celdas vacías al inicio para que el día 1 caiga en su columna (semana desde lunes). */
  huecos = computed(() => Array.from({ length: (this.mes().getDay() + 6) % 7 }));

  celdas = computed<Celda[]>(() => {
    const m = this.mes();
    const total = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
    const no = new Set(this.data.plan().diasNo);
    const fechasExamen = new Set(
      this.data
        .examenes()
        .filter((e) => e.estado !== 'Finalizado')
        .map((e) => e.fecha),
    );
    const hoyStr = fechaISO(new Date());
    return Array.from({ length: total }, (_, i) => {
      const f = fechaISO(new Date(m.getFullYear(), m.getMonth(), i + 1));
      return { fecha: f, numero: i + 1, pasado: f < hoyStr, no: no.has(f), examen: fechasExamen.has(f) };
    });
  });

  /** Para cada examen pendiente: días en los que puedes estudiar y minutos totales previstos. */
  resumen = computed(() => {
    const no = new Set(this.data.plan().diasNo);
    return this.data
      .examenes()
      .filter((e) => e.estado !== 'Finalizado' && diasHasta(e.fecha) !== null && (diasHasta(e.fecha) as number) >= 0)
      .sort((a, b) => a.fecha.localeCompare(b.fecha))
      .map((e) => {
        let dias = 0;
        const n = diasHasta(e.fecha) as number;
        for (let i = 0; i < n; i++) {
          const d = new Date();
          d.setDate(d.getDate() + i);
          if (!no.has(fechaISO(d))) dias++;
        }
        const total = e.minutosDia ? dias * e.minutosDia : null;
        return { e, dias, total };
      });
  });

  horas = textoHoras;

  cambiarMes(n: number): void {
    const m = this.mes();
    this.mes.set(new Date(m.getFullYear(), m.getMonth() + n, 1));
  }

  async alternar(c: Celda): Promise<void> {
    if (c.pasado) return;
    const no = new Set(this.data.plan().diasNo);
    if (no.has(c.fecha)) no.delete(c.fecha);
    else no.add(c.fecha);
    try {
      await this.data.guardarPlan([...no].sort());
    } catch (e) {
      console.error(e);
    }
  }
}
