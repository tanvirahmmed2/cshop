import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

const patchSchema = z.object({
  status: z.enum(['pending', 'under_review', 'approved', 'rejected', 'withdrawn']),
  review_note: z.string().trim().max(2000).optional().or(z.literal('')),
});

export async function GET(_request, { params }) {
  try {
    const auth = await requireAdminPermission('applications.manage');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    const res = await query(
      `SELECT a.id, a.application_number, a.branch_id, b.name AS branch_name, a.applicant_type, a.applicant_id,
              a.applicant_name, a.applicant_email, a.applicant_phone, a.application_type, a.subject, a.description,
              a.start_date, a.end_date, a.attachments, a.status, a.reviewed_by, a.reviewed_at, a.review_note, a.created_at
       FROM applications a LEFT JOIN branches b ON b.id = a.branch_id
       WHERE a.id = $1 AND a.deleted_at IS NULL LIMIT 1`,
      [id]
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Application not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/applications/[id]:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  try {
    const auth = await requireAdminPermission('applications.manage');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const res = await query(
      `UPDATE applications SET status = $1, review_note = $2, reviewed_by = $3, reviewed_at = NOW(), updated_at = NOW()
       WHERE id = $4 AND deleted_at IS NULL
       RETURNING id, application_number, status, review_note, reviewed_at`,
      [d.status, d.review_note || null, auth.admin.id, id]
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Application not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'applications', action: d.status, entityType: 'applications', entityId: id, request });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}

export async function DELETE(_request, { params }) {
  try {
    const auth = await requireAdminPermission('applications.manage');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    await query(`UPDATE applications SET deleted_at = NOW() WHERE id = $1`, [id]);
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}
