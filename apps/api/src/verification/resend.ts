export type VerificationEmail = {
  from: string;
  to: string[];
  subject: string;
  html: string;
};

/**
 * Correo de verificación para Resend.
 *
 * Mismo patrón que `whatsapp-payload.ts`: una función pura que arma el
 * mensaje, para poder testearla sin red.
 */
export function buildVerificationEmail(
  from: string,
  to: string,
  code: string,
): VerificationEmail {
  return {
    from,
    to: [to],
    subject: 'Tu código de verificación de Controlia',
    html: [
      '<div style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#1a1a1a">',
      '<p style="font-size:15px;line-height:1.6;margin:0 0 8px">Tu código de verificación de Controlia es:</p>',
      `<p style="font-size:34px;font-weight:800;letter-spacing:8px;text-align:center;margin:24px 0;color:#111827">${code}</p>`,
      '<p style="font-size:13px;line-height:1.6;color:#6b7280;margin:0">Vence en 10 minutos. No lo compartas con nadie. Si no fuiste tú, ignora este correo.</p>',
      '</div>',
    ].join(''),
  };
}

/** Mensaje legible a partir del error que devuelve Resend. */
export function describeResendFailure(status: number, body: string): string {
  const message = /"message"\s*:\s*"([^"]+)"/.exec(body)?.[1];
  if (message) return `El correo no se pudo enviar: ${message}`;
  return `El correo no se pudo enviar (HTTP ${status}). Revisa la configuración de Resend.`;
}
