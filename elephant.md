# Cuaderno EAD — documento de diseño (elephant.md)

> Citas verificadas contra el código de la rama `claude/intelligent-galileo-5rqoxm` el 1 de diciembre de 2026 (después del commit que agrega el banco del modo profe exigente). Los commits posteriores que solo cambian este documento no mueven ninguna línea citada; si un commit toca `src/`, `pwa/` o `vite.config.ts`, hay que volver a verificar. Las citas usan `ruta:línea`.

## The Problem — el problema

Dos estudiantes de 7° semestre de la Licenciatura en Ciencias de la Educación (ICE-UABJO, Oaxaca) preparan juntos la unidad formativa **Educación Abierta y a Distancia** (clave EDC-EAD-07, ciclo 2026-2027). El programa del curso (secuencia didáctica en PDF del facilitador) tiene cuatro unidades, fechas de entrega fijas y criterios de evaluación; sus datos están capturados en `src/data/syllabus.ts:29` (`UNITS`) y `src/data/syllabus.ts:122` (`KEY_DATES`).

Necesitan **un solo lugar** que haga lo que hoy está repartido entre varias herramientas (investigación en `docs/investigacion-herramientas.md`):

1. Apuntes editables "como Notion", organizados con la numeración del temario, que ambas personas editan.
2. Práctica: cuestionarios con explicación, simulacros con tiempo y retos entre las dos ("duelos").
3. Memoria a largo plazo: tarjetas con repetición espaciada, con calendario **por persona**.
4. Material visual: infografías exportables a PNG (también sirven para las evidencias del curso).
5. Generación de preguntas, tarjetas e infografías a partir de los apuntes, con o sin IA.
6. Ver el avance de ambas personas, un plan diario y las fechas reales del curso.
7. **Aterrizar el curso en un caso real**: diseñar la propuesta de una oferta a distancia (un diplomado de 120 horas para docentes de telesecundaria de una marca personal de formación docente, CÍDIKS) que sirva a la vez como repaso del programa y como defensa oral.
8. Prepararse para un examinador **exigente**: preguntas de datos literales, distractores que cambian un solo detalle y casos de aplicación, contra el reloj. El ordinario cae entre el 5 y el 16 de enero de 2027 según el calendario oficial de la UABJO (`src/data/syllabus.ts:136`); el día exacto lo fija el facilitador.

Restricciones: sin servidor propio ni presupuesto; **una sola app para Android, iPhone/iPad y laptop**, instalable y usable con mala señal; el contenido es compartido y el avance es individual; la IA es opcional.

## The Technical Plan — componentes y cómo se relacionan

Aplicación web de una sola página (SPA) en **React 19 + TypeScript + Vite**, sin backend propio, distribuida de dos formas: como **PWA instalable** (sitio estático) y como **Artifact de Claude** (un solo HTML). Todo el estado vive en documentos JSON agrupados en colecciones y se guarda mediante un "backend" intercambiable.

```
src/main.tsx ── registerPwa (src/lib/pwa.ts)
     └─ StoreProvider (src/lib/store.tsx) ── App (src/App.tsx) ── vistas (src/views/*)
              │                                    └─ componentes (src/components/*)
              ├─ backends (src/lib/backends.ts): Artifact db | Supabase REST | localStorage
              ├─ contenido base (src/data/*)
              └─ lógica pura (src/lib/generators.ts, srs.ts, stats.ts, ai.ts, exporter.ts)
pwa/sw.template.js ──(vite.config.ts lo rellena al compilar)──> dist/sw.js
```

