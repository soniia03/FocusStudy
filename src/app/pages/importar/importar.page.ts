import type { OnInit } from '@angular/core';
import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { IonContent } from '@ionic/angular/standalone';

import type { FichaCompartida } from '../../common/compartir';
import { leerCodigo } from '../../common/compartir';
import { formatoFecha } from '../../common/utils';
import { AppHeaderComponent } from '../../components/app-header/app-header.component';
import { CompartirService } from '../../services/compartir.service';

@Component({
  selector: 'app-importar',
  standalone: true,
  imports: [IonContent, AppHeaderComponent],
  template: `
    <app-header titulo="Añadir ficha compartida"></app-header>
    <ion-content class="fondo-app">
      <div class="contenedor">
        <section class="seccion">
          <label for="codigo">Código o enlace que te han pasado</label>
          <input
            id="codigo"
            type="text"
            autocapitalize="characters"
            style="width: 100%; box-sizing: border-box; padding: 10px"
            [value]="codigo()"
            (input)="codigo.set($any($event.target).value); ficha.set(null)"
          />
          <button type="button" class="opcion-repaso" [disabled]="ocupado()" (click)="buscar()">Buscar</button>
          @if (error()) {
            <p role="alert" style="color: var(--fs-rojo)">{{ error() }}</p>
          }
        </section>
        @if (ficha(); as f) {
          <section class="seccion">
            <p class="t-asig">{{ f.asignatura.nombre }} · {{ f.examen.evaluacion }}</p>
            <h3>{{ f.examen.nombre }}</h3>
            <p>
              {{ fecha(f.examen.fecha) }} · {{ f.examen.fichas.length }} fichas · {{ f.examen.tareas.length }} tareas
            </p>
            <button type="button" class="opcion-repaso" [disabled]="ocupado()" (click)="anadir(f)">
              Añadir a mis exámenes
            </button>
          </section>
        }
      </div>
    </ion-content>
  `,
})
export class ImportarPage implements OnInit {
  private compartir = inject(CompartirService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  fecha = formatoFecha;
  codigo = signal('');
  ficha = signal<FichaCompartida | null>(null);
  error = signal('');
  ocupado = signal(false);

  ngOnInit(): void {
    const c = this.route.snapshot.paramMap.get('codigo');
    if (c) {
      this.codigo.set(c);
      void this.buscar();
    }
  }

  async buscar(): Promise<void> {
    const c = leerCodigo(this.codigo());
    if (!c) return;
    await this.intentar(async () => this.ficha.set(await this.compartir.leer(c)));
  }

  async anadir(f: FichaCompartida): Promise<void> {
    await this.intentar(async () => {
      const id = await this.compartir.importar(f);
      this.ficha.set(null);
      this.codigo.set('');
      await this.router.navigate(['/detalle-examen', id]);
    });
  }

  private async intentar(tarea: () => Promise<unknown>) {
    this.error.set('');
    this.ocupado.set(true);
    try {
      await tarea();
    } catch (e) {
      console.error(e);
      this.error.set(e instanceof Error ? e.message : 'No se pudo completar.');
    } finally {
      this.ocupado.set(false);
    }
  }
}
