import { Component, computed, inject, signal } from '@angular/core';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { DataService } from '../../services/data.service';
import { AppHeaderComponent } from '../../components/app-header/app-header.component';
import { diasHasta, formatoFecha } from '../../common/utils';

interface Celda {
  fecha: string;
  numero: number;
  pasado: boolean;
  no: boolean;
  examen: boolean;
}

function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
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

  nombreMes = computed(() => this.mes().toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }));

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
    const hoyStr = ymd(new Date());
    return Array.from({ length: total }, (_, i) => {
      const f = ymd(new Date(m.getFullYear(), m.getMonth(), i + 1));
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
          if (!no.has(ymd(d))) dias++;
        }
        const total = e.minutosDia ? dias * e.minutosDia : null;
        return { e, dias, total };
      });
  });

  horas(min: number): string {
    const h = Math.floor(min / 60);
    const m = min % 60;
    return h ? `${h} h${m ? ' ' + m + ' min' : ''}` : `${m} min`;
  }

  cambiarMes(n: number) {
    const m = this.mes();
    this.mes.set(new Date(m.getFullYear(), m.getMonth() + n, 1));
  }

  async alternar(c: Celda) {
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
