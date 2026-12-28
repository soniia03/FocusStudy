import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { IonButton, IonContent, IonIcon, IonInput, IonInputPasswordToggle } from '@ionic/angular/standalone';

import { BotonGoogleComponent } from '../../components/boton-google/boton-google.component';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-registro',
  templateUrl: './registro.page.html',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    IonContent,
    IonIcon,
    IonInput,
    IonInputPasswordToggle,
    IonButton,
    BotonGoogleComponent,
  ],
})
export class RegistroPage {
  private auth = inject(AuthService);
  private router = inject(Router);

  nombre = '';
  email = '';
  password = '';
  repetir = '';
  /** Casilla "Acepto los términos y condiciones": sin marcarla no se crea la cuenta. */
  acepto = false;
  /** Se pone a true al llegar al final de los términos. */
  leido = signal(false);
  error = signal('');
  cargando = signal(false);

  comprobarLectura(ev: Event): void {
    const caja = ev.target as HTMLElement;
    if (caja.scrollTop + caja.clientHeight >= caja.scrollHeight - 5) this.leido.set(true);
  }

  async google(): Promise<void> {
    if (!this.acepto) {
      this.error.set('Marca "Acepto los términos y condiciones" para crear la cuenta.');
      return;
    }
    this.error.set('');
    this.cargando.set(true);
    try {
      await this.auth.entrarConGoogle();
      await this.router.navigate(['/usuario'], { replaceUrl: true });
    } catch (e) {
      this.error.set(this.auth.mensajeError(e));
    } finally {
      this.cargando.set(false);
    }
  }

  async registrar(): Promise<void> {
    if (!this.nombre.trim() || !this.email.trim() || !this.password) {
      this.error.set('Rellena nombre, correo y contraseña.');
      return;
    }
    if (this.password.length < 6) {
      this.error.set('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (this.password !== this.repetir) {
      this.error.set('Las contraseñas no coinciden.');
      return;
    }
    if (!this.acepto) {
      this.error.set('Marca "Acepto los términos y condiciones" para crear la cuenta.');
      return;
    }
    this.error.set('');
    this.cargando.set(true);
    try {
      await this.auth.registrar(this.nombre, this.email, this.password);
      await this.router.navigate(['/usuario'], { replaceUrl: true });
    } catch (e) {
      this.error.set(this.auth.mensajeError(e));
    } finally {
      this.cargando.set(false);
    }
  }
}
