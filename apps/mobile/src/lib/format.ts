let activeCurrency = 'CLP';

/** La app sincroniza este valor con la moneda configurada de la tienda. */
export function setMoneyCurrency(currency: string): void {
  activeCurrency = currency;
}

export const money = (value: number, currency = activeCurrency) =>
  new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency,
  }).format(value);

export const formatDate = (value?: string) =>
  value
    ? new Intl.DateTimeFormat('es-CL', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }).format(new Date(value.length === 10 ? `${value}T12:00:00` : value))
    : 'Sin fecha';

export const formatDateTime = (value?: number | string) =>
  value
    ? new Intl.DateTimeFormat('es-CL', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(value))
    : '';

export const formatTime = (value?: number | string) =>
  value
    ? new Intl.DateTimeFormat('es-CL', {
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(value))
    : '';

/** Fecha calendario (YYYY-MM-DD) en hora de Chile. */
export const chileDayKey = (value: number | string | Date) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Santiago',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(value));

export const paymentMethodLabel = (method?: string) =>
  method === 'debit' ? 'Débito' : method === 'transfer' ? 'Transferencia' : 'Efectivo';
