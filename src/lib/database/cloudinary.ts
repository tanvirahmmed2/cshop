import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary';

let configured = false;

export interface UploadImageOptions {
  folder?: string;
  resourceType?: 'image' | 'video' | 'raw' | 'auto';
  overwrite?: boolean;
  transformation?: any;
}

export interface UploadedImageResult {
  url: string;
  publicId: string;
  width: number;
  height: number;
  format: string;
  bytes: number;
}

function ensureConfigured(): boolean {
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

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

export async function uploadImage(
  fileInput: string,
  options: UploadImageOptions = {}
): Promise<UploadedImageResult> {
  if (!ensureConfigured()) {
    throw new Error('Cloudinary is not configured. Set CLOUDINARY_* environment variables.');
  }
  const folder = options.folder || process.env.CLOUDINARY_FOLDER || 'monihari';
  const result: UploadApiResponse = await cloudinary.uploader.upload(fileInput, {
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

export async function deleteImage(publicId?: string | null, resourceType: 'image' | 'video' | 'raw' = 'image') {
  if (!publicId || !ensureConfigured()) return { skipped: true };
  return cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
}

export async function verifyCloudinary() {
  if (!ensureConfigured()) {
    return { configured: false, verified: false, error: 'CLOUDINARY_* environment variables are missing.' };
  }
  try {
    const res = await cloudinary.api.ping();
    return { configured: true, verified: res?.status === 'ok', status: res?.status, error: null };
  } catch (err: any) {
    const message =
      err?.error?.message ||
      err?.message ||
      (typeof err === 'object' ? JSON.stringify(err) : String(err));
    return { configured: true, verified: false, error: message };
  }
}

export default cloudinary;
