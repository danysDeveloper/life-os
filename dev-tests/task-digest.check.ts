import { buildTaskDigests, type DigestPrefs } from '../src/features/tasks/digestPlan';
import type { Task } from '../src/db/types';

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

// 2026-12-21 es lunes; el próximo domingo dentro del horizonte es 2026-12-27.
const TODAY = new Date(2026, 11, 21, 10, 0, 0);
const MONDAY = '2026-12-21';
const TUESDAY = '2026-12-22';
const SUNDAY = '2026-12-27';

function task(over: Partial<Task>): Task {
  return {
    id: over.id ?? 't1',
    title: over.title ?? 'tarea',
    notes: null,
    dueDate: null,
    priority: 0,
    repeatDaily: false,
    listId: 'inbox',
    done: false,
    doneAt: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...over,
  };
}

const ALL_ON: DigestPrefs = {
  morning: { enabled: true, time: '09:00' },
  evening: { enabled: true, time: '21:00' },
  overdue: { enabled: true, time: '18:00' },
  weekly: { enabled: true, time: '20:00' },
};
const ALL_OFF: DigestPrefs = {
  morning: { enabled: false, time: '09:00' },
  evening: { enabled: false, time: '21:00' },
  overdue: { enabled: false, time: '18:00' },
  weekly: { enabled: false, time: '20:00' },
};

// Sin tareas -> sin notificaciones
check('sin tareas no hay digests', buildTaskDigests([], ALL_ON, TODAY, 0), []);
check('todo desactivado no hay digests', buildTaskDigests([task({ dueDate: MONDAY })], ALL_OFF, TODAY, 0), []);

// Mañana: tarea de hoy y de mañana
let items = buildTaskDigests(
  [task({ id: 'a', title: 'Pan', dueDate: MONDAY }), task({ id: 'b', title: 'Banco', dueDate: TUESDAY })],
  ALL_ON,
  TODAY,
  0
);
let morning = items.find((i) => i.kind === 'morning' && i.dayKey === MONDAY);
check('mañana hoy+mañana body', morning?.body, `Hoy: Pan\nMañana vence: Banco`);
check('mañana día siguiente', items.find((i) => i.kind === 'morning' && i.dayKey === TUESDAY)?.body, 'Hoy: Banco');

// Tarea hecha hoy no aparece en el digest de hoy
items = buildTaskDigests([task({ dueDate: MONDAY, done: true })], ALL_ON, TODAY, 0);
check('tarea hecha no genera digest hoy', items.filter((i) => i.dayKey === MONDAY && i.kind === 'morning'), []);

// Repetitiva aparece cada día en el digest de mañana
items = buildTaskDigests([task({ id: 'r', repeatDaily: true, title: 'Meditar' })], ALL_ON, TODAY, 0);
check('repetitiva en mañana de hoy', items.find((i) => i.kind === 'morning' && i.dayKey === MONDAY)?.body, 'Hoy: Meditar');
check('repetitiva en mañana de mañana', items.find((i) => i.kind === 'morning' && i.dayKey === TUESDAY)?.body, 'Hoy: Meditar');

// Atrasadas: solo no-repetitivas, solo días estrictamente anteriores
items = buildTaskDigests(
  [
    task({ id: 'old', title: 'Vieja', dueDate: '2026-12-19' }),
    task({ id: 'rep', repeatDaily: true, dueDate: '2026-12-19' }),
    task({ id: 'doneOld', title: 'Hecha', dueDate: '2026-12-19', done: true }),
  ],
  ALL_ON,
  TODAY,
  0
);
let od = items.find((i) => i.kind === 'overdue' && i.dayKey === MONDAY);
check('atrasadas solo pendientes no-repetitivas', od?.body, 'Llevas 1 tarea atrasada: Vieja');

// Cierre del día combina pendientes de hoy + atrasadas
items = buildTaskDigests(
  [task({ id: 'hoy', title: 'Hoy', dueDate: MONDAY }), task({ id: 'vieja', title: 'Vieja', dueDate: '2026-12-19' })],
  ALL_ON,
  TODAY,
  0
);
check(
  'cierre combina hoy y atrasadas',
  items.find((i) => i.kind === 'evening' && i.dayKey === MONDAY)?.body,
  'Por hacer: Hoy, Vieja'
);

// Máximo 5 títulos + "y N más"
const many = Array.from({ length: 7 }, (_, i) => task({ id: `m${i}`, title: `T${i}`, dueDate: MONDAY }));
items = buildTaskDigests(many, ALL_ON, TODAY, 0);
check(
  'truncate a 5 títulos',
  items.find((i) => i.kind === 'morning' && i.dayKey === MONDAY)?.body,
  'Hoy: T0, T1, T2, T3, T4 y 2 más'
);

// Semanal: solo domingos, dentro del horizonte
items = buildTaskDigests([], { ...ALL_ON, morning: { enabled: false, time: '09:00' }, evening: { enabled: false, time: '21:00' }, overdue: { enabled: false, time: '18:00' } }, TODAY, 4);
const weekly = items.filter((i) => i.kind === 'weekly');
check('semanal solo un domingo en 7 días', weekly.length, 1);
check('semanal cae en domingo', weekly[0]?.dayKey, SUNDAY);
check('semanal body', weekly[0]?.body, 'Esta semana completaste 4 tareas · 0 pendientes ahora');

// Horizonte: nunca más de 7 días
items = buildTaskDigests(
  Array.from({ length: 30 }, (_, i) => {
    const d = new Date(2026, 11, 21 + i);
    const dk = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return task({ id: `x${i}`, dueDate: dk });
  }),
  { morning: { enabled: true, time: '09:00' }, evening: { enabled: false, time: '21:00' }, overdue: { enabled: false, time: '18:00' }, weekly: { enabled: false, time: '20:00' } },
  TODAY,
  0
);
check('máximo un digest por día en horizonte', new Set(items.map((i) => i.dayKey)).size <= 7, true);
check('horizonte no pasa de 7 días', items.every((i) => i.dayKey <= '2026-12-27'), true);

if (failures > 0) {
  console.error(`${failures} fallo(s)`);
  process.exit(1);
}
console.log('task-digest: todo en verde');
