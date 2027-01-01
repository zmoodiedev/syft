'use client';

const MAX_DIMENSION = 1200;
const CLIENT_QUALITY = 0.85; // JPEG quality before server re-encodes to WebP

/**
 * Resize to MAX_DIMENSION, re-encode as JPEG via canvas.
 * Canvas draw strips all EXIF/IPTC/GPS metadata automatically.
 */
async function compressImage(file: File): Promise<File> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);

      let w = img.naturalWidth;
      let h = img.naturalHeight;

      if (w > MAX_DIMENSION || h > MAX_DIMENSION) {
        if (w >= h) {
          h = Math.round((h * MAX_DIMENSION) / w);
          w = MAX_DIMENSION;
        } else {
          w = Math.round((w * MAX_DIMENSION) / h);
          h = MAX_DIMENSION;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context unavailable'));
        return;
      }

      ctx.drawImage(img, 0, 0, w, h);

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Canvas serialisation failed'));
            return;
          }
          resolve(
            new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), {
              type: 'image/jpeg',
              lastModified: Date.now(),
            })
          );
        },
        'image/jpeg',
        CLIENT_QUALITY
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Image failed to load for compression'));
    };

    img.src = objectUrl;
  });
}

/** Why a photo wasn't added, in words people can read. */
export class PhotoUploadError extends Error {}

async function photoAddress(response: Response): Promise<string> {
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.imageUrl) throw new PhotoUploadError(data.error || "We couldn't add that photo. Try again in a minute.");
  return data.imageUrl;
}

export const uploadImage = async (file: File, token: string): Promise<string> => {
  if (!file) throw new Error('No file provided');

  // Compress + strip EXIF client-side before the file leaves the device
  const formData = new FormData();
  formData.append('file', await compressImage(file));

  return photoAddress(await fetch('/api/upload-image', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  }));
};

/** Has Syft check a photo from another website and keep a copy. Returns the copy's address. */
export const copyPhotoFromWeb = async (url: string, token: string): Promise<string> =>
  photoAddress(await fetch('/api/photos/from-link', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ url }),
  }));

export async function deleteImage(imageUrl: string, token: string) {
  const response = await fetch('/api/delete-image', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ imageUrl }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(`Failed to delete image: ${errorData.error || response.statusText || response.status}`);
  }

  return await response.json();
}
