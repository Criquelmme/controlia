import { useRouter } from 'expo-router';
import { ChevronRight, KeyRound, Menu, Search, X } from 'lucide-react-native';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  Animated,
  Easing,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/lib/auth';
import { MENU_SECTIONS } from '@/lib/menu-items';
import { colors, radius, spacing } from '@/theme';

type DrawerContextValue = { open: () => void; close: () => void };

const DrawerContext = createContext<DrawerContextValue | null>(null);

export function useMenuDrawer(): DrawerContextValue {
  const context = useContext(DrawerContext);
  if (!context) {
    throw new Error('useMenuDrawer debe usarse dentro de MenuDrawerProvider');
  }
  return context;
}

export function MenuDrawerProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const { session } = useAuth();
  const [visible, setVisible] = useState(false);
  const [search, setSearch] = useState('');
  const progress = useRef(new Animated.Value(0)).current;

  const drawerWidth = Math.min(360, Math.round(windowWidth * 0.86));

  const open = useCallback(() => {
    setSearch('');
    setVisible(true);
  }, []);

  const close = useCallback(() => {
    Animated.timing(progress, {
      toValue: 0,
      duration: 180,
      easing: Easing.in(Easing.quad),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setVisible(false);
    });
  }, [progress]);

  useEffect(() => {
    if (!visible) return;
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: 220,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [visible, progress]);

  const isOwner = !session?.user.app_metadata?.shop_owner;

  const term = search.trim().toLocaleLowerCase();
  const sections = useMemo(
    () =>
      MENU_SECTIONS.map((section) => ({
        ...section,
        items: section.items.filter((item) => {
          if (item.ownerOnly && !isOwner) return false;
          if (!term) return true;
          return `${item.label} ${item.hint} ${item.keywords ?? ''} ${section.title}`
            .toLocaleLowerCase()
            .includes(term);
        }),
      })).filter((section) => section.items.length),
    [isOwner, term],
  );

  function go(route: string) {
    close();
    router.push(route);
  }

  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-drawerWidth, 0],
  });

  const contextValue = useMemo(() => ({ open, close }), [open, close]);

  return (
    <DrawerContext.Provider value={contextValue}>
      {children}
      <Modal
        visible={visible}
        transparent
        animationType="none"
        statusBarTranslucent
        onRequestClose={close}>
        <View style={styles.root}>
          <Animated.View style={[styles.backdrop, { opacity: progress }]}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={close}
              accessibilityRole="button"
              accessibilityLabel="Cerrar menú"
            />
          </Animated.View>
          <Animated.View
            style={[
              styles.panel,
              {
                width: drawerWidth,
                transform: [{ translateX }],
              },
            ]}>
            <View style={[styles.panelHeader, { paddingTop: insets.top + spacing.md }]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.brand}>Menú</Text>
                <Text style={styles.email} numberOfLines={1}>
                  {session?.user.email ?? 'Controlia'}
                </Text>
              </View>
              <Pressable
                onPress={close}
                style={styles.closeButton}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Cerrar menú">
                <X size={20} color={colors.text} />
              </Pressable>
            </View>

            <View style={styles.searchBox}>
              <Search size={17} color={colors.textMuted} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Buscar una función…"
                placeholderTextColor={colors.textMuted}
                style={styles.searchInput}
                autoCorrect={false}
                returnKeyType="search"
              />
            </View>

            <ScrollView
              contentContainerStyle={[
                styles.scroll,
                { paddingBottom: spacing.lg + insets.bottom },
              ]}
              keyboardShouldPersistTaps="handled">
              {sections.length ? (
                sections.map((section) => (
                  <View key={section.title} style={styles.section}>
                    <Text style={styles.sectionTitle}>{section.title}</Text>
                    {section.items.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Pressable
                          key={item.key}
                          accessibilityRole="button"
                          accessibilityLabel={`${item.label}. ${item.hint}`}
                          onPress={() => go(item.route)}
                          style={({ pressed }) => [
                            styles.row,
                            pressed && styles.rowPressed,
                          ]}>
                          <View style={styles.rowIcon}>
                            <Icon size={17} color={colors.primary} />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.rowLabel}>{item.label}</Text>
                            <Text style={styles.rowHint}>{item.hint}</Text>
                          </View>
                          <ChevronRight size={16} color={colors.textMuted} />
                        </Pressable>
                      );
                    })}
                  </View>
                ))
              ) : (
                <Text style={styles.empty}>
                  No encontramos funciones para “{search.trim()}”.
                </Text>
              )}

              <View style={styles.footer}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Licencia y cuenta"
                  onPress={() => go('/more')}
                  style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}>
                  <View style={styles.rowIcon}>
                    <KeyRound size={17} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowLabel}>Licencia y cuenta</Text>
                    <Text style={styles.rowHint}>Sincronización, sesión y respaldo</Text>
                  </View>
                  <ChevronRight size={16} color={colors.textMuted} />
                </Pressable>
              </View>
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>
    </DrawerContext.Provider>
  );
}

export function MenuButton() {
  const { open } = useMenuDrawer();
  return (
    <Pressable
      onPress={open}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel="Abrir menú"
      style={({ pressed }) => [styles.menuButton, pressed && { opacity: 0.7 }]}>
      <Menu size={21} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  panel: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    backgroundColor: colors.surface,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: colors.border,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  brand: { fontSize: 20, fontWeight: '800', color: colors.text },
  email: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 44,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.md,
  },
  searchInput: {
    flex: 1,
    color: colors.text,
    fontSize: 14,
    paddingVertical: 6,
  },
  scroll: { paddingHorizontal: spacing.lg, gap: spacing.md },
  section: { gap: 2 },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 4,
    marginTop: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 9,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
  },
  rowPressed: { backgroundColor: colors.surfaceMuted },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: { fontSize: 14, fontWeight: '700', color: colors.text },
  rowHint: { fontSize: 11, color: colors.textMuted, marginTop: 1 },
  empty: {
    fontSize: 13,
    color: colors.textMuted,
    textAlign: 'center',
    paddingVertical: spacing.xl,
  },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
    marginTop: spacing.xs,
  },
  menuButton: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
