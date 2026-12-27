import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { IonButton, IonContent, IonInput, IonInputPasswordToggle } from '@ionic/angular/standalone';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  standalone: true,
  imports: [FormsModule, RouterLink, IonContent, IonInput, IonInputPasswordToggle, IonButton],
})
export class LoginPage {
  private auth = inject(AuthService);
  private router = inject(Router);

  email = '';
  password = '';
  error = signal('');
  cargando = signal(false);

  async google() {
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

  async entrar() {
    if (!this.email.trim() || !this.password) {
      this.error.set('Escribe tu correo y tu contraseña.');
      return;
    }
    this.error.set('');
    this.cargando.set(true);
    try {
      await this.auth.entrar(this.email, this.password);
      await this.router.navigate(['/usuario'], { replaceUrl: true });
    } catch (e) {
      this.error.set(this.auth.mensajeError(e));
    } finally {
      this.cargando.set(false);
    }
  }
}
