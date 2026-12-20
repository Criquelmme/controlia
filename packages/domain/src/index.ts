export type Attribute = { name: string; value: string };
export type PriceMode = 'markup' | 'margin';
export type Rounding = 'none' | '100' | '500' | '990';

export type Client = {
  id: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  taxId?: string;
  notes: string;
  createdAt?: string;
};

export type Category = {
  id: string;
  name: string;
  attributes: string[];
  active: boolean;
  createdAt: string;
};

export type Supplier = {
  id: string;
  name: string;
  contactName: string;
  phone: string;
  email: string;
  address: string;
  taxId: string;
  website: string;
  paymentTerms: string;
  leadTimeDays?: number;
  notes: string;
  active: boolean;
  createdAt: string;
  lat?: number;
  lng?: number;
  accuracy?: number;
  geoUpdatedAt?: string;
};

/** Idea de compra: qué comprar y, opcionalmente, a qué proveedor asignarla. */
export type PurchaseIdea = {
  id: string;
  title: string;
  notes: string;
  quantity?: number;
  estimatedCost?: number;
  supplierId?: string;
  createdAt: string;
  updatedAt?: string;
  matchedAt?: string;
};

/**
 * Producto incluido en una compra. El nombre y el precio unitario son una
 * fotografía del momento de la compra: no se recalculan aunque después cambie
 * el costo o el nombre del producto en el inventario.
 */
export type PurchaseItem = {
  variantId: string;
  name: string;
  quantity: number;
  unitPrice: number;
};

/** Compra realizada a un proveedor: qué se compró y sus montos. */
export type Purchase = {
  id: string;
  supplierId?: string;
  description: string;
  /** Fecha de la compra (YYYY-MM-DD). */
  date: string;
  total: number;
  paidAmount: number;
  notes: string;
  /** Productos del inventario con su precio unitario registrado en la compra. */
  items: PurchaseItem[];
  createdAt: string;
  updatedAt?: string;
};

export type Store = {
  id: string;
  name: string;
  address: string;
  commune: string;
  city: string;
  lat?: number;
  lng?: number;
  phone: string;
  email: string;
  hours: string;
  notes: string;
  isDefault: boolean;
  active: boolean;
  createdAt: string;
};

export type CurrencyCode =
  | 'CLP'
  | 'ARS'
  | 'BOB'
  | 'BRL'
  | 'COP'
  | 'CRC'
  | 'MXN'
  | 'PEN'
  | 'PYG'
  | 'USD'
  | 'UYU'
  | 'VES';

export const CURRENCIES: { code: CurrencyCode; label: string }[] = [
  { code: 'CLP', label: 'Peso chileno (CLP)' },
  { code: 'ARS', label: 'Peso argentino (ARS)' },
  { code: 'BOB', label: 'Boliviano (BOB)' },
  { code: 'BRL', label: 'Real brasileño (BRL)' },
  { code: 'COP', label: 'Peso colombiano (COP)' },
  { code: 'CRC', label: 'Colón costarricense (CRC)' },
  { code: 'MXN', label: 'Peso mexicano (MXN)' },
  { code: 'PEN', label: 'Sol peruano (PEN)' },
  { code: 'PYG', label: 'Guaraní (PYG)' },
  { code: 'USD', label: 'Dólar estadounidense (USD)' },
  { code: 'UYU', label: 'Peso uruguayo (UYU)' },
  { code: 'VES', label: 'Bolívar (VES)' },
];

export function isCurrencyCode(value: unknown): value is CurrencyCode {
  return typeof value === 'string' && CURRENCIES.some((item) => item.code === value);
}

export type Settings = {
  businessName: string;
  taxId: string;
  phone: string;
  email: string;
  address: string;
  currency: CurrencyCode;
  timezone: 'America/Santiago';
};

export type Variant = {
  id: string;
  name: string;
  categoryId?: string;
  supplierId?: string;
  attributes?: Attribute[];
  size?: string;
  color?: string;
  sku?: string;
  barcode?: string;
  unit?: 'unit' | 'kg' | 'l' | 'm';
  price: number;
  purchasePrice?: number;
  profitPercent?: number;
  priceMode?: PriceMode;
  stock: number;
  minStock?: number;
  active?: boolean;
};

export type Line = {
  variantId: string;
  name: string;
  size?: string;
  color?: string;
  attributes?: Attribute[];
  sku?: string;
  unit?: string;
  price: number;
  quantity: number;
  reserved: number;
  delivered?: number;
};

export type Delivery = {
  id: string;
  at: string;
  lines: { variantId: string; quantity: number }[];
};

export type Refund = {
  id: string;
  at: string;
  lines: { variantId: string; quantity: number; restock: boolean }[];
  amount: number;
  method: 'cash' | 'transfer';
  reference: string;
  reason: string;
  cashSessionId?: string;
};

export type Order = {
  id: string;
  number: number;
  clientId: string;
  lines: Line[];
  total: number;
  notes: string;
  createdAt: string;
  status: 'pending' | 'delivered' | 'cancelled';
  deliveredAt?: string;
  deliveries?: Delivery[];
  cancelledAt?: string;
  paymentMode: 'now' | 'later';
  method: 'cash' | 'transfer' | 'debit';
  dueDate: string;
  paidAt?: string;
  paymentMethod?: 'cash' | 'transfer' | 'debit';
  paymentReference?: string;
  dueHistory: { from: string; to: string; at: string }[];
  refunds?: Refund[];
  sellerId?: string;
  sellerName?: string;
  cashReceived?: number;
  change?: number;
  /** Caja/turno en el que se cobró la venta o el pedido. */
  cashSessionId?: string;
};

export type Supply = {
  id: string;
  orderId: string;
  variantId: string;
  supplierId?: string;
  unitCost?: number;
  quantity: number;
  received: number;
  eta: string;
  createdAt: string;
  cancelled?: boolean;
};

export type Movement = {
  id: string;
  variantId: string;
  delta: number;
  reason: string;
  at: string;
  orderId?: string;
};

export type CashMovementType = 'in' | 'out';
export type CashCategory =
  | 'initial'
  | 'other_in'
  | 'purchase'
  | 'expense'
  | 'withdrawal'
  | 'other_out';

export const CASH_CATEGORIES: {
  id: CashCategory;
  label: string;
  type: CashMovementType;
}[] = [
  { id: 'initial', label: 'Aporte al negocio', type: 'in' },
  { id: 'other_in', label: 'Otro ingreso', type: 'in' },
  { id: 'purchase', label: 'Compra de insumos', type: 'out' },
  { id: 'expense', label: 'Gasto del negocio', type: 'out' },
  { id: 'withdrawal', label: 'Retiro', type: 'out' },
  { id: 'other_out', label: 'Otro egreso', type: 'out' },
];

/** Movimiento manual de caja del negocio (independiente de las ventas). */
export type CashMovement = {
  id: string;
  at: string;
  type: CashMovementType;
  category: CashCategory;
  amount: number;
  note: string;
  voidedAt?: string;
  createdBy?: string;
  cashSessionId?: string;
};

/**
 * Caja/turno de ventas. Define el "día" comercial: puede abrir un día y cerrar
 * después de medianoche. Solo puede existir una caja abierta a la vez.
 */
export type CashSession = {
  id: string;
  openedAt: string;
  openingAmount: number;
  openedBy?: string;
  openingNote?: string;
  closedAt?: string;
  closedBy?: string;
  countedAmount?: number;
  expectedCash?: number;
  difference?: number;
  closeNote?: string;
};

export type PriceChange = {
  id: string;
  at: string;
  mode: PriceMode;
  rounding: Rounding;
  items: {
    variantId: string;
    fromPrice: number;
    toPrice: number;
    fromPercent?: number;
    toPercent?: number;
  }[];
};

export type ChannelType = 'whatsapp' | 'instagram' | 'messenger' | 'facebook' | 'email';

/** Canal de comunicación conectado al negocio (WhatsApp, RRSS o correo). */
export type Channel = {
  id: string;
  type: ChannelType;
  /** Número, @usuario, nombre de página o correo del canal. */
  handle: string;
  displayName?: string;
  createdAt: string;
};

export const CHANNEL_TYPES: { id: ChannelType; label: string }[] = [
  { id: 'whatsapp', label: 'WhatsApp' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'messenger', label: 'Messenger' },
  { id: 'facebook', label: 'Facebook' },
  { id: 'email', label: 'Correo' },
];

export type PostAiConfidence = 'high' | 'medium' | 'low';

/** Recomendaciones guardadas del último análisis de IA de una publicación. */
export type PostAiSuggestion = {
  at: string;
  summary?: string;
  textSuggestion?: string;
  improvements?: string[];
  hashtags?: string[];
  imageFeedback?: string;
  recommendedDate?: string;
  orderAdvice?: string;
  warnings?: string[];
  confidence: PostAiConfidence;
};

/**
 * Publicación planificada para redes sociales. La imagen se persiste dentro de
 * la publicación como data URL base64 (JPEG, PNG o WebP).
 */
export type SocialPost = {
  id: string;
  text: string;
  image?: string;
  /** Fecha de publicación (YYYY-MM-DD). */
  date: string;
  /** Posición manual dentro de las publicaciones de la misma fecha. */
  position: number;
  ai?: PostAiSuggestion;
  createdAt: string;
  updatedAt?: string;
};

export type Shop = {
  schemaVersion: number;
  settings: Settings;
  categories: Category[];
  suppliers: Supplier[];
  purchaseIdeas: PurchaseIdea[];
  purchases: Purchase[];
  channels: Channel[];
  posts: SocialPost[];
  stores: Store[];
  clients: Client[];
  variants: Variant[];
  orders: Order[];
  supplies: Supply[];
  movements: Movement[];
  cashMovements: CashMovement[];
  cashSessions: CashSession[];
  priceChanges: PriceChange[];
  operations: string[];
};

/**
 * Publicaciones ordenadas por fecha de publicación y, si comparten fecha, por
 * su posición manual (desempate estable por creación e id).
 */
export function orderedPosts(source: Pick<Shop, 'posts'>): SocialPost[] {
  return [...(source.posts ?? [])].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      (a.position ?? 0) - (b.position ?? 0) ||
      a.createdAt.localeCompare(b.createdAt) ||
      a.id.localeCompare(b.id),
  );
}

