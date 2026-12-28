import { Injectable, computed, effect, inject, signal } from '@angular/core';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
} from 'firebase/firestore';
import { deleteObject, getBytes, getDownloadURL, ref, uploadBytes } from 'firebase/storage';

import type {
  Animo,
  Apunte,
  Asignatura,
  Documento,
  Estado,
  Examen,
  Filtro,
  Horario,
  PlanEstudio,
  RegistroAnimo,
} from '../common/models/focusstudy.model';
import { HORARIO_DEFECTO } from '../common/models/focusstudy.model';
import { diasHasta, fechaISO, fmtNota, leerBase64, porFecha, textoDias } from '../common/utils';

import { AuthService } from './auth.service';
import { db, storage } from './firebase';

@Injectable({ providedIn: 'root' })
export class DataService {
  private auth = inject(AuthService);

  readonly asignaturas = signal<Asignatura[]>([]);
  readonly examenes = signal<Examen[]>([]);
  readonly agenda = signal<Apunte[]>([]);
  readonly horario = signal<Horario>(HORARIO_DEFECTO);
  readonly plan = signal<PlanEstudio>({ diasNo: [] });
  readonly animo = signal<RegistroAnimo>({ actual: null, fecha: '' });

  /** Exámenes que requieren atención: sin finalizar y a ≤ 7 días (o ya pasados). */
  readonly proximos = computed(() =>
    this.examenes()
      .filter((e) => e.estado !== 'Finalizado')
      .map((e) => ({ e, dias: diasHasta(e.fecha) }))
      .filter((x) => x.dias !== null && x.dias <= 7)
      .sort((a, b) => (a.dias as number) - (b.dias as number))
      .map((x) => x.e),
  );

  /** ¿Hay alguna sesión de estudio de hoy sin contestar? */
  readonly haySesionPendiente = computed(() =>
    this.examenes().some(
      (e) =>
        e.estado === 'En preparación' && e.sesiones?.some((s) => s.fecha === fechaISO() && s.estado === 'pendiente'),
    ),
  );

  constructor() {
    // Cada vez que cambia el usuario, se (re)suscribe a SUS datos en Firestore.
    effect((onCleanup) => {
      const u = this.auth.usuario();
      if (!u) {
        this.asignaturas.set([]);
        this.examenes.set([]);
        this.agenda.set([]);
        this.horario.set(HORARIO_DEFECTO);
        this.plan.set({ diasNo: [] });
        this.animo.set({ actual: null, fecha: '' });
        return;
      }
      const err = (e: unknown) => console.error('Firestore', e);
      const unsubs = [
        onSnapshot(
          collection(db, 'users', u.uid, 'agenda'),
          (s) =>
            this.agenda.set(
              s.docs
                .map((d) => {
                  const x = d.data();
                  return {
                    id: d.id,
                    texto: x['texto'] ?? '',
                    fecha: x['fecha'] ?? '',
                    hecho: !!x['hecho'],
                    creado: x['creado'] ?? 0,
                  } as Apunte;
                })
                .sort((a, b) => a.creado - b.creado),
            ),
          err,
        ),
        onSnapshot(
          collection(db, 'users', u.uid, 'asignaturas'),
          (s) => this.asignaturas.set(s.docs.map((d) => ({ ...d.data(), id: d.id }) as Asignatura)),
          err,
        ),
        onSnapshot(
          collection(db, 'users', u.uid, 'examenes'),
          (s) =>
            this.examenes.set(
              s.docs.map((d) => {
                const x = d.data();
                return {
                  ...x,
                  id: d.id,
                  tareas: x['tareas'] ?? [],
                  documentos: x['documentos'] ?? [],
                  notas: x['notas'] ?? '',
                  notaPensada: x['notaPensada'] ?? null,
                  notaReal: x['notaReal'] ?? null,
                } as Examen;
              }),
            ),
          err,
        ),
        onSnapshot(
          doc(db, 'users', u.uid, 'ajustes', 'horario'),
          (s) => this.horario.set(s.exists() ? ({ ...HORARIO_DEFECTO, ...s.data() } as Horario) : HORARIO_DEFECTO),
          err,
        ),
        onSnapshot(
          doc(db, 'users', u.uid, 'ajustes', 'plan'),
          (s) => this.plan.set({ diasNo: (s.exists() ? s.data()['diasNo'] : null) ?? [] }),
          err,
        ),
        onSnapshot(
          doc(db, 'users', u.uid, 'ajustes', 'animo'),
          (s) =>
            this.animo.set(
              s.exists()
                ? ({ actual: s.data()['actual'] ?? null, fecha: s.data()['fecha'] ?? '' } as RegistroAnimo)
                : { actual: null, fecha: '' },
            ),
          err,
        ),
      ];
      onCleanup(() => unsubs.forEach((f) => f()));
    });
  }

