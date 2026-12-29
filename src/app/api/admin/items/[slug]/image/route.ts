import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { isCloudinaryConfigured, uploadImage } from '@/lib/database/cloudinary';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

export async function POST(request, { params }) {
  try {
    const auth = await requireAdminPermission('products.manage');
    if (!auth.ok) return auth.response;
    const { slug } = await params;

    if (!isCloudinaryConfigured()) {
      return NextResponse.json({ ok: false, error: 'Cloudinary is not configured in .env.' }, { status: 503 });
    }

    const pRes = await query(`SELECT id FROM products WHERE slug = $1 AND deleted_at IS NULL LIMIT 1`, [slug]);
    const product = pRes.rows[0];
    if (!product) return NextResponse.json({ ok: false, error: 'Product not found.' }, { status: 404 });

    const formData = await request.formData();
    const file = formData.get('file');
    let variantId = formData.get('variant_id') ? String(formData.get('variant_id')) : null;
    const isPrimary = String(formData.get('is_primary') || 'false') === 'true';

    if (!file || typeof file === 'string') {
      return NextResponse.json({ ok: false, error: 'Image file is required.' }, { status: 400 });
    }
    if (!variantId) {
      const defVar = await query(
        `SELECT id FROM product_variants WHERE product_id = $1 AND deleted_at IS NULL ORDER BY is_default DESC, sort_order ASC LIMIT 1`,
        [product.id]
      );
      variantId = defVar.rows[0]?.id || null;
    }
    if (!variantId) return NextResponse.json({ ok: false, error: 'Product has no variant to attach image to.' }, { status: 400 });

    const bytes = await file.arrayBuffer();
    const base64 = Buffer.from(bytes).toString('base64');
    const dataUri = `data:${file.type || 'image/jpeg'};base64,${base64}`;

    const uploaded = await uploadImage(dataUri, { folder: `${process.env.CLOUDINARY_FOLDER || 'monihari'}/products` });
    const imgRes = await query(
      `INSERT INTO product_variant_images (variant_id, product_id, image_url, public_id, is_primary)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, variant_id, product_id, image_url, public_id, is_primary, created_at`,
      [variantId, product.id, uploaded.url, uploaded.publicId, isPrimary]
    );
    await logAdminActivity({ account: auth.admin, module: 'items', action: 'upload_image', entityType: 'product_variant_images', entityId: imgRes.rows[0].id, request });
    return NextResponse.json({ ok: true, data: imgRes.rows[0] }, { status: 201 });
  } catch (err) {
    console.error('[api/admin/items/[slug]/image:POST]', err.message);
    return NextResponse.json({ ok: false, error: err.message || 'Image upload failed.' }, { status: 500 });
  }
}
