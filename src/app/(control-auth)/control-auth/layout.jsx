export const metadata = {
  title: 'Control Auth',
  description: 'Authentication portal for Monihari branch managers and staff.',
};
export default function ControlAuthLayout({ children }) {
  return (
    <div className="min-h-screen magic-grid-bg bg-[var(--bg-subtle)] flex items-center justify-center p-4">
      {children}
    </div>
  );
}
