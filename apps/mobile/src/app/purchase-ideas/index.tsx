import type { Shop, Supplier } from '@controlia/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { useRouter } from 'expo-router';
import { Check, Link2, Pencil, Plus, Search, Truck } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge, Button, Card, EmptyState, ListTotal, SectionTitle, Segmented } from '@/components/ui';
import { getShop, sendCommand, type ShopResponse } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDate, money } from '@/lib/format';
import { colors, radius, spacing } from '@/theme';

type Filter = 'all' | 'unmatched' | 'matched';

export default function PurchaseIdeasScreen() {
  const { session } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const token = session?.access_token ?? '';
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [pickerIdeaId, setPickerIdeaId] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['shop', session?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });
  const shop: Shop | undefined = query.data?.shop;
  const ideas = useMemo(
    () =>
      (shop?.purchaseIdeas ?? [])
        .slice()
        .sort((a, b) =>
          (b.updatedAt ?? b.createdAt).localeCompare(a.updatedAt ?? a.createdAt) ||
          b.id.localeCompare(a.id),
        ),
    [shop],
  );
  const activeSuppliers = useMemo(
    () => (shop?.suppliers ?? []).filter((supplier) => supplier.active),
    [shop],
  );
  const supplierById = useMemo(() => {
    const map = new Map<string, Supplier>();
    for (const supplier of shop?.suppliers ?? []) map.set(supplier.id, supplier);
    return map;
  }, [shop]);

  const matchedCount = ideas.filter((idea) => idea.supplierId).length;
  const term = search.trim().toLocaleLowerCase();
  const visible = ideas.filter((idea) => {
    if (filter === 'matched' && !idea.supplierId) return false;
    if (filter === 'unmatched' && idea.supplierId) return false;
    if (!term) return true;
    return `${idea.title} ${idea.notes}`.toLocaleLowerCase().includes(term);
  });
  const withCost = visible.filter((idea) => idea.estimatedCost !== undefined).length;
  const estimatedTotal = visible.reduce(
    (sum, idea) => sum + (idea.estimatedCost ?? 0),
    0,
  );

  const pickerIdea = pickerIdeaId
    ? ideas.find((idea) => idea.id === pickerIdeaId)
    : undefined;

  const match = useMutation({
    mutationFn: ({ ideaId, supplierId }: { ideaId: string; supplierId: string }) =>
      sendCommand(token, {
        id: Crypto.randomUUID(),
        kind: 'purchaseIdea.match',
        payload: { ideaId, supplierId },
      }),
    onSuccess: (data: ShopResponse) => {
      queryClient.setQueryData(['shop', session?.user.id], data);
      setPickerIdeaId(null);
    },
    onError: (error) =>
      Alert.alert(
        'No pudimos asignar el proveedor',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      ),
  });

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable style={styles.back} onPress={() => router.back()}>
          <Text style={styles.backText}>Volver</Text>
        </Pressable>
        <SectionTitle
          title="Ideas de compra"
          subtitle="Anota qué necesitas comprar y luego asígnalo a un proveedor registrado."
        />

        <Button
          label="Nueva idea"
          onPress={() => router.push('/purchase-ideas/edit')}
        />

        <Card style={styles.filters}>
          <Segmented
            options={[
              { value: 'all', label: 'Todas' },
              { value: 'unmatched', label: 'Sin proveedor' },
              { value: 'matched', label: 'Con proveedor' },
            ]}
            value={filter}
            onChange={setFilter}
          />
          <View style={styles.searchBox}>
            <Search size={16} color={colors.textMuted} />
            <TextInput
              style={styles.searchInput}
              value={search}
              onChangeText={setSearch}
              placeholder="Buscar idea…"
              placeholderTextColor={colors.textMuted}
            />
          </View>
          <Text style={styles.summary}>
            {ideas.length} {ideas.length === 1 ? 'idea' : 'ideas'} · {matchedCount} con proveedor
          </Text>
        </Card>

        {query.isLoading && !shop ? (
          <EmptyState title="Cargando ideas…" text="Un momento." />
        ) : !ideas.length ? (
          <EmptyState
            title="Aún no tienes ideas de compra"
            text="Registra lo que necesitas comprar y más adelante lo asignas a uno de tus proveedores."
            action={
              <Button
                label="Registrar primera idea"
                onPress={() => router.push('/purchase-ideas/edit')}
              />
            }
          />
        ) : !visible.length ? (
          <EmptyState
            title="Sin resultados"
            text="Prueba con otro filtro o término de búsqueda."
          />
        ) : (
          <>
            <ListTotal
              label="Total estimado"
              value={money(estimatedTotal)}
              note={`${visible.length} ${visible.length === 1 ? 'idea' : 'ideas'} · ${withCost} con costo`}
            />
            <View style={styles.list}>
            {visible.map((idea) => {
              const supplier = idea.supplierId
                ? supplierById.get(idea.supplierId)
                : undefined;
              const meta = [
                idea.quantity ? `${idea.quantity} ${idea.quantity === 1 ? 'unidad' : 'unidades'}` : null,
                idea.estimatedCost !== undefined ? `Costo est. ${money(idea.estimatedCost)}` : null,
                `Creada ${formatDate(idea.createdAt)}`,
              ]
                .filter(Boolean)
                .join(' · ');
              return (
                <Card key={idea.id} style={styles.card}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() =>
                      router.push({
                        pathname: '/purchase-ideas/edit',
                        params: { id: idea.id },
                      })
                    }>
                    <View style={styles.topRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.title}>{idea.title}</Text>
                        {idea.notes ? <Text style={styles.notes}>{idea.notes}</Text> : null}
                        <Text style={styles.meta}>{meta}</Text>
                      </View>
                      <Badge
                        label={supplier ? 'Con proveedor' : 'Sin proveedor'}
                        tone={supplier ? 'green' : 'amber'}
                      />
                    </View>
                  </Pressable>

                  {supplier ? (
                    <View style={styles.supplierBox}>
                      <Truck size={16} color={colors.primary} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.supplierName}>{supplier.name}</Text>
                        {supplier.contactName || supplier.phone ? (
                          <Text style={styles.meta}>
                            {[supplier.contactName, supplier.phone].filter(Boolean).join(' · ')}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                  ) : idea.supplierId ? (
                    <Text style={styles.meta}>Proveedor no disponible</Text>
                  ) : null}

                  <View style={styles.actions}>
                    <Pressable
                      style={styles.actionButton}
                      accessibilityRole="button"
                      onPress={() => setPickerIdeaId(idea.id)}>
                      <Link2 size={15} color={colors.primary} />
                      <Text style={styles.actionPrimary}>
                        {supplier ? 'Cambiar proveedor' : 'Asignar proveedor'}
                      </Text>
                    </Pressable>
                    <Pressable
                      style={styles.actionButton}
                      accessibilityRole="button"
                      onPress={() =>
                        router.push({
                          pathname: '/purchase-ideas/edit',
                          params: { id: idea.id },
                        })
                      }>
                      <Pencil size={15} color={colors.textMuted} />
                      <Text style={styles.actionSecondary}>Editar</Text>
                    </Pressable>
                  </View>
                </Card>
              );
            })}
            </View>
          </>
        )}
      </ScrollView>

      <Modal
        visible={Boolean(pickerIdeaId)}
        transparent
        animationType="slide"
        onRequestClose={() => setPickerIdeaId(null)}>
        <Pressable style={styles.backdrop} onPress={() => setPickerIdeaId(null)}>
          <Pressable style={styles.sheet} onPress={(event) => event.stopPropagation()}>
            <View style={styles.sheetHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.sheetTitle}>Asignar proveedor</Text>
                <Text style={styles.sheetSubtitle} numberOfLines={1}>
                  {pickerIdea?.title}
                </Text>
              </View>
              <Pressable onPress={() => setPickerIdeaId(null)} hitSlop={10}>
                <Text style={styles.closeText}>Cerrar</Text>
              </Pressable>
            </View>
            <ScrollView style={styles.sheetList} keyboardShouldPersistTaps="handled">
              {pickerIdea?.supplierId ? (
                <Pressable
                  style={styles.supplierOption}
                  onPress={() =>
                    pickerIdeaId && match.mutate({ ideaId: pickerIdeaId, supplierId: '' })
                  }>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.optionName}>Sin proveedor</Text>
                    <Text style={styles.meta}>Quitar la asignación actual</Text>
                  </View>
                </Pressable>
              ) : null}
              {activeSuppliers.length ? (
                activeSuppliers.map((supplier) => {
                  const selected = pickerIdea?.supplierId === supplier.id;
                  return (
                    <Pressable
                      key={supplier.id}
                      style={styles.supplierOption}
                      onPress={() =>
                        pickerIdeaId &&
                        match.mutate({ ideaId: pickerIdeaId, supplierId: supplier.id })
                      }>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.optionName}>{supplier.name}</Text>
                        {supplier.contactName || supplier.phone ? (
                          <Text style={styles.meta}>
                            {[supplier.contactName, supplier.phone].filter(Boolean).join(' · ')}
                          </Text>
                        ) : null}
                      </View>
                      {selected ? <Check size={18} color={colors.primary} /> : null}
                    </Pressable>
                  );
                })
              ) : (
                <View style={styles.noSuppliers}>
                  <Text style={styles.noSuppliersText}>
                    No tienes proveedores activos registrados.
                  </Text>
                  <Button
                    label="Registrar proveedor"
                    variant="secondary"
                    onPress={() => {
                      setPickerIdeaId(null);
                      router.push('/supplier/edit');
                    }}
                  />
                </View>
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  back: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  backText: { color: colors.primary, fontWeight: '600', fontSize: 14 },
  filters: { gap: spacing.sm },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    minHeight: 44,
  },
  searchInput: { flex: 1, color: colors.text, fontSize: 15 },
  summary: { fontSize: 12, color: colors.textMuted, fontWeight: '600' },
  list: { gap: spacing.sm },
  card: { gap: spacing.sm },
  topRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  title: { fontSize: 16, fontWeight: '700', color: colors.text },
  notes: { fontSize: 13, color: colors.textMuted, marginTop: 4, lineHeight: 18 },
  meta: { fontSize: 11, color: colors.textMuted, marginTop: 4, lineHeight: 16 },
  supplierBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    padding: spacing.sm,
  },
  supplierName: { fontSize: 13, fontWeight: '700', color: colors.text },
  actions: { flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' },
  actionButton: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 4 },
  actionPrimary: { fontSize: 13, fontWeight: '700', color: colors.primary },
  actionSecondary: { fontSize: 13, fontWeight: '600', color: colors.textMuted },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(16, 24, 40, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing.lg,
    maxHeight: '78%',
    gap: spacing.sm,
  },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
  sheetSubtitle: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  closeText: { fontSize: 13, fontWeight: '700', color: colors.primary },
  sheetList: { marginTop: spacing.xs },
  supplierOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  optionName: { fontSize: 15, fontWeight: '600', color: colors.text },
  noSuppliers: { gap: spacing.sm, paddingVertical: spacing.lg },
  noSuppliersText: { fontSize: 13, color: colors.textMuted, textAlign: 'center' },
});
