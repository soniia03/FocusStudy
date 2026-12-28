import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';

import type { Examen } from '../common/models/focusstudy.model';
import { fechaISO, sumarDias } from '../common/utils';
import { DataService } from '../services/data.service';
import { EstudioService } from '../services/estudio.service';
import { IaService } from '../services/ia.service';

import { NotificacionesPage } from './notificaciones/notificaciones.page';
import { PomodoroPage } from './pomodoro/pomodoro.page';
import { UsuarioPage } from './usuario/usuario.page';

const examen = (id: string): Examen => ({
  id,
  asignaturaId: 'a1',
  nombre: `Examen ${id}`,
  evaluacion: '1ª Evaluación',
  fecha: sumarDias(fechaISO(), 20),
  peso: 40,
  notaMinima: 5,
  estado: 'En preparación',
  tareas: [],
  documentos: [{ nombre: 'a.pdf', url: '', ruta: 'archivos/x', local: true, trozos: 1 }],
  notas: '',
  notaPensada: null,
  notaReal: null,
  creado: 0,
});

/** Sin sesión, los servicios no llaman a Firestore: los datos se ponen a mano en las señales. */
describe('pantallas', () => {
  const query = new BehaviorSubject(convertToParamMap({}));
  let data: DataService;

  beforeEach(() => {
    query.next(convertToParamMap({}));
    const snapshot = { queryParamMap: query.value, paramMap: convertToParamMap({}) };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot, queryParamMap: query, paramMap: query } },
      ],
    });
    data = TestBed.inject(DataService);
    TestBed.tick();
  });

  const texto = (f: ComponentFixture<unknown>): string => {
    f.detectChanges();
    return (f.nativeElement as HTMLElement).textContent ?? '';
  };

  it('Notificaciones enseña los recordatorios atrasados de la agenda', () => {
    data.agenda.set([{ id: '1', texto: 'Repasar tema 3', fecha: '2020-01-01', hecho: false, creado: 0 }]);
    expect(texto(TestBed.createComponent(NotificacionesPage))).toContain('Repasar tema 3');
  });

  it('el ánimo de otro día no cuenta como el de hoy', () => {
    const p = TestBed.createComponent(UsuarioPage).componentInstance;
    data.animo.set({ actual: 'cansado', fecha: '2020-01-01' });
    expect(p.animoHoy()).toBeNull();
    data.animo.set({ actual: 'cansado', fecha: fechaISO() });
    expect(p.animoHoy()).toBe('cansado');
  });

  it('Pomodoro cambia de examen y queda listo aunque Ionic reutilice la pantalla', async () => {
    data.examenes.set([examen('e1'), examen('e2')]);
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const p = TestBed.createComponent(PomodoroPage).componentInstance;
    expect(p.modo()).toBe('elegir');
    query.next(convertToParamMap({ examen: 'e1', tarea: 'Tema 1' }));
    p.fase.set('pregunta');
    await p.responder('si');
    expect(p.fase()).toBe('inicio');
    query.next(convertToParamMap({ examen: 'e2', tarea: 'Tema 2' }));
    expect([p.examenActual()?.id, p.tarea]).toEqual(['e2', 'Tema 2']);
    p.fase.set('trabajando');
    query.next(convertToParamMap({ examen: 'e1' }));
    expect(p.examenId).toBe('e2');
  });

  it('crear el estudio con IA no pisa las tareas cambiadas mientras tanto', async () => {
    const e = examen('e1');
    data.examenes.set([e]);
    const hecha = { id: 't1', texto: 'Añadida mientras tanto', hecha: true };
    const guardar = vi.spyOn(data, 'actualizarExamen').mockResolvedValue();
    vi.spyOn(data, 'leerArchivo').mockResolvedValue(['x']);
    vi.spyOn(TestBed.inject(IaService), 'desdeArchivos').mockImplementation(async () => {
      data.examenes.set([{ ...e, tareas: [hecha] }]);
      return { temas: [{ titulo: 'T', explicacion: '', pomodoros: 1 }], fichas: [{ pregunta: 'p' }] } as never;
    });
    await TestBed.inject(EstudioService).preparar(e, null, 'Normal');
    expect(guardar.mock.calls[0][1].tareas?.map((t) => t.texto)).toEqual([hecha.texto, 'Repasar: T']);
  });
});
