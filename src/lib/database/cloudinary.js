import { v2 as cloudinary } from 'cloudinary';
let configuredKey = '';
function resolveCloudinaryConfig() {
    const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
    const apiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
    const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();
    const folder = (process.env.CLOUDINARY_FOLDER || 'monihari').trim() || 'monihari';
    return { cloudName, apiKey, apiSecret, folder };
}
function ensureConfigured() {
    const { cloudName, apiKey, apiSecret } = resolveCloudinaryConfig();
    if (!cloudName || !apiKey || !apiSecret)
        return false;
    const nextKey = `${cloudName}:${apiKey}:${apiSecret}`;
    if (configuredKey !== nextKey) {
        cloudinary.config({
            cloud_name: cloudName,
            api_key: apiKey,
            api_secret: apiSecret,
            secure: true,
        });
        configuredKey = nextKey;
    }
    return true;
}
export function isCloudinaryConfigured() {
    const { cloudName, apiKey, apiSecret } = resolveCloudinaryConfig();
    return Boolean(cloudName && apiKey && apiSecret);
}
export async function uploadImage(fileInput, options = {}) {
    if (!ensureConfigured()) {
        throw new Error('Cloudinary is not configured. Set CLOUDINARY_* environment variables.');
    }
    const { folder: defaultFolder } = resolveCloudinaryConfig();
    const folder = (options.folder || defaultFolder).trim();
    const result = await cloudinary.uploader.upload(fileInput, {
        folder,
        ...(options.publicId ? { public_id: options.publicId } : {}),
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
    if (!publicId || !ensureConfigured())
        return { skipped: true };
    return cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
}
export async function verifyCloudinary() {
    if (!ensureConfigured()) {
        return {
            configured: false,
            verified: false,
            error: 'CLOUDINARY_* environment variables are missing.',
        };
    }
    try {
        const res = await cloudinary.api.ping();
        return {
            configured: true,
            verified: res?.status === 'ok',
            status: res?.status,
            error: null,
        };
    }
    catch (err) {
        const message = err?.error?.message ||
            err?.message ||
            (typeof err === 'object' ? JSON.stringify(err) : String(err));
        return { configured: true, verified: false, error: message };
    }
}
export default cloudinary;
