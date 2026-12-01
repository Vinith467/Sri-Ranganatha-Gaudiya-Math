const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || '';
const UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || '';

export const isCloudinaryConfigured = Boolean(CLOUD_NAME);

/**
 * Builds an optimized Cloudinary delivery URL for a given publicId.
 * Falls back to direct URL if a full http(s) URL is passed, or null if not configured.
 */
export function getCloudinaryUrl(
  publicId,
  {
    width,
    height,
    crop = 'fill',
    gravity = 'auto',
    quality = 'auto',
    format = 'auto',
  } = {}
) {
  if (!publicId) return null;
  if (/^(https?:\/\/|\/)/i.test(publicId)) return publicId;
  if (!CLOUD_NAME) return null;

  const transforms = [`f_${format}`, `q_${quality}`];
  if (width) transforms.push(`w_${width}`);
  if (height) transforms.push(`h_${height}`);
  if (width || height) {
    transforms.push(`c_${crop}`);
    if (crop === 'fill' || crop === 'thumb') {
      transforms.push(`g_${gravity}`);
    }
  }

  const cleanId = publicId.replace(/^\/+/, '');
  return `https://res.cloudinary.com/${CLOUD_NAME}/image/upload/${transforms.join(',')}/${cleanId}`;
}

/**
 * Uploads an image file directly from the browser to Cloudinary using an unsigned preset.
 * Useful when building the admin gallery / festival upload workflows.
 */
export async function uploadToCloudinary(file, folder = 'sri-ranganatha-gaudiya-math') {
  if (!CLOUD_NAME || !UPLOAD_PRESET) {
    throw new Error(
      'Cloudinary is not configured. Set VITE_CLOUDINARY_CLOUD_NAME and VITE_CLOUDINARY_UPLOAD_PRESET.'
    );
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', UPLOAD_PRESET);
  if (folder) formData.append('folder', folder);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/auto/upload`,
    {
      method: 'POST',
      body: formData,
    }
  );

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Cloudinary upload failed: ${errorBody}`);
  }

  return response.json();
}