export type Command = { id: string; kind: string; payload: Record<string, unknown> };

/** Cliente anónimo que usa el modo "Vender" para las ventas de feria. */
export const FERIA_CLIENT_ID = 'cliente-feria';
export const FERIA_CLIENT_NAME = 'Cliente de feria';

export class BusinessError extends Error {}

const fail = (message: string): never => {
  throw new BusinessError(message);
};

function str(value: unknown, label: string, required = true, max = 500): string {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) {
    return fail(`${label}: revisa el valor ingresado.`);
  }
  return value.trim();
}

function optionalStr(value: unknown, label: string, max = 500): string | undefined {
  if (value === undefined || value === null) return undefined;
  return str(value, label, false, max);
}

function num(value: unknown, label: string, min = 0, max = 1000000000): number {
  if (
    typeof value !== 'number' ||
    !Number.isSafeInteger(value) ||
    value < min ||
    value > max
  ) {
    return fail(`${label}: ingresa un número entero entre ${min} y ${max}.`);
  }
  return value;
}

function optionalNum(
  value: unknown,
  label: string,
  min = 0,
  max = 1000000000,
): number | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  return num(value, label, min, max);
}

function percent(value: unknown, label: string, min = 0, max = 1000): number {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value < min ||
    value > max ||
    Math.abs(value * 10 - Math.round(value * 10)) > 1e-8
  ) {
    return fail(
      `${label}: ingresa un porcentaje entre ${min} y ${max}, con hasta un decimal.`,
    );
  }
  return value;
}

function bool(value: unknown, label: string, fallback: boolean): boolean {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== 'boolean') return fail(`${label}: valor inválido.`);
  return value;
}

function coord(
  value: unknown,
  label: string,
  min: number,
  max: number,
): number | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    return fail(`${label}: ingresa un valor entre ${min} y ${max}.`);
  }
  return value;
}

function date(value: unknown, required = true): string {
  const s = str(value ?? '', 'Fecha', required, 10);
  if (!s && !required) return '';
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(s) ||
    !Number.isFinite(Date.parse(s)) ||
    new Date(s).toISOString().slice(0, 10) !== s
  ) {
    return fail('La fecha no es válida.');
  }
  return s;
}

function id(value: unknown, label: string): string {
  return str(value, label, true, 100);
}

function optionalId(value: unknown, label: string): string | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  return str(value, label, true, 100);
}

function attributes(value: unknown): Attribute[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > 8) {
    return fail('Atributos: agrega hasta 8 pares de nombre y valor.');
  }
  const seen = new Set<string>();
  return value.map((raw) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return fail('Atributo inválido.');
    }
    const item = raw as Record<string, unknown>;
    const name = str(item.name, 'Atributo', true, 40);
    const attrValue = str(item.value, 'Valor del atributo', true, 80);
    const key = name.toLocaleLowerCase();
    if (seen.has(key)) return fail('No repitas el nombre de un atributo.');
    seen.add(key);
    return { name, value: attrValue };
  });
}

function priceMode(value: unknown, fallback: PriceMode = 'markup'): PriceMode {
  if (value === undefined || value === null) return fallback;
  if (value !== 'markup' && value !== 'margin') {
    return fail('Modo de precio: usa markup o margin.');
  }
  return value;
}

function rounding(value: unknown): Rounding {
  if (value === undefined || value === null) return 'none';
  if (!['none', '100', '500', '990'].includes(String(value))) {
    return fail('Redondeo: usa none, 100, 500 o 990.');
  }
  return value as Rounding;
}

function unit(value: unknown): Variant['unit'] {
  if (value === undefined || value === null || value === '') return undefined;
  if (!['unit', 'kg', 'l', 'm'].includes(String(value))) {
    return fail('Unidad: usa unit, kg, l o m.');
  }
  return value as Variant['unit'];
}

const POST_IMAGE_MAX_CHARS = 4_000_000;
const AI_CONFIDENCE: PostAiConfidence[] = ['high', 'medium', 'low'];

/** Imagen de publicación como data URL base64. */
function postImage(value: unknown): string | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string') return fail('Imagen: valor inválido.');
  if (value.length > POST_IMAGE_MAX_CHARS) {
    return fail('Imagen: es demasiado grande (máximo ~3 MB en base64).');
  }
  if (!/^data:image\/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)) {
    return fail('Imagen: usa un data URL base64 JPEG, PNG o WebP.');
  }
  return value;
}

/** Recomendaciones de IA que se guardan junto a la publicación. */
function postSuggestion(value: unknown, at: string): PostAiSuggestion | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'object' || Array.isArray(value)) {
    return fail('Sugerencia de IA inválida.');
  }
  const raw = value as Record<string, unknown>;
  const summary = optionalStr(raw.summary, 'Resumen de IA', 500);
  const textSuggestion = optionalStr(raw.textSuggestion, 'Texto sugerido', 2500);
  const imageFeedback = optionalStr(raw.imageFeedback, 'Comentario de imagen', 1000);
  const orderAdvice = optionalStr(raw.orderAdvice, 'Recomendación de orden', 500);
  const recommendedDate = date(raw.recommendedDate, false);
  const confidence =
    typeof raw.confidence === 'string' &&
    (AI_CONFIDENCE as string[]).includes(raw.confidence)
      ? (raw.confidence as PostAiConfidence)
      : 'medium';
  const hashtags = Array.isArray(raw.hashtags)
    ? raw.hashtags
        .filter((item): item is string => typeof item === 'string')
        .map((item) => item.trim().slice(0, 60))
        .filter(Boolean)
        .slice(0, 15)
    : [];
  const improvements = Array.isArray(raw.improvements)
    ? raw.improvements
        .filter((item): item is string => typeof item === 'string')
        .map((item) => item.trim().slice(0, 400))
        .filter(Boolean)
        .slice(0, 6)
    : [];
  const warnings = Array.isArray(raw.warnings)
    ? raw.warnings
        .filter((item): item is string => typeof item === 'string')
        .map((item) => item.trim().slice(0, 300))
        .filter(Boolean)
        .slice(0, 5)
    : [];
  return {
    at: optionalStr(raw.at, 'Fecha del análisis', 40) ?? at,
    ...(summary ? { summary } : {}),
    ...(textSuggestion ? { textSuggestion } : {}),
    ...(improvements.length ? { improvements } : {}),
    ...(hashtags.length ? { hashtags } : {}),
    ...(imageFeedback ? { imageFeedback } : {}),
    ...(recommendedDate ? { recommendedDate } : {}),
    ...(orderAdvice ? { orderAdvice } : {}),
    ...(warnings.length ? { warnings } : {}),
    confidence,
  };
}

function nextPostPosition(shop: Shop, dateValue: string, excludeId?: string): number {
  const max = shop.posts
    .filter((post) => post.date === dateValue && post.id !== excludeId)
    .reduce((top, post) => Math.max(top, post.position ?? 0), 0);
  return max + 1;
}

export function today(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Santiago',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export const emptyShop = (): Shop => ({
  schemaVersion: 2,
  settings: {
    businessName: 'Mi tienda',
    taxId: '',
    phone: '',
    email: '',
    address: '',
    currency: 'CLP',
    timezone: 'America/Santiago',
  },
  categories: [],
  suppliers: [],
  purchaseIdeas: [],
  purchases: [],
  channels: [],
  posts: [],
  stores: [],
  clients: [],
  variants: [],
  orders: [],
  supplies: [],
  movements: [],
  cashMovements: [],
  cashSessions: [],
  priceChanges: [],
  operations: [],
});

function legacyAttributes(value: { size?: string; color?: string }): Attribute[] {
  const result: Attribute[] = [];
  if (value.size?.trim()) result.push({ name: 'Talla', value: value.size.trim() });
  if (value.color?.trim()) result.push({ name: 'Color', value: value.color.trim() });
  return result;
}

export function attributesOf(variant: Variant): Attribute[] {
  return variant.attributes?.length ? variant.attributes : legacyAttributes(variant);
}

export function lineAttributes(line: Line): Attribute[] {
  return line.attributes?.length ? line.attributes : legacyAttributes(line);
}

export function variantLabel(variant: Variant): string {
  const attrs = attributesOf(variant);
  return attrs.length
    ? `${variant.name} · ${attrs.map((attribute) => attribute.value).join(' / ')}`
    : variant.name;
}

export function normalizeShop(input: Shop | null | undefined): Shop {
  const base = emptyShop();
  const source = (input ?? {}) as Partial<Shop>;
  const normalized: Shop = {
    ...base,
    ...source,
    schemaVersion: 2,
    settings: { ...base.settings, ...(source.settings ?? {}) },
    categories: Array.isArray(source.categories) ? source.categories : [],
    suppliers: Array.isArray(source.suppliers) ? source.suppliers : [],
    purchaseIdeas: (Array.isArray(source.purchaseIdeas) ? source.purchaseIdeas : []).filter(
      (idea) => idea && typeof idea === 'object',
    ),
    purchases: (Array.isArray(source.purchases) ? source.purchases : [])
      .filter((purchase) => purchase && typeof purchase === 'object')
      .map((purchase) => ({
        ...purchase,
        notes: purchase.notes ?? '',
        paidAmount: purchase.paidAmount ?? purchase.total ?? 0,
        items: Array.isArray(purchase.items)
          ? purchase.items.filter(
              (item) => item && typeof item === 'object',
            )
          : [],
      })),
    channels: (Array.isArray(source.channels) ? source.channels : []).filter(
      (channel) => channel && typeof channel === 'object',
    ),
    posts: (Array.isArray(source.posts) ? source.posts : []).filter(
      (post) => post && typeof post === 'object',
    ),
    stores: Array.isArray(source.stores) ? source.stores : [],
    clients: Array.isArray(source.clients) ? source.clients : [],
    variants: (Array.isArray(source.variants) ? source.variants : []).map((variant) => ({
      ...variant,
      attributes: attributesOf(variant),
      priceMode: variant.priceMode ?? 'markup',
      active: variant.active ?? true,
    })),
    orders: (Array.isArray(source.orders) ? source.orders : []).map((order) => ({
      ...order,
      lines: (order.lines ?? []).map((line) => ({
        ...line,
        attributes: lineAttributes(line),
      })),
    })),
    supplies: Array.isArray(source.supplies) ? source.supplies : [],
    movements: Array.isArray(source.movements) ? source.movements : [],
    cashMovements: (Array.isArray(source.cashMovements) ? source.cashMovements : []).filter(
      (movement) => movement && typeof movement === 'object',
    ),
    cashSessions: (Array.isArray(source.cashSessions) ? source.cashSessions : [])
      .filter((session) => session && typeof session === 'object')
      .map((session) => ({ ...session })),
    priceChanges: Array.isArray(source.priceChanges) ? source.priceChanges : [],
    operations: Array.isArray(source.operations) ? source.operations : [],
  };
  return refreshClosedSessions(normalized);
}

