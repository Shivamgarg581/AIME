export default function Loading() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center" role="status" aria-live="polite">
      <div className="h-10 w-10 rounded-full border-2 border-white/20 border-t-[#B8FF2E] animate-spin" aria-hidden="true" />
      <p className="font-body text-body-md text-dark-on-surface-variant">Loading AIME…</p>
    </main>
  );
}
