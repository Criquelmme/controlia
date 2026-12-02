export type WhatsAppTemplate = {
  name: string;
  lang: string;
};

/**
 * Mensaje de verificación para la Cloud API de WhatsApp.
 *
 * - Con plantilla `AUTHENTICATION` (recomendado en producción): el texto lo
 *   fija Meta y el código viaja en el cuerpo y en el botón OTP, así funciona
 *   aunque el usuario no nos haya escrito en las últimas 24 h.
 * - Sin plantilla: texto libre, válido solo dentro de la ventana de 24 h
 *   (suficiente para probar con el sandbox y los testers).
 */
export function buildVerificationMessage(
  to: string,
  code: string,
  template: WhatsAppTemplate | null,
): Record<string, unknown> {
  if (!template) {
    return {
      messaging_product: 'whatsapp',
      to,
      type: 'text',
      text: {
        body: `Tu código de verificación de Controlia es ${code}. Vence en 10 minutos. No lo compartas con nadie.`,
      },
    };
  }

  return {
    messaging_product: 'whatsapp',
    to,
    type: 'template',
    template: {
      name: template.name,
      language: { code: template.lang },
      components: [
        { type: 'body', parameters: [{ type: 'text', text: code }] },
        {
          type: 'button',
          sub_type: 'otp',
          index: '0',
          parameters: [{ type: 'text', text: code }],
        },
      ],
    },
  };
}

/** Mensaje legible a partir del error que devuelve Meta/Kapso. */
export function describeWhatsAppFailure(status: number, body: string): string {
  const code = /"code"\s*:\s*(\d+)/.exec(body)?.[1];
  switch (code) {
    case '132001':
      return 'La plantilla de WhatsApp no existe o todavía no está aprobada por Meta.';
    case '131047':
      return 'El usuario está fuera de la ventana de 24 h. Configura la plantilla de verificación.';
    case '131026':
      return 'El número no puede recibir mensajes de WhatsApp.';
    case '131030':
      return 'El número de destino no está en la lista de testers del sandbox.';
    default:
      return `WhatsApp no aceptó el envío (HTTP ${status}). Revisa la configuración y el estado del número.`;
  }
}
