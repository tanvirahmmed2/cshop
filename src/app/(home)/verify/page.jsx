import UserVerifyForm from '@/components/user/auth/bars/Verify';

export default function VerifyAccountPage() {
  return (
    <div className="w-full flex-1 min-h-[70vh] flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-lg border border-[var(--border)] bg-[var(--bg)] p-6 sm:p-7 space-y-5">
        <h1 className="text-xl font-medium text-[var(--fg)]">Verify your account</h1>
        <UserVerifyForm />
      </div>
    </div>
  );
}
