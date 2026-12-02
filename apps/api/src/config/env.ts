import { z } from 'zod';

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
  KAPSO_API_URL: z
    .string()
    .url()
    .default('https://api.kapso.ai/meta/whatsapp/v24.0'),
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
