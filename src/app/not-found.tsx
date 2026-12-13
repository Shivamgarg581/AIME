import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="font-label text-label-lg text-[#B8FF2E]">404</p>
      <h1 className="font-headline text-headline-md">Page not found</h1>
      <p className="font-body text-body-md text-dark-on-surface-variant max-w-md">
        This page does not exist or has moved.
      </p>
      <div className="flex gap-3">
        <Link href="/" className="px-5 py-2.5 rounded-full bg-[#B8FF2E] text-black font-label text-label-lg">
          Go home
        </Link>
        <Link href="/app" className="px-5 py-2.5 rounded-full border border-white/20 font-label text-label-lg">
          Open AIME
        </Link>
      </div>
    </main>
  );
}
