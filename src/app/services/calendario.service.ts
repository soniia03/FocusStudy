import { Injectable, inject } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

import { crearIcs } from '../common/ics';
import type { Examen } from '../common/models/focusstudy.model';

import { DataService } from './data.service';

@Injectable({ providedIn: 'root' })
export class CalendarioService {
  private data = inject(DataService);

  /** En el móvil abre el menú de compartir (para elegir el calendario); en web descarga el .ics. */
  async exportar(examenes: Examen[]): Promise<void> {
    const ics = crearIcs(examenes, (id) => this.data.nombreAsignatura(id));
    const nombre = 'focusstudy.ics';
    if (Capacitor.isNativePlatform()) {
      const r = await Filesystem.writeFile({
        path: nombre,
        data: ics,
        directory: Directory.Cache,
        encoding: Encoding.UTF8,
      });
      await Share.share({ title: 'Mis exámenes', files: [r.uri] }).catch(() => undefined); // cerrar el menú no es un error
      return;
    }
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
}
