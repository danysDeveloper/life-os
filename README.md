# Life OS

App personal de productividad **offline-first** para Android: tareas, hábitos con rachas, enfoque (Pomodoro), finanzas personales y notificaciones inteligentes — todo guardado localmente en SQLite, sin cuentas ni backend.

[![Expo](https://img.shields.io/badge/Expo-58-000020?logo=expo)](https://expo.dev)
[![React Native](https://img.shields.io/badge/React%20Native-0.88-61DAFB?logo=react)](https://reactnative.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript)](https://www.typescriptlang.org)
[![SQLite](https://img.shields.io/badge/SQLite-expo--sqlite-003B57?logo=sqlite)](https://docs.expo.dev/versions/latest/sdk/sqlite/)
[![Licencia MIT](https://img.shields.io/badge/Licencia-MIT-green)](LICENSE)

## Qué es

Life OS es una app móvil personal para organizar el día a día en un solo lugar:

- **Tareas**: listas, etiquetas con color, prioridades, fechas de vencimiento, tareas repetitivas diarias con historial, captura rápida siempre visible y filtros combinados.
- **Hábitos**: compromisos semanales con registro diario, rachas actuales y mejores rachas, y recordatorio diario a la hora que elijas.
- **Enfoque**: temporizador Pomodoro configurable (enfoque/descansos/ciclos) con sesiones registradas y avisos al completar o abandonar.
- **Dinero**: cuentas, categorías, presupuestos mensuales, gastos recurrentes, deudas y movimientos en CUP, USD o EUR con totales agrupados por moneda.
- **Notificaciones**: recordatorios inteligentes de tareas (digest de mañana, cierre del día, atrasadas, resumen semanal) y avisos de hábitos y enfoque — todo configurable en Ajustes.

Pensada para uso personal diario, sin sincronización en la nube: la privacidad es total porque nada sale del teléfono.

## Capturas

| Hoy | Hábitos | Enfoque | Dinero | Ajustes |
| --- | --- | --- | --- | --- |
| ![Hoy](docs/screenshots/hoy.png) | ![Hábitos](docs/screenshots/habitos.png) | ![Enfoque](docs/screenshots/enfoque.png) | ![Dinero](docs/screenshots/dinero.png) | ![Ajustes](docs/screenshots/ajustes.png) |

## Características principales

- 5 pestañas: **Hoy, Hábitos, Enfoque, Dinero, Ajustes**.
- Tareas con vencimiento, prioridad, notas, listas y etiquetas; repetición diaria con `task_completions` por fecha.
- Hábitos con objetivo semanal (`target_per_week`), rachas diarias/semanales y recordatorio local diario.
- Pomodoro basado en timestamps (sobrevive a cambios de app en segundo plano), con pausas y ciclos configurables.
- Finanzas: movimientos con moneda propia, presupuestos por categoría, recurrentes materializados por día, deudas y gráficos.
- Tema claro/oscuro/sistema con sistema de tokens propio ("Dark calm").
- Notificaciones locales programadas (Expo Notifications) con contenido real de tareas para los próximos 7 días.
- 100 % offline: no hay login, ni backend, ni telemetría.

## Tecnologías

| Capa | Tecnología |
| --- | --- |
| Framework | Expo SDK 58 / React Native 0.88 / React 19 |
| Navegación | Expo Router (file-based, rutas en `src/app/`) |
| Persistencia | `expo-sqlite` (SQLite local, migraciones versionadas) |
| Estado | Zustand (`src/store/`) |
| Notificaciones | `expo-notifications` |
| Selector de hora | `@react-native-community/datetimepicker` |
| Estilos | StyleSheet + tokens propios (`src/theme/`) |
| Fechas | `date-fns` |
| Builds | EAS Build (APK Android, distribución interna) |

## Arquitectura

```
src/
├── app/                  # Rutas de expo-router (5 pestañas + subrutas de finanzas)
│   └── (tabs)/           # index(Hoy), habits, focus, finance, settings
├── components/ui.tsx     # Design system: Screen, Sheet, PrimaryButton, Segmented...
├── db/
│   ├── client.ts         # Apertura SQLite + migraciones (user_version, hoy v5)
│   ├── repos.ts          # TODAS las queries (tasks, habits, focus, finance...)
│   └── types.ts          # Tipos de dominio
├── features/
│   ├── tasks/            # TodayScreen, TaskSheet, grouping, digestPlan, taskNotifications
│   ├── habits/           # HabitsScreen, HabitSheet, streaks, notifications
│   ├── focus/            # FocusScreen (temporizador Pomodoro)
│   ├── finance/          # FinanceScreen, sheets de transacción/categoría, gráficos
│   └── settings/         # SettingsScreen (apariencia, enfoque, dinero, notificaciones)
├── lib/notifications.ts  # Canal Android, permiso, handler y disparo inmediato
├── store/                # Zustand: settings, focus
└── theme/                # Tokens de color/tipografía + ThemeContext
dev-tests/                # Suites de verificación de lógica pura (tsx / node)
docs/screenshots/         # Capturas usadas en este README
```

## Flujo de datos

1. Al arrancar, `_layout.tsx` abre SQLite (`getDb`), ejecuta las migraciones pendientes y carga settings + fuentes; recién entonces monta las pestañas.
2. Cada pantalla lee con `repos.ts` (funciones async sobre `expo-sqlite`) y mantiene su estado local; tras cada mutación recarga.
3. La lógica de agrupación de tareas, rachas y resúmenes de notificaciones vive en funciones puras (`grouping.ts`, `streaks.ts`, `digestPlan.ts`) — testeadas en `dev-tests/` sin necesidad de dispositivo.
4. Las notificaciones se reconcilian al abrir la app y al recargar cada pantalla relevante: se cancelan las programadas y se regeneran con la información actual.

## Requisitos

- Node.js 20+ y npm.
- Para probar en móvil: la app **Expo Go** (las notificaciones programadas requieren el APK de EAS, no Expo Go) o un APK generado con EAS.
- Para compilar APK: cuenta gratuita en [expo.dev](https://expo.dev) y `eas-cli`.

## Instalación y desarrollo

```bash
git clone https://github.com/danysdeveloper/life-os.git
cd life-os
npm install
npx expo start
```

- Escanea el QR con Expo Go (Android) o la cámara (iOS).
- `npx expo start --android` / `--ios` / `--web` para emulador o revisión web.

### Scripts

| Comando | Descripción |
| --- | --- |
| `npm start` | Expo dev server |
| `npm run android` / `ios` / `web` | Abrir en plataforma |
| `npm run lint` | ESLint (eslint-config-expo) |
| `npx tsc --noEmit` | Typecheck estricto |
| `npx tsx dev-tests/<suite>.check.ts` | Pruebas de lógica pura |

### Verificación

```bash
npx tsc --noEmit
npx expo lint
npx tsx dev-tests/grouping.check.ts
npx tsx dev-tests/task-digest.check.ts
node dev-tests/migration-heal.check.mjs
node dev-tests/recurring.check.mjs
```

## Uso

1. **Hoy**: escribe en la barra de captura rápida (Enter crea la tarea con vencimiento de hoy) o pulsa el lápiz para el formulario completo. Filtra por lista y etiqueta; marca hechas con el check.
2. **Hábitos**: crea un hábito con objetivo semanal; toca el día para registrarlo. En su ficha puedes activar el recordatorio diario y elegir la hora.
3. **Enfoque**: configura duraciones en Ajustes → Enfoque y lanza sesiones Pomodoro.
4. **Dinero**: registra movimientos con cuenta, categoría y moneda; revisa presupuestos, recurrentes, deudas y gráficos en la pestaña Dinero.
5. **Ajustes**: tema, duraciones Pomodoro, moneda por defecto, sección **Notificaciones** (horas y toggles de cada recordatorio) y avisos de enfoque.

## Base de datos y migraciones

SQLite local (`life_os.db`) gestionado con `PRAGMA user_version`. Esquema en `src/db/client.ts`, acceso solo vía `src/db/repos.ts`.

Tablas: `tasks`, `lists`, `tags`, `task_tags`, `task_completions`, `habits`, `habit_logs`, `focus_sessions`, `accounts`, `categories`, `transactions`, `budgets`, `debts`, `recurring`, `recurring_log`, `settings`.

Migraciones (política aditiva, sin pérdida de datos):

- **v1**: esquema inicial (tareas, hábitos, enfoque, settings).
- **v2**: power-ups de tareas — listas, etiquetas, `task_tags`, `task_completions`, `repeat_daily`.
- **v3/v4**: finanzas — cuentas, categorías, transacciones, presupuestos, deudas, recurrentes y multimoneda.
- **v5**: `habits.reminder_time` (HH:MM, NULL = sin recordatorio).

Cada migración es convergente: si `user_version` quedó alto pero falta alguna tabla/columna, el arranque la repara (verificado en `dev-tests/migration-heal.check.mjs`).

## Compilar el APK con EAS

```bash
npx eas-cli login
npx eas-cli build -p android --profile preview --wait
```

Perfil `preview` en `eas.json`: distribución interna + `android.buildType: apk` + `autoIncrement` (versionCode automático). La primera build genera el keystore gestionado por EAS — consérvalo en tu cuenta para firmar actualizaciones. Instala el APK encima de la versión anterior para conservar los datos.

## Privacidad y datos

- Todo se guarda en SQLite **en el dispositivo**; no hay backend, login ni telemetría.
- `android.allowBackup: false` en `app.json`.
- **Desinstalar la app borra todos los datos** (no hay exportación ni backup todavía — fase futura).

## Alcance actual y limitaciones

- Fases completadas: núcleo (tareas/hábitos/enfoque), power-ups de tareas, finanzas y multimoneda, notificaciones locales.
- Pendiente en la hoja de ruta: gamificación, rutinas, diario, entrada por voz, backup/restauración y conversor de divisas con tipos de cambio.
- Las notificaciones de tareas se regeneran al abrir la app (horizonte de 7 días); si no abres la app en más de una semana, el contenido puede quedar desactualizado.
- iOS está configurado pero la distribución probada es Android (APK).

## Contribuir

Issues y PRs bienvenidos. Antes de proponer cambios:

```bash
npx tsc --noEmit && npx expo lint
```

Respeta la arquitectura: queries solo en `src/db/repos.ts`, lógica pura testeable en `dev-tests/`, estilos vía tokens de `src/theme/`.

## Licencia

[MIT](LICENSE) © 2026 danysdeveloper