/**
 * Recalcula el efectivo esperado y la diferencia de las cajas cerradas a
 * partir del documento actual: si después del cierre se anuló un movimiento o
 * se canceló una venta, el snapshot guardado al cerrar ya no debe contarlos.
 */
function refreshClosedSessions(shop: Shop): Shop {
  for (const session of shop.cashSessions) {
    if (!session.closedAt) continue;
    const expectedCash = cashSessionSummary(shop, session).expectedCash;
    session.expectedCash = expectedCash;
    if (session.countedAmount !== undefined) {
      session.difference = session.countedAmount - expectedCash;
    }
  }
  return shop;
}

export function cashCategoryLabel(category: CashCategory): string {
  return CASH_CATEGORIES.find((item) => item.id === category)?.label ?? 'Movimiento';
}

export type CashSummary = {
  income: number;
  expense: number;
  balance: number;
  movements: CashMovement[];
};

/** Saldo y movimientos de caja del negocio. Las ventas no afectan este saldo. */
export function cashSummary(shop: Shop): CashSummary {
  const list = Array.isArray(shop.cashMovements) ? shop.cashMovements : [];
  let income = 0;
  let expense = 0;
  for (const movement of list) {
    if (movement.voidedAt) continue;
    if (movement.type === 'in') income += movement.amount;
    else expense += movement.amount;
  }
  return {
    income,
    expense,
    balance: income - expense,
    movements: [...list].sort(
      (a, b) => b.at.localeCompare(a.at) || b.id.localeCompare(a.id),
    ),
  };
}

export type DaySales = {
  total: number;
  count: number;
  byMethod: Record<string, number>;
  orders: Order[];
  /** Total de devoluciones registradas en ese día. */
  refunds: number;
};

function applyRefunds(
  byMethod: Record<string, number>,
  refunds: { amount: number; method: 'cash' | 'transfer' }[],
): number {
  let total = 0;
  for (const refund of refunds) {
    total += refund.amount;
    const method = refund.method === 'transfer' ? 'transfer' : 'cash';
    byMethod[method] = (byMethod[method] ?? 0) - refund.amount;
  }
  return total;
}

/**
 * Ventas de un día: pedidos pagados en esa fecha (YYYY-MM-DD en hora de Chile)
 * y no cancelados. Lo usan Inicio ("Vendido hoy") y Caja del negocio para mostrar el
 * mismo número.
 *
 * La fecha se calcula con `today(new Date(paidAt))` y NO con
 * `paidAt.startsWith(day)`: el timestamp está en UTC, así que una venta hecha
 * después de las 21:00 (hora de Chile) ya tiene fecha UTC del día siguiente.
 */
export function salesOnDay(shop: Shop, day = today()): DaySales {
  const orders = shop.orders.filter(
    (order) =>
      order.status !== 'cancelled' &&
      Boolean(order.paidAt) &&
      today(new Date(order.paidAt!)) === day,
  );
  const byMethod: Record<string, number> = {};
  for (const order of orders) {
    const method = order.paymentMethod ?? 'cash';
    byMethod[method] = (byMethod[method] ?? 0) + order.total;
  }
  const refundsToday: { amount: number; method: 'cash' | 'transfer' }[] = [];
  for (const order of shop.orders) {
    if (order.status === 'cancelled') continue;
    for (const refund of order.refunds ?? []) {
      if (today(new Date(refund.at)) === day) {
        refundsToday.push({ amount: refund.amount, method: refund.method });
      }
    }
  }
  const refunds = applyRefunds(byMethod, refundsToday);
  const gross = orders.reduce((sum, order) => sum + order.total, 0);
  return {
    total: gross - refunds,
    count: orders.length,
    byMethod,
    orders,
    refunds,
  };
}

/**
 * Venta directa registrada desde "Vender": usa el cliente anónimo de feria y
 * no es un pedido con cliente real.
 */
export function isDirectSale(order: Order): boolean {
  return order.clientId === FERIA_CLIENT_ID;
}

/** Caja actualmente abierta, si existe. */
export function openCashSession(shop: Shop): CashSession | undefined {
  const sessions = Array.isArray(shop.cashSessions) ? shop.cashSessions : [];
  return sessions.find((session) => !session.closedAt);
}

export type CashSessionSummary = {
  session: CashSession;
  total: number;
  count: number;
  byMethod: Record<string, number>;
  orders: Order[];
  cashSales: number;
  refunds: number;
  cashRefunds: number;
  cashIn: number;
  cashOut: number;
  expectedCash: number;
  /** Diferencia contra el efectivo contado, recalculada con el documento actual. */
  difference?: number;
};

/**
 * Resumen de una caja/turno: ventas cobradas en ella (directas y pedidos
 * pagados durante el turno), movimientos manuales del turno, reembolsos en
 * efectivo y efectivo esperado en caja.
 */
export function cashSessionSummary(shop: Shop, session: CashSession): CashSessionSummary {
  const orders = shop.orders.filter(
    (order) =>
      order.cashSessionId === session.id &&
      order.status !== 'cancelled' &&
      Boolean(order.paidAt),
  );
  const byMethod: Record<string, number> = {};
  for (const order of orders) {
    const method = order.paymentMethod ?? 'cash';
    byMethod[method] = (byMethod[method] ?? 0) + order.total;
  }
  const grossTotal = orders.reduce((sum, order) => sum + order.total, 0);
  const cashSales = byMethod.cash ?? 0;

  let cashIn = 0;
  let cashOut = 0;
  for (const movement of shop.cashMovements ?? []) {
    if (movement.cashSessionId !== session.id || movement.voidedAt) continue;
    if (movement.type === 'in') cashIn += movement.amount;
    else cashOut += movement.amount;
  }

  let cashRefunds = 0;
  const sessionRefunds: { amount: number; method: 'cash' | 'transfer' }[] = [];
  for (const order of shop.orders) {
    if (order.status === 'cancelled') continue;
    for (const refund of order.refunds ?? []) {
      if (refund.cashSessionId !== session.id) continue;
      sessionRefunds.push({ amount: refund.amount, method: refund.method });
      if (refund.method === 'cash') cashRefunds += refund.amount;
    }
  }
  const refunds = applyRefunds(byMethod, sessionRefunds);
  const total = grossTotal - refunds;

  const expectedCash =
    (session.openingAmount ?? 0) + cashSales + cashIn - cashOut - cashRefunds;
  const difference =
    session.countedAmount !== undefined ? session.countedAmount - expectedCash : undefined;

  return {
    session,
    total,
    count: orders.length,
    byMethod,
    orders,
    cashSales,
    refunds,
    cashRefunds,
    cashIn,
    cashOut,
    expectedCash,
    ...(difference !== undefined ? { difference } : {}),
  };
}

export type SalesLedgerEntry = {
  key: string;
  type: 'sale' | 'refund';
  at: string;
  order: Order;
  refund?: Refund;
};

function sortLedger(entries: SalesLedgerEntry[]): SalesLedgerEntry[] {
  return entries.sort(
    (a, b) => b.at.localeCompare(a.at) || b.key.localeCompare(a.key),
  );
}

/** Bitácora de ventas y devoluciones de una caja/turno (más reciente primero). */
export function salesLedgerForSession(shop: Shop, sessionId: string): SalesLedgerEntry[] {
  const entries: SalesLedgerEntry[] = [];
  for (const order of shop.orders) {
    if (order.status === 'cancelled') continue;
    if (order.cashSessionId === sessionId && order.paidAt) {
      entries.push({
        key: `sale:${order.id}`,
        type: 'sale',
        at: order.paidAt,
        order,
      });
    }
    for (const refund of order.refunds ?? []) {
      if (refund.cashSessionId === sessionId) {
        entries.push({
          key: `refund:${order.id}:${refund.id}`,
          type: 'refund',
          at: refund.at,
          order,
          refund,
        });
      }
    }
  }
  return sortLedger(entries);
}

/** Bitácora de ventas y devoluciones de un día del historial (caja o legado). */
export function salesDayLedger(shop: Shop, day: SalesDay): SalesLedgerEntry[] {
  if (day.kind === 'session' && day.session) {
    return salesLedgerForSession(shop, day.session.id);
  }
  const sessionIds = new Set((shop.cashSessions ?? []).map((session) => session.id));
  const entries: SalesLedgerEntry[] = [];
  for (const order of day.orders) {
    entries.push({
      key: `sale:${order.id}`,
      type: 'sale',
      at: order.paidAt ?? order.createdAt,
      order,
    });
    for (const refund of order.refunds ?? []) {
      if (refund.cashSessionId && sessionIds.has(refund.cashSessionId)) continue;
      entries.push({
        key: `refund:${order.id}:${refund.id}`,
        type: 'refund',
        at: refund.at,
        order,
        refund,
      });
    }
  }
  return sortLedger(entries);
}

export type SalesDay = {
  /** `session:<id>` para cajas/turnos; `day:<YYYY-MM-DD>` para ventas antiguas. */
  key: string;
  kind: 'session' | 'day';
  isOpen: boolean;
  session?: CashSession;
  day?: string;
  /** Fecha comercial (YYYY-MM-DD en Chile): apertura de la caja o fecha de la venta sin caja. */
  businessDay: string;
  openedAt?: string;
  closedAt?: string;
  total: number;
  count: number;
  byMethod: Record<string, number>;
  orders: Order[];
  /** Devoluciones descontadas en esta entrada. */
  refunds: number;
  /** Fecha/hora usada para ordenar el historial (más reciente primero). */
  sortAt: string;
};

