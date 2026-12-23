# DESIGN.md — Life OS

Documento de diseño del sistema visual y de interacción de Life OS.

## Propósito

Life OS es una app personal offline-first. El diseño busca una experiencia **calmada, rápida y personal**: que capturar una tarea cueste casi cero y que la información importante (qué toca hoy, cómo van los hábitos, cuánto queda de enfoque) sea legible de un vistazo.

## Dirección visual: "Dark calm"

- **Paleta**: fondos carbón cálidos (`#191817` en oscuro), superficies elevadas ligeramente más claras, texto hueso y un único acento terracota (`#D08050`) reservado para acciones primarias y estados activos. En tema claro la misma lógica con fondo hueso y acento `#A85B32`.
- **Tipografía**: Newsreader (display/serif para títulos y números destacados) + Inter (cuerpo y UI). Números con `tabular-nums` en contadores y tiempos.
- **Geometría**: esquinas suaves (`radii`), separadores `hairline` en lugar de sombras duras, iconos Feather lineales.
- **Tema**: claro / oscuro / sistema, con tokens centralizados en `src/theme/tokens.ts` y `ThemeContext`. Ningún componente hardcodea colores.
- **Identidad**: el icono "amanecer" (sol terracota sobre horizonte, fondo carbón) resume la metáfora: empezar el día con intención.

## Navegación

Cuatro... cinco pestañas inferior (Expo Router, `src/app/(tabs)/`):

| Pestaña | Contenido |
| --- | --- |
| Hoy | Tareas del día: captura rápida, filtros por lista/etiqueta, secciones Hoy / Próximas / Atrasadas / Algún día |
| Hábitos | Grid de hábitos con rachas; ficha con objetivo semanal, registro por día y recordatorio |
| Enfoque | Temporizador Pomodoro circular con ciclo de descansos |
| Dinero | Resumen del mes, gráficos por categoría, accesos a movimientos/cuentas/presupuestos/recurrentes/deudas |
| Ajustes | Apariencia, duraciones de enfoque, moneda, notificaciones, datos y acerca de |

Subpantallas de finanzas (`finance/manage`, `finance/debts`) como rutas apiladas.

## Patrones de interacción

- **Hojas modales (`Sheet`)**: todos los formularios (tarea, hábito, movimiento, lista, categoría) se abren en hoja inferior con `KeyboardAvoidingView` — el contenido nunca queda detrás del teclado. Importante: el contenedor usa `flexGrow/flexShrink` (no `flex: 1`) para no colapsar en Android nativo.
- **Captura rápida**: barra de texto siempre visible en Hoy — escribir + Enter crea la tarea del día; el chip «para ▾» elige lista destino y el lápiz abre el formulario completo.
- **Filtros combinados**: chips de listas + etiquetas. Si la lista activa no contiene tareas de la etiqueta elegida, el filtro de lista cae a «Todas» automáticamente.
- **Checks optimistas con haptics**: completar tarea/hábito dispara `Haptics.selectionAsync`; acciones destructivas con confirmación.
- **Tiempo real sin timers**: el Pomodoro calcula `endsAt` por timestamp, así sobrevive a cambios de app en segundo plano.

## Notificaciones

- Recordatorios de hábitos: `DAILY` nativo por hábito con hora propia.
- Digests de tareas: triggers `DATE` regenerados en cada apertura para los próximos 7 días, solo en días con contenido (mañana / cierre / atrasadas / resumen dominical).
- Avisos de enfoque: disparo inmediato al completar o abandonar sesión.
- Permiso solicitado en contexto (al activar un toggle o guardar un hábito con recordatorio), nunca al arrancar.

## Accesibilidad y robustez

- `accessibilityRole` en botones y controles; `hitSlop` generoso en targets pequeños.
- Contraste pensado para lectura prolongada en ambos temas.
- Toda la persistencia y las notificaciones son best-effort con try/catch: un fallo nunca rompe la UI.
- Lógica de negocio pura (`grouping.ts`, `streaks.ts`, `digestPlan.ts`, `financeMath`) separada de la UI y cubierta por `dev-tests/`.

## Iconografía y assets

- Icono launcher: `assets/icon.png` (1024) + adaptive icons Android (foreground 512, background 512, monochrome 432) + favicon/splash.
- Generados con Pillow desde el concepto "amanecer"; mantener la zona segura del adaptive icon (~66% central).
