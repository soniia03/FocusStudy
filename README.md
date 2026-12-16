# FocusStudy
Proyecto de TFG

Descripción del proyecto: FocusStudy
FocusStudy es una aplicación móvil multiplataforma desarrollada con Ionic y Angular que funciona como un panel de preparación académica personal para estudiantes. Su objetivo principal es resolver la dispersión de la información académica, unificando en un único entorno los apuntes en PDF, las fechas de los exámenes y las tareas de repaso.

Problema que resuelve
Actualmente, los estudiantes guardan los apuntes en Drive o en local, las fechas de exámenes en el calendario del móvil y las tareas pendientes en notas o mensajería. Esta fragmentación genera desorganización y pérdida de tiempo. FocusStudy centraliza todo en "Fichas de Examen", donde el alumno ve una cuenta atrás, un checklist de repaso con barra de progreso y los PDFs vinculados a cada examen.

Características principales
Autenticación de usuarios: registro e inicio de sesión mediante Firebase Authentication.

Gestión de asignaturas: creación y edición de asignaturas con color identificativo.

Gestión de exámenes: creación de exámenes con fecha, estado y cuenta atrás de días restantes.

Documentos PDF: subida de archivos a Firebase Storage y vinculación a cada examen.

Checklist de repaso: lista de tareas con barra de progreso por examen.

Interfaz moderna: componentes de Ionic, diseño responsive y opción de modo oscuro.

Sin Inteligencia Artificial: flujo determinista, ligero y sin dependencias externas, para que el alumno tenga el control total.

Arquitectura y tecnologías
Frontend: Ionic + Angular.

Backend / Servicios en la nube: Firebase (Authentication, Firestore y Storage).

Arquitectura serverless: sin servidor propio, usando el plan gratuito de Firebase.

Multiplataforma: código único para iOS, Android y web.

Planificación y presupuesto
El proyecto se organiza en 6 fases consecutivas entre diciembre de 2026 y mayo de 2027, con una dedicación estimada de 200 horas:

Análisis y Diseño (28 h)

Desarrollo Frontend con Ionic (72 h)

Configuración de Firebase (22 h)

Desarrollo Backend con Firebase (28 h)

Pruebas (15 h)

Documentación (28 h)

El presupuesto estimado es de 4.000 € (a 20 €/hora), con 0 € de infraestructura gracias al plan gratuito de Firebase.

Sostenibilidad
Digitalización: reduce el uso de papel.

Serverless: menor consumo energético al no mantener servidores propios.

Modo oscuro: ahorro de batería en dispositivos móviles.

Análisis de mercado y propuesta
Frente a Google Calendar/Teams (buenos para fechas y archivos, pero sin seguimiento de preparación) y Notion/Trello (buenos para checklists, pero con configuración manual excesiva), FocusStudy destaca por unir el archivo (PDF) con el evento (examen) en una ficha de preparación única, con enfoque académico y sin configuración manual.

Diseño y experiencia de usuario
El flujo de navegación parte del registro/login, lleva a "Mis exámenes" y desde ahí al "Nuevo examen" o a la "Ficha de preparación". El diseño se ha trabajado en tres niveles de fidelidad (baja, media y alta), evolucionando desde bocetos a mano hasta prototipos digitales con una interfaz limpia, tarjetas de examen con barras de progreso y una paleta de colores identificativa por asignatura.

