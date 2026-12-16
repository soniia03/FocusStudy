import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  IonButton,
  IonContent,
  IonInput,
  IonSelect,
  IonSelectOption,
  ToastController,
} from '@ionic/angular/standalone';
import { DataService } from '../../services/data.service';
import { EVALUACIONES, Evaluacion } from '../../common/models/focusstudy.model';
import { AppHeaderComponent } from '../../components/app-header/app-header.component';
import { AsignaturaFormComponent } from '../../components/asignatura-form/asignatura-form.component';

@Component({
  selector: 'app-nuevo-examen',
  templateUrl: './nuevo-examen.page.html',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    IonContent,
    IonInput,
    IonSelect,
    IonSelectOption,
    IonButton,
    AppHeaderComponent,
    AsignaturaFormComponent,
  ],
})
export class NuevoExamenPage {
  protected data = inject(DataService);
  private router = inject(Router);
  private toast = inject(ToastController);

  evaluaciones = EVALUACIONES;

  asignaturaId = '';
  nombre = '';
  evaluacion: Evaluacion = EVALUACIONES[0];
  fecha = '';
  peso: number | null = null;
  notaMinima: number | null = 5;

  creandoAsignatura = signal(false);
  guardando = signal(false);

  /** Al crear una asignatura nueva desde este formulario, se selecciona sola. */
  asignaturaCreada(id: string) {
    this.asignaturaId = id;
    this.creandoAsignatura.set(false);
  }

  async guardar() {
    if (!this.asignaturaId || !this.nombre.trim()) {
      await this.aviso('Elige la asignatura y escribe el nombre del examen');
      return;
    }
    const peso = Number(this.peso ?? 0);
    const min = Number(this.notaMinima ?? 0);
    if (peso < 0 || peso > 100) {
      await this.aviso('El peso debe estar entre 0 y 100 %');
      return;
    }
    if (min < 0 || min > 10) {
      await this.aviso('La nota mínima debe estar entre 0 y 10');
      return;
    }
    this.guardando.set(true);
    try {
      const id = await this.data.crearExamen({
        asignaturaId: this.asignaturaId,
        nombre: this.nombre.trim(),
        evaluacion: this.evaluacion,
        fecha: this.fecha,
        peso,
        notaMinima: min,
      });
      await this.router.navigate(['/detalle-examen', id], { queryParams: { filtro: 'Todos' }, replaceUrl: true });
    } catch (e) {
      console.error(e);
      await this.aviso('No se pudo guardar el examen');
    } finally {
      this.guardando.set(false);
    }
  }

  private async aviso(message: string) {
    const t = await this.toast.create({ message, duration: 2400, position: 'bottom' });
    await t.present();
  }
}
