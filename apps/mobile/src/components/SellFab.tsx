import { useRouter } from 'expo-router';
import { ShoppingCart } from 'lucide-react-native';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, shadow, spacing } from '@/theme';

/**
 * Botón central flotante "Vender". Vive en las pantallas de pestaña y abre el
 * POS de venta rápida; es el acceso principal al cobro.
 */
export function SellFab() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Vender"
      onPress={() => router.push('/sell')}
      style={({ pressed }) => [
        styles.fab,
        { bottom: 76 + insets.bottom },
        pressed && { opacity: 0.85 },
      ]}>
      <ShoppingCart size={22} color={colors.white} />
      <Text style={styles.label}>Vender</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    ...shadow,
  },
  label: { color: colors.white, fontWeight: '800', fontSize: 15 },
});
