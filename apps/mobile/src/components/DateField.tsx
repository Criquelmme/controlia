import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '@/theme';

const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

// Semana que empieza el lunes.
const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

const pad = (value: number) => String(value).padStart(2, '0');

type Parts = { y: number; m: number; d: number };

export function parseDateKey(key?: string): Parts | null {
  if (!key) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const date = new Date(y, m - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) {
    return null;
  }
  return { y, m, d };
}

export function dateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayKey(): string {
  return dateKey(new Date());
}

export function addDaysKey(key: string, days: number): string {
  const base = parseDateKey(key) ?? parseDateKey(todayKey())!;
  return dateKey(new Date(base.y, base.m - 1, base.d + days));
}

/** Formatea una fecha AAAA-MM-DD como "vie 5 dic 2026". */
export function formatDateKey(key?: string): string {
  const parts = parseDateKey(key);
  if (!parts) return '';
  const date = new Date(parts.y, parts.m - 1, parts.d, 12);
  return new Intl.DateTimeFormat('es-CL', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function DateField({
  label,
  value,
  onChange,
  hint,
  optional = false,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  optional?: boolean;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const initial = parseDateKey(value) ?? parseDateKey(todayKey())!;
  const [cursor, setCursor] = useState({ y: initial.y, m: initial.m });

  function openPicker() {
    if (disabled) return;
    const base = parseDateKey(value) ?? parseDateKey(todayKey())!;
    setCursor({ y: base.y, m: base.m });
    setOpen(true);
  }

  function pick(key: string) {
    onChange(key);
    setOpen(false);
  }

  function shiftMonth(delta: number) {
    setCursor((current) => {
      const next = new Date(current.y, current.m - 1 + delta, 1);
      return { y: next.getFullYear(), m: next.getMonth() + 1 };
    });
  }

  const firstWeekday = (new Date(cursor.y, cursor.m - 1, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(cursor.y, cursor.m, 0).getDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const today = todayKey();

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        style={[styles.input, disabled && styles.inputDisabled]}
        onPress={openPicker}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityState={{ disabled, selected: Boolean(value) }}
        accessibilityLabel={`${label}: ${value ? formatDateKey(value) : 'sin fecha'}`}>
        <Text style={[styles.value, !value && styles.placeholder]}>
          {value ? formatDateKey(value) : 'Elegir fecha'}
        </Text>
        <CalendarDays size={18} color={colors.textMuted} />
      </Pressable>
      {value && optional ? (
        <Pressable onPress={() => onChange('')} style={styles.clear}>
          <Text style={styles.clearText}>Quitar fecha</Text>
        </Pressable>
      ) : null}
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}>
        <View style={styles.overlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} />
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Elegir fecha</Text>
              <Pressable onPress={() => setOpen(false)} hitSlop={8}>
                <X size={20} color={colors.textMuted} />
              </Pressable>
            </View>

            <View style={styles.quickRow}>
              {[
                ['Hoy', 0],
                ['Mañana', 1],
                ['+7 días', 7],
                ['+15 días', 15],
              ].map(([text, days]) => (
                <Pressable
                  key={text}
                  accessibilityRole="button"
                  accessibilityState={{
                    selected: value === addDaysKey(today, Number(days)),
                  }}
                  style={styles.quick}
                  onPress={() => pick(addDaysKey(today, Number(days)))}>
                  <Text style={styles.quickText}>{text}</Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.monthHeader}>
              <Pressable onPress={() => shiftMonth(-1)} hitSlop={8} style={styles.monthButton}>
                <ChevronLeft size={20} color={colors.primary} />
              </Pressable>
              <Text style={styles.monthTitle}>
                {MONTHS[cursor.m - 1]} {cursor.y}
              </Text>
              <Pressable onPress={() => shiftMonth(1)} hitSlop={8} style={styles.monthButton}>
                <ChevronRight size={20} color={colors.primary} />
              </Pressable>
            </View>

            <View style={styles.weekRow}>
              {WEEKDAYS.map((day, index) => (
                <Text key={`${day}-${index}`} style={styles.weekDay}>
                  {day}
                </Text>
              ))}
            </View>

            <View style={styles.grid}>
              {cells.map((day, index) => {
                if (!day) return <View key={`blank-${index}`} style={styles.cell} />;
                const key = `${cursor.y}-${pad(cursor.m)}-${pad(day)}`;
                const selected = key === value;
                const isToday = key === today;
                return (
                  <Pressable
                    key={key}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={styles.cell}
                    onPress={() => pick(key)}>
                    <View
                      style={[
                        styles.day,
                        selected && styles.daySelected,
                        !selected && isToday && styles.dayToday,
                      ]}>
                      <Text
                        style={[
                          styles.dayText,
                          selected && styles.dayTextSelected,
                          !selected && isToday && styles.dayTextToday,
                        ]}>
                        {day}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {optional ? (
              <Pressable style={styles.noDate} onPress={() => pick('')}>
                <Text style={styles.noDateText}>Sin fecha</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6, marginBottom: spacing.md },
  label: { fontSize: 13, fontWeight: '600', color: colors.text },
  input: {
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  value: { fontSize: 16, color: colors.text, flex: 1 },
  placeholder: { color: colors.textMuted },
  inputDisabled: { opacity: 0.5 },
  clear: { alignSelf: 'flex-start', paddingVertical: 2 },
  clearText: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  hint: { fontSize: 12, color: colors.textMuted, lineHeight: 18 },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  sheet: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: 4 },
  quick: {
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  quickText: { fontSize: 13, fontWeight: '600', color: colors.primary },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  monthButton: { padding: 6 },
  monthTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    textTransform: 'capitalize',
  },
  weekRow: { flexDirection: 'row', marginTop: spacing.xs },
  weekDay: {
    width: `${100 / 7}%`,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMuted,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, paddingVertical: 3, alignItems: 'center' },
  day: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  daySelected: { backgroundColor: colors.primary },
  dayToday: { borderWidth: 1.5, borderColor: colors.primary },
  dayText: { fontSize: 14, fontWeight: '600', color: colors.text },
  dayTextSelected: { color: colors.white },
  dayTextToday: { color: colors.primaryDark },
  noDate: { alignItems: 'center', paddingVertical: spacing.sm },
  noDateText: { color: colors.textMuted, fontWeight: '600' },
});
