import Link from 'next/link';
import VouchersForm from '@/components/admin/panel/forms/Vouchers';

export default function NewVouchersPage() {
  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="panel-title">New Voucher</h1>
        <Link href="/admin/vouchers" className="magic-btn-secondary">Back</Link>
      </div>
      <div className="panel-card">
        <VouchersForm />
      </div>
    </div>
  );
}

