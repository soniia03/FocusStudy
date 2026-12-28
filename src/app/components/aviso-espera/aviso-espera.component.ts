import type { OnDestroy } from '@angular/core';
import { Component, computed, signal } from '@angular/core';

@Component({
  selector: 'app-aviso-espera',
  standalone: true,
  template: ` <p class="ayuda" role="status">⏳ {{ mensaje() }} ({{ segundos() }} s)</p> `,
})
export class AvisoEsperaComponent implements OnDestroy {
  segundos = signal(0);

  mensaje = computed(() => {
    const s = this.segundos();
    if (s < 15) return 'Leyendo tus documentos. No cierres esta página.';
    if (s < 45) return 'Creando la teoría y las fichas. Puede tardar un poco.';
    if (s < 120) return 'Está tardando más de lo normal porque hay mucho contenido. Seguimos trabajando.';
    return 'Sigue sin terminar. Puedes esperar, o recargar la página y probar con menos documentos.';
  });

  private timer = setInterval(() => this.segundos.update((s) => s + 1), 1000);

  ngOnDestroy(): void {
    clearInterval(this.timer);
  }
}
