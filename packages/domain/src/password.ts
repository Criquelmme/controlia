/**
 * Reglas de contraseña compartidas por la app y la API.
 *
 * Requisitos: mínimo 8 caracteres y al menos un carácter especial
 * (símbolo, no letra ni dígito ni espacio).
 */

export const PASSWORD_MIN_LENGTH = 8;

/** Símbolos aceptados como "carácter especial". */
const SPECIAL_CHAR = /[!@#$%^&*()_+={}[\];':"\\|,.<>/?~`-]/;

/** Texto de ayuda que se muestra en las pantallas. */
export const PASSWORD_SPECIAL_HINT = 'Mínimo 8 caracteres y un símbolo (! @ # $ %)';

export function hasSpecialChar(value: string): boolean {
  return SPECIAL_CHAR.test(value);
}

/** Requisitos que faltan para que la contraseña sea válida (vacío = válida). */
export function passwordIssues(value: string): string[] {
  const issues: string[] = [];
  if (value.trim().length < PASSWORD_MIN_LENGTH) {
    issues.push(`Mínimo ${PASSWORD_MIN_LENGTH} caracteres`);
  }
  if (!hasSpecialChar(value)) {
    issues.push('Al menos un carácter especial');
  }
  return issues;
}

export function isPasswordValid(value: string): boolean {
  return passwordIssues(value).length === 0;
}
