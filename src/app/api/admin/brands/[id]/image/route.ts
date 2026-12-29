import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { deleteImage, isCloudinaryConfigured, uploadImage } from '@/lib/database/cloudinary';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

export async function POST(request, { params }) {
  try {
    const auth = await requireAdminPermission('brands.manage');
    if (!auth.ok) return auth.response;
    const { id } = await params;

    if (!isCloudinaryConfigured()) {
      return NextResponse.json({ ok: false, error: 'Cloudinary is not configured in .env.' }, { status: 503 });
    }

    const existing = await query(`SELECT id, logo_public_id FROM brands WHERE id = $1 AND deleted_at IS NULL LIMIT 1`, [id]);
    if (!existing.rows[0]) return NextResponse.json({ ok: false, error: 'Brand not found.' }, { status: 404 });

    const formData = await request.formData();
    const file = formData.get('file');
    if (!file || typeof file === 'string') {
      return NextResponse.json({ ok: false, error: 'Image file is required.' }, { status: 400 });
    }
    const bytes = await file.arrayBuffer();
    const base64 = Buffer.from(bytes).toString('base64');
    const dataUri = `data:${file.type || 'image/png'};base64,${base64}`;

    const uploaded = await uploadImage(dataUri, { folder: `${process.env.CLOUDINARY_FOLDER || 'monihari'}/brands` });
    if (existing.rows[0].logo_public_id) {
      await deleteImage(existing.rows[0].logo_public_id).catch(() => {});
    }

    const res = await query(
      `UPDATE brands SET logo_url = $1, logo_public_id = $2, updated_at = NOW() WHERE id = $3
       RETURNING id, name, slug, logo_url, logo_public_id`,
      [uploaded.url, uploaded.publicId, id]
    );
    await logAdminActivity({ account: auth.admin, module: 'brands', action: 'upload_logo', entityType: 'brands', entityId: id, request });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch (err) {
    console.error('[api/admin/brands/[id]/image:POST]', err.message);
    return NextResponse.json({ ok: false, error: err.message || 'Image upload failed.' }, { status: 500 });
  }
}
