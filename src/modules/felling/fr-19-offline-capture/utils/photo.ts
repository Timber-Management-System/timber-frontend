/**
 * Photos are shrunk on the device before they are saved (NEXT_PUBLIC_IMAGE_MAX_WIDTH_PX), so the
 * queue stays small and the upload is quick on a weak connection.
 */
const MAX_WIDTH = Number(process.env.NEXT_PUBLIC_IMAGE_MAX_WIDTH_PX || 1600);
const MAX_UPLOAD_MB = Number(process.env.NEXT_PUBLIC_MAX_UPLOAD_MB || 5);

export class PhotoError extends Error {
  constructor(public readonly code: 'NOT_IMAGE' | 'TOO_LARGE' | 'UNREADABLE') {
    super(code);
    this.name = 'PhotoError';
  }
}

export async function compressPhoto(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new PhotoError('NOT_IMAGE');

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new PhotoError('UNREADABLE');
  }

  const scale = Math.min(1, MAX_WIDTH / bitmap.width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.8));
  if (!blob) throw new PhotoError('UNREADABLE');
  if (blob.size > MAX_UPLOAD_MB * 1024 * 1024) throw new PhotoError('TOO_LARGE');
  return blob;
}

/** "1.8 MB", "640 KB" */
export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}
