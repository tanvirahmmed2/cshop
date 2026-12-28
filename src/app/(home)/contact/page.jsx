import ContactForm from '@/components/home/forms/Contact';

export default function ContactPage() {
  return (
    <div className="w-full flex-1 px-4 lg:px-8 py-8 space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold text-[var(--fg)]">Contact Us</h1>
        <p className="text-sm text-[var(--fg-muted)]">Send us a message and our team will respond shortly.</p>
      </div>
      <div className="magic-card p-6 sm:p-8">
        <ContactForm contactType="general" />
      </div>
    </div>
  );
}
