import { Component, computed, inject, input } from '@angular/core';
import { AuthService } from '../../services/auth.service';

/** Foto de perfil del usuario. Se actualiza sola en todas las pantallas. */
@Component({
  selector: 'app-avatar',
  standalone: true,
  template: `
    <div class="av" [style.width.px]="tam()" [style.height.px]="tam()" [style.font-size.px]="tam() * 0.42">
      @if (foto()) {
        <img [src]="foto()" alt="Foto de perfil" />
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
        background: #e2e8f0;
        color: #0F1B3D;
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
  foto = computed(() => this.auth.perfil()?.foto ?? '');
  inicial = computed(() => (this.auth.perfil()?.nombre ?? '?').trim().charAt(0).toUpperCase() || '?');
}
