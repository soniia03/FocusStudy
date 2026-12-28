import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import {
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonMenu,
  IonMenuToggle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { filter, map } from 'rxjs';

import { AuthService } from '../../services/auth.service';
import { AvatarComponent } from '../avatar/avatar.component';

/** Menú del usuario: se abre al pulsar la foto de la cabecera. */
@Component({
  selector: 'app-menu',
  templateUrl: './menu.component.html',
  standalone: true,
  imports: [
    IonMenu,
    IonHeader,
    IonToolbar,
    IonContent,
    IonList,
    IonListHeader,
    IonItem,
    IonIcon,
    IonLabel,
    IonMenuToggle,
    RouterLink,
    RouterLinkActive,
    AvatarComponent,
  ],
})
export class MenuComponent {
  protected auth = inject(AuthService);
  private router = inject(Router);

  private url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  enlaces = [
    { texto: 'Inicio', ruta: '/home', icono: 'home-outline' },
    { texto: 'Mis exámenes', ruta: '/lista-examenes/Todos', icono: 'document-text-outline' },
    { texto: 'Nuevo examen', ruta: '/nuevo-examen', icono: 'add-circle-outline' },
    { texto: 'Mis asignaturas', ruta: '/asignaturas', icono: 'school-outline' },
    { texto: 'Mi horario', ruta: '/horario', icono: 'time-outline' },
    { texto: 'Notificaciones', ruta: '/notificaciones', icono: 'notifications-outline' },
    { texto: 'Pomodoro', ruta: '/pomodoro', icono: 'timer-outline' },
    { texto: 'Plan de estudio', ruta: '/plan', icono: 'calendar-outline' },
    { texto: 'Estadísticas y racha', ruta: '/estadisticas', icono: 'stats-chart-outline' },
    { texto: 'Repaso de fallos', ruta: '/repaso', icono: 'book-outline' },
    { texto: 'Añadir ficha compartida', ruta: '/importar', icono: 'add-circle-outline' },
    { texto: 'Mi usuario (foto y datos)', ruta: '/usuario', icono: 'person-outline' },
  ];

  /** Opción extra según la pantalla en la que estés. */
  contextual = computed(() => {
    const u = this.url();
    if (u.startsWith('/horario') || u.startsWith('/asignatura')) {
      return [{ texto: 'Nueva asignatura', ruta: '/asignaturas', query: { nueva: '1' }, icono: 'add-circle-outline' }];
    }
    return [];
  });

  async salir(): Promise<void> {
    await this.auth.salir();
    await this.router.navigate(['/login'], { replaceUrl: true });
  }
}
