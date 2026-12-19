import { Tabs } from 'expo-router';
import { Home, Package, ShoppingBag, Sparkles } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MenuDrawerProvider } from '@/components/MenuDrawer';
import { useAutoSync, useCurrencySync } from '@/lib/sync';
import { colors } from '@/theme';

const TAB_BAR_CONTENT_HEIGHT = 64;
const TAB_BAR_PADDING_BOTTOM = 8;

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  useAutoSync();
  useCurrencySync();

  return (
    <MenuDrawerProvider>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.textMuted,
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            height: TAB_BAR_CONTENT_HEIGHT + insets.bottom,
            paddingTop: 6,
            paddingBottom: TAB_BAR_PADDING_BOTTOM + insets.bottom,
          },
          tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        }}>
        <Tabs.Screen
          name="index"
          options={{
            title: 'Inicio',
            tabBarIcon: ({ color, size }) => <Home color={color} size={size} />,
          }}
        />
        <Tabs.Screen
          name="orders"
          options={{
            title: 'Pedidos',
            tabBarIcon: ({ color, size }) => <ShoppingBag color={color} size={size} />,
          }}
        />
        <Tabs.Screen
          name="products"
          options={{
            title: 'Catálogo',
            tabBarIcon: ({ color, size }) => <Package color={color} size={size} />,
          }}
        />
        <Tabs.Screen
          name="assistant"
          options={{
            title: 'IA',
            tabBarIcon: ({ color, size }) => <Sparkles color={color} size={size} />,
          }}
        />
      </Tabs>
    </MenuDrawerProvider>
  );
}