### 1. Entrada y navegación — `src/main.tsx`, `src/App.tsx`
- `src/main.tsx` llama a `registerPwa()` y monta `StoreProvider` → `ToastProvider` → `App`.
- `src/App.tsx:23` (`NAV`) define el menú; `src/App.tsx:53` elige la vista según la ruta. Las rutas son **solo `#nombre`** (letras, números y guiones), porque es lo único que admite el Artifact de Claude: `#inicio`, `#apuntes`, `#n-<idPágina>`, `#cuestionario`, `#examen`, `#duelo-<idDuelo>`, `#tarjetas`, `#infografias`, `#i-<idInfografía>`, `#generar`, `#progreso`, `#cidiks`, `#ajustes`, `#acerca`. El enrutador es `useRoute` en `src/components/ui.tsx:121`.
- `src/App.tsx:207` (`PageTree`) dibuja el árbol de páginas de la barra lateral; `src/App.tsx:272` (`WhoAreYou`) es el diálogo inicial que pregunta qué persona usa el dispositivo; `src/App.tsx:115` coloca el botón «Instalar app».
- Para pasar parámetros entre vistas sin ensuciar la URL se usa `src/lib/intent.ts` (`setIntent`/`takeIntent`, válido 4 s: `src/lib/intent.ts:11`). La intención puede llevar tema, unidad, página, modo (`errores` o `dificiles`) y etiqueta (`src/lib/intent.ts:4`); así «Practicar la defensa» abre Cuestionarios filtrado por la etiqueta `cidiks`.

### 2. Estado compartido — `src/lib/store.tsx`
`StoreProvider` (`src/lib/store.tsx:126`) es el único dueño del estado. Expone el hook `useStore()` con datos derivados y acciones.

- **Colecciones** (`src/lib/backends.ts:19`, tipos en `src/lib/types.ts`): `pages`, `questions`, `cards`, `infographics`, `progress`, `meta`, `duels`.
  - Compartidas: `pages` (ediciones), `questions`/`cards`/`infographics` (lo que crean las personas), `duels`, `meta/main` (nombres de las dos personas y fecha del examen).
  - Por persona: `progress/a` y `progress/b` (intentos, estado FSRS de cada tarjeta, páginas leídas, días con actividad). La persona activa (`a` o `b`) se guarda solo en el navegador (`ead:me`, `src/lib/store.tsx:29`).
- **Contenido base + capas**: el contenido del temario vive en el código (`src/data/*`) y nunca se copia a la base; la base solo guarda lo que cambian las personas.
  - Páginas: `src/lib/store.tsx:307` mezcla `BASE_PAGES` con las ediciones guardadas (mismo id = edición; id nuevo = página propia). "Restaurar original" borra la edición.
  - Preguntas: base (`questions.ts`) + aplicación del proyecto (`questions-cidiks.ts`) + profe exigente (`questions-hard.ts`) + guardadas (`src/lib/store.tsx:348`); además `noteQuestions` (`src/lib/store.tsx:349`) se **generan al vuelo** de los apuntes.
  - Tarjetas: base + guardadas + generadas de los apuntes (`src/lib/store.tsx:353`).
  - Infografías: base con posibles ediciones + propias (`src/lib/store.tsx:366`).
  - Qué páginas generan tarjetas/preguntas automáticas: `isStudyPage` (`src/lib/store.tsx:570`).
- **Escritura y cola sin conexión**:
  - `write` (`src/lib/store.tsx:251`) actualiza la pantalla de inmediato, registra el cambio en la **cola de pendientes** y la guarda en el dispositivo (`localStorage` clave `ead:pending`, `src/lib/store.tsx:37`; se carga al abrir con `loadPending`, `src/lib/store.tsx:40` y `:130`). Luego lo envía con `send` (`src/lib/store.tsx:154`), opcionalmente tras una pausa (páginas 900 ms, infografías 600 ms, repaso de tarjetas 1500 ms).
  - Mientras un cambio no se confirma, `overlay` (`src/lib/store.tsx:143`) lo superpone a lo que llega del servidor, para que un cambio de la otra persona no deshaga ni pise uno propio.
  - Errores pasajeros (sin red, servidor caído o saturado; `isTransient`, `src/lib/store.tsx:59`) no descartan el cambio: se reintenta con espera creciente (3 s → 1 min) y de inmediato al volver la red (evento `online`, `src/lib/store.tsx:211`). Errores de permiso o de cupo sí descartan y muestran el motivo.
  - Lo escrito antes de conectar se envía al conectar (`src/lib/store.tsx:241`); lo que espera su pausa se envía al cerrar o esconder la pestaña (`src/lib/store.tsx:277`).
