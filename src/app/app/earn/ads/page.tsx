"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useApi } from "@/components/ui";
import { launchRewardedAd, launchMonetagRewarded } from "@/components/AdReward";
import { fmt, timeAgo, DesignerState } from "@/components/earn/designer";

/**
 * Designer Rewarded Ad Center (aime_rewarded_ad_center.html) applied
 * exactly, wired to real provider status (/api/ads/status) and the
 * Monetag/AdsGram SDK trigger in AdReward. Rewards credit ONLY via the
 * provider's verified server postback; when no provider is configured /
 * activated the designer cards show the honest unavailable state and the
 * modal never simulates a reward.
 */
export default function AdCenter() {
  const api = useApi<any>("/api/ads/status");
  const [modal, setModal] = useState<null | { provider: any; phase: "loading" | "waiting" | "done" | "error"; message: string; credited?: boolean }>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const activeAttemptRef = useRef(false);
  const baselineRewardsRef = useRef<Set<string>>(new Set());

  useEffect(() => () => { if (pollRef.current) clearInterval(pollRef.current); }, []);

  if (api.loading) return <DesignerState title="Rewarded Ad Center" message="Loading ad providers…" />;
  if (api.error) return <DesignerState title="Rewarded Ad Center" message={api.error} />;

  const providers: any[] = api.data.providers ?? [];
  const byId = (id: string) => providers.find((p) => p.id === id);
  const adsgram = byId("adsgram");
  const monetag = byId("monetag");
  const partner = byId("direct_sponsor")?.available ? byId("direct_sponsor") : byId("offerwall");
  const recent: any[] = api.data.recentRewards ?? [];
  const capReached = api.data.remainingToday <= 0;
  const cooldownUntil = api.data.nextAvailableAt ? new Date(api.data.nextAvailableAt).getTime() : 0;
  const inCooldown = cooldownUntil > Date.now();

  const openAd = async (provider: any, format: "interstitial" | "popup" = "interstitial") => {
    if (!provider?.available || activeAttemptRef.current) return;
    activeAttemptRef.current = true;
    baselineRewardsRef.current = new Set<string>((api.data.recentRewards ?? []).map((r: any) => String(r.id)));
    setModal({ provider, phase: "loading", message: "Loading sponsored ad…" });
    try {
      const attempt = provider.id === "monetag" ? await launchMonetagRewarded(format) : null;
      if (attempt) { try { sessionStorage.setItem("aime:pending-ad-ymid", attempt.ymid); window.dispatchEvent(new CustomEvent("aime:pending-ad")); } catch {} }
      if (!attempt) await launchRewardedAd(provider.id);
      setModal({ provider, phase: "waiting", message: "Ad finished. Waiting for provider verification…" });
      // Check verified ledger activity rather than another provider's total count.
      // A postback may arrive during the SDK promise; capture history before showing.
      const beforeIds = baselineRewardsRef.current;
      let tries = 0;
      let checking = false;
      pollRef.current = setInterval(async () => {
        if (checking) return;
        checking = true;
        try {
          tries++;
          const r = await fetch(attempt ? `/api/ads/status?ymid=${encodeURIComponent(attempt.ymid)}` : "/api/ads/status", { cache: "no-store" }).then((x) => x.json()).catch(() => null);
          const freshReward = r?.ok && (attempt ? (r.reward?.status === "verified" && r.reward.amount > 0 ? r.reward : null) : (r.recentRewards ?? []).find((item: any) =>
            !beforeIds.has(String(item.id)) && Number(item.amount) > 0 && item.status === "verified"
          ));
          if (freshReward) {
            if (pollRef.current) clearInterval(pollRef.current);
            activeAttemptRef.current = false;
            setModal({ provider, phase: "done", credited: true, message: `Verified! +${fmt(freshReward.amount)} PTS credited` });
            try { if (attempt && sessionStorage.getItem("aime:pending-ad-ymid") === attempt.ymid) sessionStorage.removeItem("aime:pending-ad-ymid"); } catch {}
            window.dispatchEvent(new CustomEvent("aime:checkin"));
            api.reload();
          } else if (attempt && r?.reward?.status === "no_credit") {
            if (pollRef.current) clearInterval(pollRef.current);
            activeAttemptRef.current = false;
            setModal({ provider, phase: "error", message: "Server recorded this ad without a reward. Cooldown, daily limit or placement rules may apply." });
            api.reload();
          } else if (tries >= 24) {
            if (pollRef.current) clearInterval(pollRef.current);
            activeAttemptRef.current = false;
            setModal({ provider, phase: "done", credited: false, message: "No verified reward received yet. If Monetag confirms later, points will appear in your history." });
            api.reload();
          }
        } finally {
          checking = false;
        }
      }, 5000);
    } catch (e) {
      activeAttemptRef.current = false;
      setModal({ provider, phase: "error", message: e instanceof Error ? e.message : "No ad available right now." });
    }
  };

  const closeModal = () => {
    // Verification tracking continues in background (poll + pending-ymid
    // tracker in the shell); closing the modal never cancels the reward check.
    setModal(null); api.reload();
  };

  const providerMeta = (p: any) => !p?.available
    ? "No inventory in your region"
    : `+${fmt(p.rewardPoints)} PTS · ${Math.max(0, p.dailyCap - p.todayCount)} left today`;
  const watchDisabled = (p: any) => !p?.available || capReached || inCooldown || activeAttemptRef.current;

  return (
    <>

      {/* Task Flow Header */}
      <header className="sticky top-0 z-20 -mx-4 flex items-center justify-between px-page-margin py-gutter-md bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant dark:border-dark-outline-variant">
        <Link href="/app/earn" aria-label="Back to Earn Hub" className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface">
          <span className="material-symbols-outlined text-[20px]">arrow_back</span>
        </Link>
        <span className="font-title text-title-md">Rewarded Ad Center</span>
        <span className="px-gutter-sm py-0.5 rounded-full bg-dark-surface-container border border-dark-outline-variant">
          <span className="font-label text-label-sm text-brand-lime">Voluntary</span>
        </span>
      </header>


        {/* Sponsored Banner */}
        <section className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm text-dark-primary">SPONSORED REVENUE ENGINE</span>
            <span className="font-label text-label-md text-brand-gold tabular-nums">{api.data.todayCount} / {api.data.dailyCap} Daily Slots</span>
          </div>
          <h1 className="font-headline text-headline-md">Watch &amp; Fund the Reserve</h1>
          <p className="font-body text-body-md text-dark-on-surface-variant">Every voluntary ad view generates verified revenue that funds the Season 1 community reward reserve.</p>
          {!api.data.anyAvailable && (
            <p className="font-label text-label-sm text-warning">{api.data.note}</p>
          )}
          {api.data.anyAvailable && capReached && (
            <p className="font-label text-label-sm text-warning">Daily ad cap reached. New slots open tomorrow.</p>
          )}
          {api.data.anyAvailable && !capReached && inCooldown && (
            <p className="font-label text-label-sm text-warning">Cooldown active — next ad available at {new Date(cooldownUntil).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}.</p>
          )}
        </section>

        {/* Provider 1: Direct Partner Video (hidden until available) */}
        {adsgram?.available && (
        <section className="flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-title-lg">Sponsored Spotlights</h2>
            <span className={`font-label text-label-md ${adsgram?.available ? "text-success" : "text-dark-on-surface-variant"}`}>
              {adsgram?.available ? "Available" : "Unavailable"}
            </span>
          </div>

          <article className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-start justify-between gap-gutter-md">
              <div className="flex items-center gap-gutter-md">
                <div className="w-11 h-11 rounded-xl bg-brand-lime/15 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-brand-lime text-[22px]">smart_display</span>
                </div>
                <div>
                  <span className="font-label text-label-sm text-dark-on-surface-variant">SPONSORED · ADSGRAM</span>
                  <h3 className="font-title text-title-md">Solana Mobile Ecosystem</h3>
                  <p className="font-label text-label-md text-brand-gold tabular-nums">
                    {adsgram?.available ? `+${fmt(adsgram.rewardPoints)} PTS · 15s–30s` : "No inventory in your region"}
                  </p>
                </div>
              </div>
            </div>
            <button type="button" disabled={watchDisabled(adsgram)} onClick={() => openAd(adsgram)}
              className={`w-full py-gutter-md rounded-full bg-dark-secondary-container text-dark-on-secondary-container ${watchDisabled(adsgram) ? "opacity-40" : ""}`}>
              <span className="font-label text-label-lg">{adsgram?.available ? "Watch Advertisement" : "Unavailable"}</span>
            </button>
          </article>
        </section>
        )}

        {/* Provider 2 & Unavailable State */}
        <section className="flex flex-col gap-gutter-sm">
          <h2 className="font-headline text-title-lg">Ad Providers</h2>

          <article className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-md">
              <div className="w-10 h-10 rounded-lg bg-brand-violet/20 flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-dark-primary text-[20px]">play_circle</span>
              </div>
              <div>
                <h3 className="font-title text-title-md">Monetag Rewarded</h3>
                <p className="font-label text-label-md text-brand-gold tabular-nums">{providerMeta(monetag)}</p>
              </div>
            </div>
            {monetag?.available ? (
              <span className="flex flex-col gap-gutter-xs shrink-0">
                <button type="button" disabled={watchDisabled(monetag)} onClick={() => openAd(monetag)}
                  className={`px-gutter-lg py-gutter-xs rounded-full bg-dark-surface-container-high border border-dark-outline-variant ${watchDisabled(monetag) ? "opacity-40" : ""}`}>
                  <span className="font-label text-label-md">Watch</span>
                </button>
                <button type="button" disabled={watchDisabled(monetag)} onClick={() => openAd(monetag, "popup")}
                  className={`px-gutter-lg py-gutter-xs rounded-full bg-dark-surface-container-high border border-dark-outline-variant ${watchDisabled(monetag) ? "opacity-40" : ""}`}>
                  <span className="font-label text-label-md">Popup</span>
                </button>
              </span>
            ) : (
              <span className="px-gutter-md py-gutter-xs rounded-full bg-dark-surface-container-high text-dark-on-surface-variant">
                <span className="font-label text-label-sm">Unavailable</span>
              </span>
            )}
          </article>

          {partner?.available && (
          <article className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-lg flex items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-md">
              <div className="w-10 h-10 rounded-lg bg-dark-surface-container-high flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-dark-on-surface-variant text-[20px]">{partner?.available ? "play_circle" : "hourglass_disabled"}</span>
              </div>
              <div>
                <h3 className="font-title text-title-md">Partner Network B</h3>
                <p className={`font-label text-label-md ${partner?.available ? "text-brand-gold tabular-nums" : "text-dark-on-surface-variant"}`}>{providerMeta(partner)}</p>
              </div>
            </div>
            {partner?.available ? (
              <button type="button" disabled={watchDisabled(partner)} onClick={() => openAd(partner)}
                className={`px-gutter-lg py-gutter-xs rounded-full bg-dark-surface-container-high border border-dark-outline-variant ${watchDisabled(partner) ? "opacity-40" : ""}`}>
                <span className="font-label text-label-md">Watch</span>
              </button>
            ) : (
              <span className="px-gutter-md py-gutter-xs rounded-full bg-dark-surface-container-high text-dark-on-surface-variant">
                <span className="font-label text-label-sm">Unavailable</span>
              </span>
            )}
          </article>
          )}
          {(!adsgram?.available || !partner?.available) && (
            <p className="font-label text-label-sm text-dark-on-surface-variant px-gutter-xs">More ad partners coming soon.</p>
          )}
        </section>

        {/* Recent Ad History */}
        <section className="flex flex-col gap-gutter-sm">
          <h2 className="font-headline text-title-lg">Recent Ad Rewards</h2>
          <div className="rounded-xl bg-dark-surface-container border border-dark-outline-variant divide-y divide-dark-outline-variant">
            {recent.length === 0 ? (
              <div className="p-gutter-md flex items-center justify-between">
                <div>
                  <span className="font-title text-title-md block">No ad rewards yet</span>
                  <span className="font-label text-label-sm text-dark-on-surface-variant">
                    {api.data.anyAvailable ? "Watch a rewarded ad to earn your first ad points." : "Rewards appear here once a provider is live and verified."}
                  </span>
                </div>
                <span className="font-label text-label-lg text-brand-gold tabular-nums">+0 PTS</span>
              </div>
            ) : recent.map((r: any) => (
              <div key={r.id} className="p-gutter-md flex items-center justify-between">
                <div>
                  <span className="font-title text-title-md block">{r.title}</span>
                  <span className="font-label text-label-sm text-dark-on-surface-variant">
                    {r.status === "verified" ? "Verified" : r.status} · {timeAgo(r.createdAt)}
                  </span>
                </div>
                <span className="font-label text-label-lg text-brand-gold tabular-nums">+{fmt(r.amount)} PTS</span>
              </div>
            ))}
          </div>
        </section>
      {/* Interactive Ad Watch & Verification Modal */}
      {modal && (
        <div className="fixed inset-0 z-40 bg-dark-surface-container-lowest/95 flex items-center justify-center p-page-margin">
          <div className="w-full max-w-[358px] rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-md text-center">
            <span className="font-label text-label-sm text-brand-lime">SPONSORED PREVIEW</span>
            <h2 className="font-headline text-headline-md">{modal.provider.name} Rewarded</h2>
            <div className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-xl flex flex-col items-center gap-gutter-sm">
              <span className={`material-symbols-outlined text-[40px] ${modal.phase === "done" && modal.credited ? "text-success" : modal.phase === "error" ? "text-dark-error" : "text-dark-primary"}`}>
                {modal.phase === "done" && modal.credited ? "check_circle" : modal.phase === "error" ? "error" : "smart_display"}
              </span>
              <span className="font-body text-body-md text-dark-on-surface-variant tabular-nums">{modal.message}</span>
            </div>
            <button type="button" onClick={closeModal} disabled={modal.phase === "loading"}
              className={`w-full py-gutter-md rounded-full bg-dark-secondary-container text-dark-on-secondary-container ${modal.phase === "loading" ? "opacity-40" : ""}`}>
              <span className="font-label text-label-lg">
                {modal.phase === "loading" ? "Please wait..."
                  : modal.phase === "waiting" ? "Close — verification continues"
                  : modal.phase === "done" && modal.credited ? "Done"
                  : "Close"}
              </span>
            </button>
          </div>
        </div>
      )}
    </>
  );
}
