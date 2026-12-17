import { Component, inject } from '@angular/core';
import { IonApp, IonRouterOutlet } from '@ionic/angular/standalone';
import { MenuComponent } from './components/menu/menu.component';
import { registrarIconos } from './common/icons';
import { AuthService } from './services/auth.service';
import { DataService } from './services/data.service';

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
  // Se inyecta aquí para aplicar el tema nada más abrir la app.

  constructor() {
    registrarIconos();
  }
}
