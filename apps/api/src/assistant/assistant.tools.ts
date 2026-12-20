import {
  attributesOf,
  cashSessionSummary,
  isDirectSale,
  missing,
  openCashSession,
  reserved,
  salesInRange,
  summarizeSalesDays,
  today,
  type Client,
  type Order,
  type Shop,
  type Supplier,
  type Variant,
} from '@controlia/domain';

export const toolDefinitions = [
  {
    type: 'function',
    function: {
      name: 'shop_summary',
      description:
        'Resumen general de la tienda: pedidos pendientes, faltantes, cobros, productos, clientes y proveedores.',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_products',
      description:
        'Busca productos por nombre, SKU o atributos. Devuelve precio, costo, stock, reservadas y disponibilidad.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Texto a buscar.' },
          lowStock: {
            type: 'boolean',
            description: 'Solo productos en o bajo el stock mínimo.',
          },
          limit: { type: 'integer', minimum: 1, maximum: 50 },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'low_stock',
      description: 'Lista los productos con disponibilidad en o bajo su stock mínimo.',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
    },
  },
  {
    type: 'function',
    function: {
      name: 'list_orders',
      description:
        'Lista pedidos recientes con cliente, total, estado de entrega, pago y faltantes.',
      parameters: {
        type: 'object',
        properties: {
          status: {
            type: 'string',
            enum: ['pending', 'delivered', 'cancelled'],
          },
          limit: { type: 'integer', minimum: 1, maximum: 30 },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_order',
      description: 'Obtiene el detalle de un pedido por número o identificador.',
      parameters: {
        type: 'object',
        properties: {
          number: { type: 'integer', minimum: 1 },
          orderId: { type: 'string' },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'list_clients',
      description:
        'Lista clientes con teléfono y correo enmascarados, número de pedidos y saldo pendiente.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string' },
          limit: { type: 'integer', minimum: 1, maximum: 50 },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'list_suppliers',
      description:
        'Lista proveedores con contacto, dirección y coordenadas si están registradas.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string' },
          limit: { type: 'integer', minimum: 1, maximum: 50 },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'list_stores',
      description: 'Lista las tiendas o sucursales con dirección, contacto y ubicación.',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
    },
  },
  {
    type: 'function',
    function: {
      name: 'sales_report',
      description:
        'Resumen de ventas netas de un período: hoy, semana, mes, año o un mes YYYY-MM.',
      parameters: {
        type: 'object',
        properties: {
          period: {
            type: 'string',
            description: 'today, week, month, year o YYYY-MM.',
          },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'pending_payments',
      description: 'Pedidos con pago pendiente, saldo y fecha de compromiso.',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
    },
  },
];

function stringArg(args: Record<string, unknown>, key: string): string | undefined {
  const value = args[key];
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function numberArg(
  args: Record<string, unknown>,
  key: string,
  fallback: number,
  max: number,
): number {
  const value = args[key];
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(1, Math.min(max, Math.trunc(value)));
}

const maskPhone = (value: string) => {
  const digits = value.replace(/\D/g, '');
  return digits.length > 4 ? `****${digits.slice(-4)}` : value ? '****' : '';
};

const maskEmail = (value: string) => {
  const [name, domain] = value.split('@');
  if (!domain) return '';
  return `${name.slice(0, 1)}***@${domain}`;
};

const available = (shop: Shop, variant: Variant) =>
  variant.stock - reserved(shop, variant.id);

function variantView(shop: Shop, variant: Variant) {
  return {
    id: variant.id,
    name: variant.name,
    attributes: attributesOf(variant),
    sku: variant.sku ?? null,
    price: variant.price,
    cost: variant.purchasePrice ?? null,
    stock: variant.stock,
    reserved: reserved(shop, variant.id),
    available: available(shop, variant),
    minStock: variant.minStock ?? null,
    supplier:
      shop.suppliers.find((supplier) => supplier.id === variant.supplierId)?.name ??
      null,
  };
}

function clientView(client: Client) {
  return {
    id: client.id,
    name: client.name,
    phone: maskPhone(client.phone),
    email: client.email ? maskEmail(client.email) : '',
  };
}

function supplierView(supplier: Supplier) {
  return {
    id: supplier.id,
    name: supplier.name,
    contact: supplier.contactName || null,
    phone: maskPhone(supplier.phone),
    email: supplier.email ? maskEmail(supplier.email) : '',
    address: supplier.address || null,
    lat: supplier.lat ?? null,
    lng: supplier.lng ?? null,
  };
}

function orderView(shop: Shop, order: Order) {
  const client = shop.clients.find((item) => item.id === order.clientId);
  return {
    id: order.id,
    number: order.number,
    client: client?.name ?? 'Cliente',
    createdAt: order.createdAt,
    dueDate: order.dueDate,
    status: order.status,
    paid: Boolean(order.paidAt),
    total: order.total,
    missing: missing(order),
    pending: !order.paidAt && order.status !== 'cancelled',
    lines: order.lines.map((line) => ({
      name: line.name,
      attributes: line.attributes ?? [],
      quantity: line.quantity,
      delivered: line.delivered ?? 0,
      reserved: line.reserved,
      price: line.price,
    })),
  };
}

function periodRange(period: string | undefined) {
  const now = new Date();
  const to = today(now);
  if (!period || period === 'today') return { from: to, to };
  if (period === 'week') {
    const start = new Date(now);
    start.setDate(start.getDate() - 6);
    return { from: today(start), to };
  }
  if (period === 'month') return { from: `${to.slice(0, 7)}-01`, to };
  if (period === 'year') return { from: `${to.slice(0, 4)}-01-01`, to };
  if (/^\d{4}-\d{2}$/.test(period)) return { from: `${period}-01`, to: `${period}-31` };
  return { from: to, to };
}

export function executeTool(
  shop: Shop,
  name: string,
  args: Record<string, unknown> = {},
): unknown {
  switch (name) {
    case 'shop_summary': {
      const pendingOrders = shop.orders.filter((order) => order.status === 'pending');
      const nonCancelled = shop.orders.filter((order) => order.status !== 'cancelled');
      const unpaid = nonCancelled.filter((order) => !order.paidAt);
      const directSales = nonCancelled.filter((order) => isDirectSale(order));
      const customerOrders = nonCancelled.filter((order) => !isDirectSale(order));
      const openSession = openCashSession(shop);
      const sessionSummary = openSession ? cashSessionSummary(shop, openSession) : null;
      const low = shop.variants.filter(
        (variant) =>
          available(shop, variant) <= (variant.minStock ?? 0) && variant.active !== false,
      );
      return {
        business: shop.settings.businessName,
        products: shop.variants.length,
        lowStock: low.length,
        clients: shop.clients.length,
        suppliers: shop.suppliers.filter((supplier) => supplier.active).length,
        stores: shop.stores.filter((store) => store.active).length,
        pendingOrders: pendingOrders.length,
        missingUnits: shop.orders.reduce((sum, order) => sum + missing(order), 0),
        pendingPayments: unpaid.length,
        pendingAmount: unpaid.reduce((sum, order) => sum + order.total, 0),
        // Mismos números que las tarjetas de Inicio.
        cashSession: openSession && sessionSummary
          ? {
              open: true,
              total: sessionSummary.total,
              count: sessionSummary.count,
              openedAt: openSession.openedAt,
            }
          : { open: false, total: 0, count: 0 },
        directSales: {
          count: directSales.length,
          total: directSales.reduce((sum, order) => sum + order.total, 0),
        },
        customerOrders: {
          count: customerOrders.length,
          total: customerOrders.reduce((sum, order) => sum + order.total, 0),
        },
        paidOrders: {
          count: nonCancelled.filter((order) => order.paidAt).length,
          total: nonCancelled
            .filter((order) => order.paidAt)
            .reduce((sum, order) => sum + order.total, 0),
        },
      };
    }

    case 'search_products': {
      const query = stringArg(args, 'query')?.toLocaleLowerCase();
      const lowStock = args.lowStock === true;
      const limit = numberArg(args, 'limit', 20, 50);
      return shop.variants
        .filter((variant) => variant.active !== false)
        .filter((variant) =>
          query
            ? `${variant.name} ${variant.sku ?? ''} ${attributesOf(variant)
                .map((attribute) => attribute.value)
                .join(' ')}`
                .toLocaleLowerCase()
                .includes(query)
            : true,
        )
        .filter((variant) =>
          lowStock
            ? available(shop, variant) <= (variant.minStock ?? 0)
            : true,
        )
        .slice(0, limit)
        .map((variant) => variantView(shop, variant));
    }

    case 'low_stock':
      return shop.variants
        .filter(
          (variant) =>
            variant.active !== false &&
            available(shop, variant) <= (variant.minStock ?? 0),
        )
        .slice(0, 50)
        .map((variant) => variantView(shop, variant));

    case 'list_orders': {
      const status = stringArg(args, 'status');
      const limit = numberArg(args, 'limit', 10, 30);
      return shop.orders
        .filter((order) => (status ? order.status === status : true))
        .sort((a, b) => b.number - a.number)
        .slice(0, limit)
        .map((order) => orderView(shop, order));
    }

    case 'get_order': {
      const orderId = stringArg(args, 'orderId');
      const number = typeof args.number === 'number' ? args.number : undefined;
      const order = shop.orders.find(
        (item) => item.id === orderId || (number !== undefined && item.number === number),
      );
      if (!order) return { error: 'Pedido no encontrado.' };
      const view = orderView(shop, order);
      return {
        ...view,
        deliveries: order.deliveries ?? [],
        refunds: order.refunds ?? [],
        paymentMethod: order.paymentMethod ?? null,
        notes: order.notes,
      };
    }

    case 'list_clients': {
      const query = stringArg(args, 'query')?.toLocaleLowerCase();
      const limit = numberArg(args, 'limit', 20, 50);
      return shop.clients
        .filter((client) =>
          query
            ? `${client.name} ${client.phone}`
                .toLocaleLowerCase()
                .includes(query)
            : true,
        )
        .slice(0, limit)
        .map((client) => {
          const orders = shop.orders.filter(
            (order) => order.clientId === client.id && order.status !== 'cancelled',
          );
          return {
            ...clientView(client),
            orders: orders.length,
            pendingAmount: orders
              .filter((order) => !order.paidAt)
              .reduce((sum, order) => sum + order.total, 0),
          };
        });
    }

    case 'list_suppliers': {
      const query = stringArg(args, 'query')?.toLocaleLowerCase();
      const limit = numberArg(args, 'limit', 20, 50);
      return shop.suppliers
        .filter((supplier) => supplier.active)
        .filter((supplier) =>
          query ? supplier.name.toLocaleLowerCase().includes(query) : true,
        )
        .slice(0, limit)
        .map(supplierView);
    }

    case 'list_stores':
      return shop.stores
        .filter((store) => store.active)
        .map((store) => ({
          id: store.id,
          name: store.name,
          address: [store.address, store.commune, store.city].filter(Boolean).join(', '),
          phone: store.phone,
          email: store.email,
          hours: store.hours,
          default: store.isDefault,
          lat: store.lat ?? null,
          lng: store.lng ?? null,
        }));

    case 'sales_report': {
      const period = stringArg(args, 'period') ?? 'month';
      const { from, to } = periodRange(period);
      // Misma lógica que Inicio y Ventas por día: una caja es un día comercial
      // y una caja que cruza medianoche cuenta en el día en que se abrió.
      const days = salesInRange(shop, from, to);
      const summary = summarizeSalesDays(days);
      const orders = days.flatMap((day) => day.orders);
      const directSales = orders
        .filter((order) => isDirectSale(order))
        .reduce((sum, order) => sum + order.total, 0);
      const customerOrders = orders
        .filter((order) => !isDirectSale(order))
        .reduce((sum, order) => sum + order.total, 0);
      return {
        period,
        from,
        to,
        // Ventas netas del período (descontadas las devoluciones).
        orders: summary.count,
        directSales,
        customerOrders,
        gross: summary.total + summary.refunds,
        refunds: summary.refunds,
        net: summary.total,
        byMethod: summary.byMethod,
        cashSessions: days.length,
      };
    }

    case 'pending_payments':
      return shop.orders
        .filter((order) => order.status !== 'cancelled' && !order.paidAt)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
        .slice(0, 30)
        .map((order) => {
          const client = shop.clients.find((item) => item.id === order.clientId);
          return {
            number: order.number,
            client: client?.name ?? 'Cliente',
            amount: order.total,
            dueDate: order.dueDate,
            overdue: order.dueDate < today(),
          };
        });

    default:
      return { error: `Herramienta desconocida: ${name}` };
  }
}
