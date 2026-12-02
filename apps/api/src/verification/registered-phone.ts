/**
 * Teléfono con el que el usuario se registró.
 *
 * La verificación por WhatsApp siempre va a este número: el cliente no puede
 * elegir otro, así el código confirma la cuenta y no un teléfono cualquiera.
 */
export function resolveRegisteredPhone(metadata: unknown): string | null {
  if (!metadata || typeof metadata !== 'object') return null;
  const data = metadata as Record<string, unknown>;
  const onboarding =
    data.onboarding && typeof data.onboarding === 'object'
      ? (data.onboarding as Record<string, unknown>)
      : null;

  for (const candidate of [onboarding?.phone, data.phone]) {
    if (typeof candidate !== 'string') continue;
    const digits = candidate.replace(/\D/g, '');
    if (digits.length >= 8 && digits.length <= 15) return digits;
  }
  return null;
}

/** +56 9 8889 4588 → +56 9 ••• 4588 */
export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 6) return phone;
  return `••• ${digits.slice(-4)}`;
}
