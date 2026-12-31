'use client';

export default function StaffExpensesPage() {
  return (
    <div className="panel-page">
      <div className="panel-card p-6 space-y-2">
        <h1 className="panel-title">Expenses Restricted</h1>
        <p className="text-sm text-[var(--fg-muted)]">
          Only administrators and managers are authorized to create and manage expenses.
        </p>
      </div>
    </div>
  );
}
