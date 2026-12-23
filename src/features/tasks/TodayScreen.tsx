import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, SectionList, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { format, isToday, isTomorrow, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';
import * as Haptics from 'expo-haptics';
import {
  createList,
  createTask,
  deleteTask,
  listLists,
  listTags,
  listTaskCompletions,
  listTaskTags,
  listTasks,
  setTaskCompletion,
  setTaskDone,
} from '../../db/repos';
import type { List, Tag, Task, TaskTag } from '../../db/types';
import { EmptyState, Field, IconButton, PrimaryButton, Screen, ScreenHeader, SectionLabel, Sheet } from '../../components/ui';
import { useTheme } from '../../theme/ThemeContext';
import { dateKey } from '../habits/streaks';
import { effectiveTaskFilters, groupTasks, isDoneToday } from './grouping';
import { TaskSheet } from './TaskSheet';
import { ListsSheet } from './ListsSheet';
import { syncTaskNotifications } from './taskNotifications';

type Section = { title: string; data: Task[] };

export function TodayScreen() {
  const theme = useTheme();
  const { colors, fonts, fontSizes, radii, spacing } = theme;
  const [tasks, setTasks] = useState<Task[]>([]);
  const [lists, setLists] = useState<List[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [taskTags, setTaskTagsState] = useState<TaskTag[]>([]);
  const [completionsToday, setCompletionsToday] = useState<ReadonlySet<string>>(new Set());
  const [filters, setFilters] = useState<{ listId: string | 'all'; tagId: string | null }>({
    listId: 'all',
    tagId: null,
  });
  const [sheetTask, setSheetTask] = useState<Task | 'new' | null>(null);
  const [listsSheet, setListsSheet] = useState(false);
  const [newListSheet, setNewListSheet] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickListId, setQuickListId] = useState<string | null>(null);
  const [quickPickerOpen, setQuickPickerOpen] = useState(false);

  const today = useMemo(() => new Date(), []);
  const todayKey = dateKey(today);

  const reload = useCallback(async () => {
    try {
      setLoadError(null);
      const [t, l, tg, tt, comp] = await Promise.all([
        listTasks(),
        listLists(),
        listTags(),
        listTaskTags(),
        listTaskCompletions(todayKey),
      ]);
      setTasks(t);
      setLists(l);
      setTags(tg);
      setTaskTagsState(tt);
      setCompletionsToday(new Set(comp.filter((c) => c.date === todayKey).map((c) => c.taskId)));
      setFilters((f) => ({
        listId: f.listId !== 'all' && !l.some((x) => x.id === f.listId) ? 'all' : f.listId,
        tagId: f.tagId !== null && !tg.some((x) => x.id === f.tagId) ? null : f.tagId,
      }));
      syncTaskNotifications();
    } catch {
      setLoadError('No se pudieron cargar los datos de la base local.');
    }
  }, [todayKey]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload])
  );

  const taskTagIds = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const tt of taskTags) {
      const arr = map.get(tt.taskId) ?? [];
      arr.push(tt.tagId);
      map.set(tt.taskId, arr);
    }
    return map;
  }, [taskTags]);

  const tagById = useMemo(() => new Map(tags.map((t) => [t.id, t])), [tags]);

  const effectiveFilters = useMemo(
    () => effectiveTaskFilters(tasks, taskTagIds, filters),
    [tasks, taskTagIds, filters]
  );

  const sections = useMemo<Section[]>(() => {
    const g = groupTasks(tasks, completionsToday, todayKey, effectiveFilters, taskTagIds);
    return [
      { title: 'Atrasadas', data: g.overdue },
      { title: 'Hoy', data: g.today },
      { title: 'Próximas', data: g.upcoming },
      { title: 'Sin fecha', data: g.undated },
      { title: 'Completadas hoy', data: g.doneToday },
    ].filter((s) => s.data.length > 0);
  }, [tasks, completionsToday, todayKey, effectiveFilters, taskTagIds]);

  const pendingCount = useMemo(
    () =>
      tasks.filter(
        (t) =>
          (effectiveFilters.listId === 'all' || t.listId === effectiveFilters.listId) &&
          (!effectiveFilters.tagId || (taskTagIds.get(t.id) ?? []).includes(effectiveFilters.tagId)) &&
          !isDoneToday(t, completionsToday, todayKey) &&
          !(t.done && !t.repeatDaily)
      ).length,
    [tasks, effectiveFilters, taskTagIds, completionsToday, todayKey]
  );

  const onToggle = async (task: Task) => {
    const doneNow = isDoneToday(task, completionsToday, todayKey);
    Haptics.notificationAsync(
      doneNow ? Haptics.NotificationFeedbackType.Warning : Haptics.NotificationFeedbackType.Success
    );
    if (task.repeatDaily) await setTaskCompletion(task.id, todayKey, !doneNow);
    else await setTaskDone(task.id, !task.done);
    await reload();
  };

  const onDelete = async (id: string) => {
    await deleteTask(id);
    await reload();
  };

  const quickDestId = useMemo(() => {
    if (quickListId && lists.some((l) => l.id === quickListId)) return quickListId;
    if (filters.listId !== 'all' && lists.some((l) => l.id === filters.listId)) return filters.listId;
    return 'inbox';
  }, [quickListId, filters.listId, lists]);

  const quickDestName = lists.find((l) => l.id === quickDestId)?.name ?? 'Bandeja';

  const addQuickTask = async () => {
    const title = quickTitle.trim();
    if (!title) return;
    try {
      await createTask({
        title,
        notes: null,
        dueDate: todayKey,
        priority: 0,
        repeatDaily: false,
        listId: quickDestId,
      });
      setQuickTitle('');
      await reload();
    } catch {
      setLoadError('No se pudo crear la tarea rápida.');
    }
  };

  const createListNow = async () => {
    const name = newListName.trim();
    if (!name) return;
    const list = await createList(name);
    setNewListName('');
    setNewListSheet(false);
    setFilters({ ...filters, listId: list.id });
    await reload();
  };

  const dueMeta = (task: Task): { label: string; color: string } | null => {
    if (!task.dueDate || task.repeatDaily) return null;
    const d = parseISO(task.dueDate);
    if (isToday(d)) return { label: 'hoy', color: colors.accentText };
    if (isTomorrow(d)) return { label: 'mañana', color: colors.textSecondary };
    const overdue = task.dueDate < todayKey;
    return {
      label: format(d, 'd MMM', { locale: es }),
      color: overdue ? colors.danger : colors.textSecondary,
    };
  };

  const priorityColor = (p: Task['priority']) =>
    p === 3 ? colors.danger : p === 2 ? colors.warning : p === 1 ? colors.textTertiary : null;

  const chip = (
    label: string,
    selected: boolean,
    onPress: () => void,
    opts?: { icon?: React.ComponentProps<typeof Feather>['name']; color?: string }
  ) => (
    <Pressable
      key={label + String(selected)}
      accessibilityRole="button"
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        borderWidth: 1,
        borderColor: selected ? colors.accent : colors.hairline,
        backgroundColor: selected ? colors.accentSoft : 'transparent',
        borderRadius: radii.pill,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm - 2,
        marginRight: spacing.sm,
      }}
    >
      {opts?.icon ? (
        <Feather name={opts.icon} size={12} color={selected ? colors.accentText : colors.textTertiary} />
      ) : null}
      <Text
        style={{
          fontFamily: selected ? fonts.body.semibold : fonts.body.regular,
          fontSize: fontSizes.callout,
          color: selected ? colors.accentText : opts?.color ?? colors.textSecondary,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );

  const renderTask = ({ item }: { item: Task }) => {
    const due = dueMeta(item);
    const prColor = priorityColor(item.priority);
    const done = isDoneToday(item, completionsToday, todayKey);
    const itemTags = (taskTagIds.get(item.id) ?? []).map((id) => tagById.get(id)).filter(Boolean) as Tag[];
    return (
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.md,
          paddingHorizontal: spacing.xl,
          paddingVertical: spacing.md,
        }}
      >
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: done }}
          hitSlop={8}
          onPress={() => onToggle(item)}
          style={[
            {
              width: 22,
              height: 22,
              borderRadius: 11,
              borderWidth: 1.5,
              alignItems: 'center',
              justifyContent: 'center',
              borderColor: done ? colors.success : prColor ?? colors.border,
              backgroundColor: done ? colors.success : 'transparent',
            },
          ]}
        >
          {done ? <Feather name="check" size={13} color={colors.textInverse} /> : null}
        </Pressable>
        <Pressable style={{ flex: 1 }} onPress={() => setSheetTask(item)} accessibilityRole="button">
          <Text
            numberOfLines={2}
            style={{
              fontFamily: fonts.body.regular,
              fontSize: fontSizes.body,
              color: done ? colors.textTertiary : colors.text,
              textDecorationLine: done ? 'line-through' : 'none',
            }}
          >
            {item.title}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: 2 }}>
            {due ? (
              <Text
                style={{
                  fontFamily: fonts.body.medium,
                  fontSize: fontSizes.caption,
                  color: due.color,
                  letterSpacing: 0.6,
                }}
              >
                {due.label}
              </Text>
            ) : null}
            {item.repeatDaily ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                <Feather name="repeat" size={11} color={colors.accentText} />
                <Text
                  style={{
                    fontFamily: fonts.body.medium,
                    fontSize: fontSizes.caption,
                    color: colors.accentText,
                  }}
                >
                  diaria
                </Text>
              </View>
            ) : null}
            {itemTags.map((t) => (
              <View
                key={t.id}
                style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: t.color }}
              />
            ))}
            {item.notes ? <Feather name="align-left" size={11} color={colors.textTertiary} /> : null}
          </View>
        </Pressable>
      </View>
    );
  };

  return (
    <Screen>
      <ScreenHeader
        title="Hoy"
        subtitle={format(today, "EEEE, d 'de' MMMM", { locale: es })}
        right={
          pendingCount > 0 ? (
            <View
              style={{
                backgroundColor: colors.surfaceAlt,
                borderColor: colors.hairline,
                borderWidth: 1,
                borderRadius: radii.pill,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.xs,
                marginBottom: 4,
              }}
            >
              <Text
                style={{
                  fontFamily: fonts.display.medium,
                  fontSize: fontSizes.callout,
                  color: colors.textSecondary,
                }}
              >
                {pendingCount} pendientes
              </Text>
            </View>
          ) : null
        }
      />
      {loadError ? (
        <Text
          style={{
            paddingHorizontal: spacing.xl,
            paddingBottom: spacing.sm,
            fontFamily: fonts.body.medium,
            fontSize: fontSizes.callout,
            color: colors.danger,
          }}
        >
          {loadError}
        </Text>
      ) : null}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerStyle={{ paddingHorizontal: spacing.xl, paddingBottom: spacing.sm, alignItems: 'center' }}
      >
        {chip('Todas', filters.listId === 'all', () => setFilters({ ...filters, listId: 'all' }))}
        {lists.map((l) =>
          chip(l.name, filters.listId === l.id, () => setFilters({ ...filters, listId: l.id }))
        )}
        {chip('Nueva lista', false, () => setNewListSheet(true), { icon: 'plus' })}
        {chip('Gestionar', false, () => setListsSheet(true), { icon: 'sliders' })}
      </ScrollView>
      <View
        style={{
          marginHorizontal: spacing.xl,
          marginBottom: spacing.sm,
          backgroundColor: colors.surface,
          borderColor: colors.hairline,
          borderWidth: 1,
          borderRadius: radii.md,
          paddingHorizontal: spacing.md,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <Feather name="plus" size={15} color={colors.textTertiary} />
          <TextInput
            value={quickTitle}
            onChangeText={setQuickTitle}
            placeholder="Escribe una tarea…"
            placeholderTextColor={colors.textTertiary}
            returnKeyType="done"
            blurOnSubmit={false}
            onSubmitEditing={addQuickTask}
            style={{
              flex: 1,
              fontFamily: fonts.body.regular,
              fontSize: fontSizes.body,
              color: colors.text,
              paddingVertical: spacing.sm,
            }}
          />
          <IconButton name="edit-3" label="Formulario completo" onPress={() => setSheetTask('new')} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Crear tarea rápida"
            hitSlop={8}
            onPress={() => {
              Haptics.selectionAsync();
              addQuickTask();
            }}
            style={{ opacity: quickTitle.trim() ? 1 : 0.35, padding: 4 }}
          >
            <Feather name="check" size={18} color={colors.accentText} />
          </Pressable>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingBottom: spacing.xs }}>
          <Text
            style={{
              fontFamily: fonts.body.medium,
              fontSize: fontSizes.caption,
              color: colors.textTertiary,
              letterSpacing: 1.2,
              textTransform: 'uppercase',
              marginRight: spacing.xs,
            }}
          >
            para
          </Text>
          {chip(quickDestName, false, () => setQuickPickerOpen((o) => !o), { icon: 'chevron-down' })}
        </View>
        {quickPickerOpen ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ flexGrow: 0 }}
            contentContainerStyle={{ alignItems: 'center', paddingBottom: spacing.xs }}
          >
            {lists.map((l) =>
              chip(l.name, quickDestId === l.id, () => {
                setQuickListId(l.id);
                setQuickPickerOpen(false);
              })
            )}
          </ScrollView>
        ) : null}
      </View>
      {tags.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ flexGrow: 0 }}
          contentContainerStyle={{ paddingHorizontal: spacing.xl, paddingBottom: spacing.sm, alignItems: 'center' }}
        >
          {tags.map((t) =>
            chip(t.name, filters.tagId === t.id, () =>
              setFilters({ ...filters, tagId: filters.tagId === t.id ? null : t.id })
            , { color: t.color })
          )}
        </ScrollView>
      ) : null}
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        style={{ flex: 1 }}
        renderItem={renderTask}
        renderSectionHeader={({ section }) => (
          <SectionLabel label={section.title} count={section.data.length} />
        )}
        ListEmptyComponent={
          <EmptyState line="Nada por aquí. Un día despejado también es un logro." />
        }
        contentContainerStyle={{ paddingBottom: spacing.xxxl }}
        stickySectionHeadersEnabled={false}
      />
      <TaskSheet
        task={sheetTask === 'new' ? null : sheetTask}
        visible={sheetTask !== null}
        defaultListId={filters.listId === 'all' ? 'inbox' : filters.listId}
        onClose={() => setSheetTask(null)}
        onSaved={async () => {
          setSheetTask(null);
          await reload();
        }}
        onDelete={async (id) => {
          setSheetTask(null);
          await onDelete(id);
        }}
      />
      <ListsSheet
        visible={listsSheet}
        onClose={() => setListsSheet(false)}
        onChanged={async () => {
          if (filters.listId !== 'all' && !lists.some((l) => l.id === filters.listId)) {
            setFilters({ ...filters, listId: 'all' });
          }
          await reload();
        }}
      />
      <Sheet visible={newListSheet} title="Nueva lista" onClose={() => setNewListSheet(false)}>
        <Field label="Nombre" value={newListName} onChangeText={setNewListName} placeholder="Trabajo, casa, estudios…" maxLength={40} />
        <PrimaryButton label="Crear lista" onPress={createListNow} disabled={!newListName.trim()} />
      </Sheet>
    </Screen>
  );
}
