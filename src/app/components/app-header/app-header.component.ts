import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonPopover,
  IonTitle,
  IonToolbar,
  MenuController,
} from '@ionic/angular/standalone';

import { textoDias, diasHasta } from '../../common/utils';
import { AgendaAvisosService } from '../../services/agenda-avisos.service';
import { DataService } from '../../services/data.service';
import { AvatarComponent } from '../avatar/avatar.component';
import { RecordatoriosComponent } from '../recordatorios/recordatorios.component';
import { SesionesComponent } from '../sesiones/sesiones.component';

/**
 * Cabecera única para toda la app:
 *  - logo (siempre lleva a /home)
 *  - título
 *  - campana opcional con los próximos exámenes (+ "Ver más" -> /notificaciones)
 *  - foto del usuario: al pulsarla se abre el menú (opciones, navegación y cerrar sesión)
 * Lo que pongas dentro de <app-header> aparece a la izquierda de la campana (p. ej. la rueda del horario).
 */
@Component({
  selector: 'app-header',
  standalone: true,
  imports: [
    RouterLink,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonIcon,
    IonPopover,
    IonContent,
    IonList,
    IonItem,
    IonLabel,
    AvatarComponent,
    SesionesComponent,
    RecordatoriosComponent,
  ],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar class="barra">
        <ion-buttons slot="start">
          <ion-button routerLink="/home" routerDirection="root" aria-label="Ir al inicio">
            <img class="logo logo-claro" src="assets/image/logo_horizontal.svg" alt="FocusStudy" />
            <img class="logo logo-oscuro" src="assets/image/logo_horizontal_oscuro.svg" alt="FocusStudy" />
          </ion-button>
        </ion-buttons>
        <ion-title>{{ titulo() }}</ion-title>
        <ion-buttons slot="end">
          <ng-content></ng-content>
          @if (campana()) {
            <ion-button (click)="abrirCampana($event)" aria-label="Avisos" class="btn-campana">
              <ion-icon slot="icon-only" name="notifications-outline"></ion-icon>
              @if (data.proximos().length > 0 || data.haySesionPendiente() || avisos.visibles().length > 0) {
                <span class="punto"></span>
              }
            </ion-button>
          }
          <ion-button (click)="abrirMenu()" aria-label="Abrir menú de usuario">
            <app-avatar [tam]="34" />
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-popover
      class="popover-campana"
      [isOpen]="campanaAbierta()"
      [event]="evento()"
      (didDismiss)="campanaAbierta.set(false)"
    >
      <ng-template>
        <ion-content>
          <app-sesiones />
          <app-recordatorios [ocultarVacio]="true" />
          <ion-list lines="full">
            @if (data.proximos().length === 0) {
              <ion-item lines="none"><ion-label>No tienes exámenes cerca. ¡Todo al día!</ion-label></ion-item>
            }
            @for (e of primeros(); track e.id) {
              <ion-item
                button
                class="item-aviso"
                [attr.data-nivel]="data.nivelAviso(e)"
                [routerLink]="['/detalle-examen', e.id]"
                (click)="campanaAbierta.set(false)"
              >
                <ion-label>
                  <h3>{{ e.nombre }}</h3>
                  <p>{{ data.nombreAsignatura(e.asignaturaId) }} · {{ texto(e.fecha) }}</p>
                </ion-label>
              </ion-item>
            }
            <ion-item button routerLink="/notificaciones" lines="none" (click)="campanaAbierta.set(false)">
              <ion-label color="primary">Ver más</ion-label>
            </ion-item>
          </ion-list>
        </ion-content>
      </ng-template>
    </ion-popover>
  `,
  styles: [
    `
      .barra {
        --background: #fff;
        --color: #0f1b3d;
        --border-color: #e2e8f0;
        --border-width: 0 0 1px 0;
        --border-style: solid;
      }
      ion-button {
        --color: #0f1b3d;
      }
      /* Título centrado en toda la cabecera (el logo y los botones quedan a los lados) */
      ion-title {
        position: absolute;
        inset: 0;
        width: 100%;
        padding: 0 120px;
        text-align: center;
        font-weight: 700;
      }
      /* En el móvil no cabe centrado: va entre el logo y los botones para no taparse */
      @media (max-width: 700px) {
        ion-title {
          position: static;
          padding: 0 4px;
          font-size: 1rem !important;
          letter-spacing: 0;
        }
      }
      .logo {
        height: 34px;
        width: auto;
      }
      .logo-oscuro {
        display: none;
      }
      :host-context(html.tema-oscuro) .barra {
        --background: #0f1b3d;
        --color: #e6edf7;
        --border-color: #26334f;
      }
      :host-context(html.tema-oscuro) ion-button {
        --color: #e6edf7;
      }
      :host-context(html.tema-oscuro) .logo-claro {
        display: none;
      }
      :host-context(html.tema-oscuro) .logo-oscuro {
        display: block;
      }
      .btn-campana {
        position: relative;
      }
      .punto {
        position: absolute;
        top: 10px;
        right: 8px;
        width: 9px;
        height: 9px;
        border-radius: 50%;
        background: #ef4444;
      }
    `,
  ],
})
export class AppHeaderComponent {
  titulo = input<string>('');
  campana = input<boolean>(false);

  protected data = inject(DataService);
  protected avisos = inject(AgendaAvisosService);
  private menu = inject(MenuController);

  campanaAbierta = signal(false);
  evento = signal<Event | undefined>(undefined);

  primeros = computed(() => this.data.proximos().slice(0, 3));

  texto(fecha: string): string {
    return textoDias(diasHasta(fecha));
  }

  abrirCampana(ev: Event): void {
    this.avisos.actualizarHoy();
    this.evento.set(ev);
    this.campanaAbierta.set(true);
  }

  /** La foto del usuario ES el menú hamburguesa. */
  async abrirMenu(): Promise<void> {
    await this.menu.open('principal');
  }
}
