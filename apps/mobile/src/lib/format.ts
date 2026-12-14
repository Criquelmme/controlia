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
