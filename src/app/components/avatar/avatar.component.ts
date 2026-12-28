import { Component, computed, inject, input } from '@angular/core';

import { AuthService } from '../../services/auth.service';

/** Foto de perfil del usuario. Se actualiza sola en todas las pantallas. */
@Component({
  selector: 'app-avatar',
  standalone: true,
  template: `
    <div class="av" [style.width.px]="tam()" [style.height.px]="tam()" [style.font-size.px]="tam() * 0.42">
      @if (foto()) {
        <img [src]="foto()" alt="Foto de perfil" referrerpolicy="no-referrer" />
      } @else {
        <span>{{ inicial() }}</span>
      }
    </div>
  `,
  styles: [
    `
      .av {
        border-radius: 50%;
        overflow: hidden;
        background: var(--fs-teal-claro);
        color: #0f1b3d;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: 700;
        flex-shrink: 0;
      }
      img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }
    `,
  ],
})
export class AvatarComponent {
  tam = input<number>(36);
  private auth = inject(AuthService);
  // Primero la foto que hayas subido; si no hay, la de tu cuenta de Google.
  foto = computed(() => this.auth.perfil()?.foto || this.auth.usuario()?.photoURL || '');
  inicial = computed(() => (this.auth.perfil()?.nombre ?? '?').trim().charAt(0).toUpperCase() || '?');
}
