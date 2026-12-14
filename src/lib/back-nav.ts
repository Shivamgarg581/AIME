/**
 * Back-button policy for Mini App sub-pages.
 * Top-level tabs (bottom nav) and pages that already render their own
 * designer sub-header get no extra button; the rest get a consistent
 * shell-level back button.
 */
export const BACK_FALLBACKS: Record<string, { href: string; label: string }> = {
  "/app/achievements": { href: "/app/profile", label: "Back to Profile" },
  "/app/marketplace": { href: "/app/earn", label: "Back to Earn Hub" },
  "/app/privacy": { href: "/app/profile", label: "Back to Profile" },
  "/app/referrals": { href: "/app/profile", label: "Back to Profile" },
  "/app/roadmap": { href: "/app/airdrop", label: "Back to Airdrop" },
  "/app/settings": { href: "/app/profile", label: "Back to Profile" },
  "/app/terms": { href: "/app/profile", label: "Back to Profile" },
};

export function backFallbackFor(path: string) {
  return BACK_FALLBACKS[path] ?? null;
}
