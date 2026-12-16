import { Injectable, computed, effect, inject, signal } from '@angular/core';
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
} from 'firebase/firestore';
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { AuthService } from './auth.service';
import { db, storage } from './firebase';
import { Asignatura, Documento, Estado, Examen, Filtro, HORARIO_DEFECTO, Horario } from '../common/models/focusstudy.model';
import { diasHasta, textoDias } from '../common/utils';

@Injectable({ providedIn: 'root' })
export class DataService {
  private auth = inject(AuthService);

  readonly asignaturas = signal<Asignatura[]>([]);
  readonly examenes = signal<Examen[]>([]);
  readonly horario = signal<Horario>(HORARIO_DEFECTO);

  /** Exámenes que requieren atención: sin finalizar y a ≤ 7 días (o ya pasados). */
  readonly proximos = computed(() =>
    this.examenes()
      .filter((e) => e.estado !== 'Finalizado')
      .map((e) => ({ e, dias: diasHasta(e.fecha) }))
      .filter((x) => x.dias !== null && x.dias <= 7)
      .sort((a, b) => (a.dias as number) - (b.dias as number))
      .map((x) => x.e),
  );

  constructor() {
    // Cada vez que cambia el usuario, se (re)suscribe a SUS datos en Firestore.
    effect((onCleanup) => {
      const u = this.auth.usuario();
      if (!u) {
        this.asignaturas.set([]);
        this.examenes.set([]);
        this.horario.set(HORARIO_DEFECTO);
        return;
      }
      const err = (e: unknown) => console.error('Firestore', e);
      const unsubs = [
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
    return lista.sort((a, b) => rango(a) - rango(b) || (a.fecha || '9999').localeCompare(b.fecha || '9999'));
  }

  contar(f: Filtro): number {
    return f === 'Todos' ? this.examenes().length : this.examenes().filter((e) => e.estado === f).length;
  }

  /** Texto corto del aviso de un examen (para campana y notificaciones). */
  aviso(e: Examen): string {
    const dias = diasHasta(e.fecha);
    if (e.estado === 'Finalizado') return `Finalizado · nota ${e.notaReal ?? '–'}`;
    if (dias !== null && dias < 0) {
      return e.estado === 'En preparación'
        ? 'La fecha ya pasó: confirma la nota que piensas'
        : 'Ya pasó el examen: registra tu nota cuando la tengas';
    }
    return textoDias(dias);
  }

  // ---------- Asignaturas ----------
  async crearAsignatura(a: Omit<Asignatura, 'id'>): Promise<string> {
    const r = await addDoc(collection(db, 'users', this.uid(), 'asignaturas'), a);
    return r.id;
  }

  async actualizarAsignatura(id: string, cambios: Partial<Omit<Asignatura, 'id'>>): Promise<void> {
    await updateDoc(doc(db, 'users', this.uid(), 'asignaturas', id), { ...cambios });
  }

  /** Borra la asignatura, sus exámenes y su hueco en el horario. */
  async eliminarAsignatura(id: string): Promise<void> {
    const uid = this.uid();
    const batch = writeBatch(db);
    for (const e of this.examenes().filter((x) => x.asignaturaId === id)) {
      batch.delete(doc(db, 'users', uid, 'examenes', e.id));
    }
    batch.delete(doc(db, 'users', uid, 'asignaturas', id));
    const h = this.horario();
    const celdas = Object.fromEntries(Object.entries(h.celdas).filter(([, v]) => v !== id));
    batch.set(doc(db, 'users', uid, 'ajustes', 'horario'), { ...h, celdas });
    await batch.commit();
  }

  // ---------- Exámenes ----------
  async crearExamen(datos: Pick<Examen, 'asignaturaId' | 'nombre' | 'evaluacion' | 'fecha' | 'peso' | 'notaMinima'>): Promise<string> {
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

  async actualizarExamen(id: string, cambios: Partial<Omit<Examen, 'id'>>): Promise<void> {
    await updateDoc(doc(db, 'users', this.uid(), 'examenes', id), { ...cambios });
  }

  async eliminarExamen(e: Examen): Promise<void> {
    for (const d of e.documentos) await this.borrarArchivo(d);
    await deleteDoc(doc(db, 'users', this.uid(), 'examenes', e.id));
  }

  // ---------- Documentos (Firebase Storage) ----------
  async subirDocumento(examenId: string, file: File): Promise<Documento> {
    const ruta = `users/${this.uid()}/examenes/${examenId}/${Date.now()}_${file.name}`;
    const r = ref(storage, ruta);
    await uploadBytes(r, file);
    const url = await getDownloadURL(r);
    return { nombre: file.name, url, ruta };
  }

  async borrarArchivo(d: Documento): Promise<void> {
    try {
      await deleteObject(ref(storage, d.ruta));
    } catch {
      /* si ya no existe, no pasa nada */
    }
  }

  // ---------- Horario ----------
  async guardarHorario(h: Horario): Promise<void> {
    await setDoc(doc(db, 'users', this.uid(), 'ajustes', 'horario'), h);
  }
}
