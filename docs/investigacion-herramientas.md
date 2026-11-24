# Investigación: herramientas de estudio similares

Fecha: noviembre de 2026. Objetivo: decidir qué debe tener una plataforma de estudio **para dos personas**, "como un Notion", que **cree infografías, exámenes y cuestionarios** para preparar la unidad formativa *Educación Abierta y a Distancia* (ICE-UABJO, 7° semestre).

## Resumen

Ninguna herramienta cubre todo a la vez. Las de **apuntes** (Notion, AppFlowy) no evalúan; las de **evaluación** (Quizlet, Kahoot) no guardan apuntes; las de **IA** (NotebookLM, Knowt) generan material pero no permiten comparar el avance de dos personas ni conocen el calendario del curso. La plataforma combina:

1. Apuntes por bloques al estilo Notion, organizados con la numeración del temario.
2. Banco de preguntas + cuestionarios con retroalimentación inmediata.
3. Simulacros con tiempo y **duelos** (mismo examen para las dos personas).
4. Tarjetas con repetición espaciada **FSRS** (el algoritmo de Anki y RemNote), con calendario por persona.
5. Infografías con plantillas, exportables a PNG.
6. Generación con IA (opcional) y sin IA (a partir de las definiciones de los apuntes).
7. Tablero de progreso comparado y fechas reales del curso.

## Herramientas revisadas

| Herramienta | Qué hace bien | Límites para este caso | Qué adoptamos |
| --- | --- | --- | --- |
| **Notion** | Páginas por bloques, bases de datos, plantillas de estudio (p. ej. tarjetas con recuerdo activo), colaboración. Notion AI resume y crea preguntas. | La IA completa está en planes de pago (las fuentes difieren: complemento de USD 10/mes o plan Business). Sin repetición espaciada real ni simulacros con tiempo. | Editor por bloques con menú «/», árbol de páginas, edición compartida. |
| **NotebookLM** (Google) | A partir de las fuentes genera tarjetas, cuestionarios (con número y dificultad), resúmenes, mapas mentales e **infografías** con estilos; desde marzo de 2026 guarda el progreso de tarjetas y cuestionarios. | Límites diarios por plan; las infografías tienen restricción de edad (18+); no compara el avance de dos personas ni integra el calendario del curso. | Generar preguntas, tarjetas e infografías desde los apuntes; botón de explicación en cada respuesta. |
| **Anki** | Repetición espaciada muy configurable; FSRS como algoritmo moderno. | No genera tarjetas desde tus apuntes; curva de aprendizaje alta. | FSRS vía la librería `ts-fsrs`; límite de 20 tarjetas nuevas al día. |
| **Quizlet** | Gran biblioteca de mazos; modos de práctica y pruebas. | IA y repaso espaciado de pago. | Modos de práctica (inteligente, aleatorio, solo errores). |
| **Knowt** | Alternativa gratuita a Quizlet con generación de tarjetas por IA. | Anuncios en el plan gratuito; repaso menos configurable que Anki. | Tarjetas automáticas desde los apuntes. |
| **RemNote** | Notas y tarjetas en el mismo documento, con FSRS. | Pensado para una persona; plan Pro de pago. | Unir apuntes y tarjetas: cada «**Término**: definición» se vuelve tarjeta. |
| **Kahoot / Wayground (antes Quizizz)** | Juegos de preguntas en vivo, competencia. | La generación con IA está en planes de pago; orientados a docentes. | Modo **duelo** con marcador. |
| **Educaplay / Genially** | Actividades lúdicas y presentaciones interactivas (se usan en las evidencias del curso). | No guardan el avance de estudio. | Infografías como insumo para las evidencias. |
| **Piktochart / Napkin AI / Canva** | Infografías y diagramas a partir de texto o notas. | Créditos limitados en planes gratuitos; no conectan con el estudio. | Cinco plantillas (línea del tiempo, pasos, conceptos, pilares, comparación) exportables a PNG. |
| **Gizmo / StudyFetch / TurboLearn** | Convierten PDF, videos y notas en tarjetas y cuestionarios. | Planes gratuitos limitados; no encontramos evidencia de modos para estudiar en pareja. | Generación a partir de texto pegado (lecturas, diapositivas). |
| **AppFlowy / AFFiNE / Docmost** | Alternativas de código abierto a Notion. | Requieren servidor propio; no traen evaluación. | Sitio estático sin servidor; sincronización opcional. |

## Decisiones técnicas que salieron de la investigación

