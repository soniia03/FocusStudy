# FocusStudy · estructura (como en los apuntes)

src/app
├── common/            (models/focusstudy.model.ts, utils.ts, icons.ts)
├── services/          (auth.service.ts, data.service.ts, firebase.ts)
├── components/        (menu, app-header, avatar, asignatura-form)
├── guards/            (auth-guard.ts)
└── pages/             (login, registro, recuperar, home, lista-examenes, detalle-examen,
                        nuevo-examen, notificaciones, horario, asignaturas, usuario, asignatura-detalle)

## Firebase (https://console.firebase.google.com, proyecto focusstudyfinal)
1. Authentication > Método de acceso > Correo electrónico/contraseña > Activar.
2. Firestore Database > Crear base de datos > Reglas > pega `firestore.rules` > Publicar.
3. Storage (solo para subir documentos): pega `storage.rules`. Si pide plan de pago, todo funciona menos subir documentos.

## Arrancar
npm install   (o copia tu node_modules)
ionic serve
Regístrate con un correo nuevo.

## Pendiente
- package.json: poner tu nombre como "author".
