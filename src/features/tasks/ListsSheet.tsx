import React, { useEffect, useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { deleteList, listLists, renameList } from '../../db/repos';
import type { List } from '../../db/types';
import { ConfirmDialog, IconButton, Sheet } from '../../components/ui';
import { useTheme } from '../../theme/ThemeContext';

export function ListsSheet({
  visible,
  onClose,
  onChanged,
}: {
  visible: boolean;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const { colors, fonts, fontSizes, radii, spacing } = useTheme();
  const [lists, setLists] = useState<List[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [confirmList, setConfirmList] = useState<List | null>(null);

  const [prevVisible, setPrevVisible] = useState(false);
  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (visible) setEditingId(null);
  }

  useEffect(() => {
    if (visible) listLists().then(setLists);
  }, [visible]);

  const saveRename = async (id: string) => {
    const name = draft.trim();
    if (name) {
      await renameList(id, name);
      await onChanged();
      setLists(await listLists());
    }
    setEditingId(null);
  };

  const confirmDelete = (list: List) => {
    setConfirmList(list);
  };

  return (
    <>
    <Sheet visible={visible} title="Listas" onClose={onClose}>
      <ScrollView style={{ maxHeight: 360 }} showsVerticalScrollIndicator={false}>
        <View style={{ gap: spacing.sm }}>
          {lists.map((list) => (
            <View
              key={list.id}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.sm,
                borderWidth: 1,
                borderColor: colors.hairline,
                borderRadius: radii.sm,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.sm,
              }}
            >
              {editingId === list.id ? (
                <TextInput
                  value={draft}
                  onChangeText={setDraft}
                  autoFocus
                  maxLength={40}
                  style={{
                    flex: 1,
                    fontFamily: fonts.body.regular,
                    fontSize: fontSizes.body,
                    color: colors.text,
                  }}
                />
              ) : (
                <Text
                  style={{
                    flex: 1,
                    fontFamily: fonts.body.regular,
                    fontSize: fontSizes.body,
                    color: colors.text,
                  }}
                >
                  {list.name}
                  {list.id === 'inbox' ? (
                    <Text
                      style={{
                        fontFamily: fonts.display.italic,
                        fontSize: fontSizes.callout,
                        color: colors.textTertiary,
                      }}
                    >
                      {'  · predeterminada'}
                    </Text>
                  ) : null}
                </Text>
              )}
              {list.id !== 'inbox' ? (
                editingId === list.id ? (
                  <IconButton name="check" onPress={() => saveRename(list.id)} color={colors.success} />
                ) : (
                  <>
                    <IconButton
                      name="edit-2"
                      onPress={() => {
                        setEditingId(list.id);
                        setDraft(list.name);
                      }}
                    />
                    <IconButton name="trash-2" onPress={() => confirmDelete(list)} color={colors.danger} />
                  </>
                )
              ) : null}
            </View>
          ))}
        </View>
      </ScrollView>
      <Text
        style={{
          fontFamily: fonts.body.regular,
          fontSize: fontSizes.caption,
          color: colors.textTertiary,
        }}
      >
        Crea listas nuevas desde la pantalla Hoy, con el botón «Nueva lista».
      </Text>
    </Sheet>
    <ConfirmDialog
      visible={confirmList !== null}
      title="Eliminar lista"
      message={`¿Eliminar «${confirmList?.name ?? ''}»? Sus tareas pasarán a Bandeja. Esta acción no se puede deshacer.`}
      onCancel={() => setConfirmList(null)}
      onConfirm={async () => {
        const l = confirmList;
        setConfirmList(null);
        if (!l) return;
        await deleteList(l.id);
        await onChanged();
        setLists(await listLists());
      }}
    />
    </>
  );
}
