import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import type { ExportFile } from '@/features/scoring/exports';

export async function shareExport(file: ExportFile): Promise<boolean> {
  if (!(await Sharing.isAvailableAsync())) {
    return false;
  }
  const target = new File(Paths.cache, file.filename);
  if (target.exists) {
    target.delete();
  }
  target.create();
  await target.write(file.body);
  await Sharing.shareAsync(target.uri, {
    mimeType: file.mimeType,
    dialogTitle: file.filename,
    UTI: 'public.comma-separated-values-text',
  });
  return true;
}
