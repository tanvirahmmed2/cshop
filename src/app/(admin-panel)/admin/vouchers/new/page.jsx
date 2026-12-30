import Link from 'next/link';
import VouchersForm from '@/components/admin/panel/forms/Vouchers';

export default function NewVouchersPage() {
  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">New Voucher</h1>
          <p className="panel-subtitle">Create a discount voucher.</p>
        </div>
        <Link href="/admin/vouchers" className="magic-btn-secondary">
          Back
        </Link>
      </div>

      <div className="panel-card">
        <VouchersForm />
      </div>
    </div>
  );
}