- **Duelos**: el documento `duels/<id>` guarda las preguntas y el tiempo; los resultados se **derivan** de los intentos de cada persona que tienen ese `duelId` (`src/lib/store.tsx:451`), porque cada persona solo escribe su propio `progress`.
- **Estadísticas**: `qstats` (`src/lib/store.tsx:389`) cuenta aciertos/errores por pregunta y persona; `src/lib/stats.ts` calcula dominio por unidad/tema. Los intentos se limitan a 80 por persona (`src/lib/store.tsx:31`).
- **Respaldo**: exportar/importar todo en JSON (`src/lib/store.tsx:486`).

### 3. Backends de guardado — `src/lib/backends.ts`
Interfaz `Backend` con `start(onDocs, onStatus)`, `put`, `remove`. El store elige uno al iniciar (`src/lib/store.tsx:215`):
1. **Artifact de Claude** (`src/lib/backends.ts:97`): si la página corre dentro del visor de Claude (`inClaudeViewer`, `src/lib/backends.ts:84`) y `claude.use("db")` responde. Base compartida en vivo (`onSnapshot`), una escritura a la vez por documento. Para guardar, la otra persona necesita permiso de **Colaborador** o superior.
2. **Supabase** (`src/lib/backends.ts:156`): si en *Ajustes* se configuraron URL, clave pública y "código de espacio". Usa la API REST de PostgREST con `fetch` (sin SDK) y consulta cambios cada 12 s y al volver a la pestaña. Traduce errores HTTP a códigos reintentables o no (`check`, `src/lib/backends.ts:169`) y **descarta lecturas que empezaron antes de la última escritura** (`lastWrite`, `src/lib/backends.ts:167`), porque podían traer datos viejos y borrar en pantalla un cambio recién guardado. SQL de la tabla: `src/lib/backends.ts:233` y `docs/supabase.sql`.
3. **Local** (`src/lib/backends.ts:42`): `localStorage` del navegador (claves `ead:v1:<colección>`); sincroniza pestañas con el evento `storage`.

### 4. Multiplataforma (Android, iPhone/iPad, laptop)
- **App instalable (PWA)** — solo en la versión web:
  - `public/manifest.webmanifest` (nombre, `display: standalone`, colores, atajos) e íconos en `public/icons/` (192, 512, *maskable* 512 y `apple-touch-icon` de 180) más `public/favicon.svg`; las etiquetas para iOS/Android están en `index.html`.
  - Service worker: plantilla `pwa/sw.template.js`. El plugin `serviceWorker` de `vite.config.ts:11` la rellena al compilar con la versión y la lista de archivos del build y la emite como `dist/sw.js`. Navegación: primero la red y, sin conexión, la copia de `index.html` (`pwa/sw.template.js:47`); archivos del build: primero la copia guardada, con `ignoreVary` porque el servidor responde `Vary: Origin` (`pwa/sw.template.js:62`).
  - `src/lib/pwa.ts`: `detectPlatform` (`:8`, iPadOS se detecta como Mac táctil), `registerPwa` (`:30`, registra el service worker y pide almacenamiento persistente, `:36`), `useInstall` (`:68`, expone el evento `beforeinstallprompt` de Chrome/Edge, que se captura al cargar el módulo en `:47`) e `installSteps` (`:95`, pasos para iOS Safari, Android, Mac y el resto).
  - UI: `src/components/InstallApp.tsx` — `InstallButton` (`:18`, barra lateral) y `DevicesPanel` (`:59`, sección de *Ajustes* con pasos por dispositivo y aviso de que Safari en iPhone puede borrar datos locales tras 7 días sin uso).
