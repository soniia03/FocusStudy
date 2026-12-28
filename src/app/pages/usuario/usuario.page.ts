import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ActionSheetController, IonButton, IonContent, IonIcon } from '@ionic/angular/standalone';

import type { Animo } from '../../common/models/focusstudy.model';
import { fechaISO, redimensionarImagen } from '../../common/utils';
import { AgendaComponent } from '../../components/agenda/agenda.component';
import { AppHeaderComponent } from '../../components/app-header/app-header.component';
import { AvatarComponent } from '../../components/avatar/avatar.component';
import { AuthService } from '../../services/auth.service';
import { DataService } from '../../services/data.service';
import type { Apariencia } from '../../services/tema.service';
import { TemaService } from '../../services/tema.service';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-usuario',
  templateUrl: './usuario.page.html',
  standalone: true,
  imports: [RouterLink, IonContent, IonButton, IonIcon, AppHeaderComponent, AvatarComponent, AgendaComponent],
})
export class UsuarioPage {
  protected auth = inject(AuthService);
  protected data = inject(DataService);
  protected tema = inject(TemaService);
  private router = inject(Router);
  private sheet = inject(ActionSheetController);
  private toast = inject(ToastService);

  readonly opcionesTema: { id: Apariencia; emoji: string; texto: string }[] = [
    { id: 'auto', emoji: '🌗', texto: 'Automático' },
    { id: 'claro', emoji: '☀️', texto: 'Claro' },
    { id: 'descanso', emoji: '🌙', texto: 'Descanso' },
  ];

  readonly animos: { id: Animo; emoji: string; texto: string }[] = [
    { id: 'genial', emoji: '😄', texto: 'Genial' },
    { id: 'bien', emoji: '🙂', texto: 'Bien' },
    { id: 'normal', emoji: '😐', texto: 'Normal' },
    { id: 'cansado', emoji: '😴', texto: 'Cansado/a' },
    { id: 'agobiado', emoji: '😰', texto: 'Agobiado/a' },
  ];

  readonly consejos: Record<Animo, { titulo: string; ideas: string[] }> = {
    genial: {
      titulo: '¡Aprovecha esta energía!',
      ideas: [
        'Empieza por la tarea más difícil del examen más cercano.',
        'Haz un Pomodoro largo (35-45 min).',
        'Adelanta una tarea de tu checklist.',
      ],
    },
    bien: {
      titulo: 'Buen momento para avanzar',
      ideas: [
        'Haz un Pomodoro normal de 25 min.',
        'Repasa lo que ya estudiaste y marca tareas hechas.',
        'Revisa tu plan de estudio de esta semana.',
      ],
    },
    normal: {
      titulo: 'Empieza poco a poco',
      ideas: [
        'Un Pomodoro corto de 15 min para arrancar.',
        'Elige una tarea pequeña y fácil de terminar.',
        'Deja el móvil lejos mientras estudias.',
      ],
    },
    cansado: {
      titulo: 'Cuida tu energía',
      ideas: [
        'Haz un descanso de 10 minutos: agua y estirar.',
        'Repasa con esquemas o tarjetas, sin teoría nueva.',
        'Si puedes, mueve el estudio difícil a otro día en tu plan.',
      ],
    },
    agobiado: {
      titulo: 'Respira, vamos paso a paso',
      ideas: [
        'Elige UNA sola tarea y haz solo 10 minutos.',
        'Escribe lo que tienes pendiente y ordénalo por fecha.',
        'Marca en el plan los días que no puedes, así sabes cuánto tienes realmente.',
      ],
    },
  };

  /** El ánimo guardado solo cuenta si es de hoy. */
  animoHoy = computed(() => {
    const a = this.data.animo();
    return a.fecha === fechaISO() ? a.actual : null;
  });

  consejo = computed(() => {
    const a = this.animoHoy();
    return a ? this.consejos[a] : null;
  });

  async elegirAnimo(a: Animo): Promise<void> {
    try {
      await this.data.guardarAnimo(a, fechaISO());
    } catch (e) {
      console.error(e);
      await this.toast.mostrar('No se pudo guardar cómo estás');
    }
  }

  viendoFoto = signal(false);
  guardando = signal(false);

  tieneFoto = computed(() => !!this.auth.perfil()?.foto);

  /** Menú tipo WhatsApp: ver, tomar, subir o borrar la foto. */
  async opcionesFoto(camara: HTMLInputElement, galeria: HTMLInputElement): Promise<void> {
    const botones = [];
    if (this.tieneFoto())
      botones.push({ text: 'Ver foto', icon: 'eye-outline', handler: () => this.viendoFoto.set(true) });
    botones.push({ text: 'Tomar foto', icon: 'camera-outline', handler: () => camara.click() });
    botones.push({ text: 'Subir foto', icon: 'image-outline', handler: () => galeria.click() });
    if (this.tieneFoto()) {
      botones.push({
        text: 'Borrar foto',
        icon: 'trash-outline',
        role: 'destructive',
        handler: () => void this.borrarFoto(),
      });
    }
    botones.push({ text: 'Cancelar', icon: 'close-outline', role: 'cancel', handler: () => {} });
    const sh = await this.sheet.create({ header: 'Foto de perfil', buttons: botones });
    await sh.present();
  }

  async fotoElegida(ev: Event): Promise<void> {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.guardando.set(true);
    try {
      const dataUrl = await redimensionarImagen(file, 256);
      await this.auth.guardarFoto(dataUrl);
      await this.toast.mostrar('Foto actualizada');
    } catch (e) {
      console.error(e);
      await this.toast.mostrar('No se pudo guardar la foto');
    } finally {
      this.guardando.set(false);
    }
  }

  async borrarFoto(): Promise<void> {
    try {
      await this.auth.guardarFoto('');
      await this.toast.mostrar('Foto eliminada');
    } catch (e) {
      console.error(e);
      await this.toast.mostrar('No se pudo borrar la foto');
    }
  }

  async cerrarSesion(): Promise<void> {
    await this.auth.salir();
    await this.router.navigate(['/login'], { replaceUrl: true });
  }
}
