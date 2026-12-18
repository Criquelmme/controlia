import {
  cashSessionSummary,
  openCashSession,
  type Shop,
} from '@controlia/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, EmptyState, Field } from '@/components/ui';
import { getShop, sendCommand, type ShopResponse } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDateTime, money } from '@/lib/format';
import { colors, radius, spacing } from '@/theme';

const METHODS = [
  { id: 'cash', label: 'Efectivo' },
  { id: 'debit', label: 'Débito' },
  { id: 'transfer', label: 'Transferencia' },
] as const;

export default function CashCloseScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session: authSession } = useAuth();
  const token = authSession?.access_token ?? '';
  const [counted, setCounted] = useState('');
  const [note, setNote] = useState('');

  const query = useQuery({
    queryKey: ['shop', authSession?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });

  const shop: Shop | undefined = query.data?.shop;
  const openSession = shop ? openCashSession(shop) : undefined;
  const summary = shop && openSession ? cashSessionSummary(shop, openSession) : null;

  const countedNumber = Number(counted.replace(/\D/g, '')) || 0;
  const hasCounted = counted.trim() !== '';
  const difference = summary && hasCounted ? countedNumber - summary.expectedCash : null;

  const close = useMutation({
    mutationFn: () =>
      sendCommand(token, {
        id: Crypto.randomUUID(),
        kind: 'cash.close',
        payload: {
          ...(hasCounted ? { countedAmount: countedNumber } : {}),
          closeNote: note.trim(),
          ...(authSession?.user.email ? { closedBy: authSession.user.email } : {}),
        },
      }),
    onSuccess: (data: ShopResponse) => {
      queryClient.setQueryData(['shop', authSession?.user.id], data);
      router.back();
    },
    onError: (error) =>
      Alert.alert(
        'No pudimos cerrar la caja',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      ),
  });

  function confirmClose() {
    if (!summary) return;
    Alert.alert(
      'Cerrar caja',
      `Se guardará el resumen de ${summary.count === 1 ? '1 venta' : `${summary.count} ventas`} por ${money(summary.total)}. Para vender de nuevo tendrás que abrir otra caja.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Cerrar caja',
          style: 'destructive',
          onPress: () => close.mutate(),
        },
      ],
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Pressable style={styles.back} onPress={() => router.back()}>
              <ChevronLeft size={18} color={colors.primary} />
              <Text style={styles.backText}>Volver</Text>
            </Pressable>
            <Text style={styles.heading}>Cerrar caja</Text>
            <Text style={styles.subtitle}>
              Revisa el resumen del turno y, si quieres, registra el efectivo contado.
            </Text>
          </View>

          {!shop ? (
            <EmptyState title="Cargando caja…" text="Estamos preparando el resumen del turno." />
          ) : !openSession || !summary ? (
            <EmptyState
              title="No hay caja abierta"
              text="Abre una caja para vender y luego podrás cerrarla desde aquí."
              action={
                <Button label="Volver" variant="secondary" onPress={() => router.back()} />
              }
            />
          ) : (
            <>
              <Card style={styles.summaryCard}>
                <Text style={styles.sessionSince}>
                  Abierta el {formatDateTime(openSession.openedAt)}
                </Text>
                <Text style={styles.totalLabel}>
                  Total vendido · {summary.count} {summary.count === 1 ? 'venta' : 'ventas'}
                </Text>
                <Text style={styles.totalValue}>{money(summary.total)}</Text>
                {summary.refunds > 0 ? (
                  <Text style={styles.refundNote}>
                    Devoluciones descontadas: -{money(summary.refunds)}
                  </Text>
                ) : null}
                <View style={styles.methodRow}>
                  {METHODS.map((method) => (
                    <View key={method.id} style={styles.methodCard}>
                      <Text style={styles.methodLabel}>{method.label}</Text>
                      <Text style={styles.methodValue}>
                        {money(summary.byMethod[method.id] ?? 0)}
                      </Text>
                    </View>
                  ))}
                </View>
              </Card>

              <Card style={styles.cashCard}>
                <Text style={styles.cardTitle}>Arqueo de efectivo</Text>
                <SummaryLine label="Efectivo inicial" value={money(openSession.openingAmount)} />
                <SummaryLine label="Ventas en efectivo" value={money(summary.cashSales)} />
                <SummaryLine label="Entradas del turno" value={money(summary.cashIn)} />
                <SummaryLine label="Salidas del turno" value={`−${money(summary.cashOut)}`} />
                <SummaryLine
                  label="Reembolsos en efectivo"
                  value={`−${money(summary.cashRefunds)}`}
                />
                <View style={styles.divider} />
                <SummaryLine
                  label="Efectivo esperado"
                  value={money(summary.expectedCash)}
                  strong
                />
              </Card>

              <Card style={styles.section}>
                <Field
                  label="Efectivo contado (opcional)"
                  value={counted}
                  onChangeText={(value) => setCounted(value.replace(/\D/g, ''))}
                  placeholder="0"
                  keyboardType="number-pad"
                  hint={
                    hasCounted
                      ? `= ${money(countedNumber)}`
                      : 'Déjalo vacío si solo quieres cerrar con el resumen de ventas.'
                  }
                />
                {difference !== null ? (
                  <View
                    style={[
                      styles.differenceBox,
                      difference === 0
                        ? styles.differenceOk
                        : difference > 0
                          ? styles.differenceOver
                          : styles.differenceShort,
                    ]}>
                    <Text
                      style={[
                        styles.differenceText,
                        difference === 0
                          ? { color: colors.green }
                          : difference > 0
                            ? { color: colors.amber }
                            : { color: colors.red },
                      ]}>
                      {difference === 0
                        ? 'La caja cuadra exacto.'
                        : difference > 0
                          ? `Sobra ${money(difference)} en caja.`
                          : `Falta ${money(-difference)} en caja.`}
                    </Text>
                  </View>
                ) : null}
                <Field
                  label="Nota de cierre (opcional)"
                  value={note}
                  onChangeText={setNote}
                  placeholder="Ej: cerramos pasada la medianoche"
                  inputStyle={styles.noteInput}
                  multiline
                />
              </Card>

              <Button
                label={close.isPending ? 'Cerrando…' : 'Cerrar caja'}
                loading={close.isPending}
                onPress={confirmClose}
              />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function SummaryLine({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <View style={styles.line}>
      <Text style={[styles.lineLabel, strong && styles.lineStrong]}>{label}</Text>
      <Text style={[styles.lineValue, strong && styles.lineStrong]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  header: { gap: spacing.xs },
  back: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  backText: { fontSize: 13, fontWeight: '600', color: colors.primary },
  heading: { fontSize: 22, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 13, color: colors.textMuted, lineHeight: 19 },
  summaryCard: { gap: spacing.xs },
  sessionSince: { fontSize: 12, color: colors.textMuted, fontWeight: '600' },
  totalLabel: { fontSize: 13, color: colors.textMuted, marginTop: spacing.xs },
  totalValue: { fontSize: 32, fontWeight: '800', color: colors.primary, letterSpacing: -0.6 },
  refundNote: { fontSize: 12, color: colors.amber, fontWeight: '600' },
  methodRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  methodCard: {
    flex: 1,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    padding: spacing.sm,
    gap: 2,
  },
  methodLabel: { fontSize: 11, color: colors.textMuted, fontWeight: '600' },
  methodValue: { fontSize: 15, fontWeight: '800', color: colors.text },
  cashCard: { gap: spacing.xs },
  cardTitle: { fontSize: 14, fontWeight: '800', color: colors.text, marginBottom: spacing.xs },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  lineLabel: { fontSize: 13, color: colors.textMuted },
  lineValue: { fontSize: 13, fontWeight: '600', color: colors.text },
  lineStrong: { fontSize: 15, fontWeight: '800', color: colors.text },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginVertical: spacing.xs,
  },
  section: { gap: spacing.xs },
  differenceBox: {
    borderRadius: radius.md,
    borderWidth: 1,
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  differenceOk: { backgroundColor: colors.greenSoft, borderColor: colors.green },
  differenceOver: { backgroundColor: colors.amberSoft, borderColor: colors.amber },
  differenceShort: { backgroundColor: colors.redSoft, borderColor: colors.red },
  differenceText: { fontSize: 14, fontWeight: '700', textAlign: 'center' },
  noteInput: { minHeight: 72, textAlignVertical: 'top', paddingTop: spacing.sm },
});
