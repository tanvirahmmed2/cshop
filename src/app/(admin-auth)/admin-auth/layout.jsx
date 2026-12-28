export const metadata = { title: 'Admin Auth' };

export default function AdminAuthLayout({ children }) {
  return (
    <div className="min-h-screen magic-grid-bg bg-[var(--bg-subtle)] flex items-center justify-center p-4">
      {children}
    </div>
  );
}
