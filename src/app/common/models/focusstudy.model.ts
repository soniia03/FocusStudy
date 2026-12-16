export type Estado = 'En preparación' | 'En espera' | 'Finalizado';
export type Filtro = 'Todos' | Estado;

export const ESTADOS: Estado[] = ['En preparación', 'En espera', 'Finalizado'];
export const FILTROS: Filtro[] = ['Todos', ...ESTADOS];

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
  url: string;
  ruta: string;
}

export interface Examen {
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
  creado: number;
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
