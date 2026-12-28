import type { OnInit } from '@angular/core';
import { Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonButton, IonInput } from '@ionic/angular/standalone';

import type { Asignatura } from '../../common/models/focusstudy.model';
import { COLORES } from '../../common/models/focusstudy.model';
import { DataService } from '../../services/data.service';
import { ToastService } from '../../services/toast.service';

/** Formulario de asignatura (nombre, profesor, color). Sirve para crear y para editar. */
@Component({
  selector: 'app-asignatura-form',
  standalone: true,
  imports: [FormsModule, IonInput, IonButton],
  template: `
    <div class="caja-form">
      <ion-input
        label="Nombre de la asignatura"
        labelPlacement="stacked"
        fill="outline"
        name="nombre"
        [(ngModel)]="nombre"
      ></ion-input>
      <ion-input
        label="Profesor/a"
        labelPlacement="stacked"
        fill="outline"
        name="profesor"
        [(ngModel)]="profesor"
      ></ion-input>
      <p class="etiqueta">Color de la asignatura</p>
      <div class="colores">
        @for (c of colores; track c) {
          <button
            type="button"
            class="color"
            [class.elegido]="color() === c"
            [style.background]="c"
            (click)="color.set(c)"
            [attr.aria-label]="'Color ' + c"
          ></button>
        }
      </div>
      <div class="acciones">
        <ion-button fill="clear" color="medium" (click)="cancelado.emit()">Cancelar</ion-button>
        <ion-button color="dark" [disabled]="guardando()" (click)="guardar()">Guardar</ion-button>
      </div>
    </div>
  `,
  styles: [
    `
      .caja-form {
        display: flex;
        flex-direction: column;
        gap: 12px;
        padding: 12px 0;
      }
      .etiqueta {
        margin: 4px 0 0;
        font-size: 0.8rem;
        color: var(--fs-gris);
      }
      .colores {
        display: flex;
        gap: 10px;
        flex-wrap: wrap;
      }
      .color {
        width: 32px;
        height: 32px;
        border-radius: 50%;
        border: 3px solid transparent;
        cursor: pointer;
      }
      .color.elegido {
        border-color: var(--fs-texto);
        box-shadow: 0 0 0 2px #fff inset;
      }
      .acciones {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
      }
    `,
  ],
})
export class AsignaturaFormComponent implements OnInit {
  asignatura = input<Asignatura | null | undefined>(null);
  guardado = output<string>();
  cancelado = output<void>();

  private data = inject(DataService);
  private toast = inject(ToastService);

  colores = COLORES;
  nombre = '';
  profesor = '';
  color = signal(COLORES[0]);
  guardando = signal(false);

  ngOnInit(): void {
    const a = this.asignatura();
    if (a) {
      this.nombre = a.nombre;
      this.profesor = a.profesor;
      this.color.set(a.color);
    }
  }

  async guardar(): Promise<void> {
    const nombre = (this.nombre ?? '').trim();
    if (!nombre) {
      await this.toast.mostrar('Escribe el nombre de la asignatura');
      return;
    }
    this.guardando.set(true);
    try {
      const datos = { nombre, profesor: (this.profesor ?? '').trim(), color: this.color() };
      const a = this.asignatura();
      if (a) {
        await this.data.actualizarAsignatura(a.id, datos);
        this.guardado.emit(a.id);
      } else {
        const id = await this.data.crearAsignatura(datos);
        this.guardado.emit(id);
      }
    } catch (e) {
      console.error(e);
      await this.toast.mostrar('No se pudo guardar la asignatura');
    } finally {
      this.guardando.set(false);
    }
  }
}
