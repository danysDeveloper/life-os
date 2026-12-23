import { getDb } from './client';
import { uid } from '../lib/uid';
import type {
  FocusKind,
  FocusSession,
  FocusStatus,
  Habit,
  HabitLog,
  List,
  Tag,
  Task,
  TaskCompletion,
  TaskTag,
} from './types';

type TaskRow = {
  id: string;
  title: string;
  notes: string | null;
  due_date: string | null;
  priority: number;
  repeat_daily: number;
  list_id: string;
  done: number;
  done_at: string | null;
  created_at: string;
  updated_at: string;
};

function mapTask(r: TaskRow): Task {
  return {
    id: r.id,
    title: r.title,
    notes: r.notes,
    dueDate: r.due_date,
    priority: r.priority as Task['priority'],
    repeatDaily: r.repeat_daily === 1,
    listId: r.list_id,
    done: r.done === 1,
    doneAt: r.done_at,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export type TaskInput = {
  title: string;
  notes: string | null;
  dueDate: string | null;
  priority: Task['priority'];
  repeatDaily: boolean;
  listId: string;
};

export async function listTasks(): Promise<Task[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<TaskRow>(
    `SELECT * FROM tasks
     ORDER BY done ASC,
       (due_date IS NULL) ASC, due_date ASC,
       priority DESC, created_at ASC`
  );
  return rows.map(mapTask);
}

export async function createTask(input: TaskInput): Promise<Task> {
  const db = await getDb();
  const now = new Date().toISOString();
  const id = uid();
  await db.runAsync(
    `INSERT INTO tasks (id, title, notes, due_date, priority, repeat_daily, list_id, done, done_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, ?)`,
    [
      id,
      input.title,
      input.notes,
      input.dueDate,
      input.priority,
      input.repeatDaily ? 1 : 0,
      input.listId,
      now,
      now,
    ]
  );
  return {
    id,
    ...input,
    done: false,
    doneAt: null,
    createdAt: now,
    updatedAt: now,
  };
}

export async function updateTask(id: string, patch: TaskInput): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE tasks SET title = ?, notes = ?, due_date = ?, priority = ?, repeat_daily = ?, list_id = ?, updated_at = ? WHERE id = ?`,
    [
      patch.title,
      patch.notes,
      patch.dueDate,
      patch.priority,
      patch.repeatDaily ? 1 : 0,
      patch.listId,
      new Date().toISOString(),
      id,
    ]
  );
}

export async function setTaskDone(id: string, done: boolean): Promise<void> {
  const db = await getDb();
  const now = new Date().toISOString();
  await db.runAsync(
    `UPDATE tasks SET done = ?, done_at = ?, updated_at = ? WHERE id = ?`,
    [done ? 1 : 0, done ? now : null, now, id]
  );
}

export async function deleteTask(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM tasks WHERE id = ?', [id]);
}

type HabitRow = {
  id: string;
  name: string;
  color: string;
  target_per_week: number;
  reminder_time: string | null;
  created_at: string;
};

export type HabitInput = {
  name: string;
  color: string;
  targetPerWeek: number;
  reminderTime: string | null;
};

export async function listHabits(): Promise<Habit[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<HabitRow>(
    'SELECT * FROM habits ORDER BY created_at ASC'
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    color: r.color,
    targetPerWeek: r.target_per_week,
    reminderTime: r.reminder_time,
    createdAt: r.created_at,
  }));
}

export async function createHabit(input: HabitInput): Promise<Habit> {
  const db = await getDb();
  const id = uid();
  const now = new Date().toISOString();
  await db.runAsync(
    'INSERT INTO habits (id, name, color, target_per_week, reminder_time, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [id, input.name, input.color, input.targetPerWeek, input.reminderTime, now]
  );
  return { id, ...input, createdAt: now };
}

export async function updateHabit(id: string, patch: HabitInput): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'UPDATE habits SET name = ?, color = ?, target_per_week = ?, reminder_time = ? WHERE id = ?',
    [patch.name, patch.color, patch.targetPerWeek, patch.reminderTime, id]
  );
}

export async function deleteHabit(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM habits WHERE id = ?', [id]);
}

export async function listHabitLogs(since: string): Promise<HabitLog[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ habit_id: string; date: string }>(
    'SELECT habit_id, date FROM habit_logs WHERE date >= ?',
    [since]
  );
  return rows.map((r) => ({ habitId: r.habit_id, date: r.date }));
}

export async function setHabitLog(
  habitId: string,
  date: string,
  on: boolean
): Promise<void> {
  const db = await getDb();
  if (on) {
    await db.runAsync(
      'INSERT OR IGNORE INTO habit_logs (habit_id, date) VALUES (?, ?)',
      [habitId, date]
    );
  } else {
    await db.runAsync(
      'DELETE FROM habit_logs WHERE habit_id = ? AND date = ?',
      [habitId, date]
    );
  }
}

export async function saveFocusSession(input: {
  kind: FocusKind;
  status: FocusStatus;
  startedAt: string;
  endedAt: string;
  plannedSeconds: number;
  completedSeconds: number;
}): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO focus_sessions (id, kind, status, started_at, ended_at, planned_seconds, completed_seconds)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      uid(),
      input.kind,
      input.status,
      input.startedAt,
      input.endedAt,
      input.plannedSeconds,
      input.completedSeconds,
    ]
  );
}

export async function listFocusSessions(from: string, to: string): Promise<FocusSession[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{
    id: string;
    kind: string;
    status: string;
    started_at: string;
    ended_at: string;
    planned_seconds: number;
    completed_seconds: number;
  }>('SELECT * FROM focus_sessions WHERE started_at >= ? AND started_at < ? ORDER BY started_at DESC', [
    from,
    to,
  ]);
  return rows.map((r) => ({
    id: r.id,
    kind: r.kind as FocusKind,
    status: r.status as FocusStatus,
    startedAt: r.started_at,
    endedAt: r.ended_at,
    plannedSeconds: r.planned_seconds,
    completedSeconds: r.completed_seconds,
  }));
}

export async function getAllSettings(): Promise<Record<string, string>> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ key: string; value: string }>(
    'SELECT key, value FROM settings'
  );
  const out: Record<string, string> = {};
  for (const r of rows) out[r.key] = r.value;
  return out;
}

export async function setSetting(key: string, value: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, value]
  );
}

export async function setTaskCompletion(
  taskId: string,
  date: string,
  on: boolean
): Promise<void> {
  const db = await getDb();
  if (on) {
    await db.runAsync(
      'INSERT OR IGNORE INTO task_completions (task_id, date) VALUES (?, ?)',
      [taskId, date]
    );
  } else {
    await db.runAsync(
      'DELETE FROM task_completions WHERE task_id = ? AND date = ?',
      [taskId, date]
    );
  }
}

export async function listTaskCompletions(since: string): Promise<TaskCompletion[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ task_id: string; date: string }>(
    'SELECT task_id, date FROM task_completions WHERE date >= ?',
    [since]
  );
  return rows.map((r) => ({ taskId: r.task_id, date: r.date }));
}

export async function listLists(): Promise<List[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ id: string; name: string; created_at: string }>(
    'SELECT * FROM lists ORDER BY created_at ASC'
  );
  return rows.map((r) => ({ id: r.id, name: r.name, createdAt: r.created_at }));
}

export async function createList(name: string): Promise<List> {
  const db = await getDb();
  const id = uid();
  const now = new Date().toISOString();
  await db.runAsync('INSERT INTO lists (id, name, created_at) VALUES (?, ?, ?)', [
    id,
    name,
    now,
  ]);
  return { id, name, createdAt: now };
}

export async function renameList(id: string, name: string): Promise<void> {
  if (id === 'inbox') return;
  const db = await getDb();
  await db.runAsync('UPDATE lists SET name = ? WHERE id = ?', [name, id]);
}

export async function deleteList(id: string): Promise<void> {
  if (id === 'inbox') return;
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync("UPDATE tasks SET list_id = 'inbox' WHERE list_id = ?", [id]);
    await db.runAsync('DELETE FROM lists WHERE id = ?', [id]);
  });
}

export async function listTags(): Promise<Tag[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ id: string; name: string; color: string }>(
    'SELECT * FROM tags ORDER BY name ASC'
  );
  return rows.map((r) => ({ id: r.id, name: r.name, color: r.color }));
}

export async function createTag(input: { name: string; color: string }): Promise<Tag> {
  const db = await getDb();
  const id = uid();
  await db.runAsync('INSERT INTO tags (id, name, color) VALUES (?, ?, ?)', [
    id,
    input.name,
    input.color,
  ]);
  return { id, ...input };
}

export async function deleteTag(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM tags WHERE id = ?', [id]);
}

export async function listTaskTags(): Promise<TaskTag[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ task_id: string; tag_id: string }>(
    'SELECT task_id, tag_id FROM task_tags'
  );
  return rows.map((r) => ({ taskId: r.task_id, tagId: r.tag_id }));
}

export async function setTaskTags(taskId: string, tagIds: string[]): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM task_tags WHERE task_id = ?', [taskId]);
    for (const tagId of tagIds) {
      await db.runAsync('INSERT OR IGNORE INTO task_tags (task_id, tag_id) VALUES (?, ?)', [
        taskId,
        tagId,
      ]);
    }
  });
}
