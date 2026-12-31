import ContactForm from '@/components/home/forms/Contact';

export default function RequestPage() {
  return (
    <div className="w-full flex-1 px-4 lg:px-8 py-8 space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold text-[var(--fg)]">Submit a Request</h1>
        <p className="text-sm text-[var(--fg-muted)]">Request a product, wholesale quote, or custom service.</p>
      </div>
      <div className="magic-card p-6 sm:p-8">
        <ContactForm contactType="request" />
      </div>
    </div>
  );
}
