import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { normalizePhone } from '@/lib/phone';

const contactSchema = z.object({
  full_name: z.string().trim().min(2, 'Name is required').max(150),
  email: z.string().trim().email().optional().or(z.literal('')),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
  subject: z.string().trim().min(2, 'Subject is required').max(200),
  message: z.string().trim().min(5, 'Message is required').max(5000),
  contact_type: z.enum(['general', 'request', 'report', 'complaint', 'feedback', 'wholesale']).default('general'),
});

export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = contactSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Validation failed.' }, { status: 422 });
    }
    const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || request.headers.get('x-real-ip') || null;
    const code = `CNT-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const res = await query(
      `INSERT INTO contacts (request_code, contact_type, full_name, email, phone, subject, message, ip_address)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       RETURNING id, request_code, contact_type, status, created_at`,
      [code, parsed.data.contact_type, parsed.data.full_name, parsed.data.email || null, normalizePhone(parsed.data.phone), parsed.data.subject, parsed.data.message, ip]
    );
    return NextResponse.json({ ok: true, message: 'Message submitted.', data: res.rows[0] }, { status: 201 });
  } catch (err) {
    console.error('[home/contact:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
