import * as Crypto from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

const MAX_EDGE = 2400;
const JPEG_QUALITY = 0.82;
const PENDING_FOLDER = 'pending-cards';

export async function prepareCardPhoto(uri: string): Promise<string> {
  const context = ImageManipulator.manipulate(uri, { maxWidth: MAX_EDGE, maxHeight: MAX_EDGE });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ compress: JPEG_QUALITY, format: SaveFormat.JPEG });
  return saved.uri;
}

function toHex(buffer: ArrayBuffer): string {
  return [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function photoBytes(uri: string): Promise<Uint8Array<ArrayBuffer>> {
  try {
    return new Uint8Array(await new File(uri).bytes());
  } catch {
    const response = await fetch(uri);
    return new Uint8Array(await response.arrayBuffer());
  }
}

export async function photoFingerprint(uri: string): Promise<string | null> {
  try {
    const bytes = await photoBytes(uri);
    return toHex(await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, bytes));
  } catch {
    return null;
  }
}

export function keepPhotoUntilUploaded(uri: string, id: string): string {
  try {
    const folder = new Directory(Paths.document, PENDING_FOLDER);
    folder.create({ idempotent: true, intermediates: true });
    const target = new File(folder, `${id}.jpg`);
    new File(uri).copySync(target, { overwrite: true });
    return target.uri;
  } catch {
    return uri;
  }
}

export function releasePendingPhoto(uri: string): boolean {
  if (!uri.includes(`/${PENDING_FOLDER}/`)) {
    return false;
  }
  try {
    const file = new File(uri);
    if (file.exists) {
      file.delete();
    }
    return true;
  } catch {
    return false;
  }
}