- **Editor**: [BlockNote](https://www.blocknotejs.org/) (bloques al estilo Notion, licencia MPL-2.0, interfaz en español).
- **Repetición espaciada**: FSRS en lugar de SM-2; según la documentación de Anki, FSRS necesita menos repasos para la misma retención.
- **Sincronización para dos personas** sin pagar servidor:
  - Como **Artifact de Claude**: base de datos compartida integrada y en vivo.
  - Como sitio en **GitHub Pages**: proyecto gratuito de **Supabase** (una tabla) o respaldo JSON.
- **IA opcional**: dentro del Artifact usa la cuenta de Claude de cada persona; en la versión web, una clave de la API que se guarda solo en el navegador. Sin IA, la app sigue generando preguntas, tarjetas e infografías desde los apuntes.

## Fuentes

- Google Workspace Updates, *New ways to customize and interact with your content in NotebookLM* (20 mar 2026): https://workspaceupdates.googleblog.com/2026/03/new-ways-to-customize-and-interact-with-your-content-in-NotebookLM.html
- Google, *Flashcards, quizzes and reports in NotebookLM* (sep 2025): https://workspaceupdates.googleblog.com/2025/09/flashcards-quizzes-reports-notebook-lm-google-education.html
- Google, *6 ways to use NotebookLM to master any subject*: https://blog.google/technology/google-labs/notebooklm-student-features/
- Google for Education, ficha de Gemini/NotebookLM (límites por plan): https://services.google.com/fh/files/misc/gemininotebook_gfe_one_pager.pdf
- Outils TICE, *NotebookLM: from the research tool to the full pedagogical platform*: https://outilstice.com/en/notebooklm-education-ia-flashcards-quiz-apprentissage/
- Scrimba, *Best AI Study Tools 2026*: https://scrimba.com/articles/best-ai-study-tools-2026/
- Fast.io, *Best AI Study Tools in 2026*: https://fast.io/resources/best-ai-study-tools-2026/
- RemNote, *Best Anki alternatives* (artículo del propio fabricante): https://www.remnote.com/blog/best-anki-alternatives
- Anki Manual, *What spaced repetition algorithm does Anki use?*: https://docs.ankiweb.net/faqs/what-spaced-repetition-algorithm
- RemNote Help, *The FSRS spaced repetition algorithm*: https://help.remnote.com/en/articles/9124137-the-fsrs-spaced-repetition-algorithm
- ts-fsrs (open-spaced-repetition): https://open-spaced-repetition.github.io/ts-fsrs
- Truescho, *Notion AI for students 2026*: https://truescho.com/en/blog/notion-ai-students-2026
- Notion, plantilla de tarjetas con recuerdo activo: https://www.notion.com/templates/flash-cards-template-study-using-active-recall
- Piktochart, *Best AI Infographic Generators 2026*: https://piktochart.com/blog/best-ai-infographic-generators-2026/
- Jotform, *Quizizz (now Wayground) alternatives*: https://www.jotform.com/blog/quizizz-alternatives/
- Tech & Learning, *What is Wayground*: https://techlearning.com/how-to/what-is-wayground-and-how-can-it-be-used-for-teaching
- DEV Community, *AFFiNE vs AppFlowy*: https://dev.to/selfhostingsh/affine-vs-appflowy-open-source-notion-clones-2mg4
- AlternativeTo, alternativas de código abierto a Notion (2026): https://alternativeto.net/news/2026/2/ready-to-make-the-jump-from-notion-check-these-solid-open-source-note-taking-alternatives

> Varias comparativas son de los propios fabricantes o de sitios con enlaces de afiliados; los precios cambian seguido. Verifica en el sitio de cada herramienta antes de pagar algo.

## Fuentes usadas para verificar el contenido del temario

- UNAM, suplemento 50 años del SUAyED (fundación del SUA, 25 feb 1972): https://www.gaceta.unam.mx/wp-content/uploads/2022/03/220303-suplemento_50_ANIV_SUAyED.pdf
- UnADM, decreto de creación (DOF 19 ene 2012): https://unadmexico.mx/images/descargables/DecretoCreacionUnADM.pdf
- UnADM, modelo educativo (antecedente ESAD 2009): https://www.unadmexico.mx/images/descargables/ModeloEducativoAbiertoDistanciaEnEducacionSuperior_2024_11_12_2023.pdf
- UNAM, informe CUAED 2005 (CECAD UABJO–UNAM, Oaxaca): https://www.planeacion.unam.mx/unam40/2005/pdf/129-cuaed.pdf
- Ley General de Educación (texto vigente): https://www.diputados.gob.mx/LeyesBiblio/pdf/LGE.pdf
- Ley General de Educación Superior (DOF 20 abr 2021): https://www.diputados.gob.mx/LeyesBiblio/pdf/LGES_200421.pdf
- Programa Sectorial de Educación 2020-2024: https://planipolis.iiep.unesco.org/sites/default/files/ressources/mexico_programa_sectorial_de_educacion_2020-2024_2020_spa.pdf
- Código Penal Federal, acceso ilícito a sistemas (Título Noveno, Cap. II): https://mexico.justia.com/federales/codigos/codigo-penal-federal/libro-segundo/titulo-noveno/capitulo-ii
- Aparici, R. (2002). *Mitos de la educación a distancia y de las nuevas tecnologías*, RIED: https://revistas-pre.uned.es/index.php/ried/article/download/1128/1041/3728
- Herrera Batista, M. Á., *Consideraciones para el diseño didáctico de ambientes virtuales de aprendizaje*, Revista Iberoamericana de Educación: https://rieoei.org/RIE/article/download/2623/3606
- Lanzamiento de MéxicoX (23 jun 2015): https://www.comie.org.mx/congreso/memoriaelectronica/v15/doc/2073.pdf

**Pendiente de verificar con el facilitador**: el listado exacto de pilares de Roquet García, el texto de Almera Casas sobre mitos, la numeración "cap. III / art. 49" de la LGE que cita el programa (en la ley de 2019 las TIC están en los arts. 84-86) y el tema 4.2.10.