  private uid(): string {
    const u = this.auth.usuario();
    if (!u) throw new Error('Sin sesión');
    return u.uid;
  }

  // ---------- Consultas ----------
  asignatura(id: string): Asignatura | undefined {
    return this.asignaturas().find((a) => a.id === id);
  }

  /** Busca por nombre, sin distinguir mayúsculas: así no se crea dos veces la misma asignatura. */
  asignaturaPorNombre(nombre: string): Asignatura | undefined {
    const n = nombre.trim().toLowerCase();
    return this.asignaturas().find((a) => a.nombre.trim().toLowerCase() === n);
  }

  /** Asignaturas por orden alfabético; con filtro, las que tienen algún examen en ese estado. */
  asignaturasFiltro(f: Filtro): Asignatura[] {
    const todas = [...this.asignaturas()].sort((a, b) => a.nombre.localeCompare(b.nombre));
    if (f === 'Todos') return todas;
    return todas.filter((a) => this.examenes().some((e) => e.asignaturaId === a.id && e.estado === f));
  }

  /** ¿Está la asignatura en alguna celda del horario? */
  colocada(id: string): boolean {
    return Object.values(this.horario().celdas).includes(id);
  }

  examen(id: string): Examen | undefined {
    return this.examenes().find((e) => e.id === id);
  }

  examenesDe(asignaturaId: string): Examen[] {
    return this.examenes().filter((e) => e.asignaturaId === asignaturaId);
  }

  color(id: string): string {
    return this.asignatura(id)?.color ?? '#a9b6c7';
  }

  nombreAsignatura(id: string): string {
    return this.asignatura(id)?.nombre ?? 'Sin asignatura';
  }

  progreso(e: Examen): number {
    if (!e.tareas.length) return 0;
    return Math.round((e.tareas.filter((t) => t.hecha).length / e.tareas.length) * 100);
  }

  examenesFiltro(f: Filtro): Examen[] {
    const lista = f === 'Todos' ? [...this.examenes()] : this.examenes().filter((e) => e.estado === f);
    const rango = (e: Examen) => (e.estado === 'Finalizado' ? 1 : 0);
    return lista.sort((a, b) => rango(a) - rango(b) || porFecha(a, b));
  }

  contar(f: Filtro): number {
    return f === 'Todos' ? this.examenes().length : this.examenes().filter((e) => e.estado === f).length;
  }

  /** Texto corto del aviso de un examen (para campana y notificaciones). */
  aviso(e: Examen): string {
    const dias = diasHasta(e.fecha);
    if (e.estado === 'Finalizado') return `Finalizado · nota ${fmtNota(e.notaReal)}`;
    if (dias !== null && dias < 0) {
      return e.estado === 'En preparación'
        ? 'La fecha ya pasó: confirma la nota que piensas'
        : 'Ya pasó el examen: registra tu nota cuando la tengas';
    }
    return textoDias(dias);
  }

