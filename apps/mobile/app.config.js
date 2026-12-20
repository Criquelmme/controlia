const appJson = require('./app.json');

/**
 * El APK de prueba (`preview`) puede conectarse por HTTP a la IP del VPS
 * habilitando tráfico sin cifrar en Android. En producción debe quedar en
 * false y usarse siempre HTTPS.
 */
module.exports = ({ config }) => {
  const base = config ?? appJson.expo;
  const allowCleartext = process.env.EXPO_PUBLIC_ALLOW_CLEARTEXT === 'true';
  const plugins = (base.plugins ?? []).filter(
    (plugin) => plugin !== 'expo-build-properties',
  );

  plugins.push([
    'expo-build-properties',
    { android: { usesCleartextTraffic: allowCleartext } },
  ]);

  return { ...base, plugins };
};
