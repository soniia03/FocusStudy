import { Component, inject } from '@angular/core';
import { IonApp, IonRouterOutlet } from '@ionic/angular/standalone';

import { registrarIconos } from './common/icons';
import { MenuComponent } from './components/menu/menu.component';
import { AuthService } from './services/auth.service';
import { AvisosMovilService } from './services/avisos-movil.service';
import { DataService } from './services/data.service';
import { TemaService } from './services/tema.service';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  standalone: true,
  imports: [IonApp, IonRouterOutlet, MenuComponent],
})
export class AppComponent {
  protected auth = inject(AuthService);
  // Se inyecta aquí para que empiece a escuchar Firestore en cuanto hay sesión.
  private data = inject(DataService);
  // Se inyecta aquí para aplicar el tema (claro / modo descanso) nada más abrir la app.
  private tema = inject(TemaService);

  // Programa las notificaciones del móvil en cuanto hay exámenes.
  private avisos = inject(AvisosMovilService);

  constructor() {
    registrarIconos();
  }
}
