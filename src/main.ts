import { isDevMode } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { RouteReuseStrategy, provideRouter, withPreloading, PreloadAllModules } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { Capacitor } from '@capacitor/core';
import { IonicRouteStrategy, provideIonicAngular } from '@ionic/angular/standalone'; // <-- OJO: /standalone

import { AppComponent } from './app/app.component';
import { routes } from './app/app.routes';
import { transicionPagina } from './app/common/animacion';

bootstrapApplication(AppComponent, {
  providers: [
    { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
    provideIonicAngular({
      navAnimation: transicionPagina,
      animated: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    }),
    provideRouter(routes, withPreloading(PreloadAllModules)),
    // Versión web: la app abre sin internet. La app nativa ya lleva sus archivos dentro.
    provideServiceWorker('ngsw-worker.js', { enabled: !isDevMode() && !Capacitor.isNativePlatform() }),
  ],
});
