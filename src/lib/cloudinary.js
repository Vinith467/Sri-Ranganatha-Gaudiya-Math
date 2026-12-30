const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || '';
const UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || '';

export const isCloudinaryConfigured = Boolean(CLOUD_NAME);

const MAX_DIRECT_VIDEO_BYTES = 95 * 1024 * 1024; // Cloudinary free plan unsigned upload cap (~100 MB)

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
 * Uploads an image or video file directly from the browser to Cloudinary using an unsigned preset.
 * Uses XMLHttpRequest so large videos report real-time upload progress and clearer error messages.
 */
export function uploadToCloudinary(file, folder = 'sri-ranganatha-gaudiya-math', { onProgress } = {}) {
  if (!CLOUD_NAME || !UPLOAD_PRESET) {
    return Promise.reject(
      new Error(
        'Cloudinary is not configured. Set VITE_CLOUDINARY_CLOUD_NAME and VITE_CLOUDINARY_UPLOAD_PRESET.'
      )
    );
  }

  const isVideo = Boolean(file?.type?.startsWith('video/'));
  if (isVideo && file.size > MAX_DIRECT_VIDEO_BYTES) {
    const sizeMb = Math.round(file.size / (1024 * 1024));
    return Promise.reject(
      new Error(
        `Video file is ${sizeMb} MB (exceeds Cloudinary's 100 MB direct upload limit). Please upload it to YouTube (Unlisted or Public) and paste the link instead.`
      )
    );
  }

  const resourceType = isVideo ? 'video' : 'auto';
  const endpoint = `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/${resourceType}/upload`;

  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', UPLOAD_PRESET);
  if (folder) formData.append('folder', folder);

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', endpoint, true);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && typeof onProgress === 'function') {
        const pct = Math.min(99, Math.round((event.loaded / event.total) * 100));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          if (typeof onProgress === 'function') onProgress(100);
          resolve(JSON.parse(xhr.responseText));
        } catch {
          reject(new Error('Upload finished, but the server returned an unreadable response.'));
        }
        return;
      }

      let serverMsg = '';
      try {
        const parsed = JSON.parse(xhr.responseText);
        serverMsg = parsed?.error?.message || '';
      } catch {
        serverMsg = xhr.responseText?.slice(0, 180) || '';
      }

      if (isVideo) {
        reject(
          new Error(
            serverMsg
              ? `Video upload failed: ${serverMsg}. You can also upload to YouTube and paste the link.`
              : `Video upload failed (HTTP ${xhr.status}). Try uploading to YouTube and pasting the link instead.`
          )
        );
      } else {
        reject(new Error(`Cloudinary upload failed: ${serverMsg || `HTTP ${xhr.status}`}`));
      }
    };

    xhr.onerror = () => {
      if (isVideo) {
        reject(
          new Error(
            'Video upload failed due to a network interruption or file-size restriction. Please upload the video to YouTube (Unlisted or Public) and paste the link in the URL box.'
          )
        );
      } else {
        reject(new Error('Network error while uploading image to Cloudinary. Please try again.'));
      }
    };

    xhr.ontimeout = () => {
      reject(
        new Error(
          'Upload timed out. For large videos, upload to YouTube and paste the link in the URL field.'
        )
      );
    };

    xhr.timeout = isVideo ? 180000 : 60000;
    xhr.send(formData);
  });
}