function summarizeOrders(
  orders: Order[],
  refundsToApply: { amount: number; method: 'cash' | 'transfer' }[] = [],
) {
  const byMethod: Record<string, number> = {};
  for (const order of orders) {
    const method = order.paymentMethod ?? 'cash';
    byMethod[method] = (byMethod[method] ?? 0) + order.total;
  }
  const gross = orders.reduce((sum, order) => sum + order.total, 0);
  const refunds = applyRefunds(byMethod, refundsToApply);
  return {
    total: gross - refunds,
    byMethod,
    refunds,
  };
}

/**
 * Historial de ventas por día: una entrada por cada caja/turno (abierta o
 * cerrada) más las ventas antiguas sin caja agrupadas por fecha calendario de
 * Chile. Ordenado de más reciente a más antiguo.
 */
export function salesByDay(shop: Shop): SalesDay[] {
  const sessions = Array.isArray(shop.cashSessions) ? shop.cashSessions : [];
  const sessionIds = new Set(sessions.map((session) => session.id));
  const days: SalesDay[] = sessions.map((session) => {
    const summary = cashSessionSummary(shop, session);
    return {
      key: `session:${session.id}`,
      kind: 'session' as const,
      isOpen: !session.closedAt,
      session,
      businessDay: today(new Date(session.openedAt)),
      openedAt: session.openedAt,
      closedAt: session.closedAt,
      total: summary.total,
      count: summary.count,
      byMethod: summary.byMethod,
      orders: summary.orders,
      refunds: summary.refunds,
      sortAt: session.closedAt ?? session.openedAt,
    };
  });

  const legacyByDay = new Map<string, Order[]>();
  for (const order of shop.orders) {
    if (order.status === 'cancelled' || !order.paidAt) continue;
    if (order.cashSessionId && sessionIds.has(order.cashSessionId)) continue;
    const day = today(new Date(order.paidAt));
    const list = legacyByDay.get(day) ?? [];
    list.push(order);
    legacyByDay.set(day, list);
  }
  for (const [day, orders] of legacyByDay) {
    const orderIds = new Set(orders.map((order) => order.id));
    const legacyRefunds: { amount: number; method: 'cash' | 'transfer' }[] = [];
    for (const order of shop.orders) {
      if (!orderIds.has(order.id)) continue;
      for (const refund of order.refunds ?? []) {
        // Si la devolución tiene una caja asociada, ya se descontó en esa caja.
        if (refund.cashSessionId && sessionIds.has(refund.cashSessionId)) continue;
        legacyRefunds.push({ amount: refund.amount, method: refund.method });
      }
    }
    const totals = summarizeOrders(orders, legacyRefunds);
    days.push({
      key: `day:${day}`,
      kind: 'day',
      isOpen: false,
      day,
      businessDay: day,
      total: totals.total,
      count: orders.length,
      byMethod: totals.byMethod,
      orders,
      refunds: totals.refunds,
      sortAt: orders.reduce(
        (latest, order) => (order.paidAt! > latest ? order.paidAt! : latest),
        `${day}T00:00:00.000Z`,
      ),
    });
  }

  return days.sort((a, b) => {
    if (a.isOpen !== b.isOpen) return a.isOpen ? -1 : 1;
    return b.sortAt.localeCompare(a.sortAt) || b.key.localeCompare(a.key);
  });
}

/**
 * Filtra los días de venta por fecha comercial (inclusive). Una caja que cruza
 * medianoche pertenece al día en que se abrió, no se divide entre dos fechas.
 */
export function salesInRange(shop: Shop, from = '', to = ''): SalesDay[] {
  return salesByDay(shop).filter(
    (day) =>
      (!from || day.businessDay >= from) && (!to || day.businessDay <= to),
  );
}

export type SalesDaysSummary = {
  total: number;
  count: number;
  byMethod: Record<string, number>;
  refunds: number;
  days: number;
};

/** Suma totales de varios días de venta (para el resumen de un rango). */
export function summarizeSalesDays(days: SalesDay[]): SalesDaysSummary {
  const byMethod: Record<string, number> = {};
  let total = 0;
  let count = 0;
  let refunds = 0;
  for (const day of days) {
    total += day.total;
    count += day.count;
    refunds += day.refunds ?? 0;
    for (const [method, amount] of Object.entries(day.byMethod)) {
      byMethod[method] = (byMethod[method] ?? 0) + amount;
    }
  }
  return { total, count, byMethod, refunds, days: days.length };
}

export function roundPrice(value: number, mode: Rounding = 'none'): number {
  let result = value;
  if (mode === '100') result = Math.round(value / 100) * 100;
  if (mode === '500') result = Math.round(value / 500) * 500;
  if (mode === '990') result = Math.max(990, Math.round(value / 1000) * 1000 - 10);
  if (!Number.isSafeInteger(result) || result < 1 || result > 1000000000) {
    return fail('Precio de venta: el valor calculado no es válido.');
  }
  return result;
}

export function salePrice(
  cost: number,
  profit: number,
  mode: PriceMode = 'markup',
  roundingMode: Rounding = 'none',
): number {
  if (!Number.isFinite(cost) || cost <= 0) {
    return fail('Precio de compra: debe ser mayor que cero.');
  }
  if (!Number.isFinite(profit) || profit < 0 || profit > 1000) {
    return fail('Porcentaje de ganancia: ingresa un valor entre 0 y 1000.');
  }
  if (mode === 'margin' && profit >= 100) {
    return fail('Margen sobre venta: debe ser menor que 100%.');
  }
  const raw =
    mode === 'margin' ? cost / (1 - profit / 100) : cost * (1 + profit / 100);
  return roundPrice(Math.round(raw), roundingMode);
}

function signature(name: string, attrs: Attribute[]): string {
  return `${name.toLocaleLowerCase()}|${attrs
    .map((attribute) => `${attribute.name.toLocaleLowerCase()}=${attribute.value.toLocaleLowerCase()}`)
    .sort()
    .join('|')}`;
}

function findVariantBySignature(
  shop: Shop,
  name: string,
  attrs: Attribute[],
  excludeId?: string,
): Variant | undefined {
  const key = signature(name, attrs);
  return shop.variants.find(
    (variant) => variant.id !== excludeId && signature(variant.name, attributesOf(variant)) === key,
  );
}

const AUTO_SKU_PREFIX = 'SKU-';

/** Siguiente SKU libre con formato SKU-0001, SKU-0002, … */
export function nextSku(shop: Shop): string {
  const used = new Set(
    shop.variants
      .map((variant) => variant.sku?.trim().toUpperCase())
      .filter((value): value is string => Boolean(value)),
  );
  let max = 0;
  for (const sku of used) {
    const match = /^SKU-(\d{4,})$/.exec(sku);
    if (match) max = Math.max(max, Number(match[1]));
  }
  let next = max + 1;
  while (used.has(`${AUTO_SKU_PREFIX}${String(next).padStart(4, '0')}`)) next += 1;
  return `${AUTO_SKU_PREFIX}${String(next).padStart(4, '0')}`;
}

function checkSku(shop: Shop, sku: string | undefined, excludeId?: string) {
  if (!sku) return;
  const key = sku.toLocaleLowerCase();
  if (
    shop.variants.some(
      (variant) => variant.id !== excludeId && variant.sku?.toLocaleLowerCase() === key,
    )
  ) {
    return fail('Ese SKU ya está registrado en otro producto.');
  }
}

function checkBarcode(shop: Shop, barcode: string | undefined, excludeId?: string) {
  if (!barcode) return;
  const key = barcode.toLocaleLowerCase();
  if (
    shop.variants.some(
      (variant) => variant.id !== excludeId && variant.barcode?.toLocaleLowerCase() === key,
    )
  ) {
    return fail('Ese código de barras ya está registrado en otro producto.');
  }
}

function category(shop: Shop, categoryId: string | undefined): Category | undefined {
  if (!categoryId) return undefined;
  return shop.categories.find((item) => item.id === categoryId) ?? fail('La categoría no existe.');
}

function supplier(shop: Shop, supplierId: string | undefined): Supplier | undefined {
  if (!supplierId) return undefined;
  return shop.suppliers.find((item) => item.id === supplierId) ?? fail('El proveedor no existe.');
}

export function reserved(shop: Shop, variantId: string): number {
  return shop.orders
    .filter((order) => order.status === 'pending')
    .flatMap((order) => order.lines)
    .filter((line) => line.variantId === variantId)
    .reduce((sum, line) => sum + line.reserved, 0);
}

export function missing(order: Order): number {
  return order.status === 'pending'
    ? order.lines.reduce(
        (sum, line) => sum + line.quantity - (line.delivered ?? 0) - line.reserved,
        0,
      )
    : 0;
}

export function refunded(order: Order): number {
  return (order.refunds ?? []).reduce((sum, item) => sum + item.amount, 0);
}

export function returned(order: Order, variantId: string): number {
  return (order.refunds ?? [])
    .flatMap((item) => item.lines)
    .filter((line) => line.variantId === variantId)
    .reduce((sum, line) => sum + line.quantity, 0);
}

export function outstanding(shop: Shop, orderId: string, variantId: string): number {
  return shop.supplies
    .filter(
      (supply) =>
        supply.orderId === orderId && supply.variantId === variantId && !supply.cancelled,
    )
    .reduce((sum, supply) => sum + supply.quantity - supply.received, 0);
}

function allocate(shop: Shop) {
  for (const variant of shop.variants) {
    let available = Math.max(0, variant.stock - reserved(shop, variant.id));
    for (const order of shop.orders
      .filter((item) => item.status === 'pending')
      .sort((a, b) => a.number - b.number)) {
      if (available <= 0) break;
      for (const line of order.lines.filter((item) => item.variantId === variant.id)) {
        const pending = line.quantity - (line.delivered ?? 0) - line.reserved;
        if (pending <= 0) continue;
        const take = Math.min(available, pending);
        line.reserved += take;
        available -= take;
      }
    }
  }
}

