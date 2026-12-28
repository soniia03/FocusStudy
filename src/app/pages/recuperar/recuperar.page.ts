import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { IonButton, IonContent, IonIcon, IonInput } from '@ionic/angular/standalone';

import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-recuperar',
  templateUrl: './recuperar.page.html',
  standalone: true,
  imports: [FormsModule, RouterLink, IonContent, IonIcon, IonInput, IonButton],
})
export class RecuperarPage {
  private auth = inject(AuthService);

  email = '';
  error = signal('');
  enviado = signal(false);
  cargando = signal(false);

  async enviar(): Promise<void> {
    if (!this.email.trim()) {
      this.error.set('Escribe tu correo.');
      return;
    }
    this.error.set('');
    this.cargando.set(true);
    try {
      await this.auth.recuperar(this.email);
      this.enviado.set(true);
    } catch (e) {
      this.error.set(this.auth.mensajeError(e));
    } finally {
      this.cargando.set(false);
    }
  }
}
