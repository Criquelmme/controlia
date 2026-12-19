import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ChevronLeft, Plus } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge, Button, Card, EmptyState, SectionTitle } from '@/components/ui';
import { getShop } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { colors, spacing } from '@/theme';

export default function CategoriesScreen() {
  const { session } = useAuth();
  const router = useRouter();
  const token = session?.access_token ?? '';
  const query = useQuery({
    queryKey: ['shop', session?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });
  const categories = query.data?.shop.categories ?? [];
  const variants = query.data?.shop.variants ?? [];

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable style={styles.back} onPress={() => router.back()}>
          <ChevronLeft size={18} color={colors.primary} />
          <Text style={styles.backText}>Volver</Text>
        </Pressable>
        <SectionTitle
          title="Categorías"
          subtitle="Define los atributos que se piden al crear un producto."
        />
        <Button label="Nueva categoría" onPress={() => router.push('/category/edit')} />

        {categories.length ? (
          <View style={styles.list}>
            {categories.map((category) => {
              const count = variants.filter(
                (variant) => variant.categoryId === category.id,
              ).length;
              return (
                <Pressable
                  key={category.id}
                  onPress={() =>
                    router.push({
                      pathname: '/category/edit',
                      params: { id: category.id },
                    })
                  }>
                  <Card style={[styles.card, !category.active && styles.inactive]}>
                    <View style={styles.row}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.name}>{category.name}</Text>
                        <Text style={styles.meta}>
                          {category.attributes.length
                            ? category.attributes.join(' · ')
                            : 'Sin atributos'}
                        </Text>
                        <Text style={styles.count}>{count} productos</Text>
                      </View>
                      <Badge
                        label={category.active ? 'Activa' : 'Archivada'}
                        tone={category.active ? 'green' : 'neutral'}
                      />
                    </View>
                  </Card>
                </Pressable>
              );
            })}
          </View>
        ) : query.isLoading ? (
          <EmptyState title="Cargando categorías…" text="Un momento." />
        ) : (
          <EmptyState
            title="Organiza tu catálogo"
            text="Una categoría define atributos como talla, color, formato o voltaje."
            action={
              <Button
                label="Crear categoría"
                onPress={() => router.push('/category/edit')}
              />
            }
          />
        )}

        <Pressable style={styles.addRow} onPress={() => router.push('/category/edit')}>
          <Plus size={16} color={colors.primary} />
          <Text style={styles.addText}>Crear categoría</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingVertical: 4 },
  backText: { color: colors.primary, fontWeight: '600', fontSize: 14 },
  list: { gap: spacing.sm },
  card: { gap: spacing.sm },
  inactive: { opacity: 0.6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  name: { fontSize: 16, fontWeight: '700', color: colors.text },
  meta: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  count: { fontSize: 12, color: colors.textMuted, marginTop: 4 },
  addRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingVertical: spacing.md,
  },
  addText: { color: colors.primary, fontWeight: '700' },
});
