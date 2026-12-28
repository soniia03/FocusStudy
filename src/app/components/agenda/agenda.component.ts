import { Component, computed, inject, signal } from '@angular/core';

import { entenderAgenda } from '../../common/agenda';
import type { Apunte } from '../../common/models/focusstudy.model';
import { etiquetaDia, porFecha } from '../../common/utils';
import { DataService } from '../../services/data.service';

@Component({
  selector: 'app-agenda',
  standalone: true,
  imports: [],
  styles: [
    `
      .fila-nueva {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
        margin-bottom: 6px;
      }
      .fila-nueva input[type='text'] {
        flex: 1 1 200px;
      }
      input {
        padding: 10px 12px;
        border: 1px solid var(--fs-borde-fuerte);
        border-radius: 10px;
        font-size: 15px;
        background: var(--fs-tarjeta);
        color: var(--fs-texto);
      }
      .btn {
        padding: 10px 16px;
        border: 0;
        border-radius: 10px;
        background: var(--fs-cta);
        color: var(--fs-cta-texto);
        font-weight: 600;
        cursor: pointer;
      }
      .lista {
        list-style: none;
        margin: 10px 0 0;
        padding: 0;
      }
      .lista li {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 8px 0;
        border-bottom: 1px solid var(--fs-borde);
      }
      .lista .texto {
        flex: 1;
      }
      .lista .hecho .texto {
        text-decoration: line-through;
        opacity: 0.6;
      }
      .lista input[type='date'] {
        padding: 6px 8px;
        font-size: 13px;
      }
      .borrar {
        border: 0;
        background: transparent;
        cursor: pointer;
        font-size: 16px;
      }
      .pista {
        display: block;
        margin: 4px 0;
        color: var(--fs-primario);
      }
      .error {
        color: var(--fs-rojo);
      }
    `,
  ],
  template: `
    <section class="seccion">
      <h3>Mi agenda</h3>
      <div class="fila-nueva">
        <input
          type="text"
          placeholder="Ej: el viernes repasar el tema 3"
          aria-label="Nueva tarea de agenda"
          [value]="entrada()"
          (input)="entrada.set($any($event.target).value)"
          (keydown.enter)="anadir()"
        />
        <input
          type="date"
          aria-label="Día"
          [value]="fechaFinal()"
          (change)="fechaManual.set($any($event.target).value)"
        />
        <button type="button" class="btn" (click)="anadir()">Añadir</button>
      </div>
      @if (entrada().trim()) {
        <small class="pista">
          @if (fechaManual()) {
            Día elegido por ti: {{ etiqueta(fechaFinal()) }}
          } @else if (entendido().detectada) {
            Se pondrá el {{ etiqueta(fechaFinal()) }}
          } @else {
            No he visto ningún día: se pondrá hoy ({{ etiqueta(fechaFinal()) }}). Puedes cambiarlo arriba.
          }
        </small>
      }
      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }

      @if (pendientes().length === 0 && hechos().length === 0) {
        <p class="ayuda">Aún no tienes nada en la agenda.</p>
      }

      <ul class="lista">
        @for (a of pendientes(); track a.id) {
          <li>
            <input type="checkbox" [checked]="a.hecho" (change)="alternar(a)" [attr.aria-label]="'Marcar ' + a.texto" />
            <span class="texto">{{ a.texto }}</span>
            <input
              type="date"
              [value]="a.fecha"
              (change)="cambiarFecha(a, $any($event.target).value)"
              aria-label="Cambiar día"
            />
            <button type="button" class="borrar" (click)="borrar(a)" aria-label="Borrar">🗑</button>
          </li>
        }
        @for (a of hechos(); track a.id) {
          <li class="hecho">
            <input
              type="checkbox"
              [checked]="a.hecho"
              (change)="alternar(a)"
              [attr.aria-label]="'Desmarcar ' + a.texto"
            />
            <span class="texto">{{ a.texto }} · {{ etiqueta(a.fecha) }}</span>
            <button type="button" class="borrar" (click)="borrar(a)" aria-label="Borrar">🗑</button>
          </li>
        }
      </ul>
    </section>
  `,
})
export class AgendaComponent {
  private data = inject(DataService);

  entrada = signal('');
  /** Día elegido a mano: si está puesto, manda sobre el que entiende el texto. */
  fechaManual = signal('');
  error = signal('');

  entendido = computed(() => entenderAgenda(this.entrada(), new Date()));
  fechaFinal = computed(() => this.fechaManual() || this.entendido().fecha);

  pendientes = computed(() =>
    this.data
      .agenda()
      .filter((a) => !a.hecho)
      .sort(porFecha),
  );
  hechos = computed(() =>
    this.data
      .agenda()
      .filter((a) => a.hecho)
      .sort((a, b) => porFecha(b, a)),
  );

  protected etiqueta = etiquetaDia;

  async anadir(): Promise<void> {
    const texto = this.entendido().texto;
    if (!texto) return;
    this.error.set('');
    try {
      await this.data.crearApunte(texto, this.fechaFinal());
      this.entrada.set('');
      this.fechaManual.set('');
    } catch (e) {
      console.error(e);
      this.error.set('No se pudo guardar. Revisa tu conexión.');
    }
  }

  async alternar(a: Apunte): Promise<void> {
    await this.cambiar(a, { hecho: !a.hecho });
  }

  async cambiarFecha(a: Apunte, fecha: string): Promise<void> {
    if (!fecha) return;
    await this.cambiar(a, { fecha });
  }

  async borrar(a: Apunte): Promise<void> {
    this.error.set('');
    try {
      await this.data.borrarApunte(a);
    } catch (e) {
      console.error(e);
      this.error.set('No se pudo borrar.');
    }
  }

  private async cambiar(a: Apunte, cambios: Partial<Apunte>) {
    this.error.set('');
    try {
      await this.data.cambiarApunte(a, cambios);
    } catch (e) {
      console.error(e);
      this.error.set('No se pudo guardar el cambio.');
    }
  }
}