function saveVariant(
  shop: Shop,
  payload: Record<string, unknown>,
  at: string,
  existing?: Variant,
) {
  const name = str(payload.name, 'Nombre', true, 100);
  let attrs: Attribute[];
  if (payload.attributes !== undefined) {
    attrs = attributes(payload.attributes);
  } else if (payload.size !== undefined || payload.color !== undefined) {
    attrs = legacyAttributes({
      size: typeof payload.size === 'string' ? payload.size : undefined,
      color: typeof payload.color === 'string' ? payload.color : undefined,
    });
  } else {
    attrs = existing ? attributesOf(existing) : [];
  }

  if (findVariantBySignature(shop, name, attrs, existing?.id)) {
    return fail('Ya existe este producto con los mismos atributos. Registra un ajuste de stock.');
  }

  const categoryId = payload.categoryId !== undefined
    ? optionalId(payload.categoryId, 'Categoría')
    : existing?.categoryId;
  category(shop, categoryId);

  const supplierId = payload.supplierId !== undefined
    ? optionalId(payload.supplierId, 'Proveedor')
    : existing?.supplierId;
  supplier(shop, supplierId);

  const requestedSku = payload.sku !== undefined
    ? optionalStr(payload.sku, 'SKU', 64)
    : existing?.sku;
  const sku = requestedSku ?? (existing ? undefined : nextSku(shop));
  checkSku(shop, sku, existing?.id);

  const barcode = payload.barcode !== undefined
    ? optionalStr(payload.barcode, 'Código de barras', 64)
    : existing?.barcode;
  checkBarcode(shop, barcode, existing?.id);

  const purchasePrice = payload.purchasePrice !== undefined
    ? num(payload.purchasePrice, 'Precio de compra', 1)
    : existing?.purchasePrice;
  const profit = payload.profitPercent !== undefined
    ? percent(payload.profitPercent, 'Porcentaje de ganancia')
    : existing?.profitPercent;
  const mode = priceMode(payload.priceMode, existing?.priceMode ?? 'markup');
  const roundingMode = rounding(payload.rounding);
  const directPrice = payload.priceSource === 'direct';
  const priceTouched =
    payload.priceSource !== undefined ||
    payload.price !== undefined ||
    payload.purchasePrice !== undefined ||
    payload.profitPercent !== undefined ||
    payload.priceMode !== undefined ||
    payload.rounding !== undefined;

  let price: number;
  if (!priceTouched && existing) {
    price = existing.price;
  } else if (directPrice) {
    price = num(payload.price, 'Precio de venta', 1);
  } else if (purchasePrice !== undefined && profit !== undefined) {
    price = salePrice(purchasePrice, profit, mode, roundingMode);
  } else if (payload.price !== undefined) {
    price = num(payload.price, 'Precio de venta', 1);
  } else if (existing) {
    price = existing.price;
  } else {
    return fail('Precio de venta: registra costo y margen, o un precio.');
  }

  if (existing && price !== existing.price) {
    shop.priceChanges.push({
      id: crypto.randomUUID(),
      at,
      mode,
      rounding: roundingMode,
      items: [
        {
          variantId: existing.id,
          fromPrice: existing.price,
          toPrice: price,
          fromPercent: existing.profitPercent,
          toPercent: profit,
        },
      ],
    });
    shop.priceChanges = shop.priceChanges.slice(-200);
  }

  const stock = existing
    ? existing.stock
    : num(payload.stock ?? 0, 'Stock', 0, 1000000);
  const minStock = payload.minStock !== undefined
    ? num(payload.minStock, 'Stock mínimo', 0, 1000000)
    : existing?.minStock;
  const active = bool(payload.active, 'Activo', existing?.active ?? true);
  const unitValue = unit(payload.unit ?? existing?.unit);

  if (existing) {
    Object.assign(existing, {
      name,
      attributes: attrs,
      size: payload.size !== undefined ? optionalStr(payload.size, 'Talla', 30) : existing.size,
      color: payload.color !== undefined ? optionalStr(payload.color, 'Color', 50) : existing.color,
      categoryId,
      supplierId,
      sku,
      barcode,
      unit: unitValue,
      price,
      purchasePrice,
      profitPercent: profit,
      priceMode: mode,
      minStock,
      active,
    });
    return;
  }

  const variant: Variant = {
    id: crypto.randomUUID(),
    name,
    attributes: attrs,
    size: optionalStr(payload.size, 'Talla', 30),
    color: optionalStr(payload.color, 'Color', 50),
    categoryId,
    supplierId,
    sku,
    barcode,
    unit: unitValue,
    price,
    purchasePrice,
    profitPercent: profit,
    priceMode: mode,
    stock,
    minStock,
    active,
  };
  shop.variants.push(variant);
  if (stock) {
    shop.movements.push({
      id: crypto.randomUUID(),
      variantId: variant.id,
      delta: stock,
      reason: 'Stock inicial',
      at,
    });
  }
}