  /** Nivel de urgencia de un examen: decide el color y el icono de sus avisos. */
  nivelAviso(e: Examen): 'urgente' | 'semana' | 'espera' | 'final' | 'normal' {
    if (e.estado === 'Finalizado') return 'final';
    if (e.estado === 'En espera') return 'espera';
    const d = diasHasta(e.fecha);
    if (d !== null && d <= 1) return 'urgente';
    if (d !== null && d <= 7) return 'semana';
    return 'normal';
  }

  iconoAviso(e: Examen): string {
    switch (this.nivelAviso(e)) {
      case 'urgente':
        return 'alarm-outline';
      case 'semana':
        return 'calendar-outline';
      case 'espera':
        return 'hourglass-outline';
      case 'final':
        return 'checkmark-circle-outline';
      default:
        return 'book-outline';
    }
  }

  /** Texto grande de la derecha del aviso: nota si está finalizado, o días que faltan. */
  cuentaAviso(e: Examen): string {
    if (e.estado === 'Finalizado') return fmtNota(e.notaReal);
    return textoDias(diasHasta(e.fecha));
  }

  // ---------- Asignaturas ----------
  async crearAsignatura(a: Omit<Asignatura, 'id'>): Promise<string> {
    const r = await addDoc(collection(db, 'users', this.uid(), 'asignaturas'), a);
    return r.id;
  }

  async actualizarAsignatura(id: string, cambios: Partial<Omit<Asignatura, 'id'>>): Promise<void> {
    await updateDoc(doc(db, 'users', this.uid(), 'asignaturas', id), { ...cambios });
  }

  /** Borra la asignatura, sus exámenes (con sus documentos) y su hueco en el horario. */
  async eliminarAsignatura(id: string): Promise<void> {
    const uid = this.uid();
    const examenes = this.examenesDe(id);
    for (const e of examenes) for (const d of e.documentos) await this.borrarArchivo(d);
    const batch = writeBatch(db);
    for (const e of examenes) {
      batch.delete(doc(db, 'users', uid, 'examenes', e.id));
    }
    batch.delete(doc(db, 'users', uid, 'asignaturas', id));
    const h = this.horario();
    const celdas = Object.fromEntries(Object.entries(h.celdas).filter(([, v]) => v !== id));
    batch.set(doc(db, 'users', uid, 'ajustes', 'horario'), { ...h, celdas });
    await batch.commit();
  }

  // ---------- Agenda ----------
  async crearApunte(texto: string, fecha: string): Promise<void> {
    await addDoc(collection(db, 'users', this.uid(), 'agenda'), { texto, fecha, hecho: false, creado: Date.now() });
  }

  async cambiarApunte(a: Apunte, cambios: Partial<Omit<Apunte, 'id'>>): Promise<void> {
    await updateDoc(doc(db, 'users', this.uid(), 'agenda', a.id), { ...cambios });
  }

  async borrarApunte(a: Apunte): Promise<void> {
    await deleteDoc(doc(db, 'users', this.uid(), 'agenda', a.id));
  }

  // ---------- Exámenes ----------
  async crearExamen(
    datos: Pick<Examen, 'asignaturaId' | 'nombre' | 'evaluacion' | 'fecha' | 'peso' | 'notaMinima'> & {
      formato?: string;
      dificultad?: string;
      duracionMin?: number | null;
      minutosDia?: number | null;
      sesiones?: Examen['sesiones'];
    },
  ): Promise<string> {
    const nuevo = {
      ...datos,
      estado: 'En preparación' as Estado,
      tareas: [],
      documentos: [],
      notas: '',
      notaPensada: null,
      notaReal: null,
      creado: Date.now(),
    };
    const r = await addDoc(collection(db, 'users', this.uid(), 'examenes'), nuevo);
    return r.id;
  }

  async guardarPlan(diasNo: string[]): Promise<void> {
    await setDoc(doc(db, 'users', this.uid(), 'ajustes', 'plan'), { diasNo });
  }

