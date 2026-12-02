const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export type TurnstileResult = { ok: boolean; reason?: string };

/**
 * Valida el token de Turnstile contra Cloudflare.
 *
 * `fetchImpl` existe para poder probar la función sin red.
 */
export async function verifyTurnstileToken(
  secret: string,
  token: string,
  remoteIp?: string,
  fetchImpl: typeof fetch = fetch,
): Promise<TurnstileResult> {
  const form = new URLSearchParams({ secret, response: token });
  if (remoteIp) form.set('remoteip', remoteIp);

  const response = await fetchImpl(VERIFY_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) return { ok: false, reason: `http_${response.status}` };

  const data = (await response.json().catch(() => null)) as {
    success?: boolean;
    'error-codes'?: string[];
  } | null;

  if (!data?.success) {
    return { ok: false, reason: data?.['error-codes']?.join(',') ?? 'invalid' };
  }
  return { ok: true };
}
