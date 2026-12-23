import { addDays, format } from 'date-fns';
import {
  currentDailyStreak,
  bestDailyStreak,
  currentWeeklyStreak,
  weeklyGrid,
  dateKey,
} from '../src/features/habits/streaks';

let failures = 0;
function check(name: string, actual: unknown, expected: unknown) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) {
    failures += 1;
    console.error(`FAIL ${name}: got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`);
  } else {
    console.log(`ok   ${name}`);
  }
}

const today = new Date(2026, 11, 21); // lunes
const key = (offset: number) => dateKey(addDays(today, offset));

// Diaria: hoy + 2 días anteriores
const s1 = new Set([key(0), key(-1), key(-2)]);
check('daily streak con hoy marcado', currentDailyStreak(s1, today), 3);

// Diaria: hoy sin marcar pero ayer y anteayer sí
const s2 = new Set([key(-1), key(-2), key(-3)]);
check('daily streak sin hoy marcado', currentDailyStreak(s2, today), 3);

// Hueco rompe racha
const s3 = new Set([key(0), key(-2)]);
check('daily streak con hueco', currentDailyStreak(s3, today), 1);
check('daily streak vacío', currentDailyStreak(new Set(), today), 0);
check('best daily streak', bestDailyStreak(new Set([key(0), key(-1), key(-3), key(-4), key(-5)]), today), 3);

// Semanal 3x: semana actual (lun-dom 21-27 dic) con 3 marcas
const s4 = new Set([key(0), key(-1), key(-2)]); // hoy lunes => solo 1 día de esta semana...
// today es lunes: esta semana tiene 1 día transcurrido. 3x no cumplido aún -> mira semana anterior
const prevWeek = new Set([key(-5), key(-6), key(-7)]); // semana anterior tiene >=3
check('weekly streak: semana previa cumplida, actual en curso', currentWeeklyStreak(new Set([...s4, ...prevWeek]), today, 3), 1);

// Semana actual ya cumplida (miércoles con 3 marcas)
const wed = new Date(2026, 11, 23);
const s5 = new Set([dateKey(new Date(2026, 11, 21)), dateKey(new Date(2026, 11, 22)), dateKey(wed)]);
check('weekly streak: actual cumplida', currentWeeklyStreak(s5, wed, 3), 1);

// Domingo con semana fallida => racha 0
const sun = new Date(2026, 11, 27);
check('weekly streak: semana fallida completa', currentWeeklyStreak(new Set([dateKey(sun)]), sun, 3), 0);

// Grid
const grid = weeklyGrid(s1, today, 4);
check('grid tiene 4 semanas', grid.length, 4);
check('cada semana tiene 7 días', grid.every((w) => w.days.length === 7), true);
check('grid marca días logueados', grid[3].days.filter((d) => d.logged).length >= 1, true);
check('dateKey formato', format(today, 'yyyy-MM-dd'), '2026-12-21');

if (failures > 0) {
  console.error(`\n${failures} FALLANDO`);
  process.exit(1);
}
console.log('\nTODAS LAS PRUEBAS PASAN');
