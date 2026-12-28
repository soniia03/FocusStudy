import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  ActionSheetController,
  IonButton,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonModal,
  IonToggle,
  IonToolbar,
  IonTitle,
  IonButtons,
} from '@ionic/angular/standalone';

import type { Asignatura, Horario } from '../../common/models/focusstudy.model';
import { HORARIO_DEFECTO } from '../../common/models/focusstudy.model';
import type { Fila } from '../../common/utils';
import { generarFilas } from '../../common/utils';
import { AppHeaderComponent } from '../../components/app-header/app-header.component';
import { DataService } from '../../services/data.service';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-horario',
  templateUrl: './horario.page.html',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    IonContent,
    IonIcon,
    IonButton,
    IonButtons,
    IonInput,
    IonModal,
    IonToggle,
    IonHeader,
    IonToolbar,
    IonTitle,
    AppHeaderComponent,
  ],
})
export class HorarioPage {
  protected data = inject(DataService);
  private sheet = inject(ActionSheetController);
  private toast = inject(ToastService);

  dias = ['L', 'M', 'X', 'J', 'V'];
  nombresDias = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'];

  filas = computed<Fila[]>(() => generarFilas(this.data.horario()));

  /** Asignaturas que todavía no están en ninguna celda del horario. */
  pendientes = computed(() => {
    const usadas = new Set(Object.values(this.data.horario().celdas));
    return this.data.asignaturas().filter((a) => !usadas.has(a.id));
  });

  configAbierta = signal(false);
  cfg: Horario = { ...HORARIO_DEFECTO };

  abrirConfig(): void {
    this.cfg = { ...this.data.horario() };
    this.configAbierta.set(true);
  }

  async guardarConfig(): Promise<void> {
    const c = this.cfg;
    if (!c.inicio || !c.fin || c.fin <= c.inicio) {
      await this.toast.mostrar('La hora de fin debe ser posterior a la de inicio');
      return;
    }
    if (!c.duracion || c.duracion < 10) {
      await this.toast.mostrar('La duración de cada clase debe ser de al menos 10 minutos');
      return;
    }
    if (c.recreo && (!c.recreoInicio || !c.recreoFin || c.recreoFin <= c.recreoInicio)) {
      await this.toast.mostrar('Revisa las horas del recreo');
      return;
    }
    try {
      await this.data.guardarHorario({ ...c, duracion: Number(c.duracion) });
      this.configAbierta.set(false);
    } catch (e) {
      console.error(e);
      await this.toast.mostrar('No se pudo guardar la configuración');
    }
  }

  clave(dia: string, f: Fila): string {
    return `${dia}|${f.ini}`;
  }

  asignaturaDe(dia: string, f: Fila): Asignatura | undefined {
    const id = this.data.horario().celdas[this.clave(dia, f)];
    return id ? this.data.asignatura(id) : undefined;
  }

  async elegirCelda(dia: string, f: Fila): Promise<void> {
    const asigs = this.data.asignaturas();
    if (!asigs.length) {
      await this.toast.mostrar('Primero crea una asignatura (en "Mis asignaturas" o al crear un examen)');
      return;
    }
    const k = this.clave(dia, f);
    const sh = await this.sheet.create({
      header: `${this.nombresDias[this.dias.indexOf(dia)]} ${f.ini} - ${f.fin}`,
      buttons: [
        ...asigs.map((a) => ({ text: a.nombre, handler: () => void this.poner(k, a.id) })),
        { text: 'Vaciar celda', role: 'destructive', handler: () => void this.poner(k, null) },
        { text: 'Cancelar', role: 'cancel' },
      ],
    });
    await sh.present();
  }

  private async poner(clave: string, id: string | null) {
    const h = this.data.horario();
    const celdas = { ...h.celdas };
    if (id) celdas[clave] = id;
    else delete celdas[clave];
    try {
      await this.data.guardarHorario({ ...h, celdas });
    } catch (e) {
      console.error(e);
      await this.toast.mostrar('No se pudo guardar el horario');
    }
  }
}
