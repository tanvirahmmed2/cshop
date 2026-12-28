import { v2 as cloudinary } from 'cloudinary';

let configured = false;

function ensureConfigured() {
  if (configured) return true;
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) return false;
  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });
  configured = true;
  return true;
}

export function isCloudinaryConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

export async function uploadImage(fileInput, options = {}) {
  if (!ensureConfigured()) {
    throw new Error('Cloudinary is not configured. Set CLOUDINARY_* environment variables.');
  }
  const folder = options.folder || process.env.CLOUDINARY_FOLDER || 'monihari';
  const result = await cloudinary.uploader.upload(fileInput, {
    folder,
    resource_type: options.resourceType || 'image',
    overwrite: Boolean(options.overwrite),
    transformation: options.transformation,
  });
  return {
    url: result.secure_url,
    publicId: result.public_id,
    width: result.width,
    height: result.height,
    format: result.format,
    bytes: result.bytes,
  };
}

export async function deleteImage(publicId, resourceType = 'image') {
  if (!publicId || !ensureConfigured()) return { skipped: true };
  return cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
}

export default cloudinary;
