/**
 * Confirmación de "Reiniciar app".
 *
 * Es destructivo e irreversible, así que la app exige escribir una palabra
 * exacta antes de habilitar el botón.
 */

export const RESET_CONFIRM_WORD = 'REINICIAR';

/** `true` solo si el texto escrito coincide con la palabra de confirmación. */
export function isResetConfirmed(value: string): boolean {
  return value.trim().toUpperCase() === RESET_CONFIRM_WORD;
}
