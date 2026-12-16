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
import { COLORES, EVALUACIONES, Evaluacion } from '../../common/models/focusstudy.model';
import { AppHeaderComponent } from '../../components/app-header/app-header.component';

/** Si Firestore no responde a tiempo, deja de esperar y lanza un error. */
function conTiempo<T>(promesa: Promise<T>, ms = 10000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('tiempo-agotado')), ms);
    promesa.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}

@Component({
  selector: 'app-nuevo-examen',
  templateUrl: './nuevo-examen.page.html',
  standalone: true,
  imports: [FormsModule, RouterLink, IonContent, IonInput, IonSelect, IonSelectOption, IonButton, AppHeaderComponent],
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
  duracionMin: number | null = null;
  minutosDia: number | null = null;

  colores = COLORES;
  creandoAsignatura = signal(false);
  guardando = signal(false);

  // Datos de la asignatura nueva (se crea al pulsar "Crear examen", junto con el examen)
  nuevaNombre = '';
  nuevaProfesor = '';
  nuevaColor = signal(COLORES[0]);

  async guardar() {
    const nueva = this.creandoAsignatura();
    if (nueva && !this.nuevaNombre.trim()) {
      await this.aviso('Escribe el nombre de la nueva asignatura');
      return;
    }
    if ((!nueva && !this.asignaturaId) || !this.nombre.trim()) {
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
      // 1) Si la asignatura es nueva, se crea primero y se usa su id para el examen
      let asignaturaId = this.asignaturaId;
      if (nueva) {
        asignaturaId = await conTiempo(
          this.data.crearAsignatura({
            nombre: this.nuevaNombre.trim(),
            profesor: this.nuevaProfesor.trim(),
            color: this.nuevaColor(),
          }),
        );
      }
      // 2) Se crea el examen enlazado a esa asignatura
      const id = await conTiempo(
        this.data.crearExamen({
          asignaturaId,
          nombre: this.nombre.trim(),
          evaluacion: this.evaluacion,
          fecha: this.fecha,
          peso,
          notaMinima: min,
          duracionMin: this.duracionMin ? Number(this.duracionMin) : null,
          minutosDia: this.minutosDia ? Number(this.minutosDia) : null,
        }),
      );
      await this.router.navigate(['/detalle-examen', id], { queryParams: { filtro: 'Todos' }, replaceUrl: true });
    } catch (e) {
      console.error(e);
      if (e instanceof Error && e.message === 'tiempo-agotado') {
        await this.aviso('Firebase no responde. Revisa que Firestore esté creado y tu conexión.');
      } else {
        await this.aviso('No se pudo guardar el examen');
      }
    } finally {
      this.guardando.set(false);
    }
  }

  private async aviso(message: string) {
    const t = await this.toast.create({ message, duration: 3500, position: 'bottom' });
    await t.present();
  }
}
