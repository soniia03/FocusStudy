import { Component, input, output } from '@angular/core';

/** Botón "Continuar con Google" del login y del registro. */
@Component({
  selector: 'app-boton-google',
  standalone: true,
  template: `
    <button type="button" class="btn-google" [disabled]="desactivado()" (click)="pulsado.emit()">
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path
          fill="currentColor"
          d="M21.35 11.1H12v2.98h5.35c-.23 1.4-1.6 4.1-5.35 4.1-3.22 0-5.85-2.67-5.85-5.95S8.78 6.28 12 6.28c1.83 0 3.06.78 3.76 1.45l2.56-2.47C16.68 3.7 14.55 2.7 12 2.7 6.98 2.7 2.9 6.78 2.9 11.8S6.98 20.9 12 20.9c5.17 0 8.6-3.63 8.6-8.75 0-.59-.07-1.04-.15-1.05z"
        />
      </svg>
      Continuar con Google
    </button>
  `,
})
export class BotonGoogleComponent {
  desactivado = input(false);
  pulsado = output<void>();
}
