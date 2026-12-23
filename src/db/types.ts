export type Task = {
  id: string;
  title: string;
  notes: string | null;
  dueDate: string | null;
  priority: 0 | 1 | 2 | 3;
  repeatDaily: boolean;
  listId: string;
  done: boolean;
  doneAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type List = {
  id: string;
  name: string;
  createdAt: string;
};

export type Tag = {
  id: string;
  name: string;
  color: string;
};

export type TaskTag = {
  taskId: string;
  tagId: string;
};

export type TaskCompletion = {
  taskId: string;
  date: string;
};

export type Habit = {
  id: string;
  name: string;
  color: string;
  targetPerWeek: number;
  reminderTime: string | null;
  createdAt: string;
};

export type HabitLog = {
  habitId: string;
  date: string;
};

export type FocusStatus = 'completed' | 'abandoned';
export type FocusKind = 'focus' | 'short_break' | 'long_break';

export type FocusSession = {
  id: string;
  kind: FocusKind;
  status: FocusStatus;
  startedAt: string;
  endedAt: string;
  plannedSeconds: number;
  completedSeconds: number;
};

export type CurrencyCode = 'CUP' | 'USD' | 'EUR';

export type AccountKind = 'cash' | 'bank' | 'card' | 'other';

export type Account = {
  id: string;
  name: string;
  kind: AccountKind;
  initialBalanceCents: number;
  currency: CurrencyCode;
  archived: boolean;
  createdAt: string;
};

export type CategoryKind = 'expense' | 'income';

export type Category = {
  id: string;
  name: string;
  kind: CategoryKind;
  color: string;
  icon: string;
  sortOrder: number;
  createdAt: string;
};

export type TransactionKind = 'expense' | 'income' | 'transfer';

export type Transaction = {
  id: string;
  kind: TransactionKind;
  accountId: string;
  toAccountId: string | null;
  categoryId: string | null;
  amountCents: number;
  currency: CurrencyCode;
  note: string | null;
  date: string;
  recurringId: string | null;
  createdAt: string;
};

export type Budget = {
  categoryId: string;
  monthlyCents: number;
  currency: CurrencyCode;
};

export type DebtDirection = 'lent' | 'owed';

export type Debt = {
  id: string;
  person: string;
  direction: DebtDirection;
  amountCents: number;
  currency: CurrencyCode;
  note: string | null;
  settledAt: string | null;
  createdAt: string;
};

export type Recurring = {
  id: string;
  title: string;
  kind: CategoryKind;
  accountId: string;
  categoryId: string | null;
  amountCents: number;
  currency: CurrencyCode;
  dayOfMonth: number;
  active: boolean;
  createdAt: string;
};
