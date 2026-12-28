# FocusStudy · estructura (como en los apuntes)

src/app
├── common/            (models/focusstudy.model.ts y funciones sin pantalla: utils, agenda, avisos, compartir,
│                       estadisticas, icons, ics, repaso)
├── services/          (Firebase, datos del usuario, IA, calendario, avisos, tema, toast)
├── components/        (piezas que se repiten: cabecera, menú, avatar, agenda, sesiones, boton-google...)
├── guards/            (auth-guard.ts)
└── pages/             (una carpeta por pantalla; las rutas están en app.routes.ts)

## Firebase (https://console.firebase.google.com, proyecto focusstudyfinal)
1. Authentication > Método de acceso > Correo electrónico/contraseña > Activar.
2. Firestore Database > Crear base de datos > Reglas > pega `firestore.rules` > Publicar.
   Hay que volver a publicarlas cada vez que cambie el archivo (sin la regla `compartidas` no se pueden compartir fichas).
3. Storage (solo para subir documentos): pega `storage.rules`. Si pide plan de pago, todo funciona menos subir documentos.

## Arrancar
npm install   (obligatorio tras bajar cambios: hay paquetes nuevos, las fuentes Outfit y Figtree)
ionic serve
Regístrate con un correo nuevo.

## Pendiente
- package.json: poner tu nombre como "author".
