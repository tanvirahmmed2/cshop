import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { deleteImage, isCloudinaryConfigured, uploadImage } from '@/lib/database/cloudinary';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

export async function POST(request, { params }) {
  try {
    const auth = await requireAdminPermission('categories.manage');
    if (!auth.ok) return auth.response;
    const { slug } = await params;

    if (!isCloudinaryConfigured()) {
      return NextResponse.json({ ok: false, error: 'Cloudinary is not configured in .env.' }, { status: 503 });
    }

    const existing = await query(`SELECT id, image_public_id FROM categories WHERE slug = $1 AND deleted_at IS NULL LIMIT 1`, [slug]);
    if (!existing.rows[0]) return NextResponse.json({ ok: false, error: 'Category not found.' }, { status: 404 });

    const formData = await request.formData();
    const file = formData.get('file');
    if (!file || typeof file === 'string') {
      return NextResponse.json({ ok: false, error: 'Image file is required.' }, { status: 400 });
    }
    const bytes = await file.arrayBuffer();
    const base64 = Buffer.from(bytes).toString('base64');
    const dataUri = `data:${file.type || 'image/png'};base64,${base64}`;

    const uploaded = await uploadImage(dataUri, { folder: `${process.env.CLOUDINARY_FOLDER || 'monihari'}/categories` });
    if (existing.rows[0].image_public_id) {
      await deleteImage(existing.rows[0].image_public_id).catch(() => {});
    }

    const res = await query(
      `UPDATE categories SET image_url = $1, image_public_id = $2, updated_at = NOW() WHERE id = $3
       RETURNING id, name, slug, image_url, image_public_id`,
      [uploaded.url, uploaded.publicId, existing.rows[0].id]
    );
    await logAdminActivity({ account: auth.admin, module: 'category', action: 'upload_image', entityType: 'categories', entityId: existing.rows[0].id, request });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch (err) {
    console.error('[api/admin/category/[slug]/image:POST]', err.message);
    return NextResponse.json({ ok: false, error: err.message || 'Image upload failed.' }, { status: 500 });
  }
}
