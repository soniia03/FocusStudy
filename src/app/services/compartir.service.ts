import { Injectable, inject } from '@angular/core';
import { doc, getDocFromServer, setDoc } from 'firebase/firestore';

import type { FichaCompartida } from '../common/compartir';
import { crearCodigo, prepararCompartida } from '../common/compartir';
import type { Examen } from '../common/models/focusstudy.model';
import { COLORES } from '../common/models/focusstudy.model';

import { AuthService } from './auth.service';
import { DataService } from './data.service';
import { db } from './firebase';

@Injectable({ providedIn: 'root' })
export class CompartirService {
  private auth = inject(AuthService);
  private data = inject(DataService);

  private uid(): string {
    const u = this.auth.usuario();
    if (!u) throw new Error('Sin sesión');
    return u.uid;
  }

  private conexion(): void {
    if (!navigator.onLine) throw new Error('Necesitas conexión a internet para compartir.');
  }

  /** Publica una copia de la ficha y devuelve su código. */
  async publicar(e: Examen): Promise<string> {
    this.conexion();
    const asignatura = this.data.asignatura(e.asignaturaId) ?? { nombre: 'Sin asignatura', color: COLORES[0] };
    const codigo = crearCodigo();
    await setDoc(doc(db, 'compartidas', codigo), prepararCompartida(e, asignatura, this.uid()));
    return codigo;
  }

  async leer(codigo: string): Promise<FichaCompartida> {
    this.conexion();
    const s = await getDocFromServer(doc(db, 'compartidas', codigo));
    const d = s.data() as FichaCompartida | undefined;
    const x = d?.examen;
    if (!d || !x?.nombre || !Array.isArray(x.tareas) || !Array.isArray(x.fichas) || !Array.isArray(x.guia))
      throw new Error('No hay ninguna ficha con ese código.');
    return d;
  }

  /** Crea en tu cuenta un examen con la ficha recibida y devuelve su id. */
  async importar(f: FichaCompartida): Promise<string> {
    const nombre = f.asignatura.nombre.trim();
    const asignaturaId =
      this.data.asignaturaPorNombre(nombre)?.id ??
      (await this.data.crearAsignatura({ nombre, profesor: '', color: f.asignatura.color }));
    const x = f.examen;
    const id = await this.data.crearExamen({
      asignaturaId,
      nombre: x.nombre,
      evaluacion: x.evaluacion,
      fecha: x.fecha,
      peso: Number(x.peso) || 0,
      notaMinima: Number(x.notaMinima ?? 5),
      formato: x.formato,
      duracionMin: x.duracionMin,
    });
    await this.data.actualizarExamen(id, {
      tareas: x.tareas.map((texto) => ({ id: crypto.randomUUID(), texto, hecha: false })),
      guia: x.guia,
      fichas: x.fichas,
    });
    return id;
  }
}
