import 'react-native-get-random-values';
import * as ExpoCrypto from 'expo-crypto';

/**
 * Hermes/Expo Go no incluye `crypto.randomUUID`, pero `@controlia/domain` lo
 * usa para generar los ids de variantes, pedidos, clientes, etc. Lo completamos
 * con `expo-crypto` antes de que se ejecute cualquier comando en el dispositivo.
 */
type CryptoLike = { randomUUID?: () => string };

const target = globalThis as unknown as { crypto?: CryptoLike };

if (!target.crypto) target.crypto = {};

const crypto = target.crypto;
if (typeof crypto.randomUUID !== 'function') {
  crypto.randomUUID = () => ExpoCrypto.randomUUID();
}
