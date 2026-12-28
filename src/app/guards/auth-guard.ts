import { inject } from '@angular/core';
import type { CanActivateFn } from '@angular/router';
import { Router } from '@angular/router';

import { AuthService } from '../services/auth.service';

const PENDIENTE = 'fs-importar';

/** Solo deja pasar a usuarios con sesión iniciada. */
export const authGuard: CanActivateFn = async (_ruta, estado) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.listo;
  // Un enlace para importar una ficha no se pierde aunque haya que iniciar sesión primero.
  const esEnlace = estado.url.startsWith('/importar/');
  if (!auth.usuario()) {
    if (esEnlace) sessionStorage.setItem(PENDIENTE, estado.url);
    return router.createUrlTree(['/login']);
  }
  const pendiente = sessionStorage.getItem(PENDIENTE);
  sessionStorage.removeItem(PENDIENTE);
  return pendiente && !esEnlace ? router.parseUrl(pendiente) : true;
};

/** Si ya hay sesión, login/registro mandan directamente al perfil. */
export const publicoGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.listo;
  return auth.usuario() ? router.createUrlTree(['/usuario']) : true;
};