- **Táctil**: bloque "Multiplataforma" en `src/styles.css:460`; dentro de `@media (pointer: coarse)` (`src/styles.css:467`) los botones principales, la navegación y los campos miden 44 px de alto y el resto de objetivos táctiles (chips, filas del árbol, botones pequeños) 40 px; aparte, los campos usan letra de 16 px en pantallas táctiles y en Safari de iOS (`src/styles.css:490-496`) para que el iPhone no haga zoom al enfocar. El editor tiene «+ Insertar bloque», que abre el menú de bloques sin teclado (`openBlockMenu`, `src/components/NoteEditor.tsx:81`). Las descargas usan la hoja de Compartir del celular (`src/lib/exporter.ts:20`).
- **Navegadores mínimos**: `TARGET` en `vite.config.ts:8` (iOS/Safari 15, Chrome/Edge/Firefox 100); los usos de `color-mix()` tienen un color de respaldo antes.
- **Artifact**: el mismo código; en la app de Claude (Android/iOS) o en claude.ai (laptop). Ahí no hay service worker ni manifiesto (`publicDir: false` en modo artifact, `vite.config.ts`).

### 5. Contenido del curso — `src/data/`
- `src/data/notes/u1.md` … `u4.md`: apuntes en Markdown. Cada página empieza con `<!-- page id="u1-01" code="1.1" title="…" -->`; el analizador está en `src/data/pages.ts:9` y la lista final en `src/data/pages.ts:123` (incluye la "Guía del curso" y una página resumen por unidad generadas desde `syllabus.ts`, y una guía para la exposición de la Unidad IV).
- `src/data/questions.ts`: banco base (135 preguntas; `mc(...)` opción múltiple, `vf(...)` verdadero/falso).
- `src/data/questions-hard.ts`: banco del **modo profe exigente** (`difficulty: "alta"` y `kind`: `literal`, `trampa` o `aplicacion`; campos en `src/lib/types.ts:43`), redactado a partir de una auditoría adversarial de los apuntes.
- `src/data/notes/cidiks.md`: apuntes P1–P9 del proyecto CÍDIKS (diagnóstico, fundamentos y puente con Tendencias Curriculares, normativa, tutoría, diseño del AVA, plataforma, evaluación, implementación y costos, defensa ante el profe). Se cuelgan de la página `proyecto-cidiks`, generada por `cidiksOverview` (`src/data/pages.ts:95`) con la tabla apartado → temas del programa. `src/data/questions-cidiks.ts:10` agrega preguntas de aplicación con la etiqueta `cidiks`.
- Calendario: `KEY_DATES` incluye las fechas del Calendario Escolar Semestral 2026-2027 de la UABJO (parciales, fin de curso, vacaciones, ordinarios y extraordinarios); `DEFAULT_EXAM` (`src/data/syllabus.ts:142`) es la meta del plan diario cuando no se ha registrado la fecha del examen y `CALENDAR_SOURCE` (`src/data/syllabus.ts:144`) guarda la fuente.
- `src/data/cards.ts` (61 tarjetas) y `src/data/infographics.ts` (10 infografías).
- Algunas preguntas usan códigos de tema que comparten página; el mapeo está en `TOPIC_ALIAS` (`src/lib/store.tsx:553`) y `pageForTopic` (`src/lib/store.tsx:574`).

