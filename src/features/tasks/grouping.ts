import type { Task } from '../../db/types';

export type TaskFilters = {
  listId: string | 'all';
  tagId: string | null;
};

export type TaskSections = {
  overdue: Task[];
  today: Task[];
  upcoming: Task[];
  undated: Task[];
  doneToday: Task[];
};

export function isDoneToday(
  task: Task,
  completionsToday: ReadonlySet<string>,
  todayKey: string
): boolean {
  if (task.repeatDaily) return completionsToday.has(task.id);
  return task.done && task.doneAt?.slice(0, 10) === todayKey;
}

export function effectiveTaskFilters(
  tasks: Task[],
  taskTagIds: ReadonlyMap<string, string[]>,
  filters: TaskFilters
): TaskFilters {
  if (!filters.tagId || filters.listId === 'all') return filters;
  const listHasTag = tasks.some(
    (t) =>
      t.listId === filters.listId && (taskTagIds.get(t.id) ?? []).includes(filters.tagId as string)
  );
  return listHasTag ? filters : { ...filters, listId: 'all' };
}

export function groupTasks(
  tasks: Task[],
  completionsToday: ReadonlySet<string>,
  todayKey: string,
  filters: TaskFilters,
  taskTagIds: ReadonlyMap<string, string[]>
): TaskSections {
  const sections: TaskSections = {
    overdue: [],
    today: [],
    upcoming: [],
    undated: [],
    doneToday: [],
  };

  for (const task of tasks) {
    if (filters.listId !== 'all' && task.listId !== filters.listId) continue;
    if (filters.tagId) {
      const tags = taskTagIds.get(task.id) ?? [];
      if (!tags.includes(filters.tagId)) continue;
    }

    if (task.repeatDaily) {
      if (completionsToday.has(task.id)) sections.doneToday.push(task);
      else sections.today.push(task);
      continue;
    }

    if (task.done) {
      if (task.doneAt?.slice(0, 10) === todayKey) sections.doneToday.push(task);
      continue;
    }
    if (!task.dueDate) sections.undated.push(task);
    else if (task.dueDate < todayKey) sections.overdue.push(task);
    else if (task.dueDate === todayKey) sections.today.push(task);
    else sections.upcoming.push(task);
  }

  return sections;
}
