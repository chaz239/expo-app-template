import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

const MAX_EDGE = 2400;
const JPEG_QUALITY = 0.82;

export async function prepareCardPhoto(uri: string): Promise<string> {
  const context = ImageManipulator.manipulate(uri, { maxWidth: MAX_EDGE, maxHeight: MAX_EDGE });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ compress: JPEG_QUALITY, format: SaveFormat.JPEG });
  return saved.uri;
}
