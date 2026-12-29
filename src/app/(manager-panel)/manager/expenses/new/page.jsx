import Link from 'next/link';
import ExpensesForm from '@/components/manager/panel/forms/Expenses';

export default function NewExpensesPage() {
  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="panel-title">New Expense</h1>
        <Link href="/manager/expenses" className="magic-btn-secondary">Back</Link>
      </div>
      <div className="panel-card">
        <ExpensesForm />
      </div>
    </div>
  );
}

