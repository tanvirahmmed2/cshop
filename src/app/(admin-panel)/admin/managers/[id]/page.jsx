export default async function Page() {
  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-semibold">Managers</h2>
      <div className="magic-card p-6 text-sm text-[var(--fg-muted)]">
        Connected route: <code>/api/admin/managers</code>
      </div>
    </div>
  );
}