### 6. Lógica pura — `src/lib/`
- `src/lib/generators.ts`: generadores **sin IA**. Toda línea de apunte con forma `**Término**: definición` (`DEF_LINE`, `src/lib/generators.ts:11`) produce una tarjeta (`cardsFromPage`, `:27`) y una pregunta "¿a qué concepto corresponde?" con distractores de la misma unidad (`questionsFromPages`, `:39`). `infographicFromPage` (`:79`) elige plantilla según la forma del apunte (tabla → comparación, años → línea del tiempo, lista numerada → pasos, definiciones → conceptos, secciones → pilares). `assembleExam` (`:150`) arma exámenes con semilla; `weightedPick` (`:166`) prioriza errores y preguntas no vistas.
- `src/lib/srs.ts`: repetición espaciada **FSRS** con la librería `ts-fsrs` (`:5`); `review` (`:43`); `dueToday` (`:73`) = repasos vencidos + hasta 20 nuevas por día (`NEW_PER_DAY`, `:72`); "dominada" = estabilidad ≥ 21 días (`:85`).
- `src/lib/ai.ts`: IA opcional. `detectProvider` (`:25`): dentro del Artifact usa la capacidad `sample` (`callArtifact`, `:133`, cuenta de Claude de quien la usa); en la versión web usa la API de Claude con una clave guardada solo en ese navegador (`callApi`, `:149`, modelo en `:10`, salida con esquema JSON `SCHEMAS`, `:57`). `normalize` (`:189`) valida lo que regresa antes de guardarlo. En el build de Artifact el SDK se elimina por `IS_ARTIFACT_BUILD` (`:8`).
- `src/lib/cidiks.ts`: asistente de decisión del proyecto, **solo reglas** (sin IA). `QUESTIONS` (`src/lib/cidiks.ts:27`) son las 8 preguntas del diagnóstico, con valores por defecto del caso real en `CIDIKS_DEFAULT` (`:16`); `recommend` (`:84`) devuelve decisiones (área, decisión, por qué y temas del programa que la justifican) para tipo de oferta, modalidad, plataforma, tutoría, evaluación, normativa, sostenibilidad y riesgos; `proposalMarkdown` (`:174`) convierte el resultado en una página editable.
- `src/lib/exporter.ts`: descargas. `saveFile` (`:7`) usa la capacidad `downloads` dentro del Artifact, la hoja de Compartir en celulares (`:20`) o un enlace de descarga en laptop; `exportNodePng` (`:43`) convierte la infografía a PNG con `html-to-image`.

### 7. Vistas y componentes
- Vistas (`src/views/`): `Home.tsx` (Inicio: plan del día, fechas, dominio por unidad), `NotesIndex.tsx` y `NoteView.tsx` (apuntes), `Quiz.tsx` (cuestionarios; modo «Profe exigente» con las preguntas `difficulty: "alta"`, `src/views/Quiz.tsx:30`, y filtro por etiqueta), `Exam.tsx` (simulacro y duelos; `startStrict` en `src/views/Exam.tsx:42` arma 40 preguntas en 35 minutos priorizando las difíciles; `startDuel` en `:48`, marcador en `:278`), `Flashcards.tsx`, `Infographics.tsx` (galería y editor), `Generate.tsx` (IA y sin IA), `ProgressView.tsx`, `Cidiks.tsx` (diagnóstico, decisiones con enlaces a los temas, guardar la propuesta como página y practicar la defensa; `src/views/Cidiks.tsx:10`), `Settings.tsx`, `About.tsx`.
- `src/components/NoteEditor.tsx:18`: editor por bloques **BlockNote** (menú `/`). Guarda bloques y una copia en Markdown (para búsqueda y generadores); aplica cambios de la otra persona solo si no se está escribiendo (`src/components/NoteEditor.tsx:52`).
- `src/components/InfographicView.tsx:6`: lienzo de 760 px con colores propios (no depende del tema) para exportar igual siempre; `FitStage` (`:93`) lo escala en pantalla.
- `src/components/TodayPlan.tsx`: plan del día calculado (no se guarda). Meta: la fecha registrada en *Ajustes*; si no hay, el inicio de ordinarios (`DEFAULT_EXAM`) mientras no haya pasado; si no, la siguiente fecha clave.
- `src/components/QuestionCard.tsx`, `src/components/ui.tsx` (iconos, modal, `ConfirmButton` en `:85` porque el Artifact no admite `confirm()`, avisos, ruta, tema).
- Estilos: `src/styles.css` (tokens de color claro/oscuro en `:2`; lienzo de infografía en `:396`).

## Alternatives — opciones consideradas

