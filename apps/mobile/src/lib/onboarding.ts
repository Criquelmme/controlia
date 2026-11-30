import type { Session } from '@supabase/supabase-js';
import * as Crypto from 'expo-crypto';
import { emptyShop } from '@controlia/domain';
import { applyLocalCommand, readLocalShop, seedLocalShop } from './local-shop';
import { supabase } from './supabase';

export type OnboardingData = {
  name: string;
  phone: string;
  storeName: string;
  storeAddress: string;
  storePhone: string;
  referral: string;
  referralOther?: string;
};

function text(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function normalize(raw: Partial<OnboardingData> | undefined): OnboardingData {
  return {
    name: text(raw?.name, 120),
    phone: text(raw?.phone, 50),
    storeName: text(raw?.storeName, 120),
    storeAddress: text(raw?.storeAddress, 300),
    storePhone: text(raw?.storePhone, 50),
    referral: text(raw?.referral, 60),
    referralOther: text(raw?.referralOther, 120),
  };
}

/**
 * Crea la primera tienda/sucursal del usuario a partir del onboarding.
 * Es idempotente: si ya existe una tienda con el mismo nombre, no duplica.
 */
export function applyOnboarding(
  owner: string,
  raw: Partial<OnboardingData>,
): void {
  const data = normalize(raw);
  if (!data.storeName) return;

  if (!readLocalShop(owner)) {
    seedLocalShop(owner, emptyShop(), 0, false);
  }

  const current = readLocalShop(owner);
  const exists = current?.shop.stores.some(
    (store) =>
      store.name.trim().toLocaleLowerCase() ===
      data.storeName.toLocaleLowerCase(),
  );
  if (exists) return;

  applyLocalCommand(owner, {
    id: Crypto.randomUUID(),
    kind: 'store.save',
    payload: {
      name: data.storeName,
      address: data.storeAddress,
      phone: data.storePhone || data.phone,
      isDefault: true,
    },
  });
}

let markingApplied = false;

/**
 * Aplica el onboarding pendiente de la cuenta. Se usa cuando el registro
 * requiere confirmar el correo: los datos viajan en `user_metadata` y se
 * materializan en la primera sesión.
 */
export async function applyPendingOnboarding(session: Session): Promise<void> {
  const metadata = (session.user.user_metadata ?? {}) as Record<string, unknown>;
  if (metadata.onboardingAppliedAt) return;
  const onboarding = metadata.onboarding as Partial<OnboardingData> | undefined;
  if (!onboarding?.storeName) return;

  // La creación de la tienda es síncrona: ocurre antes del primer `await`.
  applyOnboarding(session.user.id, onboarding);

  const client = supabase;
  if (!client || markingApplied) return;
  markingApplied = true;
  try {
    await client.auth.updateUser({
      data: { onboardingAppliedAt: new Date().toISOString() },
    });
  } finally {
    markingApplied = false;
  }
}
