import type { Animation } from '@ionic/angular/standalone';
import { createAnimation } from '@ionic/angular/standalone';

interface Opciones {
  enteringEl: HTMLElement;
  leavingEl?: HTMLElement;
  direction?: 'forward' | 'back' | 'root';
}

/** Cambio de pantalla: el contenido nuevo entra deslizándose un poco mientras aparece. */
export function transicionPagina(_: HTMLElement, { enteringEl, leavingEl, direction }: Opciones): Animation {
  const desde = direction === 'back' ? '-24px' : '24px';
  const entra = createAnimation()
    .addElement(enteringEl)
    .beforeRemoveClass('ion-page-invisible')
    .fromTo('opacity', '0', '1');
  const contenido = enteringEl.querySelector(':scope > ion-content');
  const animacion = createAnimation().duration(260).easing('cubic-bezier(0.22, 1, 0.36, 1)').addAnimation(entra);
  if (contenido)
    animacion.addAnimation(
      createAnimation()
        .addElement(contenido)
        .fromTo('transform', `translateX(${desde})`, 'translateX(0)')
        .afterClearStyles(['transform']),
    );
  if (leavingEl) animacion.addAnimation(createAnimation().addElement(leavingEl).fromTo('opacity', '1', '0'));
  return animacion;
}
