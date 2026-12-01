# Cuaderno EAD

Plataforma de estudio **para dos personas** de la unidad formativa **Educación Abierta y a Distancia** (EDC-EAD-07, Licenciatura en Ciencias de la Educación, ICE-UABJO, 7° semestre, ciclo 2026-2027).

Funciona como un cuaderno tipo Notion y además **crea cuestionarios, simulacros de examen, tarjetas de memoria e infografías** a partir de los apuntes.

## Qué incluye

| Sección | Qué hace |
| --- | --- |
| **Apuntes** | 43 páginas: los temas del programa (Unidades I a IV) y una guía para la exposición de la Unidad IV, más la guía del curso y una página por unidad con fechas y criterios. Editor por bloques: escribe `/` para insertar títulos, listas, tablas, casillas o citas. Se pueden crear páginas y subpáginas propias. |
| **Cuestionarios** | ≈130 preguntas del temario con explicación y enlace al apunte. Modos: repaso inteligente (prioriza errores y preguntas no vistas), aleatorio y solo errores. Botón «Practicar» en cada tema. |
| **Simulacro y duelo** | Examen con tiempo y sin retroalimentación hasta entregar. En **duelo** ambas personas responden el mismo examen y se comparan aciertos y tiempo. Versión imprimible con clave de respuestas (solo en la versión web). |
| **Tarjetas** | ≈60 tarjetas base más las que salen solas de los apuntes (cada línea `**Término**: definición`). Repetición espaciada **FSRS** con calendario independiente por persona y máximo 20 nuevas al día. |
| **Infografías** | 10 infografías listas y 5 plantillas (línea del tiempo, pasos, conceptos, pilares, comparación). Se crean desde cero, desde un apunte o con IA, y se descargan en PNG. |
| **Generar con IA** | Convierte un apunte o un texto pegado (lectura, diapositivas) en preguntas, tarjetas o una infografía. Todo se revisa antes de guardarlo. También hay generación **sin IA**. |
| **Progreso compartido** | Dominio por unidad, temas a reforzar, racha de estudio, historial y duelos de ambas personas. |
| **Inicio** | **Plan de hoy** (reparte los temas sin leer entre los días que faltan y se marca solo al cumplirse), cuenta regresiva a las entregas reales del curso y al ordinario, tarjetas del día y siguiente tema por leer. Si no se registra la fecha del examen, el plan apunta al **inicio de ordinarios del calendario oficial UABJO 2026-2027 (5 de enero de 2027)**. |
| **Proyecto CÍDIKS** | Aterriza el curso en una propuesta real de oferta a distancia. Un diagnóstico de 8 preguntas (objetivo, público, horas, conexión, reconocimiento, tamaño, presupuesto, interacción) produce decisiones con reglas explícitas: tipo de oferta, modalidad, plataforma, tutoría, evaluación, normativa, sostenibilidad y riesgos. **Cada decisión cita los temas del programa que la justifican**, así que preparar la propuesta también es estudiar para el ordinario. Viene precargado con el caso del diplomado de 120 horas para docentes de telesecundaria y se guarda como página editable. Incluye 9 apuntes (P1–P9, con el puente a Tendencias Curriculares) y preguntas de aplicación para practicar la defensa. |
| **Modo profe exigente** | En Cuestionarios y en Simulacro: preguntas de dificultad alta (datos literales, distractores que cambian un solo detalle y casos de aplicación), 40 preguntas en 35 minutos y sin retroalimentación hasta entregar. |

El documento de diseño para retomar el proyecto sin leer todo el código está en [`elephant.md`](elephant.md) (método elephant-goldfish).

La investigación de herramientas similares (Notion, NotebookLM, Anki, Quizlet, Knowt, RemNote, Kahoot, Piktochart y otras) que guió el diseño está en [`docs/investigacion-herramientas.md`](docs/investigacion-herramientas.md).

## Cómo comparten los datos las dos personas

Los apuntes, preguntas, tarjetas e infografías son **compartidos**; el avance (intentos, tarjetas, páginas leídas) se guarda **por persona**. Cada dispositivo recuerda quién lo usa.

Hay tres modos de guardado, y la app elige sola el que corresponde:

1. **Artifact de Claude** (recomendado, sin configurar nada): la app publicada como Artifact usa la base de datos compartida del Artifact y se actualiza en vivo. La dueña o el dueño comparte el Artifact con la otra persona con permiso de **Colaborador** (o Editor). La IA usa la cuenta de Claude de quien la utiliza.
2. **GitHub Pages + Supabase** (gratis): en *Ajustes → Compartir* se pegan la URL y la clave pública de un proyecto de Supabase y un código de espacio. El script de la tabla está en [`docs/supabase.sql`](docs/supabase.sql) y también dentro de la app.
3. **Solo este navegador**: sin configurar nada; útil para una sola computadora. Con *Ajustes → Respaldo* se puede descargar e importar todo en JSON.

## Android, iPhone/iPad y laptop

Es una sola app web que funciona igual en los tres tipos de dispositivo:

