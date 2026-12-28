export type Estado = 'En preparación' | 'En espera' | 'Finalizado';
export type Filtro = 'Todos' | Estado;

const ESTADOS: Estado[] = ['En preparación', 'En espera', 'Finalizado'];
export const FILTROS: Filtro[] = ['Todos', ...ESTADOS];

/** Convierte un texto de la URL en un filtro válido. */
export function leerFiltro(f: string | null): Filtro {
  return FILTROS.find((x) => x === f) ?? 'Todos';
}

export const EVALUACIONES = [
  '1ª Evaluación',
  '2ª Evaluación',
  '3ª Evaluación',
  'Recuperación',
  'Extraordinaria',
] as const;
export type Evaluacion = (typeof EVALUACIONES)[number];

export const COLORES = ['#8fb4dd', '#8cc9a8', '#eba19b', '#efc983', '#b9a3dc', '#85c8d1', '#e3a5c3', '#a9b6c7'];

export interface Perfil {
  uid: string;
  nombre: string;
  email: string;
  foto: string;
}

export interface Asignatura {
  id: string;
  nombre: string;
  profesor: string;
  color: string;
}

export interface Tarea {
  id: string;
  texto: string;
  hecha: boolean;
}

export interface Documento {
  nombre: string;
  /** Enlace de Firebase Storage. Vacío si el archivo se guardó en Firestore (local). */
  url: string;
  ruta: string;
  /** true = guardado en trozos dentro de Firestore (no necesita Storage). */
  local?: boolean;
  trozos?: number;
  tipo?: string;
}

export const FORMATOS = ['Tipo test', 'Desarrollo', 'Problemas', 'Oral'] as const;
export const DIFICULTADES = ['Me cuesta poco', 'Normal', 'Me cuesta mucho'] as const;

export interface Tema {
  titulo: string;
  explicacion: string;
  pomodoros: number;
}

export interface Ficha {
  pregunta: string;
  opciones: string[]; // vacío si no es tipo test
  correcta: number;
  respuesta: string;
  fallada?: boolean;
  /** Repaso de fallos: en qué paso va y qué día toca volver a preguntarla. */
  repaso?: { nivel: number; proxima: string };
}

export interface Examen {
  formato?: string;
  dificultad?: string;
  guia?: Tema[];
  fichas?: Ficha[];
  /** Veces que ya se ha usado la IA para crear el estudio de este examen. */
  intentosIA?: number;
  id: string;
  asignaturaId: string;
  nombre: string;
  evaluacion: Evaluacion;
  fecha: string; // yyyy-mm-dd
  peso: number; // % de la nota final
  notaMinima: number; // mínimo que hay que sacar
  estado: Estado;
  tareas: Tarea[];
  documentos: Documento[];
  notas: string;
  notaPensada: number | null;
  notaReal: number | null;
  /** Cuánto dura el examen (minutos). */
  duracionMin?: number | null;
  /** Minutos al día que quieres dedicar a esta asignatura para este examen. */
  minutosDia?: number | null;
  /** Días y horas en los que vas a estudiar para este examen. */
  sesiones?: Sesion[];
  creado: number;
}

export interface Sesion {
  fecha: string; // yyyy-mm-dd
  hora: string; // hh:mm
  estado: 'pendiente' | 'aceptada' | 'cancelada';
}

export interface Horario {
  inicio: string;
  fin: string;
  duracion: number;
  recreo: boolean;
  recreoInicio: string;
  recreoFin: string;
  celdas: Record<string, string>; // "L|08:00" -> asignaturaId
}

export const HORARIO_DEFECTO: Horario = {
  inicio: '08:00',
  fin: '14:30',
  duracion: 55,
  recreo: true,
  recreoInicio: '11:00',
  recreoFin: '11:30',
  celdas: {},
};

/** Plan de estudio: días en los que NO puedes estudiar (por defecto, todos sí). */
export interface PlanEstudio {
  diasNo: string[];
}

export type Animo = 'genial' | 'bien' | 'normal' | 'cansado' | 'agobiado';

export interface RegistroAnimo {
  actual: Animo | null;
  fecha: string; // yyyy-mm-dd
}

/** Apunte de la agenda: algo que hay que hacer un día concreto. */
export interface Apunte {
  id: string;
  texto: string;
  fecha: string; // yyyy-mm-dd
  hecho: boolean;
  creado: number;
}

/** Un rato estudiado (Pomodoro o simulacro). De aquí salen las estadísticas y la racha. */
export interface RegistroEstudio {
  id: string;
  fecha: string; // yyyy-mm-dd
  asignaturaId: string; // '' = Pomodoro libre sin asignatura
  examenId: string;
  minutos: number;
  creado: number;
}
