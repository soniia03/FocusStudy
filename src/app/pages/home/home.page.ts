import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { AuthService } from '../../services/auth.service';
import { RegistroService } from '../../services/registro.service';
import { DataService } from '../../services/data.service';
import { Examen } from '../../common/models/focusstudy.model';
import { fmtNota, formatoFecha } from '../../common/utils';
import { AppHeaderComponent } from '../../components/app-header/app-header.component';
import { AvatarComponent } from '../../components/avatar/avatar.component';
import { HoyTocaComponent } from '../../components/hoy-toca/hoy-toca.component';

interface Celda {
  numero: number;
  fecha: string;
  hoy: boolean;
  examenes: Examen[];
  apuntes: number;
}

const MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

@Component({
  selector: 'app-home',
  templateUrl: './home.page.html',
  standalone: true,
  imports: [RouterLink, IonContent, IonIcon, AppHeaderComponent, AvatarComponent, HoyTocaComponent],
})
export class HomePage {
  protected auth = inject(AuthService);
  protected data = inject(DataService);
  protected registro = inject(RegistroService);

  anio = signal(new Date().getFullYear());
  mes = signal(new Date().getMonth());
  diaSel = signal<string | null>(null);

  nombreMes = computed(() => `${MESES[this.mes()]} ${this.anio()}`);

  celdas = computed<Celda[]>(() => {
    const a = this.anio();
    const m = this.mes();
    const examenes = this.data.examenes();
    const agenda = this.data.agenda();
    const primero = new Date(a, m, 1);
    const total = new Date(a, m + 1, 0).getDate();
    const vacios = (primero.getDay() + 6) % 7; // semana empieza en lunes
    const t = new Date();
    const hoyStr = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
    const res: Celda[] = [];
    for (let i = 0; i < vacios; i++) res.push({ numero: 0, fecha: '', hoy: false, examenes: [], apuntes: 0 });
    for (let d = 1; d <= total; d++) {
      const fecha = `${a}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      res.push({
        numero: d,
        fecha,
        hoy: fecha === hoyStr,
        examenes: examenes.filter((e) => e.fecha === fecha),
        apuntes: agenda.filter((x) => x.fecha === fecha && !x.hecho).length,
      });
    }
    return res;
  });

  examenesDia = computed(() => {
    const f = this.diaSel();
    return f ? this.data.examenes().filter((e) => e.fecha === f) : [];
  });

  apuntesDia = computed(() => this.data.agenda().filter((a) => a.fecha === this.diaSel()));

  fmtNota = fmtNota;
  formatoFecha = formatoFecha;

  cambiarMes(delta: number) {
    let m = this.mes() + delta;
    let a = this.anio();
    if (m < 0) {
      m = 11;
      a--;
    } else if (m > 11) {
      m = 0;
      a++;
    }
    this.mes.set(m);
    this.anio.set(a);
    this.diaSel.set(null);
  }

  elegirDia(c: Celda) {
    if (!c.fecha) return;
    this.diaSel.set(this.diaSel() === c.fecha ? null : c.fecha);
  }

  notaBaja(e: Examen): boolean {
    return (e.notaReal ?? 0) < 5;
  }
}
