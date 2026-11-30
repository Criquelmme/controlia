import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseService } from '../supabase/supabase.service';

export type Entitlement = {
  active: boolean;
  plan: string | null;
  source: string | null;
  expiresAt: string | null;
};

const INACTIVE: Entitlement = {
  active: false,
  plan: null,
  source: null,
  expiresAt: null,
};

@Injectable()
export class EntitlementService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly config: ConfigService,
  ) {}

  private codes(): string[] {
    return (this.config.get<string>('LICENSE_CODES') ?? '')
      .split(',')
      .map((code) => code.trim())
      .filter(Boolean);
  }

  async get(owner: string): Promise<Entitlement> {
    const { data, error } = await this.supabase.adminClient
      .from('entitlements')
      .select('plan,source,active,expires_at')
      .eq('owner', owner)
      .maybeSingle();

    if (error) {
      throw new ServiceUnavailableException(
        'No pudimos consultar tu licencia. Intenta nuevamente.',
      );
    }
    if (!data) return INACTIVE;

    const expiresAt = (data.expires_at as string | null) ?? null;
    const expired = expiresAt ? new Date(expiresAt).getTime() < Date.now() : false;
    return {
      active: Boolean(data.active) && !expired,
      plan: (data.plan as string) ?? null,
      source: (data.source as string) ?? null,
      expiresAt,
    };
  }

  async redeem(owner: string, code: string): Promise<Entitlement> {
    const normalized = code.trim();
    if (!normalized || !this.codes().includes(normalized)) {
      throw new BadRequestException('Código de licencia inválido.');
    }

    const { error } = await this.supabase.adminClient.from('entitlements').upsert(
      {
        owner,
        plan: 'sync',
        source: 'manual',
        active: true,
        expires_at: null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'owner' },
    );

    if (error) {
      throw new ServiceUnavailableException(
        'No pudimos guardar tu licencia. Intenta nuevamente.',
      );
    }

    return this.get(owner);
  }
}
