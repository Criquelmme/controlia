import {
  CalendarDays,
  Lightbulb,
  Link2,
  MessageSquare,
  Package,
  Settings,
  ShoppingCart,
  Store,
  Tags,
  TrendingUp,
  Truck,
  UserPlus,
  Users,
  Wallet,
  KeyRound,
} from 'lucide-react-native';
import type { ComponentType } from 'react';

export type MenuIcon = ComponentType<{ size?: number; color?: string }>;

export type MenuItem = {
  key: string;
  label: string;
  hint: string;
  icon: MenuIcon;
  route: string;
  keywords?: string;
  ownerOnly?: boolean;
};

export type MenuSection = {
  title: string;
  items: MenuItem[];
};

/**
 * Módulos secundarios de la app. Viven en el menú de hamburguesa; el asistente
 * con IA queda aparte como pestaña principal.
 */
export const MENU_SECTIONS: MenuSection[] = [
  {
    title: 'Operación',
    items: [
      {
        key: 'cash',
        label: 'Caja del negocio',
        hint: 'Apertura, movimientos y cierre',
        icon: Wallet,
        route: '/cash',
        keywords: 'efectivo ingresos gastos retiros cierre',
      },
      {
        key: 'sales',
        label: 'Ventas por día',
        hint: 'Resumen diario de ventas',
        icon: TrendingUp,
        route: '/sales',
        keywords: 'reportes ingresos historial',
      },
      {
        key: 'purchases',
        label: 'Compras',
        hint: 'Proveedor, qué compraste y montos',
        icon: ShoppingCart,
        route: '/purchases',
        keywords: 'compra compras realizada proveedor gasto monto pagado pendiente boleta factura',
      },
      {
        key: 'supply',
        label: 'Encargos',
        hint: 'Faltantes pedidos y recepción',
        icon: Package,
        route: '/supply',
        keywords: 'encargar faltantes proveedor',
      },
      {
        key: 'inbox',
        label: 'Mensajes',
        hint: 'Conversaciones con clientes',
        icon: MessageSquare,
        route: '/inbox',
        keywords: 'whatsapp correo redes clientes chat',
      },
    ],
  },
  {
    title: 'Redes sociales',
    items: [
      {
        key: 'posts',
        label: 'Publicaciones',
        hint: 'Calendario, orden y análisis con IA',
        icon: CalendarDays,
        route: '/posts',
        keywords: 'rrss redes instagram facebook tiktok publicar contenido calendario marketing',
      },
    ],
  },
  {
    title: 'Catálogo',
    items: [
      {
        key: 'suppliers',
        label: 'Proveedores',
        hint: 'Contactos y ubicaciones',
        icon: Truck,
        route: '/suppliers',
        keywords: 'proveedor mayorista compras',
      },
      {
        key: 'category',
        label: 'Categorías y atributos',
        hint: 'Organiza tus productos',
        icon: Tags,
        route: '/category',
        keywords: 'categoria etiquetas atributo',
      },
      {
        key: 'purchase-ideas',
        label: 'Ideas de compra',
        hint: 'Qué comprar y a quién',
        icon: Lightbulb,
        route: '/purchase-ideas',
        keywords: 'reponer reposición sugerencias',
      },
    ],
  },
  {
    title: 'Clientes y equipo',
    items: [
      {
        key: 'client',
        label: 'Clientes',
        hint: 'Directorio y datos de contacto',
        icon: Users,
        route: '/client',
        keywords: 'cliente comprador',
      },
      {
        key: 'user',
        label: 'Usuarios y accesos',
        hint: 'Crea accesos para tu equipo',
        icon: UserPlus,
        route: '/user',
        keywords: 'colaborador equipo permisos',
        ownerOnly: true,
      },
    ],
  },
  {
    title: 'Tienda y ajustes',
    items: [
      {
        key: 'store',
        label: 'Tiendas y sucursales',
        hint: 'Locales y tienda principal',
        icon: Store,
        route: '/store',
        keywords: 'sucursal local negocio',
      },
      {
        key: 'channels',
        label: 'Conectar cuentas',
        hint: 'WhatsApp, redes y correo',
        icon: Link2,
        route: '/channels',
        keywords: 'canales integraciones whatsapp',
      },
      {
        key: 'settings',
        label: 'Configuración',
        hint: 'Moneda y preferencias',
        icon: Settings,
        route: '/settings',
        keywords: 'moneda ajustes preferencias',
      },
      {
        key: 'password',
        label: 'Cambiar contraseña',
        hint: 'Seguridad de tu cuenta',
        icon: KeyRound,
        route: '/password',
        keywords: 'clave seguridad acceso',
      },
    ],
  },
];