| Dispositivo | Cómo usarla |
| --- | --- |
| **Android** | Chrome → menú ⋮ → «Instalar app». Queda con su ícono y funciona sin conexión. |
| **iPhone / iPad** | Safari → botón Compartir → «Agregar a pantalla de inicio». |
| **Laptop** (Windows, Mac, Linux, Chromebook) | Chrome o Edge → ícono de instalar en la barra de direcciones. En Mac también Safari → Archivo → «Agregar al Dock». |

La app también tiene un botón **Instalar app** (barra lateral) y los pasos según el dispositivo en *Ajustes → Usar en tus dispositivos*.

Qué se adaptó para cada plataforma:
- **Instalable (PWA)**: `public/manifest.webmanifest`, íconos en `public/icons/` y un *service worker* generado al compilar (`pwa/sw.template.js`) que guarda la app para abrirla **sin conexión**.
- **Sin señal**: los cambios se guardan en una cola en el dispositivo y se envían solos al volver la red (también si se cierra la app antes).
- **Pantallas táctiles**: botones de al menos 44 px, campos de 16 px (el iPhone no hace zoom al escribir), botón «+ Insertar bloque» en los apuntes y «Compartir» para guardar infografías en Fotos o mandarlas por WhatsApp.
- **Navegadores mínimos**: iOS/iPadOS 15, Chrome 100 (Android y laptop), Edge 100, Firefox 100 y Safari 15 en Mac.
- **Versión Artifact de Claude**: se abre en la app de Claude de Android e iPhone o en claude.ai desde la laptop (ahí no se instala como app ni funciona sin conexión).

> En iPhone/iPad, si no instalas la app y usas el modo local, Safari puede borrar los datos de un sitio que no abres en 7 días. Instálala o usa un modo compartido.

## Usarla en tu computadora

Requisitos: Node.js reciente (probado con Node.js 22).

```bash
npm install
npm run dev        # abre http://localhost:5173
npm run build      # versión para publicar en dist/
```

## Publicar en GitHub Pages

1. En GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Haz *merge* a `main` (o ejecuta manualmente el flujo **Publicar en GitHub Pages** desde la pestaña *Actions*).
3. La dirección aparece en el resumen del flujo (`https://<usuario>.github.io/<repositorio>/`).

> GitHub Pages es gratuito en repositorios públicos. En repositorios privados requiere un plan de pago.

## Versión Artifact de Claude

```bash
npm run build:artifact   # genera dist-artifact/cuaderno-ead.html (un solo archivo)
```

Ese archivo se publica como Artifact con las capacidades `db`, `user`, `sample` y `downloads`.

## IA opcional en la versión web

En *Ajustes → IA* se puede pegar una clave de la API de Claude. Se guarda **solo en ese navegador** (nunca se sincroniza ni se sube al repositorio) y las solicitudes van directo a la API desde el navegador. Sin clave, la generación sin IA sigue disponible.

## Estructura

```
src/
  data/            contenido: temario, apuntes (notes/*.md), preguntas, tarjetas, infografías
  lib/             almacenamiento y sincronización, FSRS, generadores, IA, exportación
  components/      editor tipo Notion (BlockNote), infografías, tarjetas de pregunta, UI
  views/           Inicio, Apuntes, Cuestionarios, Simulacro y duelo, Tarjetas, Infografías,
                   Generar, Progreso, Proyecto CÍDIKS, Ajustes, Investigación
docs/              investigación de herramientas y SQL de Supabase
scripts/           conversión del build a formato Artifact
```

### Agregar contenido

- **Apuntes base**: edita `src/data/notes/u1.md` … `u4.md`. Cada página empieza con
  `<!-- page id="u1-01" code="1.1" title="…" -->`. Escribe definiciones como `- **Término**: definición` para que se conviertan en tarjetas y preguntas automáticas.
- **Preguntas base**: `src/data/questions.ts` (`mc(...)` para opción múltiple, `vf(...)` para verdadero/falso). Las del modo profe exigente están en `src/data/questions-hard.ts` (`difficulty: "alta"`) y las de aplicación del proyecto en `src/data/questions-cidiks.ts` (etiqueta `cidiks`).
- **Proyecto CÍDIKS**: apuntes en `src/data/notes/cidiks.md`; las reglas del asistente en `src/lib/cidiks.ts` (función `recommend`). Los datos privados del diplomado (contenidos, precios, contactos) no van en este repositorio, que es público: agrégalos dentro de la app, donde se guardan en el espacio compartido.
- **Tarjetas base**: `src/data/cards.ts`.
- **Infografías base**: `src/data/infographics.ts`.

## Aviso sobre el contenido

Los apuntes resumen las lecturas del programa y fuentes públicas consultadas en noviembre y diciembre de 2026. Las fechas de ordinarios vienen del [Calendario Escolar Semestral 2026-2027, Nivel Superior](https://www.uabjo.mx/calendario-semestral-2026-2027-nivel-superior) de la UABJO; el día exacto del examen lo fija el facilitador y se registra en *Ajustes*. Los datos que conviene confirmar con el facilitador (artículos de ley citados en el programa, el listado de pilares de Roquet García, el tema 4.2.10) están marcados dentro de cada página.

## Tecnologías

React 19 · Vite · TypeScript · [BlockNote](https://www.blocknotejs.org/) (editor) · [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) (repetición espaciada) · html-to-image (PNG) · Anthropic SDK (IA opcional).
