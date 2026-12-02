import {
  BadRequestException,
  HttpException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { SupabaseService } from '../supabase/supabase.service';
import {
  buildVerificationMessage,
  describeWhatsAppFailure,
  type WhatsAppTemplate,
} from './whatsapp-payload';
import { buildVerificationEmail, describeResendFailure } from './resend';
import { resolveRegisteredPhone } from './registered-phone';
import { verifyTurnstileToken } from './turnstile';
import type { VerificationChannel } from './dto/verification.dto';

const CODE_TTL_MS = 10 * 60_000;
const ATTEMPT_WINDOW_MS = 30_000;
const MAX_ATTEMPTS = 3;
const MAX_SENDS_PER_HOUR = 5;

const RESEND_URL = 'https://api.resend.com/emails';

function normalizePhone(value: string): string {
  const digits = value.replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 15) {
    throw new BadRequestException(
      'Teléfono inválido. Usa formato internacional, por ejemplo +56912345678.',
    );
  }
  return digits;
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

type Profile = { email: string | null; phone: string | null };

type WhatsAppConfig = {
  key: string;
  phoneNumberId: string;
  url: string;
  template: WhatsAppTemplate | null;
};

type ResendConfig = { key: string; from: string };

@Injectable()
export class VerificationService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly config: ConfigService,
  ) {}

  private hash(owner: string, destination: string, code: string): string {
    return createHmac('sha256', this.config.getOrThrow<string>('VERIFICATION_SECRET'))
      .update(`${owner}:${destination}:${code}`)
      .digest('hex');
  }

  /** Perfil del usuario: correo (cuenta) y teléfono registrado. */
  private async profile(owner: string): Promise<Profile> {
    const { data, error } = await this.supabase.adminClient.auth.admin.getUserById(
      owner,
    );
    if (error) {
      throw new ServiceUnavailableException(
        'No pudimos leer tu perfil. Intenta nuevamente.',
      );
    }
    const metadataPhone = resolveRegisteredPhone(data.user?.user_metadata);
    const authPhone = (data.user?.phone ?? '').replace(/\D/g, '');
    return {
      email: data.user?.email?.trim() || null,
      phone: metadataPhone ?? (authPhone || null),
    };
  }

  /** Destino del canal elegido; siempre es el dato registrado, no uno ajeno. */
  private destination(profile: Profile, channel: VerificationChannel): string {
    if (channel === 'email') {
      if (!profile.email) {
        throw new BadRequestException(
          'Tu cuenta no tiene un correo registrado. Contacta a soporte.',
        );
      }
      return profile.email;
    }
    if (!profile.phone) {
      throw new BadRequestException(
        'Tu cuenta no tiene un teléfono registrado. Contacta a soporte para actualizarlo.',
      );
    }
    return profile.phone;
  }

  private whatsapp(): WhatsAppConfig | null {
    const key = this.config.get<string>('KAPSO_API_KEY') ?? '';
    const phoneNumberId = this.config.get<string>('KAPSO_PHONE_NUMBER_ID') ?? '';
    if (!key || !phoneNumberId) return null;
    const name = (this.config.get<string>('WHATSAPP_TEMPLATE_NAME') ?? '').trim();
    const lang =
      (this.config.get<string>('WHATSAPP_TEMPLATE_LANG') ?? '').trim() || 'es_ES';
    return {
      key,
      phoneNumberId,
      url: this.config.get<string>('KAPSO_API_URL') ?? '',
      template: name ? { name, lang } : null,
    };
  }

  private resend(): ResendConfig | null {
    const key = this.config.get<string>('RESEND_API_KEY') ?? '';
    if (!key) return null;
    const from =
      (this.config.get<string>('RESEND_FROM') ?? '').trim() ||
      'Controlia <onboarding@resend.dev>';
    return { key, from };
  }

  private async sendWhatsApp(
    config: WhatsAppConfig,
    to: string,
    code: string,
  ): Promise<void> {
    const response = await fetch(
      `${config.url}/${config.phoneNumberId}/messages`,
      {
        method: 'POST',
        headers: {
          'X-API-Key': config.key,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(
          buildVerificationMessage(to, code, config.template),
        ),
        signal: AbortSignal.timeout(15_000),
      },
    );

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new ServiceUnavailableException(
        describeWhatsAppFailure(response.status, detail),
      );
    }
  }

  private async sendEmail(
    config: ResendConfig,
    to: string,
    code: string,
  ): Promise<void> {
    const response = await fetch(RESEND_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.key}`,
        'Content-Type': 'application/json',
        'User-Agent': 'controlia-api/1.0',
      },
      body: JSON.stringify(buildVerificationEmail(config.from, to, code)),
      signal: AbortSignal.timeout(15_000),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new ServiceUnavailableException(
        describeResendFailure(response.status, detail),
      );
    }
  }

  private async requireCaptcha(token?: string, remoteIp?: string): Promise<void> {
    const secret = (this.config.get<string>('TURNSTILE_SECRET_KEY') ?? '').trim();
    if (!secret) return;
    if (!token) {
      throw new BadRequestException(
        'Falta la verificación de seguridad. Intenta de nuevo.',
      );
    }
    let result;
    try {
      result = await verifyTurnstileToken(secret, token, remoteIp);
    } catch {
      throw new ServiceUnavailableException(
        'No pudimos validar la verificación de seguridad. Intenta de nuevo.',
      );
    }
    if (!result.ok) {
      throw new BadRequestException(
        'Verificación de seguridad fallida. Intenta de nuevo.',
      );
    }
  }

  async start(
    owner: string,
    channel: VerificationChannel,
    captchaToken?: string,
    remoteIp?: string,
  ) {
    await this.requireCaptcha(captchaToken, remoteIp);
    const profile = await this.profile(owner);
    const destination = this.destination(profile, channel);

    if (channel === 'email') {
      const email = this.resend();
      if (!email) {
        throw new ServiceUnavailableException(
          'El correo no está configurado en la API (RESEND_API_KEY).',
        );
      }
      return this.dispatch(owner, channel, destination, email, 'email');
    }

    const whatsapp = this.whatsapp();
    if (!whatsapp) {
      throw new ServiceUnavailableException(
        'WhatsApp no está configurado en la API (KAPSO_API_KEY / KAPSO_PHONE_NUMBER_ID).',
      );
    }
    return this.dispatch(owner, channel, destination, whatsapp, 'whatsapp');
  }

  private async dispatch(
    owner: string,
    channel: VerificationChannel,
    destination: string,
    sender: WhatsAppConfig | ResendConfig,
    senderKind: VerificationChannel,
  ) {
    const since = new Date(Date.now() - 60 * 60_000).toISOString();
    const { count, error: countError } = await this.supabase.adminClient
      .from('verifications')
      .select('id', { count: 'exact', head: true })
      .eq('owner', owner)
      .eq('channel', channel)
      .gte('created_at', since);

    if (countError) {
      throw new ServiceUnavailableException(
        'No pudimos validar los envíos recientes. Intenta nuevamente.',
      );
    }
    if ((count ?? 0) >= MAX_SENDS_PER_HOUR) {
      throw new HttpException(
        'Pediste demasiados códigos. Espera una hora e intenta de nuevo.',
        429,
      );
    }

    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const expiresAt = new Date(Date.now() + CODE_TTL_MS).toISOString();

    const { error } = await this.supabase.adminClient
      .from('verifications')
      .insert({
        owner,
        channel,
        destination,
        code_hash: this.hash(owner, destination, code),
        expires_at: expiresAt,
      });

    if (error) {
      throw new ServiceUnavailableException(
        'No pudimos guardar el código. Intenta nuevamente.',
      );
    }

    try {
      if (senderKind === 'email') {
        await this.sendEmail(sender as ResendConfig, destination, code);
      } else {
        await this.sendWhatsApp(sender as WhatsAppConfig, destination, code);
      }
    } catch (error) {
      await this.supabase.adminClient
        .from('verifications')
        .delete()
        .eq('owner', owner)
        .eq('channel', channel)
        .eq('destination', destination)
        .eq('expires_at', expiresAt);
      throw error;
    }

    return {
      sent: true,
      channel,
      destination,
      expiresInSeconds: CODE_TTL_MS / 1000,
    };
  }

  async check(owner: string, channel: VerificationChannel, code: string) {
    const profile = await this.profile(owner);
    const destination = this.destination(profile, channel);
    const value = code.trim();

    const { data, error } = await this.supabase.adminClient
      .from('verifications')
      .select('id,code_hash,failed_attempts,last_attempt_at,expires_at,verified_at')
      .eq('owner', owner)
      .eq('channel', channel)
      .eq('destination', destination)
      .is('verified_at', null)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      throw new ServiceUnavailableException(
        'No pudimos validar el código. Intenta nuevamente.',
      );
    }
    if (!data) {
      throw new BadRequestException('Pide un código nuevo para esta cuenta.');
    }
    if (new Date(data.expires_at as string).getTime() < Date.now()) {
      throw new BadRequestException('El código expiró. Pide uno nuevo.');
    }

    const now = Date.now();
    const lastAttempt = data.last_attempt_at
      ? new Date(data.last_attempt_at as string).getTime()
      : 0;
    const inWindow = lastAttempt > 0 && now - lastAttempt < ATTEMPT_WINDOW_MS;
    const failed = inWindow ? (data.failed_attempts as number) : 0;

    if (inWindow && failed >= MAX_ATTEMPTS) {
      const retry = Math.max(
        1,
        Math.ceil((ATTEMPT_WINDOW_MS - (now - lastAttempt)) / 1000),
      );
      throw new HttpException(
        `Demasiados intentos. Espera ${retry} segundos e intenta de nuevo.`,
        429,
      );
    }

    const expected = data.code_hash as string;
    if (!safeEqual(expected, this.hash(owner, destination, value))) {
      await this.supabase.adminClient
        .from('verifications')
        .update({
          failed_attempts: failed + 1,
          last_attempt_at: new Date(now).toISOString(),
        })
        .eq('id', data.id as string);
      throw new BadRequestException('Código incorrecto.');
    }

    const { error: updateError } = await this.supabase.adminClient
      .from('verifications')
      .update({
        verified_at: new Date().toISOString(),
        failed_attempts: 0,
        last_attempt_at: null,
      })
      .eq('id', data.id as string);

    if (updateError) {
      throw new ServiceUnavailableException(
        'No pudimos confirmar el código. Intenta nuevamente.',
      );
    }

    const updates: Record<string, unknown> = {
      needsVerification: false,
      verificationChannel: channel,
    };
    if (channel === 'whatsapp') {
      updates.phone = destination;
      updates.phoneVerifiedAt = new Date().toISOString();
    } else {
      updates.emailVerifiedAt = new Date().toISOString();
    }

    const { data: fresh } = await this.supabase.adminClient.auth.admin.getUserById(
      owner,
    );
    const current = (fresh.user?.user_metadata ?? {}) as Record<string, unknown>;
    await this.supabase.adminClient.auth.admin.updateUserById(owner, {
      user_metadata: { ...current, ...updates },
    });

    return { verified: true, channel, destination };
  }

  async phone(owner: string) {
    const profile = await this.profile(owner);
    return { phone: profile.phone };
  }

  async status(owner: string, rawPhone?: string) {
    const phone =
      rawPhone && rawPhone.trim()
        ? normalizePhone(rawPhone)
        : await this.destination(await this.profile(owner), 'whatsapp');
    const { count, error } = await this.supabase.adminClient
      .from('verifications')
      .select('id', { count: 'exact', head: true })
      .eq('owner', owner)
      .eq('channel', 'whatsapp')
      .eq('destination', phone)
      .not('verified_at', 'is', null);

    if (error) {
      throw new ServiceUnavailableException(
        'No pudimos consultar el estado. Intenta nuevamente.',
      );
    }

    return { phone, verified: (count ?? 0) > 0 };
  }
}
