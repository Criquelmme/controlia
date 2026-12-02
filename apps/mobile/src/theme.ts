/**
 * Design tokens de Controlia.
 *
 * Dirección visual: "verde esmeralda + neutros oscuros" (fintech/retail premium).
 * Superficies oscuras con tinte azulado, tipografía clara y acentos esmeralda.
 *
 * Nota: todos los componentes (`components/ui.tsx`) leen estos tokens, por lo que
 * cualquier ajuste aquí se propaga a toda la app de forma consistente.
 */
export const colors = {
  background: '#0A0F1A',
  surface: '#111827',
  surfaceMuted: '#1B2434',
  text: '#F3F6F9',
  textMuted: '#93A1B5',
  border: '#22304A',
  primary: '#10B981',
  primaryDark: '#059669',
  primarySoft: '#0E2E26',
  green: '#34D399',
  greenSoft: '#0C2B22',
  amber: '#FBBF24',
  amberSoft: '#2B2110',
  red: '#F87171',
  redSoft: '#2B1516',
  white: '#FFFFFF',
};

export const gradient = {
  /** Botón primario / acciones principales. */
  primary: ['#34D399', '#059669'] as const,
  /** Tarjeta hero del dashboard. */
  hero: ['#123027', '#0A0F1A'] as const,
  /** Marca (logo / splash / pantalla de carga). */
  brand: ['#6EE7B7', '#059669'] as const,
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 18,
  xl: 24,
  pill: 999,
};

export const shadow = {
  shadowColor: '#000000',
  shadowOpacity: 0.35,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 6 },
  elevation: 3,
};
