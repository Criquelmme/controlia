# Controlia Mobile

App Expo/React Native de Controlia. Consume la API NestJS en `apps/api`.

## Desarrollo

```bash
cp .env.example .env
npm install
npm run start
```

Variables:

```
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_ANON_KEY=
EXPO_PUBLIC_API_URL=http://192.168.1.10:3001/v1
```

En un teléfono físico usa la IP LAN del computador, no `localhost`. Para Android Emulator, `http://10.0.2.2:3001/v1`.

## Pantallas

- Login con Supabase (sesión en SecureStore).
- Resumen con métricas y pedidos recientes.
- Pedidos: lista, creación, detalle, entrega parcial, pago, cancelación, devolución y reprogramación.
- Productos: catálogo, alta/edición, stock mínimo y precios masivos.
- Proveedores y tiendas con GPS, coordenadas manuales, Maps y distancia.
- Categorías, clientes, encargos, usuarios y asistente con IA.
- Caché de lectura offline del último snapshot.

## Builds

```bash
npx eas build -p android --profile preview
npx eas build -p ios --profile preview
```

Requiere configurar `eas.json`, una cuenta Expo y, para iOS, una cuenta Apple.
