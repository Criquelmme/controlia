import * as Crypto from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { recordPhoto, type PhotoKind } from './local-shop';

export type PhotoSource = 'camera' | 'library';
export type { PhotoKind };

const MAX_WIDTH = 1024;
const MAX_BASE64_CHARS = 7_000_000;

export type CapturedPhoto = {
  id: string;
  kind: PhotoKind;
  owner: string;
  /** Ruta persistente local de la imagen (file://…). null si no se pudo escribir. */
  localUri: string | null;
  /** JPEG en base64 sin prefijo. */
  base64: string;
  /** data URL lista para el endpoint de visión. */
  dataUrl: string;
  mimeType: 'image/jpeg';
  width: number;
  height: number;
};

/**
 * Pide una foto (cámara o galería), la reduce a ~1024 px de ancho, la convierte
 * a JPEG en base64 y SIEMPRE la guarda localmente:
 *  - copia persistente del archivo en el directorio de documentos;
 *  - registro con el contenido en base64 en la base SQLite local.
 *
 * El guardado local no depende de licencia ni de que el escaneo IA funcione.
 */
export async function capturePhoto(
  source: PhotoSource,
  kind: PhotoKind,
  owner: string,
  entityId: string | null = null,
): Promise<CapturedPhoto | null> {
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      throw new Error(
        'Necesitamos permiso para usar la cámara. Puedes habilitarlo en los ajustes del teléfono.',
      );
    }
  }

  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          quality: 0.8,
          allowsEditing: false,
        })
      : await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          quality: 0.8,
          allowsEditing: false,
        });

  if (result.canceled || !result.assets?.length) return null;

  const asset = result.assets[0];
  const width =
    asset.width && asset.width > MAX_WIDTH ? MAX_WIDTH : (asset.width ?? MAX_WIDTH);

  const resized = await manipulateAsync(
    asset.uri,
    width ? [{ resize: { width } }] : [],
    { compress: 0.6, format: SaveFormat.JPEG, base64: true },
  );

  if (!resized.base64) throw new Error('No pudimos procesar la imagen.');
  if (resized.base64.length > MAX_BASE64_CHARS) {
    throw new Error('La imagen es muy grande. Intenta con otra foto más cercana.');
  }

  const id = Crypto.randomUUID();
  const createdAt = new Date().toISOString();

  // 1) Copia persistente del archivo (siempre que se pueda escribir).
  const localUri = await persistPhotoFile(id, resized.uri, resized.base64);

  // 2) Registro local con el contenido en base64 (siempre).
  recordPhoto({
    id,
    owner,
    kind,
    entityId,
    localUri,
    base64: resized.base64,
    mime: 'image/jpeg',
    createdAt,
  });

  return {
    id,
    kind,
    owner,
    localUri,
    base64: resized.base64,
    dataUrl: `data:image/jpeg;base64,${resized.base64}`,
    mimeType: 'image/jpeg',
    width: resized.width,
    height: resized.height,
  };
}

/**
 * Compatibilidad: captura una foto y devuelve su data URL base64 para visión.
 * Internamente usa `capturePhoto`, que siempre guarda la imagen localmente.
 */
export async function photoToDataUrl(
  source: PhotoSource,
  kind: PhotoKind = 'product',
  owner = '',
): Promise<string | null> {
  const photo = await capturePhoto(source, kind, owner);
  return photo ? photo.dataUrl : null;
}

/** Guarda la imagen procesada en un directorio persistente. Devuelve la URI. */
async function persistPhotoFile(
  id: string,
  sourceUri: string,
  base64: string,
): Promise<string | null> {
  try {
    const dir = new Directory(Paths.document, 'photos');
    try {
      dir.create({ intermediates: true, idempotent: true });
    } catch {
      // El directorio ya existe o la plataforma no lo soporta; seguimos.
    }
    const dest = new File(dir, `${id}.jpg`);
    try {
      await new File(sourceUri).copy(dest);
    } catch {
      // Si la copia falla, escribimos los bytes desde el base64.
      try {
        dest.create({ overwrite: true });
      } catch {
        // puede que ya exista
      }
      await dest.write(base64, { encoding: 'base64' });
    }
    return dest.uri;
  } catch {
    // En plataformas sin sistema de archivos (p. ej. web) el base64 sigue guardándose.
    return null;
  }
}
