import ContactForm from '@/components/home/forms/Contact';

export default function RequestPage() {
  return (
    <div className="max-w-2xl mx-auto px-4 py-10 space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold text-[var(--fg)]">Submit a Request</h1>
        <p className="text-sm text-[var(--fg-muted)]">Request a product, wholesale quote, or branch service.</p>
      </div>
      <div className="magic-card p-6 sm:p-8">
        <ContactForm contactType="request" />
      </div>
    </div>
  );
}
