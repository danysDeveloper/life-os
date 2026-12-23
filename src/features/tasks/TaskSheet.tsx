import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { addDays, format } from 'date-fns';
import { es } from 'date-fns/locale';
import * as Haptics from 'expo-haptics';
import {
  createList,
  createTag,
  createTask,
  deleteTag,
  listLists,
  listTags,
  listTaskTags,
  setTaskTags,
  updateTask,
} from '../../db/repos';
import type { List, Tag, Task } from '../../db/types';
import { ConfirmDialog, Field, PrimaryButton, QuietButton, Segmented, Sheet } from '../../components/ui';
import { useTheme } from '../../theme/ThemeContext';

type Props = {
  task: Task | null;
  visible: boolean;
  defaultListId: string;
  onClose: () => void;
  onSaved: () => void;
  onDelete: (id: string) => void;
};

const offsetKey = (offsetDays: number): string =>
  format(addDays(new Date(), offsetDays), 'yyyy-MM-dd');

export function TaskSheet({ task, visible, defaultListId, onClose, onSaved, onDelete }: Props) {
  const { colors, fonts, fontSizes, radii, spacing, habitPalette } = useTheme();
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [dueDate, setDueDate] = useState<string | null>(null);
  const [priority, setPriority] = useState<Task['priority']>(0);
  const [repeatDaily, setRepeatDaily] = useState(false);
  const [listId, setListId] = useState('inbox');
  const [lists, setLists] = useState<List[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [newTagName, setNewTagName] = useState('');
  const [newListName, setNewListName] = useState('');
  const [showNewList, setShowNewList] = useState(false);
  const [confirmTag, setConfirmTag] = useState<Tag | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const formKey = visible ? (task?.id ?? 'new') : null;
  const [prevFormKey, setPrevFormKey] = useState<string | null>(null);
  if (formKey !== prevFormKey) {
    setPrevFormKey(formKey);
    if (formKey !== null) {
      setTitle(task?.title ?? '');
      setNotes(task?.notes ?? '');
      setDueDate(task?.dueDate ?? null);
      setPriority(task?.priority ?? 0);
      setRepeatDaily(task?.repeatDaily ?? false);
      setListId(task?.listId ?? defaultListId);
      setNewTagName('');
      setNewListName('');
      setShowNewList(false);
      setSaveError(null);
    }
  }

  const taskId = task?.id ?? null;
  useEffect(() => {
    if (!visible) return;
    (async () => {
      const [l, t, tt] = await Promise.all([listLists(), listTags(), listTaskTags()]);
      setLists(l);
      setTags(t);
      setTagIds(taskId ? tt.filter((x) => x.taskId === taskId).map((x) => x.tagId) : []);
    })();
  }, [visible, taskId]);

  const label = (text: string) => (
    <Text
      style={{
        fontFamily: fonts.body.medium,
        fontSize: fontSizes.caption,
        color: colors.textSecondary,
        letterSpacing: 1.4,
        textTransform: 'uppercase',
      }}
    >
      {text}
    </Text>
  );

  const chip = (
    key: string,
    text: string,
    selected: boolean,
    onPress: () => void,
    opts?: { color?: string; trailing?: React.ReactNode }
  ) => (
    <View key={key} style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Pressable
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
          borderColor: selected ? opts?.color ?? colors.accent : colors.hairline,
          backgroundColor: selected ? colors.accentSoft : 'transparent',
          borderRadius: radii.pill,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm - 2,
        }}
      >
        {opts?.color ? (
          <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: opts.color }} />
        ) : null}
        <Text
          style={{
            fontFamily: selected ? fonts.body.semibold : fonts.body.regular,
            fontSize: fontSizes.callout,
            color: selected ? colors.text : colors.textSecondary,
          }}
        >
          {text}
        </Text>
      </Pressable>
      {opts?.trailing}
    </View>
  );

  const dateChoices: { key: string | null; text: string }[] = [
    { key: null, text: 'Sin fecha' },
    { key: offsetKey(0), text: 'Hoy' },
    { key: offsetKey(1), text: 'Mañana' },
    { key: offsetKey(7), text: 'En 7 días' },
  ];

  const createTagNow = async () => {
    const name = newTagName.trim();
    if (!name) return;
    const tag = await createTag({ name, color: habitPalette[tags.length % habitPalette.length] });
    setTags(await listTags());
    setTagIds((prev) => [...prev, tag.id]);
    setNewTagName('');
  };

  const confirmDeleteTag = (tag: Tag) => {
    setConfirmTag(tag);
  };

  const createListNow = async () => {
    const name = newListName.trim();
    if (!name) return;
    const list = await createList(name);
    setLists(await listLists());
    setListId(list.id);
    setNewListName('');
    setShowNewList(false);
  };

  const save = async () => {
    const trimmed = title.trim();
    if (!trimmed) return;
    setSaveError(null);
    try {
      const input = {
        title: trimmed,
        notes: notes.trim() ? notes.trim() : null,
        dueDate: repeatDaily ? null : dueDate,
        priority,
        repeatDaily,
        listId,
      };
      let id = task?.id;
      if (task && id) await updateTask(id, input);
      else id = (await createTask(input)).id;
      if (id) await setTaskTags(id, tagIds);
      onSaved();
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'error desconocido');
    }
  };

  const confirmDelete = () => {
    if (!task) return;
    setConfirmDeleteOpen(true);
  };

  return (
    <>
    <Sheet visible={visible} title={task ? 'Editar tarea' : 'Nueva tarea'} onClose={onClose}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: spacing.lg }}>
        <Field label="Título" value={title} onChangeText={setTitle} placeholder="¿Qué hay que hacer?" maxLength={140} />
        <Field label="Notas" value={notes} onChangeText={setNotes} placeholder="Detalles opcionales" multiline maxLength={1000} />

        <View style={{ gap: spacing.sm }}>
          {label('Repetición')}
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              Haptics.selectionAsync();
              setRepeatDaily((v) => !v);
            }}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.sm,
              borderWidth: 1,
              borderColor: repeatDaily ? colors.accent : colors.hairline,
              backgroundColor: repeatDaily ? colors.accentSoft : 'transparent',
              borderRadius: radii.sm,
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.md,
            }}
          >
            <Feather name="repeat" size={14} color={repeatDaily ? colors.accentText : colors.textTertiary} />
            <Text
              style={{
                fontFamily: repeatDaily ? fonts.body.semibold : fonts.body.regular,
                fontSize: fontSizes.callout,
                color: repeatDaily ? colors.accentText : colors.textSecondary,
              }}
            >
              Se repite cada día
            </Text>
          </Pressable>
        </View>

        {!repeatDaily ? (
          <View style={{ gap: spacing.sm }}>
            {label('Vencimiento')}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              {dateChoices.map((c) =>
                chip(c.text, c.text, dueDate === c.key, () => setDueDate(c.key))
              )}
              {dueDate && !dateChoices.some((c) => c.key === dueDate) ? (
                <Pressable onPress={() => setDueDate(null)}>
                  {chip(
                    dueDate,
                    format(new Date(dueDate + 'T00:00:00'), "d 'de' MMM", { locale: es }),
                    true,
                    () => setDueDate(null)
                  )}
                </Pressable>
              ) : null}
            </View>
          </View>
        ) : null}

        <View style={{ gap: spacing.sm }}>
          {label('Prioridad')}
          <Segmented
            options={[
              { value: 0 as Task['priority'], label: 'Ninguna' },
              { value: 1 as Task['priority'], label: 'Baja' },
              { value: 2 as Task['priority'], label: 'Media' },
              { value: 3 as Task['priority'], label: 'Alta' },
            ]}
            value={priority}
            onChange={(v) => setPriority(v)}
            colorFor={(v) => (v === 3 ? colors.danger : v === 2 ? colors.warning : undefined)}
          />
        </View>

        <View style={{ gap: spacing.sm }}>
          {label('Lista')}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {lists.map((l) => chip(l.id, l.name, listId === l.id, () => setListId(l.id)))}
            {chip('newlist', 'Nueva lista', showNewList, () => setShowNewList((v) => !v))}
          </View>
          {showNewList ? (
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <Field label="Nombre de la lista" value={newListName} onChangeText={setNewListName} placeholder="p. ej. Estudios" maxLength={40} />
              </View>
              <View style={{ justifyContent: 'flex-end' }}>
                <PrimaryButton label="Crear" onPress={createListNow} disabled={!newListName.trim()} />
              </View>
            </View>
          ) : null}
        </View>

        <View style={{ gap: spacing.sm }}>
          {label('Etiquetas')}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {tags.map((t) =>
              chip(
                t.id,
                t.name,
                tagIds.includes(t.id),
                () =>
                  setTagIds((prev) =>
                    prev.includes(t.id) ? prev.filter((id) => id !== t.id) : [...prev, t.id]
                  ),
                {
                  color: t.color,
                  trailing: (
                    <Pressable
                      hitSlop={8}
                      onPress={() => confirmDeleteTag(t)}
                      style={{ marginLeft: 4, padding: 2 }}
                      accessibilityRole="button"
                      accessibilityLabel={`Eliminar etiqueta ${t.name}`}
                    >
                      <Feather name="x" size={11} color={colors.textTertiary} />
                    </Pressable>
                  ),
                }
              )
            )}
          </View>
          <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-end' }}>
            <View style={{ flex: 1 }}>
              <Field label="Nueva etiqueta" value={newTagName} onChangeText={setNewTagName} placeholder="p. ej. trabajo" maxLength={24} />
            </View>
            <PrimaryButton label="Añadir" onPress={createTagNow} disabled={!newTagName.trim()} />
          </View>
        </View>

        {saveError ? (
          <Text
            style={{
              fontFamily: fonts.body.medium,
              fontSize: fontSizes.callout,
              color: colors.danger,
            }}
          >
            No se pudo guardar: {saveError}
          </Text>
        ) : null}
        <PrimaryButton label={task ? 'Guardar cambios' : 'Añadir tarea'} onPress={save} disabled={!title.trim()} />
        {task ? <QuietButton label="Eliminar" color={colors.danger} onPress={confirmDelete} /> : null}
      </ScrollView>
    </Sheet>
    <ConfirmDialog
      visible={confirmTag !== null}
      title="Eliminar etiqueta"
      message={`¿Eliminar «${confirmTag?.name ?? ''}» de todas las tareas?`}
      onCancel={() => setConfirmTag(null)}
      onConfirm={async () => {
        const t = confirmTag;
        setConfirmTag(null);
        if (!t) return;
        await deleteTag(t.id);
        setTags(await listTags());
        setTagIds((prev) => prev.filter((id) => id !== t.id));
      }}
    />
    <ConfirmDialog
      visible={confirmDeleteOpen && task !== null}
      title="Eliminar tarea"
      message={`¿Eliminar «${task?.title ?? ''}»? Esta acción no se puede deshacer.`}
      onCancel={() => setConfirmDeleteOpen(false)}
      onConfirm={() => {
        setConfirmDeleteOpen(false);
        if (task) onDelete(task.id);
      }}
    />
    </>
  );
}
