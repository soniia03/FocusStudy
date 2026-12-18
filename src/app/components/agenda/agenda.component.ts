import { Component, computed, effect, inject, signal } from '@angular/core';
import { addDoc, collection, deleteDoc, doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { AuthService } from '../../services/auth.service';
import { db } from '../../services/firebase';

interface Apunte {
  id: string;
  texto: string;
  fecha: string; // yyyy-mm-dd
  hecho: boolean;
}

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

const iso = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Minúsculas y sin tildes, pero con la misma longitud (para poder recortar el texto original). */
const sinTildes = (s: string): string =>
  s
    .toLowerCase()
    .replace(/[áàä]/g, 'a')
    .replace(/[éèë]/g, 'e')
    .replace(/[íìï]/g, 'i')
    .replace(/[óòö]/g, 'o')
    .replace(/[úùü]/g, 'u');

/**
 * Entiende frases como "el viernes repasar el tema 3".
 * Reconoce: hoy, mañana, pasado mañana, días de la semana, "el 23" y "8 de enero".
 * Si no dice ningún día, pone hoy.
 */
export function entenderAgenda(entrada: string, base: Date): { texto: string; fecha: string; detectada: boolean } {
  const hoyD = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  const n = sinTildes(entrada);
  const dia = (d: Date, mas: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + mas);
  let fecha: Date | null = null;
  let m: RegExpExecArray | null;
  let trozo: [number, number] | null = null;

  const marca = (r: RegExpExecArray) => {
    trozo = [r.index, r.index + r[0].length];
  };

  if ((m = new RegExp(`\\b(\\d{1,2})\\s+de\\s+(${MESES.join('|')})(?:\\s+(?:de\\s+)?(\\d{4}))?\\b`).exec(n))) {
    const d = Number(m[1]);
    const mes = MESES.indexOf(m[2]);
    const anio = m[3] ? Number(m[3]) : hoyD.getFullYear();
    let f = new Date(anio, mes, d);
    if (f.getMonth() === mes) {
      if (!m[3] && f < hoyD) f = new Date(anio + 1, mes, d);
      fecha = f;
      marca(m);
    }
  } else if ((m = /\bpasado\s+ma[ñn]ana\b/.exec(n))) {
    fecha = dia(hoyD, 2);
    marca(m);
  } else if ((m = /(?<!la\s)(?<!esta\s)\bma[ñn]ana\b/.exec(n))) {
    fecha = dia(hoyD, 1);
    marca(m);
  } else if ((m = /\bhoy\b/.exec(n))) {
    fecha = hoyD;
    marca(m);
  } else if (
    (m = /\b(?:(?:el|este)\s+)?(?:(proximo)\s+)?(lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b/.exec(n))
  ) {
    const objetivo = DIAS.map(sinTildes).indexOf(m[2]);
    let diff = (objetivo - hoyD.getDay() + 7) % 7;
    if (diff === 0 && m[1]) diff = 7;
    fecha = dia(hoyD, diff);
    marca(m);
  } else if ((m = /\bel\s+(\d{1,2})\b(?!\s*(?:de\b|:|h\b|horas))/.exec(n))) {
    const d = Number(m[1]);
    if (d >= 1 && d <= 31) {
      for (let k = 0; k < 13 && !fecha; k++) {
        const f = new Date(hoyD.getFullYear(), hoyD.getMonth() + k, d);
        if (f.getDate() === d && f >= hoyD) fecha = f;
      }
      if (fecha) marca(m);
    }
  }

  if (!fecha || !trozo) return { texto: entrada.trim(), fecha: iso(hoyD), detectada: false };
  const [a, b] = trozo as [number, number];
  let texto = (entrada.slice(0, a) + ' ' + entrada.slice(b)).replace(/\s+/g, ' ').trim();
  texto = texto
    .replace(/^(?:para|de|que)\s+/i, '')
    .replace(/^[,;:.\-\s]+|[,;:\-\s]+$/g, '')
    .trim();
  return { texto: texto || entrada.trim(), fecha: iso(fecha), detectada: true };
}

@Component({
  selector: 'app-agenda',
  standalone: true,
  imports: [],
  styles: [
    `
      .fila-nueva {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
        margin-bottom: 6px;
      }
      .fila-nueva input[type='text'] {
        flex: 1 1 200px;
      }
      input {
        padding: 10px 12px;
        border: 1px solid #cbd5e1;
        border-radius: 10px;
        font-size: 15px;
        background: #fff;
        color: #111c3d;
      }
      .btn {
        padding: 10px 16px;
        border: 0;
        border-radius: 10px;
        background: #111c3d;
        color: #fff;
        font-weight: 600;
        cursor: pointer;
      }
      .lista {
        list-style: none;
        margin: 10px 0 0;
        padding: 0;
      }
      .lista li {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 8px 0;
        border-bottom: 1px solid #e2e8f0;
      }
      .lista .texto {
        flex: 1;
      }
      .lista .hecho .texto {
        text-decoration: line-through;
        opacity: 0.6;
      }
      .lista input[type='date'] {
        padding: 6px 8px;
        font-size: 13px;
      }
      .borrar {
        border: 0;
        background: transparent;
        cursor: pointer;
        font-size: 16px;
      }
      .pista {
        display: block;
        margin: 4px 0;
        color: #0f766e;
      }
      .error {
        color: #dc2626;
      }
    `,
  ],
  template: `
    <section class="seccion">
      <h3>Mi agenda</h3>
      <div class="fila-nueva">
        <input
          type="text"
          placeholder="Ej: el viernes repasar el tema 3"
          aria-label="Nueva tarea de agenda"
          [value]="entrada()"
          (input)="entrada.set($any($event.target).value)"
          (keydown.enter)="anadir()"
        />
        <input
          type="date"
          aria-label="Día"
          [value]="fechaFinal()"
          (change)="fechaManual.set($any($event.target).value)"
        />
        <button type="button" class="btn" (click)="anadir()">Añadir</button>
      </div>
      @if (entrada().trim()) {
        <small class="pista">
          @if (fechaManual()) {
            Día elegido por ti: {{ etiqueta(fechaFinal()) }}
          } @else if (entendido().detectada) {
            Se pondrá el {{ etiqueta(fechaFinal()) }}
          } @else {
            No he visto ningún día: se pondrá hoy ({{ etiqueta(fechaFinal()) }}). Puedes cambiarlo arriba.
          }
        </small>
      }
      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }

      @if (pendientes().length === 0 && hechos().length === 0) {
        <p class="ayuda">Aún no tienes nada en la agenda.</p>
      }

      <ul class="lista">
        @for (a of pendientes(); track a.id) {
          <li>
            <input type="checkbox" [checked]="a.hecho" (change)="alternar(a)" [attr.aria-label]="'Marcar ' + a.texto" />
            <span class="texto">{{ a.texto }}</span>
            <input
              type="date"
              [value]="a.fecha"
              (change)="cambiarFecha(a, $any($event.target).value)"
              aria-label="Cambiar día"
            />
            <button type="button" class="borrar" (click)="borrar(a)" aria-label="Borrar">🗑</button>
          </li>
        }
        @for (a of hechos(); track a.id) {
          <li class="hecho">
            <input
              type="checkbox"
              [checked]="a.hecho"
              (change)="alternar(a)"
              [attr.aria-label]="'Desmarcar ' + a.texto"
            />
            <span class="texto">{{ a.texto }} · {{ etiqueta(a.fecha) }}</span>
            <button type="button" class="borrar" (click)="borrar(a)" aria-label="Borrar">🗑</button>
          </li>
        }
      </ul>
    </section>
  `,
})
export class AgendaComponent {
  private auth = inject(AuthService);

  apuntes = signal<Apunte[]>([]);
  entrada = signal('');
  /** Día elegido a mano: si está puesto, manda sobre el que entiende el texto. */
  fechaManual = signal('');
  error = signal('');

  entendido = computed(() => entenderAgenda(this.entrada(), new Date()));
  fechaFinal = computed(() => this.fechaManual() || this.entendido().fecha);

  pendientes = computed(() =>
    this.apuntes()
      .filter((a) => !a.hecho)
      .sort((a, b) => a.fecha.localeCompare(b.fecha)),
  );
  hechos = computed(() =>
    this.apuntes()
      .filter((a) => a.hecho)
      .sort((a, b) => b.fecha.localeCompare(a.fecha)),
  );

  constructor() {
    // Se suscribe a la agenda del usuario que ha iniciado sesión.
    effect((onCleanup) => {
      const u = this.auth.usuario();
      if (!u) {
        this.apuntes.set([]);
        return;
      }
      const off = onSnapshot(
        collection(db, 'users', u.uid, 'agenda'),
        (s) =>
          this.apuntes.set(
            s.docs.map((d) => ({
              id: d.id,
              texto: d.data()['texto'] ?? '',
              fecha: d.data()['fecha'] ?? '',
              hecho: !!d.data()['hecho'],
            })),
          ),
        (e) => console.error('agenda', e),
      );
      onCleanup(off);
    });
  }

  etiqueta(f: string): string {
    const [y, m, d] = f.split('-').map(Number);
    if (!y || !m || !d) return 'sin fecha';
    return new Date(y, m - 1, d).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
  }

  async anadir() {
    const u = this.auth.usuario();
    const texto = this.entendido().texto;
    if (!u || !this.entrada().trim() || !texto) return;
    this.error.set('');
    try {
      await addDoc(collection(db, 'users', u.uid, 'agenda'), {
        texto,
        fecha: this.fechaFinal(),
        hecho: false,
        creado: Date.now(),
      });
      this.entrada.set('');
      this.fechaManual.set('');
    } catch (e) {
      console.error(e);
      this.error.set('No se pudo guardar. Revisa tu conexión.');
    }
  }

  async alternar(a: Apunte) {
    await this.cambiar(a, { hecho: !a.hecho });
  }

  async cambiarFecha(a: Apunte, fecha: string) {
    if (!fecha) return;
    await this.cambiar(a, { fecha });
  }

  async borrar(a: Apunte) {
    const u = this.auth.usuario();
    if (!u) return;
    try {
      await deleteDoc(doc(db, 'users', u.uid, 'agenda', a.id));
    } catch (e) {
      console.error(e);
      this.error.set('No se pudo borrar.');
    }
  }

  private async cambiar(a: Apunte, cambios: Partial<Apunte>) {
    const u = this.auth.usuario();
    if (!u) return;
    try {
      await updateDoc(doc(db, 'users', u.uid, 'agenda', a.id), { ...cambios });
    } catch (e) {
      console.error(e);
      this.error.set('No se pudo guardar el cambio.');
    }
  }
}
