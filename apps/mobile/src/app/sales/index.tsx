import {
  salesInRange,
  summarizeSalesDays,
  type Shop,
} from '@controlia/domain';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  DateField,
  addDaysKey,
  formatDateKey,
  todayKey,
} from '@/components/DateField';
import { Badge, Card, Chip, EmptyState, Segmented } from '@/components/ui';
import { getShop } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDate, formatDateTime, money } from '@/lib/format';
import { colors, spacing } from '@/theme';

const METHODS = [
  { id: 'cash', label: 'Efectivo' },
  { id: 'debit', label: 'Débito' },
  { id: 'transfer', label: 'Transferencia' },
] as const;

type Mode = 'all' | 'day' | 'range';

export default function SalesHistoryScreen() {
  const { session: authSession } = useAuth();
  const router = useRouter();
  const token = authSession?.access_token ?? '';
  const today = todayKey();

  const [mode, setMode] = useState<Mode>('all');
  const [day, setDay] = useState(today);
  const [from, setFrom] = useState(addDaysKey(today, -6));
  const [to, setTo] = useState(today);

  const query = useQuery({
    queryKey: ['shop', authSession?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });

  const shop: Shop | undefined = query.data?.shop;

  const rangeInvalid = mode === 'range' && from > to;

  const filteredDays = useMemo(() => {
    if (!shop || rangeInvalid) return [];
    if (mode === 'all') return salesInRange(shop);
    if (mode === 'day') return salesInRange(shop, day, day);
    return salesInRange(shop, from, to);
  }, [shop, mode, day, from, to, rangeInvalid]);

  const summary = useMemo(() => summarizeSalesDays(filteredDays), [filteredDays]);

  const monthStart = `${today.slice(0, 8)}01`;
  const presets = [
    { label: 'Hoy', from: today, to: today },
    { label: 'Últimos 7 días', from: addDaysKey(today, -6), to: today },
    { label: 'Últimos 30 días', from: addDaysKey(today, -29), to: today },
    { label: 'Este mes', from: monthStart, to: today },
  ];

  const summaryTitle =
    mode === 'all'
      ? 'Total histórico'
      : mode === 'day'
        ? `Ventas del ${formatDateKey(day)}`
        : `${formatDateKey(from)} → ${formatDateKey(to)}`;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Volver">
          <ChevronLeft size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>Ventas por día</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.intro}>
          Cada caja abierta y cerrada es un día de ventas. Las ventas antiguas sin caja se
          agrupan por fecha.
        </Text>

        <Card style={styles.filterCard}>
          <Segmented
            options={[
              { value: 'all', label: 'Todos' },
              { value: 'day', label: 'Un día' },
              { value: 'range', label: 'Rango' },
            ]}
            value={mode}
            onChange={setMode}
          />

          {mode === 'day' ? (
            <DateField
              label="Día de venta"
              value={day}
              onChange={setDay}
              hint="Filtra por fecha de apertura de la caja o fecha de la venta sin caja."
            />
          ) : null}

          {mode === 'range' ? (
            <>
              <View style={styles.presets}>
                {presets.map((preset) => (
                  <Chip
                    key={preset.label}
                    label={preset.label}
                    active={from === preset.from && to === preset.to}
                    onPress={() => {
                      setFrom(preset.from);
                      setTo(preset.to);
                    }}
                  />
                ))}
              </View>
              <DateField label="Desde" value={from} onChange={setFrom} />
              <DateField label="Hasta" value={to} onChange={setTo} />
              {rangeInvalid ? (
                <Text style={styles.error}>
                  La fecha «Desde» debe ser anterior o igual a «Hasta».
                </Text>
              ) : (
                <Text style={styles.hint}>
                  Filtra por fecha de apertura de la caja o fecha de la venta sin caja. Una
                  caja que cruza medianoche cuenta en el día en que se abrió.
                </Text>
              )}
            </>
          ) : null}
        </Card>

        {!shop ? (
          <EmptyState title="Cargando ventas…" text="Estamos preparando tu historial." />
        ) : rangeInvalid ? (
          <EmptyState
            title="Rango de fechas inválido"
            text="Ajusta las fechas para que «Desde» sea anterior o igual a «Hasta»."
          />
        ) : (
          <>
            <Card style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>{summaryTitle}</Text>
              <Text style={styles.summaryValue}>{money(summary.total)}</Text>
              <Text style={styles.summaryMeta}>
                {summary.count} {summary.count === 1 ? 'venta' : 'ventas'} ·{' '}
                {summary.days} {summary.days === 1 ? 'día' : 'días'} con ventas
              </Text>
              {summary.refunds > 0 ? (
                <Text style={styles.refundNote}>
                  Devoluciones descontadas: -{money(summary.refunds)}
                </Text>
              ) : null}
              <View style={styles.methods}>
                {METHODS.map((method) => (
                  <Text key={method.id} style={styles.methodText}>
                    {method.label} {money(summary.byMethod[method.id] ?? 0)}
                  </Text>
                ))}
              </View>
            </Card>

            {filteredDays.length ? (
              <View style={styles.list}>
                {filteredDays.map((item) => {
                  const isSession = item.kind === 'session';
                  const title = isSession
                    ? `Caja del ${formatDate(item.openedAt)}`
                    : `Ventas del ${formatDate(item.day)}`;
                  const range = isSession
                    ? item.isOpen
                      ? `Abierta el ${formatDateTime(item.openedAt)}`
                      : `Abrió ${formatDateTime(item.openedAt)} · Cerró ${formatDateTime(item.closedAt)}`
                    : 'Sin caja · agrupadas por fecha calendario';
                  return (
                    <Pressable
                      key={item.key}
                      accessibilityRole="button"
                      accessibilityLabel={`${title}, ${money(item.total)}, ${item.count} ventas`}
                      onPress={() =>
                        router.push({
                          pathname: '/sales/day',
                          params: { id: item.key },
                        })
                      }>
                      <Card style={styles.dayCard}>
                        <View style={styles.dayTop}>
                          <View style={{ flex: 1 }}>
                            <View style={styles.badgeRow}>
                              <Badge
                                label={
                                  item.isOpen
                                    ? 'Caja abierta'
                                    : isSession
                                      ? 'Caja cerrada'
                                      : 'Sin caja'
                                }
                                tone={
                                  item.isOpen
                                    ? 'green'
                                    : isSession
                                      ? 'blue'
                                      : 'neutral'
                                }
                              />
                            </View>
                            <Text style={styles.dayTitle}>{title}</Text>
                            <Text style={styles.dayRange}>{range}</Text>
                          </View>
                          <Text style={styles.dayTotal}>{money(item.total)}</Text>
                        </View>

                        <Text style={styles.dayCount}>
                          {item.count} {item.count === 1 ? 'venta' : 'ventas'}
                        </Text>
                        {item.refunds > 0 ? (
                          <Text style={styles.refundNote}>
                            Devoluciones descontadas: -{money(item.refunds)}
                          </Text>
                        ) : null}

                        <View style={styles.methods}>
                          {METHODS.map((method) => (
                            <Text key={method.id} style={styles.methodText}>
                              {method.label} {money(item.byMethod[method.id] ?? 0)}
                            </Text>
                          ))}
                        </View>

                        <View style={styles.moreRow}>
                          <Text style={styles.moreText}>Ver detalle</Text>
                          <ChevronRight size={16} color={colors.primary} />
                        </View>
                      </Card>
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              <EmptyState
                title={
                  mode === 'all'
                    ? 'Aún no hay ventas'
                    : mode === 'day'
                      ? 'Sin ventas ese día'
                      : 'Sin ventas en ese rango'
                }
                text={
                  mode === 'all'
                    ? 'Cuando registres ventas desde Vender, cada caja aparecerá aquí como un día.'
                    : 'Prueba con otra fecha o amplía el rango de búsqueda.'
                }
              />
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  headerTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  intro: { fontSize: 13, color: colors.textMuted, lineHeight: 19 },
  filterCard: { gap: spacing.sm, paddingBottom: spacing.xs },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  hint: { fontSize: 12, color: colors.textMuted, lineHeight: 18 },
  error: { fontSize: 12, color: colors.red, fontWeight: '600', lineHeight: 18 },
  summaryCard: { gap: spacing.xs },
  summaryLabel: { fontSize: 13, color: colors.textMuted, fontWeight: '600' },
  summaryValue: {
    fontSize: 30,
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: -0.6,
  },
  summaryMeta: { fontSize: 12, color: colors.textMuted, fontWeight: '600' },
  refundNote: { fontSize: 12, color: colors.amber, fontWeight: '600' },
  list: { gap: spacing.md },
  dayCard: { gap: spacing.sm },
  dayTop: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  badgeRow: { flexDirection: 'row', marginBottom: spacing.xs },
  dayTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  dayRange: { fontSize: 12, color: colors.textMuted, marginTop: 2, lineHeight: 17 },
  dayTotal: { fontSize: 18, fontWeight: '800', color: colors.text },
  dayCount: { fontSize: 12, color: colors.textMuted, fontWeight: '600' },
  methods: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  methodText: {
    fontSize: 11,
    color: colors.textMuted,
    backgroundColor: colors.surfaceMuted,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
    overflow: 'hidden',
  },
  moreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 2,
  },
  moreText: { fontSize: 13, fontWeight: '600', color: colors.primary },
});
