export const money = (value: number) =>
  new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    maximumFractionDigits: 0,
  }).format(value);

export const formatDate = (value?: string) =>
  value
    ? new Intl.DateTimeFormat('es-CL', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }).format(new Date(value.length === 10 ? `${value}T12:00:00` : value))
    : 'Sin fecha';

export const formatDateTime = (value?: number) =>
  value
    ? new Intl.DateTimeFormat('es-CL', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(value))
    : '';