  async guardarAnimo(a: Animo, fecha: string): Promise<void> {
    await setDoc(doc(db, 'users', this.uid(), 'ajustes', 'animo'), { actual: a, fecha });
  }

  async actualizarExamen(id: string, cambios: Partial<Omit<Examen, 'id'>>): Promise<void> {
    await updateDoc(doc(db, 'users', this.uid(), 'examenes', id), { ...cambios });
  }

  async eliminarExamen(e: Examen): Promise<void> {
    for (const d of e.documentos) await this.borrarArchivo(d);
    await deleteDoc(doc(db, 'users', this.uid(), 'examenes', e.id));
  }

  // ---------- Documentos ----------
  // Hasta 5 MB se guardan en Firestore, en trozos (no hace falta Firebase Storage ni plan de pago).
  // Los archivos más grandes usan Firebase Storage, si está activado.
  private static readonly TROZO = 500 * 1024;
  static readonly MAX_LOCAL = 5 * 1024 * 1024;

  async subirDocumento(examenId: string, file: File): Promise<Documento> {
    if (file.size <= DataService.MAX_LOCAL) return this.subirLocal(file);
    const ruta = `users/${this.uid()}/examenes/${examenId}/${Date.now()}_${file.name}`;
    const r = ref(storage, ruta);
    await uploadBytes(r, file);
    const url = await getDownloadURL(r);
    return { nombre: file.name, url, ruta };
  }

  private async subirLocal(file: File): Promise<Documento> {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const n = Math.max(1, Math.ceil(file.size / DataService.TROZO));
    const lote = writeBatch(db);
    for (let i = 0; i < n; i++) {
      const parte = file.slice(i * DataService.TROZO, (i + 1) * DataService.TROZO);
      const datos = await leerBase64(parte);
      lote.set(doc(db, 'users', this.uid(), 'archivos', `${id}_${i}`), { datos, creado: Date.now() });
    }
    await lote.commit();
    return {
      nombre: file.name,
      url: '',
      ruta: `archivos/${id}`,
      local: true,
      trozos: n,
      tipo: file.type || 'application/octet-stream',
    };
  }

  /** Contenido de un documento, esté en Firestore (en trozos) o en Storage. */
  async leerArchivo(d: Documento): Promise<BlobPart[]> {
    if (!d.local) return [await getBytes(ref(storage, d.ruta))];
    const id = d.ruta.replace('archivos/', '');
    const partes: BlobPart[] = [];
    for (let i = 0; i < (d.trozos ?? 1); i++) {
      const s = await getDoc(doc(db, 'users', this.uid(), 'archivos', `${id}_${i}`));
      const datos = s.data()?.['datos'] as string | undefined;
      if (datos === undefined) throw new Error(`No he podido leer «${d.nombre}». Bórralo y súbelo otra vez.`);
      partes.push(Uint8Array.from(atob(datos), (c) => c.charCodeAt(0)));
    }
    return partes;
  }

  /** Descarga/abre un documento guardado en Firestore. */
  async abrirDocumento(d: Documento): Promise<void> {
    const partes = await this.leerArchivo(d);
    const url = URL.createObjectURL(new Blob(partes, { type: d.tipo || 'application/octet-stream' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = d.nombre;
    a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  async borrarArchivo(d: Documento): Promise<void> {
    try {
      if (d.local) {
        const id = d.ruta.replace('archivos/', '');
        const lote = writeBatch(db);
        for (let i = 0; i < (d.trozos ?? 1); i++) lote.delete(doc(db, 'users', this.uid(), 'archivos', `${id}_${i}`));
        await lote.commit();
      } else {
        await deleteObject(ref(storage, d.ruta));
      }
    } catch {
      /* si ya no existe, no pasa nada */
    }
  }

  // ---------- Horario ----------
  async guardarHorario(h: Horario): Promise<void> {
    await setDoc(doc(db, 'users', this.uid(), 'ajustes', 'horario'), h);
  }
}
