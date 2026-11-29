import { Linking, Platform } from 'react-native';

export async function openMaps(lat: number, lng: number, label?: string) {
  const query = label
    ? `${lat},${lng}(${encodeURIComponent(label)})`
    : `${lat},${lng}`;
  const url =
    Platform.OS === 'ios'
      ? `maps://?q=${query}`
      : Platform.OS === 'android'
        ? `geo:${lat},${lng}?q=${query}`
        : `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  try {
    await Linking.openURL(url);
  } catch {
    await Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`);
  }
}

export function distanceKm(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
): number {
  const radius = 6371;
  const toRad = (value: number) => (value * Math.PI) / 180;
  const dLat = toRad(to.lat - from.lat);
  const dLng = toRad(to.lng - from.lng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(from.lat)) * Math.cos(toRad(to.lat)) * Math.sin(dLng / 2) ** 2;
  return radius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
