import { Injectable, effect, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

import { avisosDeExamenes } from '../common/avisos';
import type { Examen } from '../common/models/focusstudy.model';

import { DataService } from './data.service';

/** Marca para cancelar solo las notificaciones que programa este servicio. */
const TIPO = 'aviso-examen';

/**
 * Notificaciones del móvil 7, 3 y 1 días antes. Solo en la app instalada (Android/iOS):
 * un navegador no puede programarlas; en web quedan las alarmas del archivo .ics.
 */
@Injectable({ providedIn: 'root' })
export class AvisosMovilService {
  private data = inject(DataService);
  private router = inject(Router);
  private cola: Promise<void> = Promise.resolve();

  constructor() {
    if (!Capacitor.isNativePlatform()) return;
    void LocalNotifications.addListener('localNotificationActionPerformed', (a) => {
      const id = a.notification.extra?.examenId;
      if (id) void this.router.navigate(['/detalle-examen', id]);
    });
    // Se reprograman cada vez que cambian los exámenes (en orden, sin pisarse).
    effect(() => {
      const examenes = this.data.examenes();
      this.cola = this.cola.then(() => this.programar(examenes)).catch((e) => console.error('avisos', e));
    });
  }

  private async programar(examenes: Examen[]): Promise<void> {
    const pendientes = await LocalNotifications.getPending();
    const mias = pendientes.notifications.filter((n) => n.extra?.tipo === TIPO);
    if (mias.length) await LocalNotifications.cancel({ notifications: mias.map((n) => ({ id: n.id })) });

    const avisos = avisosDeExamenes(examenes);
    if (!avisos.length) return;
    let permiso = await LocalNotifications.checkPermissions();
    if (permiso.display === 'prompt') permiso = await LocalNotifications.requestPermissions();
    if (permiso.display !== 'granted') return;
    await LocalNotifications.schedule({
      notifications: avisos.map((a) => ({
        id: a.id,
        title: a.title,
        body: a.body,
        schedule: { at: a.at, allowWhileIdle: true },
        extra: { tipo: TIPO, examenId: a.examenId },
      })),
    });
  }
}
