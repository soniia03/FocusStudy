import type { Routes } from '@angular/router';

import { authGuard, publicoGuard } from './guards/auth-guard';

export const routes: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },

  // ---- Públicas (si ya hay sesión te lleva a /usuario) ----
  {
    path: 'login',
    canActivate: [publicoGuard],
    loadComponent: () => import('./pages/login/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'registro',
    canActivate: [publicoGuard],
    loadComponent: () => import('./pages/registro/registro.page').then((m) => m.RegistroPage),
  },
  {
    path: 'recuperar',
    loadComponent: () => import('./pages/recuperar/recuperar.page').then((m) => m.RecuperarPage),
  },

  // ---- Privadas (necesitan sesión) ----
  {
    path: 'home',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/home/home.page').then((m) => m.HomePage),
  },
  { path: 'lista-examenes', redirectTo: 'lista-examenes/Todos', pathMatch: 'full' },
  {
    path: 'lista-examenes/:filtro',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/lista-examenes/lista-examenes.page').then((m) => m.ListaExamenesPage),
  },
  {
    path: 'nuevo-examen',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/nuevo-examen/nuevo-examen.page').then((m) => m.NuevoExamenPage),
  },
  {
    path: 'detalle-examen/:id',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/detalle-examen/detalle-examen.page').then((m) => m.DetalleExamenPage),
  },
  {
    path: 'notificaciones',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/notificaciones/notificaciones.page').then((m) => m.NotificacionesPage),
  },
  {
    path: 'horario',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/horario/horario.page').then((m) => m.HorarioPage),
  },
  {
    path: 'asignaturas',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/asignaturas/asignaturas.page').then((m) => m.AsignaturasPage),
  },
  {
    path: 'asignatura-detalle/:id',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./pages/asignatura-detalle/asignatura-detalle.page').then((m) => m.AsignaturaDetallePage),
  },
  {
    path: 'pomodoro',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/pomodoro/pomodoro.page').then((m) => m.PomodoroPage),
  },
  {
    path: 'plan',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/plan-estudio/plan-estudio.page').then((m) => m.PlanEstudioPage),
  },
  {
    path: 'usuario',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/usuario/usuario.page').then((m) => m.UsuarioPage),
  },

  {
    path: 'estadisticas',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/estadisticas/estadisticas.page').then((m) => m.EstadisticasPage),
  },
  {
    path: 'repaso',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/repaso/repaso.page').then((m) => m.RepasoPage),
  },
  {
    path: 'simulacro/:id',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/simulacro/simulacro.page').then((m) => m.SimulacroPage),
  },
  {
    path: 'importar',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/importar/importar.page').then((m) => m.ImportarPage),
  },
  {
    path: 'importar/:codigo',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/importar/importar.page').then((m) => m.ImportarPage),
  },

  // Rutas antiguas -> nuevas
  { path: 'perfil', redirectTo: 'usuario', pathMatch: 'full' },
  { path: 'notas-asignatura', redirectTo: 'asignaturas', pathMatch: 'full' },
  { path: '**', redirectTo: 'login' },
];
