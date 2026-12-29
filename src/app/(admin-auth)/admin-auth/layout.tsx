export const metadata = {
  title: 'Admin Auth',
  description: 'Secure administrator authentication portal for Monihari.',
};

export default function AdminAuthLayout({ children }) {
  return (
    <div className="min-h-screen magic-grid-bg bg-[var(--bg-subtle)] flex items-center justify-center p-4">
      {children}
    </div>
  );
}