- **Editor propio con `contentEditable`** — descartado: BlockNote da la experiencia de Notion (menú `/`, arrastrar bloques, tablas) en español y con licencia MPL-2.0. Costo aceptado: el bundle crece (la vista de apuntes se carga aparte con `lazy` en `src/App.tsx`).
- **SM-2 (algoritmo clásico de Anki)** — descartado por FSRS, que según la documentación de Anki necesita menos repasos para la misma retención.
- **Servidor propio o Firebase** — descartado: costo y mantenimiento. Se eligió Artifact de Claude (cero configuración, en vivo) y, para la versión web, Supabase opcional vía REST sin SDK.
- **Guardar los apuntes base en la base de datos** — descartado: el contenido base vive en el código y la base solo guarda diferencias; así actualizar el temario no requiere migraciones y la base es pequeña.
- **IA obligatoria** — descartado: sin IA la app sigue generando tarjetas, preguntas e infografías desde los apuntes.
- **Resultados del duelo dentro de `duels/<id>`** — *reemplazado* (versión inicial, commit `342cbc7`): si las dos personas entregaban a la vez, una escritura pisaba la otra. Ahora se derivan de `progress/<persona>` (ver Duelos arriba); el campo `results` del documento queda solo como respaldo.
- **Rutas con `#/ruta` o parámetros** — descartado: el Artifact solo transmite `#nombre`; los parámetros viajan por `src/lib/intent.ts`.
- **Apps nativas (Capacitor/React Native) para Android e iOS** — descartado por ahora: exigen Android SDK, Xcode en Mac y publicar en las tiendas (cuenta de Apple de pago). La PWA cubre los tres tipos de dispositivo con el mismo código. Si algún día se necesitan las tiendas, Capacitor puede envolver este mismo build.
- **`vite-plugin-pwa`/Workbox** — descartado: un service worker de 74 líneas más un plugin de 18 líneas en `vite.config.ts` cubren lo necesario sin otra dependencia.
- **Que la IA decida la propuesta CÍDIKS** — descartado: el asistente usa reglas explícitas en `src/lib/cidiks.ts` para que cada decisión sea auditable, funcione sin conexión y cite siempre los mismos temas del programa (lo que se defiende en el examen tiene que poder explicarse regla por regla).
- **Guardar en el repositorio los datos privados del diplomado** (contenidos detallados, precios, contactos) — descartado: el repositorio es público. El repo solo tiene la marca y la estructura general; lo privado se agrega dentro de la app, que lo guarda en el espacio compartido.
- **Borrar un cambio pendiente al primer error** — *reemplazado* (commit `9667906`): con mala señal en el celular se perdían cambios. Ahora la cola se guarda en el dispositivo y se reintenta (sección 2).

## Detailed Implementation — mapa de archivos y comandos

### Mapa de archivos
| Ruta | Responsabilidad |
| --- | --- |
| `README.md` | Guía de uso para las personas (funciones, dispositivos, modos de guardado, publicación) |
| `index.html` | Documento de la web: título, fuentes de Google Fonts, manifiesto e íconos para iOS/Android |
| `public/manifest.webmanifest` · `public/icons/` · `public/favicon.svg` | Datos de instalación de la PWA |
| `pwa/sw.template.js` | Plantilla del service worker (funcionamiento sin conexión) |
| `src/main.tsx` | Arranque de React, proveedores y registro de la PWA |
| `src/App.tsx` | Barra lateral, árbol de páginas, búsqueda, rutas, diálogo de persona, botón Instalar |
| `src/styles.css` | Sistema visual (tokens, claro/oscuro, táctil, compatibilidad, lienzo de infografía, impresión) |
| `src/lib/types.ts` | Tipos de todos los documentos |
| `src/lib/store.tsx` | Estado, mezcla de capas, escrituras con cola sin conexión, progreso, duelos, respaldo |
| `src/lib/backends.ts` | Artifact `db`, Supabase REST, localStorage |
| `src/lib/pwa.ts` | Plataforma, registro del service worker, instalación |
| `src/lib/generators.ts` · `srs.ts` · `stats.ts` · `ai.ts` · `exporter.ts` · `intent.ts` · `util.ts` | Lógica pura descrita arriba |
| `src/data/syllabus.ts` · `pages.ts` · `notes/*.md` · `questions.ts` · `cards.ts` · `infographics.ts` | Contenido del curso |
| `src/data/notes/cidiks.md` · `src/data/questions-cidiks.ts` · `src/lib/cidiks.ts` · `src/views/Cidiks.tsx` | Proyecto CÍDIKS: apuntes, preguntas de aplicación, reglas y vista |
| `src/data/questions-hard.ts` | Banco del modo profe exigente |
| `src/views/*.tsx` · `src/components/*.tsx` | Interfaz (incluye `InstallApp.tsx` y `TodayPlan.tsx`) |
| `scripts/build-artifact.mjs` | Convierte el build de un solo archivo al formato que publica el Artifact (sin `<html>/<head>/<body>`) |
| `vite.config.ts` | Navegadores mínimos, plugin del service worker y dos salidas: `dist/` (web) y `dist-artifact/` (un solo HTML con `vite-plugin-singlefile`) |
| `.github/workflows/deploy.yml` | Publica `dist/` en GitHub Pages al hacer push a `main` o a `claude/intelligent-galileo-5rqoxm` |
| `docs/investigacion-herramientas.md` · `docs/supabase.sql` | Investigación de herramientas y SQL de Supabase |

