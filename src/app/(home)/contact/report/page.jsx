import ReportForm from '@/components/home/forms/Report';

export default function ReportPage() {
  return (
    <div className="w-full flex-1 px-4 lg:px-8 py-8 space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold text-[var(--fg)]">Submit a Report</h1>
        <p className="text-sm text-[var(--fg-muted)]">Report an issue with an order, delivery, product, or branch.</p>
      </div>
      <div className="magic-card p-6 sm:p-8">
        <ReportForm />
      </div>
    </div>
  );
}
