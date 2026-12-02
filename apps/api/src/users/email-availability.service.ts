import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const TIMEOUT_MS = 8_000;

/**
 * Comprueba si un correo ya tiene cuenta en Supabase Auth.
 *
 * `auth.admin.listUsers()` del SDK no acepta filtros, así que consultamos el
 * endpoint admin de GoTrue con el mismo filtro que usa el panel de Supabase.
 * El filtro es aproximado: confirmamos la coincidencia exacta al comparar.
 */
@Injectable()
export class EmailAvailabilityService {
  constructor(private readonly config: ConfigService) {}

  async exists(rawEmail: string, fetchImpl: typeof fetch = fetch): Promise<boolean> {
    const email = rawEmail.trim().toLowerCase();
    const url = this.config.getOrThrow<string>('SUPABASE_URL').replace(/\/+$/, '');
    const secret = this.config.getOrThrow<string>('SUPABASE_SECRET_KEY');

    let response: Response;
    try {
      response = await fetchImpl(
        `${url}/auth/v1/admin/users?filter=${encodeURIComponent(email)}`,
        {
          headers: { apikey: secret, Authorization: `Bearer ${secret}` },
          signal: AbortSignal.timeout(TIMEOUT_MS),
        },
      );
    } catch {
      throw new ServiceUnavailableException(
        'No pudimos comprobar el correo. Intenta nuevamente.',
      );
    }

    if (!response.ok) {
      throw new ServiceUnavailableException(
        'No pudimos comprobar el correo. Intenta nuevamente.',
      );
    }

    const data = (await response.json().catch(() => null)) as {
      users?: { email?: string | null }[];
    } | null;

    return (data?.users ?? []).some(
      (user) => (user.email ?? '').trim().toLowerCase() === email,
    );
  }
}