### Comandos (definidos en `package.json:7-13`)
Requisito: Node.js reciente (probado con Node.js 22 y npm 10; Vite 8 no corre en versiones viejas de Node).
```bash
npm install
npm run dev              # servidor de desarrollo (Vite) en http://localhost:5173 (sin service worker)
npm run typecheck        # tsc --noEmit
npm run build            # typecheck + build web en dist/ (incluye sw.js y manifiesto)
npm run preview          # sirve dist/ localmente; aquí sí se puede probar instalar y usar sin conexión
npm run build:artifact   # build de un solo archivo → dist-artifact/cuaderno-ead.html
```
No hay pruebas automatizadas en el repositorio; la verificación es `npm run typecheck` más pruebas manuales en navegador (celular, tableta y laptop).

### Publicación
- **Web / app instalable**: GitHub Pages con el flujo `.github/workflows/deploy.yml` (requiere activar *Settings → Pages → Source: GitHub Actions*). La PWA necesita HTTPS, que GitHub Pages ya da.
- **Artifact de Claude**: publicar `dist-artifact/cuaderno-ead.html` con las capacidades `db`, `sample` y `downloads`. Ambas personas comparten la misma base; la otra persona necesita permiso de Colaborador.

### Cómo extender
- Nuevo tema: agregar una página en `src/data/notes/uN.md` con su encabezado `<!-- page … -->`; escribir definiciones como `- **Término**: definición` para obtener tarjetas y preguntas automáticas.
- Nueva pregunta o tarjeta base: `src/data/questions.ts` o `src/data/cards.ts` (difícil: `src/data/questions-hard.ts` con `difficulty: "alta"`).
- Nueva regla del asistente CÍDIKS: agregar la opción en `QUESTIONS` y la decisión en `recommend` (`src/lib/cidiks.ts`), con los códigos de tema que la justifican. Si su código de tema no tiene página propia, agregarlo a `TOPIC_ALIAS`.
- Nueva colección: añadirla a `COLLECTIONS` (`src/lib/backends.ts:19`) y al tipo `Collection` en `src/lib/types.ts`.
- Nuevo archivo estático que deba abrir sin conexión: ponerlo en `public/` y agregarlo a la lista del plugin `serviceWorker` en `vite.config.ts`.

### Pendientes conocidos
- El día exacto del ordinario lo fija el facilitador dentro del periodo del 5 al 16 de enero de 2027; hay que registrarlo en *Ajustes* para que el plan diario se ajuste.
- Datos del temario por confirmar con el facilitador (marcados en los apuntes): listado de pilares de Roquet García, "cap. III / art. 49" de la LGE, tema 4.2.10.
- Las ediciones simultáneas de la **misma** página por ambas personas se resuelven con "gana la última"; no hay edición colaborativa carácter por carácter.
- Las pruebas de iPhone/iPad se hicieron emulando el dispositivo en Chromium, no en el motor WebKit de Safari; falta probar en un iPhone real.
