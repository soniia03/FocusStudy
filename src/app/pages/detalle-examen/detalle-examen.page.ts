import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  AlertController,
  IonContent,
  IonIcon,
  IonProgressBar,
  ToastController,
} from '@ionic/angular/standalone';
import { DataService } from '../../services/data.service';
import { EstudioService } from '../../services/estudio.service';
import { CalendarioService } from '../../services/calendario.service';
import { CompartirService } from '../../services/compartir.service';
import { DIFICULTADES, Documento, FILTROS, Filtro, Tarea } from '../../common/models/focusstudy.model';
import { diasHasta, fmtNota, formatoFecha, intentosRestantes, mensajeNota, textoDias } from '../../common/utils';
import { AppHeaderComponent } from '../../components/app-header/app-header.component';
import { EstudioComponent } from '../../components/estudio/estudio.component';
import { AvisoEsperaComponent } from '../../components/aviso-espera/aviso-espera.component';
import { PlantillasChecklistComponent } from '../../components/plantillas-checklist/plantillas-checklist.component';

@Component({
  selector: 'app-detalle-examen',
  templateUrl: './detalle-examen.page.html',
  styleUrls: ['./detalle-examen.page.scss'],
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    IonContent,
    IonIcon,
    IonProgressBar,
    AppHeaderComponent,
    EstudioComponent,
    PlantillasChecklistComponent,
    AvisoEsperaComponent,
  ],
})
export class DetalleExamenPage {
  protected data = inject(DataService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private alerta = inject(AlertController);
  private toast = inject(ToastController);
  private estudio = inject(EstudioService);
  private calendario = inject(CalendarioService);
  private compartirSrv = inject(CompartirService);

  private params = toSignal(this.route.paramMap, { initialValue: this.route.snapshot.paramMap });
  private query = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });

  /** Si vienes de un Pomodoro terminado: 'si' | 'casi' | 'no' y la tarea que hacías. */
  pomo = computed(() => this.query().get('pomo'));
  tareaPomo = computed(() => this.query().get('tarea') ?? '');

  id = computed(() => this.params().get('id') ?? '');
  filtro = computed<Filtro>(() => {
    const f = this.query().get('filtro') ?? 'Todos';
    return (FILTROS as string[]).includes(f) ? (f as Filtro) : 'Todos';
  });

  examen = computed(() => this.data.examenes().find((e) => e.id === this.id()));
  asignatura = computed(() => {
    const e = this.examen();
    return e ? this.data.asignatura(e.asignaturaId) : undefined;
  });

  /** Editable mientras el examen está "En preparación". */
  editable = computed(() => this.examen()?.estado === 'En preparación');

  // --- Paginación entre los exámenes del filtro con el que has entrado ---
  lista = computed(() => this.data.examenesFiltro(this.filtro()));
  indice = computed(() => this.lista().findIndex((e) => e.id === this.id()));

  // --- Estado de la pantalla ---
  pensada = signal(5);
  mostrandoReal = signal(false);
  notaRealTxt = signal<number | null>(null);
  nuevaTarea = '';
  notasTxt = signal('');
  subiendo = signal(false);
  /** Se enciende tras subir un documento para mostrar "Guardado". */
  guardado = signal(false);
  /** Último documento subido: se queda en memoria por si falla el guardado. */
  archivo = signal<File | null>(null);
  preparando = signal(false);
  errorEstudio = signal('');
  dificultades = DIFICULTADES;
  dificultad = signal<string>('Normal');

  private cargadoId = '';

  fmtNota = fmtNota;
  fecha = formatoFecha;

  constructor() {
    // Rellena el borrador cuando se abre un examen (y no lo pisa al marcar tareas, etc.).
    effect(() => {
      const e = this.examen();
      untracked(() => {
        if (e && e.id !== this.cargadoId) {
          this.cargadoId = e.id;
          this.pensada.set(e.notaPensada ?? 5);
          this.notasTxt.set(e.notas);
          this.mostrandoReal.set(false);
          this.notaRealTxt.set(null);
          this.dificultad.set(e.dificultad ?? 'Normal');
          this.archivo.set(null);
          this.guardado.set(false);
          this.errorEstudio.set('');
        }
      });
    });
  }

  dias = computed(() => {
    const e = this.examen();
    return e ? diasHasta(e.fecha) : null;
  });
  textoDias = computed(() => textoDias(this.dias()));

  /** Veces que todavía puedes usar la IA para crear el estudio de este examen. */
  intentos = computed(() => {
    const e = this.examen();
    return e ? intentosRestantes(e.intentosIA ?? 0, this.dias()) : 0;
  });

  progreso = computed(() => {
    const e = this.examen();
    return e ? this.data.progreso(e) : 0;
  });

  mensaje = computed(() => mensajeNota(this.pensada()));
  pensadaVerde = computed(() => this.pensada() >= 5);

  /** Una marca por cada día que queda (máximo 60). */
  marcas = computed(() => Array.from({ length: Math.min(Math.max(this.dias() ?? 0, 0), 60) }));
  /** Primera tarea sin hacer: la que toca ahora. */
  tareaHoy = computed(() => this.examen()?.tareas.find((t) => !t.hecha));

  // ---------- Navegación ----------
  ir(delta: number) {
    const i = this.indice() + delta;
    const otro = this.lista()[i];
    if (!otro) return;
    this.router.navigate(['/detalle-examen', otro.id], { queryParams: { filtro: this.filtro() }, replaceUrl: true });
  }

  // ---------- Checklist ----------
  async alternarTarea(t: Tarea) {
    const e = this.examen();
    if (!e || !this.editable()) return;
    const tareas = e.tareas.map((x) => (x.id === t.id ? { ...x, hecha: !x.hecha } : x));
    await this.guardar({ tareas });
  }

  async anadirTarea() {
    const e = this.examen();
    const texto = this.nuevaTarea.trim();
    if (!e || !texto || !this.editable()) return;
    this.nuevaTarea = '';
    await this.guardar({ tareas: [...e.tareas, { id: crypto.randomUUID(), texto, hecha: false }] });
  }

  async borrarTarea(t: Tarea) {
    const e = this.examen();
    if (!e || !this.editable()) return;
    await this.guardar({ tareas: e.tareas.filter((x) => x.id !== t.id) });
  }

  // ---------- Notas de texto ----------
  async guardarNotas() {
    const e = this.examen();
    if (!e || this.notasTxt() === e.notas) return;
    await this.guardar({ notas: this.notasTxt() });
  }

  // ---------- Documentos ----------
  async subirDocumento(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    const e = this.examen();
    input.value = '';
    if (!file || !e || !this.editable()) return;
    if (file.size > 20 * 1024 * 1024) {
      await this.aviso('El archivo pesa más de 20 MB');
      return;
    }
    this.subiendo.set(true);
    this.guardado.set(false);
    this.errorEstudio.set('');
    // El archivo se queda en memoria: aunque falle el guardado, se puede estudiar con él.
    this.archivo.set(file);
    try {
      const doc = await this.data.subirDocumento(e.id, file);
      await this.guardar({ documentos: [...e.documentos, doc] });
      this.guardado.set(true);
      await this.aviso('Guardado ✓');
    } catch (err) {
      console.error(err);
      await this.aviso(
          file.size > 5 * 1024 * 1024
              ? 'Los archivos de más de 5 MB necesitan Firebase Storage, pero puedes estudiar con este archivo'
              : 'No se pudo guardar el archivo (revisa tu conexión), pero puedes estudiar con él',
      );
    } finally {
      this.subiendo.set(false);
    }
  }

  cambiarDificultad(valor: string) {
    this.dificultad.set(valor);
    const e = this.examen();
    if (e) void this.guardar({ dificultad: valor });
  }

  /** Prepara la guía y las fichas con todos los documentos del examen y abre el Pomodoro. */
  async estudiar() {
    const e = this.examen();
    // Con la nota pensada confirmada, el Pomodoro de este examen queda cerrado.
    if (!e || this.preparando() || !this.editable()) return;
    if (this.intentos() <= 0) {
      this.errorEstudio.set(
          'Ya no te quedan intentos de IA para este examen. Usa «Ir a Pomodoro» con lo que tienes guardado.',
      );
      return;
    }
    this.errorEstudio.set('');
    this.preparando.set(true);
    try {
      const tema = await this.estudio.preparar(e, this.archivo(), this.dificultad());
      await this.router.navigate(['/pomodoro'], { queryParams: { examen: e.id, tarea: tema } });
    } catch (err) {
      console.error(err);
      this.errorEstudio.set('Error: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      this.preparando.set(false);
    }
  }

  async abrirDocumento(d: Documento, ev: Event) {
    if (!d.local) return; // los de Storage se abren con su enlace
    ev.preventDefault();
    try {
      await this.data.abrirDocumento(d);
    } catch (err) {
      console.error(err);
      await this.aviso('No se pudo abrir el documento');
    }
  }

  async borrarDocumento(i: number) {
    const e = this.examen();
    if (!e || !this.editable()) return;
    const d = e.documentos[i];
    // Si es el que acabas de subir, se quita también de la memoria
    if (this.archivo()?.name === d.nombre) {
      this.archivo.set(null);
      this.guardado.set(false);
    }
    await this.data.borrarArchivo(d);
    await this.guardar({ documentos: e.documentos.filter((_, k) => k !== i) });
  }

  // ---------- Cambios de estado ----------
  /** En preparación -> En espera: se bloquea la ficha con la nota que piensas sacar. */
  async confirmarPensada() {
    const e = this.examen();
    if (!e || !this.editable()) return;
    const a = await this.alerta.create({
      cssClass: 'alerta-nota',
      header: 'Confirmar nota',
      message: `Piensas sacar un ${fmtNota(this.pensada())}. Al confirmar, la ficha se bloquea, pasa a "En espera" y ya no podrás estudiar con Pomodoro este examen.`,
      buttons: [
        { text: 'Cancelar', role: 'cancel', cssClass: 'boton-cancelar' },
        {
          text: 'Confirmar',
          cssClass: 'boton-confirmar',
          handler: async () => {
            await this.guardar({ notaPensada: this.pensada(), estado: 'En espera' });
            await this.aviso('Examen en espera de tu nota 🕒');
          },
        },
      ],
    });
    await a.present();
  }

  /** En espera -> Finalizado: se guarda la nota real. */
  async registrarReal() {
    const e = this.examen();
    const n = this.notaRealTxt();
    if (!e || e.estado !== 'En espera') return;
    if (n === null || isNaN(Number(n)) || Number(n) < 0 || Number(n) > 10) {
      await this.aviso('Escribe una nota entre 0 y 10');
      return;
    }
    const nota = Math.round(Number(n) * 100) / 100;
    await this.guardar({ notaReal: nota, estado: 'Finalizado' });
    this.mostrandoReal.set(false);
    await this.aviso(`¡Has finalizado ${e.nombre}! Nota: ${fmtNota(nota)} 🎉`);
  }

  async eliminar() {
    const e = this.examen();
    if (!e) return;
    const a = await this.alerta.create({
      header: 'Eliminar examen',
      message: `¿Seguro que quieres eliminar "${e.nombre}"? No se puede deshacer.`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Eliminar',
          role: 'destructive',
          handler: async () => {
            await this.data.eliminarExamen(e);
            await this.router.navigate(['/lista-examenes', this.filtro()], { replaceUrl: true });
          },
        },
      ],
    });
    await a.present();
  }

  // ---------- Calendario y compartir ----------
  async exportarCalendario() {
    const e = this.examen();
    if (!e) return;
    try {
      await this.calendario.exportar([e]);
    } catch (err) {
      console.error(err);
      await this.aviso('No se pudo crear el archivo del calendario');
    }
  }

  async compartir() {
    const e = this.examen();
    if (!e) return;
    try {
      const codigo = await this.compartirSrv.publicar(e);
      // En la app del móvil el origen es «localhost»: allí solo sirve el código.
      const web = location.hostname !== 'localhost';
      const texto = web ? `${location.origin}/importar/${codigo}` : codigo;
      const a = await this.alerta.create({
        cssClass: 'alerta-nota',
        header: '¡Ficha compartida!',
        subHeader: codigo,
        message: 'Pásale este código a tu compañero. Recibirá el checklist, la guía y las fichas, pero no tus notas ni documentos.',
        buttons: [
          { text: 'Cerrar', role: 'cancel', cssClass: 'boton-cancelar' },
          {
            text: web ? 'Copiar enlace' : 'Copiar código',
            cssClass: 'boton-confirmar',
            handler: () => {
              void navigator.clipboard
                  .writeText(texto)
                  .then(() => this.aviso('Copiado ✓'))
                  .catch(() => this.aviso(`No se pudo copiar. Código: ${codigo}`));
            },
          },
        ],
      });
      await a.present();
    } catch (err) {
      console.error(err);
      await this.aviso(err instanceof Error ? err.message : 'No se pudo compartir');
    }
  }

  // ---------- Utilidades ----------
  private async guardar(cambios: Parameters<DataService['actualizarExamen']>[1]) {
    const e = this.examen();
    if (!e) return;
    try {
      await this.data.actualizarExamen(e.id, cambios);
    } catch (err) {
      console.error(err);
      await this.aviso('No se pudo guardar el cambio');
    }
  }

  private async aviso(message: string) {
    const t = await this.toast.create({ message, duration: 2600, position: 'bottom' });
    await t.present();
  }
}
