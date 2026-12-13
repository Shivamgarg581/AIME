"use client";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="font-headline text-headline-md">Something went wrong</h1>
      <p className="font-body text-body-md text-dark-on-surface-variant max-w-md">
        This page could not load. Your points and account are safe — please try again.
      </p>
      <div className="flex gap-3">
        <button type="button" onClick={reset}
          className="px-5 py-2.5 rounded-full bg-[#B8FF2E] text-black font-label text-label-lg">
          Try again
        </button>
        <a href="/" className="px-5 py-2.5 rounded-full border border-white/20 font-label text-label-lg">
          Go home
        </a>
      </div>
    </main>
  );
}
