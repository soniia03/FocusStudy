import { Injectable, inject } from '@angular/core';
import { ToastController } from '@ionic/angular/standalone';

/** Mensajes breves que salen abajo de la pantalla. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private toast = inject(ToastController);

  async mostrar(message: string, duration = 2600): Promise<void> {
    const t = await this.toast.create({ message, duration, position: 'bottom' });
    await t.present();
  }
}
