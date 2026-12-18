import { z } from 'zod';

/**
 * Las variables opcionales que traen un valor por defecto pueden quedar como
 * `VAR=` en el `.env`; sin este paso Zod las ve como cadena vacía y no aplica
 * el default.
 */
function optionalUrl(fallback: string) {
  return z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.string().url().default(fallback),
  );
}

const envSchema = z.object({
  SUPABASE_URL: z.string().url(),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  SUPABASE_SECRET_KEY: z.string().min(1),
  PORT: z.coerce.number().int().positive().default(3001),
  SWAGGER_ENABLED: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true'),
  LICENSE_CODES: z.string().optional().default(''),
  VERIFICATION_SECRET: z.string().min(16),
  KAPSO_API_KEY: z.string().optional().default(''),
  KAPSO_PHONE_NUMBER_ID: z.string().optional().default(''),
  KAPSO_API_URL: optionalUrl('https://api.kapso.ai/meta/whatsapp/v24.0'),
  /** Plantilla AUTHENTICATION aprobada. Vacía = texto libre (solo ventana 24 h). */
  WHATSAPP_TEMPLATE_NAME: z.string().optional().default(''),
  WHATSAPP_TEMPLATE_LANG: z.string().optional().default('es_ES'),
  /** Secreto de Cloudflare Turnstile. Vacío = captcha desactivado (desarrollo). */
  TURNSTILE_SECRET_KEY: z.string().optional().default(''),
  /** API key de Resend para enviar códigos por correo. Vacía = correo desactivado. */
  RESEND_API_KEY: z.string().optional().default(''),
  /** Remitente de los correos de verificación. */
  RESEND_FROM: z.string().optional().default('Controlia <onboarding@resend.dev>'),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  const parsed = envSchema.safeParse(config);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join(', ');
    throw new Error(`Configuración inválida: ${details}`);
  }
  return parsed.data;
}
