import { Component, computed, input } from '@angular/core';

/** El anillo del logo: se va llenando con el progreso y, al 100 %, se dibuja el visto. */
@Component({
  selector: 'app-anillo',
  standalone: true,
  template: `
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <circle class="pista-anillo" cx="50" cy="50" r="43" pathLength="100" />
      <circle
        class="avance"
        [class.vacio]="lleno() === 0"
        cx="50"
        cy="50"
        r="43"
        pathLength="100"
        [style.stroke-dashoffset]="100 - lleno()"
      />
      @if (visto() && lleno() === 100) {
        <path class="visto" d="M32 52L45 65L69 36" pathLength="100" />
      }
    </svg>
    @if (!visto() || lleno() < 100) {
      <div class="centro"><ng-content /></div>
    }
  `,
  styles: [
    `
      :host {
        position: relative;
        display: inline-grid;
        place-items: center;
        flex-shrink: 0;
        width: var(--tam, 56px);
        height: var(--tam, 56px);
      }
      svg {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
      }
      circle,
      path {
        fill: none;
        stroke-width: var(--grosor, 11);
        stroke-linecap: round;
      }
      circle {
        transform: rotate(-90deg);
        transform-origin: center;
      }
      .pista-anillo {
        stroke: var(--fs-borde);
      }
      .avance {
        stroke: var(--fs-teal-claro);
        stroke-dasharray: 100;
        transition: stroke-dashoffset 0.7s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .avance.vacio {
        stroke: transparent;
      }
      .visto {
        stroke: var(--fs-texto);
        stroke-linejoin: round;
        stroke-dasharray: 100;
        animation: dibujar 0.5s 0.25s both ease-out;
      }
      .centro {
        position: relative;
        font-family: var(--fs-titulos);
        font-weight: 700;
        font-size: 0.8125rem;
        font-variant-numeric: tabular-nums;
      }
      @keyframes dibujar {
        from {
          stroke-dashoffset: 100;
        }
        to {
          stroke-dashoffset: 0;
        }
      }
    `,
  ],
})
export class AnilloComponent {
  /** De 0 a 100. */
  valor = input.required<number>();
  /** Dibuja el visto del logo al llegar al 100 %. */
  visto = input(true);
  protected lleno = computed(() => Math.min(100, Math.max(0, this.valor())));
}
