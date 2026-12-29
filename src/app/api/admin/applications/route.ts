import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { requireAdminPermission } from '@/lib/middlewares/admin';

const patchSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(['pending', 'under_review', 'approved', 'rejected', 'withdrawn']),
  review_note: z.string().trim().max(2000).optional(),
});

export async function GET() {
  try {
    const auth = await requireAdminPermission('applications.manage');
    if (!auth.ok) return auth.response;
    const res = await query(
      `SELECT a.id, a.application_number, b.name AS branch_name, a.applicant_type, a.applicant_name,
              a.applicant_email, a.applicant_phone, a.application_type, a.subject, a.description,
              a.status, a.review_note, a.reviewed_at, a.created_at
       FROM applications a LEFT JOIN branches b ON b.id = a.branch_id
       WHERE a.deleted_at IS NULL ORDER BY a.created_at DESC`
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireAdminPermission('applications.manage');
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const res = await query(
      `UPDATE applications SET status = $1, review_note = $2, reviewed_by = $3, reviewed_at = NOW(), updated_at = NOW()
       WHERE id = $4 AND deleted_at IS NULL RETURNING *`,
      [parsed.data.status, parsed.data.review_note || null, auth.admin.id, parsed.data.id]
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Application not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}