export function applyCommand(input: Shop, cmd: Command, at = new Date().toISOString()): Shop {
  str(cmd.id, 'Operación', true, 100);
  const base = normalizeShop(input);
  if (base.operations.includes(cmd.id)) return input;
  const shop: Shop = structuredClone(base);
  const p = cmd.payload;
  if (!p || typeof p !== 'object' || Array.isArray(p)) return fail('Solicitud inválida.');

  const findVariant = (variantId: unknown) =>
    shop.variants.find((variant) => variant.id === variantId) ?? fail('El producto no existe.');
  const findOrder = () =>
    shop.orders.find((order) => order.id === p.orderId) ?? fail('El pedido no existe.');
  const addMove = (variantId: string, delta: number, reason: string, orderId?: string) => {
    shop.movements.push({
      id: crypto.randomUUID(),
      variantId,
      delta,
      reason,
      at,
      ...(orderId ? { orderId } : {}),
    });
  };

  switch (cmd.kind) {
    case 'settings.save': {
      if (p.currency !== undefined) {
        if (!isCurrencyCode(p.currency)) {
          return fail('Moneda: selecciona una moneda válida.');
        }
        shop.settings.currency = p.currency;
      }
      if (p.businessName !== undefined) {
        shop.settings.businessName = str(p.businessName, 'Nombre del negocio', true, 100);
      }
      break;
    }

    case 'client.save': {
      const existing = p.clientId
        ? shop.clients.find((client) => client.id === p.clientId) ??
          fail('El cliente no existe.')
        : null;
      const data = {
        name: str(p.name, 'Nombre', true, 100),
        phone: str(p.phone ?? '', 'Teléfono', false, 50),
        email: optionalStr(p.email, 'Correo', 320) ?? '',
        address: optionalStr(p.address, 'Dirección', 300) ?? '',
        taxId: optionalStr(p.taxId, 'RUT', 30) ?? '',
        notes: str(p.notes ?? '', 'Observaciones', false, 1000),
      };
      if (existing) Object.assign(existing, data);
      else shop.clients.push({ id: crypto.randomUUID(), ...data, createdAt: at });
      break;
    }

    case 'variant.create': {
      saveVariant(shop, p, at);
      break;
    }

    case 'variant.save': {
      const existing = p.variantId
        ? shop.variants.find((variant) => variant.id === p.variantId) ??
          fail('El producto no existe.')
        : undefined;
      saveVariant(shop, p, at, existing);
      break;
    }

    case 'variant.prices': {
      if (!Array.isArray(p.items) || !p.items.length || p.items.length > 500) {
        return fail('Selecciona entre 1 y 500 productos para actualizar.');
      }
      const mode = priceMode(p.mode, 'markup');
      const roundingMode = rounding(p.rounding);
      const seen = new Set<string>();
      const items: PriceChange['items'] = [];

      for (const raw of p.items) {
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
          return fail('Producto inválido en la lista de precios.');
        }
        const item = raw as Record<string, unknown>;
        const variant = findVariant(item.variantId);
        if (seen.has(variant.id)) return fail('No repitas el mismo producto en la lista.');
        seen.add(variant.id);
        if (variant.purchasePrice === undefined) {
          return fail(`${variant.name}: registra el precio de compra antes de calcular.`);
        }
        const nextPercent = percent(item.profitPercent, 'Porcentaje de ganancia');
        const nextPrice = salePrice(variant.purchasePrice, nextPercent, mode, roundingMode);
        if (
          nextPrice === variant.price &&
          nextPercent === variant.profitPercent &&
          mode === variant.priceMode
        ) {
          continue;
        }
        items.push({
          variantId: variant.id,
          fromPrice: variant.price,
          toPrice: nextPrice,
          fromPercent: variant.profitPercent,
          toPercent: nextPercent,
        });
        variant.price = nextPrice;
        variant.profitPercent = nextPercent;
        variant.priceMode = mode;
      }

      if (items.length) {
        shop.priceChanges.push({
          id: crypto.randomUUID(),
          at,
          mode,
          rounding: roundingMode,
          items,
        });
        shop.priceChanges = shop.priceChanges.slice(-200);
      }
      break;
    }

    case 'stock.adjust': {
      const variant = findVariant(p.variantId);
      const delta = num(p.delta, 'Cantidad', -1000000, 1000000);
      if (!delta) return fail('El ajuste debe ser distinto de cero.');
      const nextStock = variant.stock + delta;
      // Las ventas sin stock pueden dejar existencias negativas; un ajuste
      // positivo siempre se permite para poder reponerlas.
      if (delta < 0 && nextStock < reserved(shop, variant.id)) {
        return fail('El ajuste dejaría sin stock a productos ya reservados.');
      }
      variant.stock = num(nextStock, 'Stock resultante', -1000000, 1000000);
      addMove(variant.id, delta, str(p.reason, 'Motivo', true, 300));
      allocate(shop);
      break;
    }

    case 'category.save': {
      const existing = p.categoryId
        ? shop.categories.find((item) => item.id === p.categoryId) ??
          fail('La categoría no existe.')
        : null;
      const name = str(p.name, 'Nombre de la categoría', true, 80);
      if (
        shop.categories.some(
          (item) =>
            item.id !== existing?.id &&
            item.name.toLocaleLowerCase() === name.toLocaleLowerCase(),
        )
      ) {
        return fail('Ya existe una categoría con ese nombre.');
      }
      if (!Array.isArray(p.attributes) || p.attributes.length > 10) {
        return fail('Atributos de la categoría: usa una lista de hasta 10 nombres.');
      }
      const names = p.attributes.map((item) => str(item, 'Atributo', true, 40));
      const unique = new Set(names.map((item) => item.toLocaleLowerCase()));
      if (unique.size !== names.length) return fail('No repitas atributos en la categoría.');
      if (existing) Object.assign(existing, { name, attributes: names });
      else {
        shop.categories.push({
          id: crypto.randomUUID(),
          name,
          attributes: names,
          active: true,
          createdAt: at,
        });
      }
      break;
    }

    case 'category.archive': {
      const found = shop.categories.find((item) => item.id === p.categoryId) ??
        fail('La categoría no existe.');
      if (shop.variants.some((variant) => variant.categoryId === found.id)) {
        return fail('No puedes archivar una categoría con productos asignados.');
      }
      found.active = false;
      break;
    }

    case 'supplier.save': {
      const existing = p.supplierId
        ? shop.suppliers.find((item) => item.id === p.supplierId) ??
          fail('El proveedor no existe.')
        : null;
      const name = str(p.name, 'Nombre del proveedor', true, 120);
      if (
        shop.suppliers.some(
          (item) =>
            item.id !== existing?.id &&
            item.name.toLocaleLowerCase() === name.toLocaleLowerCase(),
        )
      ) {
        return fail('Ya existe un proveedor con ese nombre.');
      }
      const lat = coord(p.lat, 'Latitud', -90, 90);
      const lng = coord(p.lng, 'Longitud', -180, 180);
      if ((lat === undefined) !== (lng === undefined)) {
        return fail('Ubicación: ingresa latitud y longitud juntas.');
      }
      const data = {
        name,
        contactName: optionalStr(p.contactName, 'Contacto', 120) ?? '',
        phone: optionalStr(p.phone, 'Teléfono', 50) ?? '',
        email: optionalStr(p.email, 'Correo', 320) ?? '',
        address: optionalStr(p.address, 'Dirección', 300) ?? '',
        taxId: optionalStr(p.taxId, 'RUT', 30) ?? '',
        website: optionalStr(p.website, 'Sitio web', 300) ?? '',
        paymentTerms: optionalStr(p.paymentTerms, 'Condiciones de pago', 120) ?? '',
        leadTimeDays: optionalNum(p.leadTimeDays, 'Plazo de entrega', 0, 3650),
        notes: optionalStr(p.notes, 'Notas', 1000) ?? '',
        active: bool(p.active, 'Activo', existing?.active ?? true),
        lat,
        lng,
        accuracy: optionalNum(p.accuracy, 'Precisión', 0, 100000),
        ...(lat !== undefined ? { geoUpdatedAt: at } : {}),
      };
      if (existing) Object.assign(existing, data);
      else shop.suppliers.push({ id: crypto.randomUUID(), ...data, createdAt: at });
      break;
    }

    case 'supplier.archive': {
      const found = shop.suppliers.find((item) => item.id === p.supplierId) ??
        fail('El proveedor no existe.');
      found.active = false;
      break;
    }

    case 'purchaseIdea.save': {
      const existing = p.ideaId
        ? shop.purchaseIdeas.find((idea) => idea.id === p.ideaId) ??
          fail('La idea no existe.')
        : null;
      const title = str(p.title, 'Qué comprar', true, 160);
      const notes = str(p.notes ?? '', 'Notas', false, 1000);
      const quantity = optionalNum(p.quantity, 'Cantidad', 1, 1000000);
      const estimatedCost = optionalNum(p.estimatedCost, 'Costo estimado', 0);
      if (existing) {
        existing.title = title;
        existing.notes = notes;
        if (quantity !== undefined) existing.quantity = quantity;
        else delete existing.quantity;
        if (estimatedCost !== undefined) existing.estimatedCost = estimatedCost;
        else delete existing.estimatedCost;
        existing.updatedAt = at;
      } else {
        shop.purchaseIdeas.push({
          id: crypto.randomUUID(),
          title,
          notes,
          ...(quantity !== undefined ? { quantity } : {}),
          ...(estimatedCost !== undefined ? { estimatedCost } : {}),
          createdAt: at,
        });
      }
      break;
    }

    case 'purchaseIdea.match': {
      const idea = shop.purchaseIdeas.find((item) => item.id === p.ideaId) ??
        fail('La idea no existe.');
      if (p.supplierId === null || p.supplierId === undefined || p.supplierId === '') {
        delete idea.supplierId;
        delete idea.matchedAt;
        idea.updatedAt = at;
        break;
      }
      const supplierId = str(p.supplierId, 'Proveedor', true, 100);
      const supplier = shop.suppliers.find((item) => item.id === supplierId) ??
        fail('El proveedor no existe.');
      if (!supplier.active) return fail('No puedes asignar un proveedor archivado.');
      idea.supplierId = supplier.id;
      idea.matchedAt = at;
      idea.updatedAt = at;
      break;
    }

    case 'purchaseIdea.remove': {
      const index = shop.purchaseIdeas.findIndex((idea) => idea.id === p.ideaId);
      if (index < 0) return fail('La idea no existe.');
      shop.purchaseIdeas.splice(index, 1);
      break;
    }

    case 'purchase.save': {
      const existing = p.purchaseId
        ? shop.purchases.find((purchase) => purchase.id === p.purchaseId) ??
          fail('La compra no existe.')
        : null;
      const description = str(p.description, 'Qué compraste', true, 300);
      const dateValue = date(p.date, true);
      const total = num(p.total, 'Monto total', 1, 1000000000);
      const paidAmount =
        optionalNum(p.paidAmount, 'Monto pagado', 0, 1000000000) ?? total;
      if (paidAmount > total) {
        return fail('El monto pagado no puede superar el total.');
      }
      const supplierId = optionalId(p.supplierId, 'Proveedor');
      if (supplierId) {
        shop.suppliers.find((item) => item.id === supplierId) ??
          fail('El proveedor no existe.');
      }
      const notes = str(p.notes ?? '', 'Notas', false, 1000);

      // Los productos de la compra guardan una copia del nombre y del precio
      // unitario. Si el costo o el nombre varían luego en inventario, la compra
      // mantiene el valor originalmente registrado.
      let items: PurchaseItem[];
      if (p.items === undefined) {
        items = existing ? existing.items : [];
      } else {
        if (!Array.isArray(p.items) || p.items.length > 100) {
          return fail('Productos de la compra: agrega hasta 100 productos.');
        }
        const seen = new Set<string>();
        items = p.items.map((raw: unknown) => {
          if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
            return fail('Producto de la compra inválido.');
          }
          const item = raw as Record<string, unknown>;
          const variant = findVariant(item.variantId);
          if (seen.has(variant.id)) {
            return fail('Agrupa las unidades de un mismo producto en una sola línea.');
          }
          seen.add(variant.id);
          const previous = existing?.items.find(
            (saved) => saved.variantId === variant.id,
          );
          const quantity = num(item.quantity, 'Cantidad', 1, 1000000);
          const unitPrice =
            optionalNum(item.unitPrice, 'Precio unitario', 1) ??
            previous?.unitPrice ??
            variant.purchasePrice ??
            fail(`${variant.name}: ingresa el precio unitario.`);
          return {
            variantId: variant.id,
            name: previous?.name ?? variantLabel(variant),
            quantity,
            unitPrice,
          };
        });
      }

      const data = {
        description,
        date: dateValue,
        total,
        paidAmount,
        notes,
        items,
        ...(supplierId ? { supplierId } : {}),
      };
      if (existing) {
        Object.assign(existing, data);
        if (!supplierId) delete existing.supplierId;
        existing.updatedAt = at;
      } else {
        shop.purchases.push({
          id: crypto.randomUUID(),
          ...data,
          createdAt: at,
        });
      }
      break;
    }

    case 'purchase.remove': {
      const index = shop.purchases.findIndex((purchase) => purchase.id === p.purchaseId);
      if (index < 0) return fail('La compra no existe.');
      shop.purchases.splice(index, 1);
      break;
    }

    case 'post.save': {
      const postId = optionalId(p.postId, 'Publicación');
      const existing = postId
        ? shop.posts.find((post) => post.id === postId) ??
          fail('La publicación no existe.')
        : undefined;
      const dateValue = date(p.date, true);
      const textValue = optionalStr(p.text, 'Texto', 2200) ?? '';
      const imageValue = postImage(p.image);
      if (!textValue && !imageValue) {
        return fail('Escribe un texto o agrega una imagen.');
      }
      const ai = postSuggestion(p.ai, at);
      if (existing) {
        const dateChanged = existing.date !== dateValue;
        existing.text = textValue;
        if (imageValue) existing.image = imageValue;
        else delete existing.image;
        existing.date = dateValue;
        if (ai) existing.ai = ai;
        else delete existing.ai;
        existing.updatedAt = at;
        if (dateChanged) {
          existing.position = nextPostPosition(shop, dateValue, existing.id);
        }
        break;
      }
      shop.posts.push({
        id: crypto.randomUUID(),
        text: textValue,
        ...(imageValue ? { image: imageValue } : {}),
        date: dateValue,
        position: nextPostPosition(shop, dateValue),
        ...(ai ? { ai } : {}),
        createdAt: at,
      });
      break;
    }

    case 'post.move': {
      const postId = id(p.postId, 'Publicación');
      const post = shop.posts.find((item) => item.id === postId) ??
        fail('La publicación no existe.');
      const direction = str(p.direction, 'Dirección', true, 10);
      if (direction !== 'up' && direction !== 'down') {
        return fail('Dirección: usa up o down.');
      }
      const group = orderedPosts(shop).filter((item) => item.date === post.date);
      const from = group.findIndex((item) => item.id === post.id);
      const to = direction === 'up' ? from - 1 : from + 1;
      if (to < 0 || to >= group.length) {
        return fail('No hay otra publicación en esa dirección.');
      }
      [group[from], group[to]] = [group[to], group[from]];
      group.forEach((item, index) => {
        item.position = index + 1;
      });
      break;
    }

    case 'post.remove': {
      const postId = id(p.postId, 'Publicación');
      const index = shop.posts.findIndex((post) => post.id === postId);
      if (index < 0) return fail('La publicación no existe.');
      const [removed] = shop.posts.splice(index, 1);
      orderedPosts(shop)
        .filter((post) => post.date === removed.date)
        .forEach((post, order) => {
          post.position = order + 1;
        });
      break;
    }

    case 'channel.connect': {
      const rawType = str(p.type, 'Canal', true, 30);
      const type = CHANNEL_TYPES.find((item) => item.id === rawType)?.id ??
        fail('Selecciona un canal válido.');
      const handle = str(p.handle, 'Contacto del canal', true, 320);
      const displayName = optionalStr(p.displayName, 'Nombre visible', 320);
      const existing = shop.channels.find((item) => item.type === type);
      if (existing) {
        existing.handle = handle;
        if (displayName) existing.displayName = displayName;
        else delete existing.displayName;
        break;
      }
      shop.channels.push({
        id: crypto.randomUUID(),
        type,
        handle,
        ...(displayName ? { displayName } : {}),
        createdAt: at,
      });
      break;
    }

    case 'channel.disconnect': {
      const index = shop.channels.findIndex((item) => item.id === p.channelId);
      if (index < 0) return fail('El canal no existe.');
      shop.channels.splice(index, 1);
      break;
    }

    case 'store.save': {
      const existing = p.storeId
        ? shop.stores.find((item) => item.id === p.storeId) ??
          fail('La tienda no existe.')
        : null;
      const name = str(p.name, 'Nombre de la tienda', true, 120);
      const lat = coord(p.lat, 'Latitud', -90, 90);
      const lng = coord(p.lng, 'Longitud', -180, 180);
      if ((lat === undefined) !== (lng === undefined)) {
        return fail('Ubicación: ingresa latitud y longitud juntas.');
      }
      const wantsDefault = bool(p.isDefault, 'Predeterminada', existing?.isDefault ?? false);
      const data = {
        name,
        address: optionalStr(p.address, 'Dirección', 300) ?? '',
        commune: optionalStr(p.commune, 'Comuna', 120) ?? '',
        city: optionalStr(p.city, 'Ciudad', 120) ?? '',
        lat,
        lng,
        phone: optionalStr(p.phone, 'Teléfono', 50) ?? '',
        email: optionalStr(p.email, 'Correo', 320) ?? '',
        hours: optionalStr(p.hours, 'Horario', 300) ?? '',
        notes: optionalStr(p.notes, 'Notas', 1000) ?? '',
        isDefault: wantsDefault,
        active: bool(p.active, 'Activo', existing?.active ?? true),
      };
      if (data.isDefault) {
        for (const store of shop.stores) store.isDefault = false;
      }
      if (existing) Object.assign(existing, data);
      else {
        shop.stores.push({ id: crypto.randomUUID(), ...data, createdAt: at });
      }
      if (data.isDefault) {
        const current = existing ?? shop.stores.at(-1);
        if (current) current.isDefault = true;
      } else if (!shop.stores.some((store) => store.isDefault && store.active)) {
        const first = shop.stores.find((store) => store.active);
        if (first) first.isDefault = true;
      }
      break;
    }

    case 'store.archive': {
      const found = shop.stores.find((item) => item.id === p.storeId) ??
        fail('La tienda no existe.');
      found.active = false;
      found.isDefault = false;
      if (!shop.stores.some((store) => store.isDefault && store.active)) {
        const first = shop.stores.find((store) => store.active);
        if (first) first.isDefault = true;
      }
      break;
    }

    case 'store.setDefault': {
      const found = shop.stores.find((item) => item.id === p.storeId) ??
        fail('La tienda no existe.');
      if (!found.active) return fail('No puedes predeterminar una tienda archivada.');
      for (const store of shop.stores) store.isDefault = false;
      found.isDefault = true;
      break;
    }

    case 'sale.create': {
      const openSession = openCashSession(shop);
      if (!openSession) {
        return fail('Abre la caja antes de vender.');
      }
      if (!Array.isArray(p.lines) || !p.lines.length || p.lines.length > 100) {
        return fail('Agrega al menos un producto.');
      }
      if (p.method !== 'cash' && p.method !== 'transfer' && p.method !== 'debit') {
        return fail('Selecciona el método de pago.');
      }
      // Venta de feria: cliente anónimo reutilizable por tienda.
      let client = shop.clients.find((item) => item.id === FERIA_CLIENT_ID);
      if (!client) {
        client = {
          id: FERIA_CLIENT_ID,
          name: FERIA_CLIENT_NAME,
          phone: '',
          notes: '',
          createdAt: at,
        };
        shop.clients.push(client);
      }
      const number = Math.max(0, ...shop.orders.map((item) => item.number)) + 1;
      const orderId = crypto.randomUUID();
      const seen = new Set<string>();
      const lines: Line[] = p.lines.map((raw: unknown) => {
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return fail('Producto inválido.');
        const item = raw as Record<string, unknown>;
        const variant = findVariant(item.variantId);
        if (seen.has(variant.id)) {
          return fail('Agrupa las unidades de un mismo producto en una sola línea.');
        }
        seen.add(variant.id);
        const quantity = num(item.quantity, 'Cantidad', 1, 10000);
        const unitPrice = optionalNum(item.unitPrice, 'Precio', 1);
        const price = unitPrice ?? variant.price;
        variant.stock -= quantity;
        addMove(variant.id, -quantity, `Venta #${number}`, orderId);
        return {
          variantId: variant.id,
          name: variant.name,
          size: variant.size,
          color: variant.color,
          attributes: attributesOf(variant),
          sku: variant.sku,
          unit: variant.unit,
          price,
          quantity,
          reserved: 0,
          delivered: quantity,
        };
      });
      const total = num(
        lines.reduce((sum, line) => sum + line.price * line.quantity, 0),
        'Total',
        1,
      );
      let cashReceived: number | undefined;
      let change: number | undefined;
      if (p.method === 'cash') {
        cashReceived = optionalNum(p.amountReceived, 'Recibido', 0) ?? total;
        if (cashReceived < total) return fail('El monto recibido es menor que el total.');
        change = cashReceived - total;
      }
      const order: Order = {
        id: orderId,
        number,
        clientId: client.id,
        lines,
        total,
        notes: str(p.notes ?? '', 'Notas', false, 1000),
        createdAt: at,
        status: 'delivered',
        deliveredAt: at,
        deliveries: [
          {
            id: crypto.randomUUID(),
            at,
            lines: lines.map((line) => ({ variantId: line.variantId, quantity: line.quantity })),
          },
        ],
        paymentMode: 'now',
        method: p.method,
        dueDate: today(new Date(at)),
        paidAt: at,
        paymentMethod: p.method,
        dueHistory: [],
        refunds: [],
        cashSessionId: openSession.id,
        ...(typeof p.sellerId === 'string' && p.sellerId.trim() ? { sellerId: str(p.sellerId, 'Vendedor', true, 100) } : {}),
        ...(typeof p.sellerName === 'string' && p.sellerName.trim() ? { sellerName: str(p.sellerName, 'Vendedor', false, 100) } : {}),
        ...(cashReceived !== undefined ? { cashReceived } : {}),
        ...(change !== undefined ? { change } : {}),
      };
      shop.orders.push(order);
      break;
    }

    case 'order.create': {
      const client = shop.clients.find((item) => item.id === p.clientId) ??
        fail('Selecciona un cliente.');
      if (!Array.isArray(p.lines) || !p.lines.length || p.lines.length > 100) {
        return fail('Agrega entre 1 y 100 productos.');
      }
      const seen = new Set<string>();
      const lines: Line[] = p.lines.map((raw: unknown) => {
        if (!raw || typeof raw !== 'object') return fail('Producto inválido.');
        const item = raw as Record<string, unknown>;
        const variant = findVariant(item.variantId);
        if (seen.has(variant.id)) {
          return fail('Agrupa las unidades de un mismo producto en una sola línea.');
        }
        seen.add(variant.id);
        return {
          variantId: variant.id,
          name: variant.name,
          size: variant.size,
          color: variant.color,
          attributes: attributesOf(variant),
          sku: variant.sku,
          unit: variant.unit,
          price: variant.price,
          quantity: num(item.quantity, 'Cantidad', 1, 10000),
          reserved: 0,
          delivered: 0,
        };
      });
      if (p.paymentMode !== 'now' && p.paymentMode !== 'later') {
        return fail('Selecciona cuándo se pagará.');
      }
      if (p.method !== 'cash' && p.method !== 'transfer' && p.method !== 'debit') {
        return fail('Selecciona efectivo, tarjeta o transferencia.');
      }
      const dueDate = p.paymentMode === 'now' ? today(new Date(at)) : date(p.dueDate);
      if (p.paymentMode === 'later' && dueDate < today(new Date(at))) {
        return fail('El compromiso inicial debe ser hoy o una fecha futura.');
      }
      const order: Order = {
        id: crypto.randomUUID(),
        number: Math.max(0, ...shop.orders.map((item) => item.number)) + 1,
        clientId: client.id,
        lines,
        total: num(
          lines.reduce((sum, line) => sum + line.price * line.quantity, 0),
          'Total',
          1,
        ),
        notes: str(p.notes ?? '', 'Notas', false, 1000),
        createdAt: at,
        status: 'pending',
        paymentMode: p.paymentMode,
        method: p.method,
        dueDate,
        dueHistory: [],
        deliveries: [],
        refunds: [],
      };
      shop.orders.push(order);
      allocate(shop);
      break;
    }

    case 'order.deliver': {
      const order = findOrder();
      if (order.status !== 'pending') {
        return fail('Este pedido ya fue entregado o cancelado.');
      }
      if (!Array.isArray(p.lines) || !p.lines.length || p.lines.length > 100) {
        return fail('Selecciona al menos un producto para entregar.');
      }
      const seen = new Set<string>();
      const deliveryLines: Delivery['lines'] = [];
      for (const raw of p.lines) {
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
          return fail('Producto inválido.');
        }
        const item = raw as Record<string, unknown>;
        const variantId = str(item.variantId, 'Producto', true, 100);
        const line = order.lines.find((candidate) => candidate.variantId === variantId) ??
          fail('El producto no pertenece al pedido.');
        if (seen.has(variantId)) return fail('No repitas productos en la entrega.');
        seen.add(variantId);
        const quantity = num(item.quantity, 'Cantidad a entregar', 1, 10000);
        if (quantity > line.reserved) {
          return fail('La cantidad supera los productos disponibles para entregar.');
        }
        const variant = findVariant(variantId);
        variant.stock -= quantity;
        line.reserved -= quantity;
        line.delivered = (line.delivered ?? 0) + quantity;
        addMove(variant.id, -quantity, `Entrega pedido #${order.number}`, order.id);
        deliveryLines.push({ variantId, quantity });
      }
      order.deliveries ??= [];
      order.deliveries.push({
        id: crypto.randomUUID(),
        at,
        lines: deliveryLines,
      });
      if (order.lines.every((line) => (line.delivered ?? 0) === line.quantity)) {
        order.status = 'delivered';
        order.deliveredAt = at;
      }
      allocate(shop);
      break;
    }

    case 'order.cancel': {
      const order = findOrder();
      if (order.status !== 'pending') {
        return fail('Solo puedes cancelar un pedido pendiente de entrega.');
      }
      if (order.paidAt) {
        return fail('Este pedido ya está pagado y no se puede cancelar.');
      }
      order.status = 'cancelled';
      order.cancelledAt = at;
      order.lines.forEach((line) => {
        line.reserved = 0;
      });
      shop.supplies
        .filter((supply) => supply.orderId === order.id && supply.received < supply.quantity)
        .forEach((supply) => {
          supply.cancelled = true;
        });
      allocate(shop);
      break;
    }

    case 'payment.record': {
      const order = findOrder();
      if (order.status === 'cancelled' || order.paidAt) {
        return fail('El pedido está cancelado o ya tiene un pago registrado.');
      }
      const openSession = openCashSession(shop);
      if (!openSession) {
        return fail('Abre la caja antes de registrar el pago.');
      }
      if (p.method !== 'cash' && p.method !== 'transfer' && p.method !== 'debit') {
        return fail('Selecciona el método de pago.');
      }
      order.paidAt = at;
      order.paymentMethod = p.method;
      order.paymentReference = str(p.reference ?? '', 'Referencia', false, 150);
      order.cashSessionId = openSession.id;
      break;
    }

    case 'refund.create': {
      const order = findOrder();
      if (!order.paidAt || order.status === 'cancelled') {
        return fail('Solo puedes registrar devoluciones de un pedido pagado y no cancelado.');
      }
      const openSession = openCashSession(shop);
      if (!openSession) {
        return fail('Abre la caja antes de registrar la devolución.');
      }
      if (!Array.isArray(p.lines) || !p.lines.length || p.lines.length > 100) {
        return fail('Selecciona al menos un producto para devolver.');
      }
      if (p.method !== 'cash' && p.method !== 'transfer') {
        return fail('Selecciona el método del reembolso.');
      }
      const seen = new Set<string>();
      const refundLines: Refund['lines'] = [];
      let amount = 0;
      for (const raw of p.lines) {
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
          return fail('Producto inválido.');
        }
        const item = raw as Record<string, unknown>;
        const variantId = str(item.variantId, 'Producto', true, 100);
        const line = order.lines.find((candidate) => candidate.variantId === variantId) ??
          fail('El producto no pertenece al pedido.');
        if (seen.has(variantId)) return fail('No repitas productos en la devolución.');
        seen.add(variantId);
        const quantity = num(item.quantity, 'Cantidad a devolver', 1, 10000);
        if (quantity > (line.delivered ?? 0) - returned(order, variantId)) {
          return fail('La devolución supera las unidades entregadas que aún no se devuelven.');
        }
        if (typeof item.restock !== 'boolean') {
          return fail('Indica si cada producto vuelve al inventario.');
        }
        amount += line.price * quantity;
        refundLines.push({ variantId, quantity, restock: item.restock });
      }
      if (amount + refunded(order) > order.total) {
        return fail('El reembolso supera el total pagado.');
      }
      const reference = str(p.reference ?? '', 'Referencia', false, 150);
      const reason = str(p.reason, 'Motivo', true, 300);
      order.refunds ??= [];
      order.refunds.push({
        id: crypto.randomUUID(),
        at,
        lines: refundLines,
        amount,
        method: p.method,
        reference,
        reason,
        cashSessionId: openSession.id,
      });
      for (const line of refundLines.filter((item) => item.restock)) {
        const variant = findVariant(line.variantId);
        variant.stock = num(variant.stock + line.quantity, 'Stock resultante', -1000000, 1000000);
        addMove(variant.id, line.quantity, `Devolución pedido #${order.number}`, order.id);
      }
      allocate(shop);
      break;
    }

    case 'payment.reschedule': {
      const order = findOrder();
      if (order.paidAt || order.status === 'cancelled') {
        return fail('Solo puedes cambiar la fecha de un pago pendiente.');
      }
      const next = date(p.dueDate);
      if (next !== order.dueDate) {
        order.dueHistory.push({ from: order.dueDate, to: next, at });
        order.dueDate = next;
        order.paymentMode = 'later';
      }
      break;
    }

    case 'supply.create': {
      const order = findOrder();
      const line = order.lines.find((candidate) => candidate.variantId === p.variantId) ??
        fail('El producto no pertenece al pedido.');
      if (order.status !== 'pending') return fail('El pedido no está pendiente.');
      const quantity = num(p.quantity, 'Cantidad', 1, 10000);
      if (
        quantity >
        line.quantity -
          (line.delivered ?? 0) -
          line.reserved -
          outstanding(shop, order.id, line.variantId)
      ) {
        return fail('La cantidad supera el faltante sin encargar.');
      }
      const supplierId = p.supplierId
        ? supplier(shop, optionalId(p.supplierId, 'Proveedor'))?.id
        : undefined;
      shop.supplies.push({
        id: crypto.randomUUID(),
        orderId: order.id,
        variantId: line.variantId,
        supplierId,
        unitCost: optionalNum(p.unitCost, 'Costo unitario', 0),
        quantity,
        received: 0,
        eta: date(p.eta, false),
        createdAt: at,
      });
      break;
    }

    case 'supply.receive': {
      const supply = shop.supplies.find((item) => item.id === p.supplyId) ??
        fail('El encargo no existe.');
      if (supply.cancelled) return fail('El encargo está cancelado.');
      const quantity = num(p.quantity, 'Cantidad recibida', 1, 10000);
      if (quantity > supply.quantity - supply.received) {
        return fail('La recepción supera lo pendiente del encargo.');
      }
      const variant = findVariant(supply.variantId);
      const reservedBefore = reserved(shop, variant.id);
      variant.stock = num(variant.stock + quantity, 'Stock resultante', -1000000, 1000000);
      supply.received += quantity;
      addMove(variant.id, quantity, 'Recepción de encargo', supply.orderId);
      const order = shop.orders.find((item) => item.id === supply.orderId);
      if (order?.status === 'pending') {
        const line = order.lines.find((item) => item.variantId === variant.id);
        if (line) {
          // Si había ventas sin stock, lo recibido primero cubre ese déficit.
          const room = Math.max(0, variant.stock - reservedBefore);
          line.reserved += Math.min(
            quantity,
            room,
            line.quantity - (line.delivered ?? 0) - line.reserved,
          );
        }
      }
      allocate(shop);
      break;
    }

    case 'supply.cancel': {
      const supply = shop.supplies.find((item) => item.id === p.supplyId) ??
        fail('El encargo no existe.');
      if (supply.cancelled || supply.received === supply.quantity) {
        return fail('El encargo ya está cerrado.');
      }
      supply.cancelled = true;
      break;
    }

    case 'cash.move': {
      if (p.type !== 'in' && p.type !== 'out') {
        return fail('Selecciona si el movimiento es entrada o salida.');
      }
      const category = CASH_CATEGORIES.find((item) => item.id === p.category);
      if (!category) return fail('Selecciona una categoría válida.');
      if (category.type !== p.type) {
        return fail('La categoría no corresponde al tipo de movimiento.');
      }
      const amount = num(p.amount, 'Monto', 1, 1000000000);
      const note = str(p.note ?? '', 'Descripción', p.type === 'out', 300);
      const createdBy = optionalStr(p.createdBy, 'Registrado por', 320);
      const openSession = openCashSession(shop);
      shop.cashMovements.push({
        id: crypto.randomUUID(),
        at,
        type: p.type,
        category: category.id,
        amount,
        note,
        ...(createdBy ? { createdBy } : {}),
        ...(openSession ? { cashSessionId: openSession.id } : {}),
      });
      break;
    }

    case 'cash.open': {
      if (openCashSession(shop)) {
        return fail('Ya hay una caja abierta. Ciérrala antes de abrir otra.');
      }
      const openingAmount = optionalNum(p.openingAmount, 'Efectivo inicial', 0) ?? 0;
      const openedBy = optionalStr(p.openedBy, 'Abierto por', 320);
      const openingNote = str(p.openingNote ?? '', 'Nota', false, 300);
      shop.cashSessions.push({
        id: crypto.randomUUID(),
        openedAt: at,
        openingAmount,
        ...(openedBy ? { openedBy } : {}),
        ...(openingNote ? { openingNote } : {}),
      });
      break;
    }

    case 'cash.close': {
      const openSession = openCashSession(shop);
      if (!openSession) {
        return fail('No hay una caja abierta para cerrar.');
      }
      const summary = cashSessionSummary(shop, openSession);
      const countedAmount = optionalNum(p.countedAmount, 'Efectivo contado', 0);
      const closedBy = optionalStr(p.closedBy, 'Cerrado por', 320);
      const closeNote = str(p.closeNote ?? '', 'Nota', false, 300);
      openSession.closedAt = at;
      openSession.expectedCash = summary.expectedCash;
      if (countedAmount !== undefined) {
        openSession.countedAmount = countedAmount;
        openSession.difference = countedAmount - summary.expectedCash;
      }
      if (closedBy) openSession.closedBy = closedBy;
      if (closeNote) openSession.closeNote = closeNote;
      break;
    }

    case 'cash.void': {
      const movement = shop.cashMovements.find((item) => item.id === p.movementId) ??
        fail('El movimiento no existe.');
      if (movement.voidedAt) return fail('El movimiento ya fue anulado.');
      movement.voidedAt = at;
      if (movement.cashSessionId) {
        const session = shop.cashSessions.find((item) => item.id === movement.cashSessionId);
        if (session?.closedAt) {
          const expectedCash = cashSessionSummary(shop, session).expectedCash;
          session.expectedCash = expectedCash;
          if (session.countedAmount !== undefined) {
            session.difference = session.countedAmount - expectedCash;
          }
        }
      }
      break;
    }

    default:
      return fail('Operación desconocida.');
  }

  shop.operations.push(cmd.id);
  return shop;
}

export {
  PASSWORD_MIN_LENGTH,
  PASSWORD_SPECIAL_HINT,
  hasSpecialChar,
  isPasswordValid,
  passwordIssues,
} from './password';

export { RESET_CONFIRM_WORD, isResetConfirmed } from './reset';
