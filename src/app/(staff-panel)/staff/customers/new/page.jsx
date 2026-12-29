import Link from 'next/link';
import CustomersForm from '@/components/staff/panel/forms/Customers';

export default function NewCustomersPage() {
  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="panel-title">New Customer</h1>
        <Link href="/staff/customers" className="magic-btn-secondary">Back</Link>
      </div>
      <div className="panel-card">
        <CustomersForm />
      </div>
    </div>
  );
}

