import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ActionSheetController, IonButton, IonContent, IonIcon, ToastController } from '@ionic/angular/standalone';
import { AuthService } from '../../services/auth.service';
import { DataService } from '../../services/data.service';
import { redimensionarImagen } from '../../common/utils';
import { AppHeaderComponent } from '../../components/app-header/app-header.component';
import { AvatarComponent } from '../../components/avatar/avatar.component';

@Component({
  selector: 'app-usuario',
  templateUrl: './usuario.page.html',
  standalone: true,
  imports: [RouterLink, IonContent, IonButton, IonIcon, AppHeaderComponent, AvatarComponent],
})
export class UsuarioPage {
  protected auth = inject(AuthService);
  protected data = inject(DataService);
  private router = inject(Router);
  private sheet = inject(ActionSheetController);
  private toast = inject(ToastController);

  viendoFoto = signal(false);
  guardando = signal(false);

  tieneFoto = computed(() => !!this.auth.perfil()?.foto);

  /** Menú tipo WhatsApp: ver, tomar, subir o borrar la foto. */
  async opcionesFoto(camara: HTMLInputElement, galeria: HTMLInputElement) {
    const botones = [];
    if (this.tieneFoto()) botones.push({ text: 'Ver foto', icon: 'eye-outline', handler: () => this.viendoFoto.set(true) });
    botones.push({ text: 'Tomar foto', icon: 'camera-outline', handler: () => camara.click() });
    botones.push({ text: 'Subir foto', icon: 'image-outline', handler: () => galeria.click() });
    if (this.tieneFoto()) {
      botones.push({ text: 'Borrar foto', icon: 'trash-outline', role: 'destructive', handler: () => void this.borrarFoto() });
    }
    botones.push({ text: 'Cancelar', icon: 'close-outline', role: 'cancel', handler: () => {} });
    const sh = await this.sheet.create({ header: 'Foto de perfil', buttons: botones });
    await sh.present();
  }

  async fotoElegida(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.guardando.set(true);
    try {
      const dataUrl = await redimensionarImagen(file, 256);
      await this.auth.guardarFoto(dataUrl);
      await this.aviso('Foto actualizada');
    } catch (e) {
      console.error(e);
      await this.aviso('No se pudo guardar la foto');
    } finally {
      this.guardando.set(false);
    }
  }

  async borrarFoto() {
    try {
      await this.auth.guardarFoto('');
      await this.aviso('Foto eliminada');
    } catch (e) {
      console.error(e);
      await this.aviso('No se pudo borrar la foto');
    }
  }

  async cerrarSesion() {
    await this.auth.salir();
    await this.router.navigate(['/login'], { replaceUrl: true });
  }

  private async aviso(message: string) {
    const t = await this.toast.create({ message, duration: 2200, position: 'bottom' });
    await t.present();
  }
}
