"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useApi } from "@/components/ui";
import { launchRewardedWithFallback, AdsgramTask } from "@/components/AdReward";
import { fmt, timeAgo, DesignerState } from "@/components/earn/designer";

/**
 * Designer Rewarded Ad Center applied exactly. AdsGram first, Monetag
 * fallback on no-fill. Points credit ONLY via verified server callbacks
 * matched to a pending intent; never simulated.
 */
export default function AdCenter() {
  const api = useApi<any>("/api/ads/status");
  const [modal, setModal] = useState<null | { phase: "loading" | "waiting" | "done" | "error"; message: string; credited?: boolean }>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => () => { if (pollRef.current) clearInterval(pollRef.current); }, []);

  if (api.loading) return <DesignerState title="Rewarded Ad Center" message="Loading ads…" />;
  if (api.error) return <DesignerState title="Rewarded Ad Center" message={api.error} />;

  const adsgram = (api.data.providers ?? []).find((p: any) => p.id === "adsgram");
  const monetag = (api.data.providers ?? []).find((p: any) => p.id === "monetag");
  const anyProvider = adsgram?.available ? adsgram : monetag;
  const recent: any[] = api.data.recentRewards ?? [];
  const mission: any[] = api.data.mission ?? [];
  const capReached = api.data.remainingToday <= 0;
  const cooldownUntil = api.data.nextAvailableAt ? new Date(api.data.nextAvailableAt).getTime() : 0;
  const inCooldown = cooldownUntil > Date.now();
  const watchDisabled = !(adsgram?.available || monetag?.available) || capReached || inCooldown;

  const openAd = async (placementKey = "watch_earn") => {
    if (watchDisabled) return;
    setModal({ phase: "loading", message: "Loading sponsored ad…" });
    try {
      const attempt = await launchRewardedWithFallback(placementKey);
      setModal({ phase: "waiting", message: `Ad finished. Waiting for ${attempt.provider} verification…` });
      let tries = 0;
      pollRef.current = setInterval(async () => {
        tries++;
        const r = await fetch(`/api/ads/status?intent=${encodeURIComponent(attempt.intentId)}`, { cache: "no-store" })
          .then((x) => x.json()).catch(() => null);
        if (r?.reward?.status === "verified" && r.reward.amount > 0) {
          if (pollRef.current) clearInterval(pollRef.current);
          setModal({ phase: "done", credited: true, message: `Verified! +${fmt(r.reward.amount)} PTS credited` });
          try { sessionStorage.removeItem("aime:pending-ad-intent"); } catch { /* ignore */ }
          window.dispatchEvent(new CustomEvent("aime:checkin"));
          api.reload();
        } else if (r?.reward?.status === "no_credit") {
          if (pollRef.current) clearInterval(pollRef.current);
          setModal({ phase: "error", message: "Server recorded this ad without a reward. Cooldown, daily limit or placement rules may apply." });
          api.reload();
        } else if (tries >= 24) {
          if (pollRef.current) clearInterval(pollRef.current);
          setModal({ phase: "done", credited: false, message: "No verified reward received yet. If the ad provider confirms later, points will appear in your history." });
          api.reload();
        }
      }, 5000);
    } catch (e) {
      setModal({ phase: "error", message: e instanceof Error ? e.message : "No ad available right now." });
    }
  };

  return (
    <>
      <header className="sticky top-0 z-20 -mx-4 flex items-center justify-between px-page-margin py-gutter-md bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant dark:border-dark-outline-variant">
        <Link href="/app/earn" aria-label="Back to Earn Hub" className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface">
          <span className="material-symbols-outlined text-[20px]">arrow_back</span>
        </Link>
        <span className="font-title text-title-md">Rewarded Ad Center</span>
        <span className="px-gutter-sm py-0.5 rounded-full bg-dark-surface-container border border-dark-outline-variant">
          <span className="font-label text-label-sm text-brand-lime">Voluntary</span>
        </span>
      </header>

      <section className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between">
          <span className="font-label text-label-sm text-dark-primary">SPONSORED REVENUE ENGINE</span>
          <span className="font-label text-label-md text-brand-gold tabular-nums">{api.data.todayCount} / {api.data.dailyTarget ?? 10} Daily Ads</span>
        </div>
        <h1 className="font-headline text-headline-md">Watch &amp; Fund the Reserve</h1>
        <p className="font-body text-body-md text-dark-on-surface-variant">Every voluntary ad view generates verified revenue that funds the Season 1 community reward reserve.</p>
        {!api.data.anyAvailable && <p className="font-label text-label-sm text-warning">{api.data.note}</p>}
        {api.data.anyAvailable && capReached && <p className="font-label text-label-sm text-warning">Daily ad cap reached. New slots open tomorrow.</p>}
        {api.data.anyAvailable && !capReached && inCooldown && (
          <p className="font-label text-label-sm text-warning">Cooldown active — next ad available at {new Date(cooldownUntil).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}.</p>
        )}
        {/* Daily ad mission progress */}
        <div className="flex items-center gap-gutter-sm pt-gutter-xs">
          {mission.map((m: any) => (
            <span key={m.milestone} className={`px-gutter-sm py-0.5 rounded-full border font-label text-label-sm tabular-nums ${m.reached ? "bg-brand-lime/15 text-brand-lime border-brand-lime/40" : "bg-dark-surface-container-high text-dark-on-surface-variant border-dark-outline-variant"}`}>
              {m.reached ? "✓ " : ""}{m.milestone} ads
            </span>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-title-lg">Sponsored Spotlights</h2>
          <span className={`font-label text-label-md ${anyProvider?.available ? "text-success" : "text-dark-on-surface-variant"}`}>
            {anyProvider?.available ? "Available" : "Unavailable"}
          </span>
        </div>
        <article className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex items-center gap-gutter-md">
            <div className="w-11 h-11 rounded-xl bg-brand-lime/15 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-brand-lime text-[22px]">smart_display</span>
            </div>
            <div>
              <span className="font-label text-label-sm text-dark-on-surface-variant">SPONSORED · ADSGRAM + MONETAG</span>
              <h3 className="font-title text-title-md">Watch &amp; Earn</h3>
              <p className="font-label text-label-md text-brand-gold tabular-nums">
                {anyProvider?.available ? `+${fmt(anyProvider.rewardPoints)} PTS · ${Math.max(0, anyProvider.dailyCap - anyProvider.todayCount)} left today` : "Ads coming soon"}
              </p>
            </div>
          </div>
          <button type="button" disabled={watchDisabled} onClick={() => openAd("watch_earn")}
            className={`w-full py-gutter-md rounded-full bg-dark-secondary-container text-dark-on-secondary-container ${watchDisabled ? "opacity-40" : ""}`}>
            <span className="font-label text-label-lg">{anyProvider?.available ? "Watch Advertisement" : "Unavailable"}</span>
          </button>
          <div className="grid grid-cols-2 gap-gutter-sm">
            <button type="button" disabled={watchDisabled} onClick={() => openAd("tap_energy_refill")}
              className={`py-gutter-sm rounded-full bg-dark-surface-container-high border border-dark-outline-variant ${watchDisabled ? "opacity-40" : ""}`}>
              <span className="font-label text-label-md">Energy Refill Ad</span>
            </button>
            <button type="button" disabled={watchDisabled} onClick={() => openAd("game_bonus")}
              className={`py-gutter-sm rounded-full bg-dark-surface-container-high border border-dark-outline-variant ${watchDisabled ? "opacity-40" : ""}`}>
              <span className="font-label text-label-md">Game Bonus Ad</span>
            </button>
          </div>
        </article>

        {/* AdsGram sponsored task (native format) */}
        {api.data.formats?.task && (
          <article className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
            <div>
              <span className="font-label text-label-sm text-dark-on-surface-variant">SPONSORED TASK · ADSGRAM</span>
              <h3 className="font-title text-title-md">Complete a Sponsored Task</h3>
            </div>
            <AdsgramTask onReward={() => api.reload()} />
          </article>
        )}
      </section>

      <section className="flex flex-col gap-gutter-sm">
        <h2 className="font-headline text-title-lg">Recent Ad Rewards</h2>
        <div className="rounded-xl bg-dark-surface-container border border-dark-outline-variant divide-y divide-dark-outline-variant">
          {recent.length === 0 ? (
            <div className="p-gutter-md flex items-center justify-between">
              <div>
                <span className="font-title text-title-md block">No ad rewards yet</span>
                <span className="font-label text-label-sm text-dark-on-surface-variant">
                  {api.data.anyAvailable ? "Watch a rewarded ad to earn your first ad points." : "Rewards appear here once ads are live and verified."}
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

      {modal && (
        <div className="fixed inset-0 z-40 bg-dark-surface-container-lowest/95 flex items-center justify-center p-page-margin">
          <div className="w-full max-w-[358px] rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-md text-center">
            <span className="font-label text-label-sm text-brand-lime">SPONSORED PREVIEW</span>
            <h2 className="font-headline text-headline-md">AdsGram Rewarded</h2>
            <div className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-xl flex flex-col items-center gap-gutter-sm">
              <span className={`material-symbols-outlined text-[40px] ${modal.phase === "done" && modal.credited ? "text-success" : modal.phase === "error" ? "text-dark-error" : "text-dark-primary"}`}>
                {modal.phase === "done" && modal.credited ? "check_circle" : modal.phase === "error" ? "error" : "smart_display"}
              </span>
              <span className="font-body text-body-md text-dark-on-surface-variant tabular-nums">{modal.message}</span>
            </div>
            <button type="button" onClick={() => { setModal(null); api.reload(); }} disabled={modal.phase === "loading"}
              className={`w-full py-gutter-md rounded-full bg-dark-secondary-container text-dark-on-secondary-container ${modal.phase === "loading" ? "opacity-40" : ""}`}>
              <span className="font-label text-label-lg">
                {modal.phase === "loading" ? "Please wait..."
                  : modal.phase === "waiting" ? "Close — verification continues"
                  : modal.phase === "done" && modal.credited ? "Done" : "Close"}
              </span>
            </button>
          </div>
        </div>
      )}
    </>
  );
}
