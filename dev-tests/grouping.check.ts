import { effectiveTaskFilters, groupTasks, isDoneToday } from '../src/features/tasks/grouping';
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

const TODAY = '2026-12-21';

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

const NO_FILTERS = { listId: 'all' as const, tagId: null };
const emptyTags = new Map<string, string[]>();

// Repetitiva sin completion de hoy -> sección Hoy
let s = groupTasks([task({ id: 'r1', repeatDaily: true })], new Set(), TODAY, NO_FILTERS, emptyTags);
check('repetitiva pendiente va a Hoy', s.today.map((t) => t.id), ['r1']);

// Repetitiva con completion de hoy -> Completadas hoy
s = groupTasks([task({ id: 'r1', repeatDaily: true })], new Set(['r1']), TODAY, NO_FILTERS, emptyTags);
check('repetitiva completada hoy va a Completadas hoy', s.doneToday.map((t) => t.id), ['r1']);

// Repetitiva con fecha pasada nunca es atrasada
s = groupTasks(
  [task({ id: 'r1', repeatDaily: true, dueDate: '2020-01-01' })],
  new Set(),
  TODAY,
  NO_FILTERS,
  emptyTags
);
check('repetitiva nunca atrasada', [s.overdue.length, s.today.length], [0, 1]);

// No repetitivas: clasica
const overdue = task({ id: 'o', dueDate: '2026-12-20' });
const today = task({ id: 'h', dueDate: TODAY });
const upcoming = task({ id: 'u', dueDate: '2026-12-25' });
const undated = task({ id: 'n' });
const doneToday = task({ id: 'd', done: true, doneAt: '2026-12-21T10:00:00.000Z' });
const doneAyer = task({ id: 'da', done: true, doneAt: '2026-12-20T10:00:00.000Z' });
s = groupTasks([overdue, today, upcoming, undated, doneToday, doneAyer], new Set(), TODAY, NO_FILTERS, emptyTags);
check('overdue', s.overdue.map((t) => t.id), ['o']);
check('today', s.today.map((t) => t.id), ['h']);
check('upcoming', s.upcoming.map((t) => t.id), ['u']);
check('undated', s.undated.map((t) => t.id), ['n']);
check('doneToday', s.doneToday.map((t) => t.id), ['d']);
check('completada ayer no aparece', s.doneToday.length + s.today.length + s.overdue.length, 3);

// Filtro por lista
s = groupTasks(
  [task({ id: 'a', listId: 'inbox' }), task({ id: 'b', listId: 'trabajo' })],
  new Set(),
  TODAY,
  { listId: 'trabajo', tagId: null },
  emptyTags
);
check('filtro de lista', s.undated.map((t) => t.id), ['b']);

// Filtro por etiqueta
const tags = new Map<string, string[]>([['a', ['tag1']], ['b', ['tag2']]]);
s = groupTasks(
  [task({ id: 'a' }), task({ id: 'b' })],
  new Set(),
  TODAY,
  { listId: 'all', tagId: 'tag1' },
  tags
);
check('filtro de etiqueta', s.undated.map((t) => t.id), ['a']);

// effectiveTaskFilters: lista sin tareas del tag -> cae a 'all' conservando el tag
const mixTasks = [
  task({ id: 'a', listId: 'inbox' }),
  task({ id: 'b', listId: 'trabajo' }),
  task({ id: 'c', listId: 'trabajo' }),
];
const mixTags = new Map<string, string[]>([['a', ['tag1']], ['c', ['tag1']]]);
check(
  'lista sin tag mantiene filtro',
  effectiveTaskFilters(mixTasks, mixTags, { listId: 'inbox', tagId: 'tag1' }),
  { listId: 'inbox', tagId: 'tag1' }
);
check(
  'lista con tag mantiene filtro',
  effectiveTaskFilters(mixTasks, mixTags, { listId: 'trabajo', tagId: 'tag1' }),
  { listId: 'trabajo', tagId: 'tag1' }
);
check(
  'lista sin tareas del tag cae a todas',
  effectiveTaskFilters(
    [task({ id: 'a', listId: 'inbox' }), task({ id: 'b', listId: 'trabajo' })],
    new Map([['a', ['tag1']]]),
    { listId: 'trabajo', tagId: 'tag1' }
  ),
  { listId: 'all', tagId: 'tag1' }
);
check(
  'sin tag no aplica fallback',
  effectiveTaskFilters(mixTasks, mixTags, { listId: 'trabajo', tagId: null }),
  { listId: 'trabajo', tagId: null }
);
check(
  'tag sin lista no aplica fallback',
  effectiveTaskFilters(mixTasks, mixTags, { listId: 'all', tagId: 'tag1' }),
  { listId: 'all', tagId: 'tag1' }
);

// isDoneToday
check('isDoneToday repetitiva', isDoneToday(task({ repeatDaily: true }), new Set(['x']), TODAY), false);
check('isDoneToday repetitiva con log', isDoneToday(task({ id: 'x', repeatDaily: true }), new Set(['x']), TODAY), true);
check('isDoneToday normal', isDoneToday(task({ done: true, doneAt: '2026-12-21T09:00:00Z' }), new Set(), TODAY), true);

if (failures > 0) {
  console.error(`\n${failures} FALLANDO`);
  process.exit(1);
}
console.log('\nTODAS LAS PRUEBAS DE AGRUPACIÓN PASAN');
