import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { IonButton, IonContent, IonInput, IonSelect, IonSelectOption } from '@ionic/angular/standalone';

import type { Evaluacion, Sesion } from '../../common/models/focusstudy.model';
import { COLORES, DIFICULTADES, EVALUACIONES, FORMATOS } from '../../common/models/focusstudy.model';
import { fechaISO, formatoFecha } from '../../common/utils';
import { AppHeaderComponent } from '../../components/app-header/app-header.component';
import { DataService } from '../../services/data.service';
import { ToastService } from '../../services/toast.service';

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
  private toast = inject(ToastService);

  evaluaciones = EVALUACIONES;

  formatos = FORMATOS;
  dificultades = DIFICULTADES;
  formato: string = FORMATOS[0];
  dificultad: string = DIFICULTADES[1];
  asignaturaId = '';
  nombre = '';
  evaluacion: Evaluacion = EVALUACIONES[0];
  fecha = '';
  peso: number | null = null;
  notaMinima: number | null = 5;
  duracionMin: number | null = null;
  minutosDia: number | null = null;

  // Días de estudio
  semana = [
    { n: 1, t: 'L' },
    { n: 2, t: 'M' },
    { n: 3, t: 'X' },
    { n: 4, t: 'J' },
    { n: 5, t: 'V' },
    { n: 6, t: 'S' },
    { n: 0, t: 'D' },
  ];
  diasElegidos: number[] = [];
  horaEstudio = '17:00';
  sesiones: Sesion[] = [];
  formatoFecha = formatoFecha;

  alternarDia(n: number): void {
    this.diasElegidos = this.diasElegidos.includes(n)
      ? this.diasElegidos.filter((d) => d !== n)
      : [...this.diasElegidos, n];
    this.generarSesiones();
  }

  /** Crea una sesión por cada día elegido, desde hoy hasta el día antes del examen. */
  generarSesiones(cambiarHoras = false): void {
    const horas = new Map(cambiarHoras ? [] : this.sesiones.map((s) => [s.fecha, s.hora]));
    const lista: Sesion[] = [];
    const noPuedo = new Set(this.data.plan().diasNo);
    const d = new Date();
    for (let i = 0; this.fecha && i < 366 && fechaISO(d) < this.fecha; i++) {
      const f = fechaISO(d);
      if (this.diasElegidos.includes(d.getDay()) && !noPuedo.has(f)) {
        lista.push({ fecha: f, hora: horas.get(f) ?? this.horaEstudio, estado: 'pendiente' });
      }
      d.setDate(d.getDate() + 1);
    }
    this.sesiones = lista;
  }

  quitarSesion(s: Sesion): void {
    this.sesiones = this.sesiones.filter((x) => x !== s);
  }

  colores = COLORES;
  creandoAsignatura = signal(false);
  guardando = signal(false);

  // Datos de la asignatura nueva (se crea al pulsar "Crear examen", junto con el examen)
  nuevaNombre = '';
  nuevaProfesor = '';
  nuevaColor = signal(COLORES[0]);

  async guardar(): Promise<void> {
    const nueva = this.creandoAsignatura();
    if (nueva && !this.nuevaNombre.trim()) {
      await this.toast.mostrar('Escribe el nombre de la nueva asignatura');
      return;
    }
    if ((!nueva && !this.asignaturaId) || !this.nombre.trim()) {
      await this.toast.mostrar('Elige la asignatura y escribe el nombre del examen');
      return;
    }
    const peso = Number(this.peso ?? 0);
    const min = Number(this.notaMinima ?? 0);
    if (peso < 0 || peso > 100) {
      await this.toast.mostrar('El peso debe estar entre 0 y 100 %');
      return;
    }
    if (min < 0 || min > 10) {
      await this.toast.mostrar('La nota mínima debe estar entre 0 y 10');
      return;
    }
    this.guardando.set(true);
    try {
      // 1) Si la asignatura es nueva, se crea primero y se usa su id para el examen
      let asignaturaId = this.asignaturaId;
      if (nueva) {
        // Si ya existe (o el intento anterior se quedó a medias), se usa esa en vez de duplicarla
        asignaturaId =
          this.data.asignaturaPorNombre(this.nuevaNombre)?.id ??
          (await conTiempo(
            this.data.crearAsignatura({
              nombre: this.nuevaNombre.trim(),
              profesor: this.nuevaProfesor.trim(),
              color: this.nuevaColor(),
            }),
          ));
      }
      // 2) Se crea el examen enlazado a esa asignatura
      const id = await conTiempo(
        this.data.crearExamen({
          asignaturaId,
          nombre: this.nombre.trim(),
          evaluacion: this.evaluacion,
          fecha: this.fecha,
          formato: this.formato,
          dificultad: this.dificultad,
          peso,
          notaMinima: min,
          duracionMin: this.duracionMin ? Number(this.duracionMin) : null,
          minutosDia: this.minutosDia ? Number(this.minutosDia) : null,
          sesiones: this.sesiones,
        }),
      );
      await this.router.navigate(['/detalle-examen', id], { queryParams: { filtro: 'Todos' }, replaceUrl: true });
    } catch (e) {
      console.error(e);
      if (e instanceof Error && e.message === 'tiempo-agotado') {
        await this.toast.mostrar(
          'Firebase no responde. Revisa tu conexión y mira en «Mis exámenes» antes de volver a crearlo: puede guardarse solo al recuperarla.',
          6000,
        );
      } else {
        await this.toast.mostrar('No se pudo guardar el examen');
      }
    } finally {
      this.guardando.set(false);
    }
  }
}
