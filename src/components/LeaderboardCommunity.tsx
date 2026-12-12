"use client";
/**
 * Leaderboards & Community — designer layout from
 * aime_leaderboards_community.html bound to real data:
 * /api/leaderboard?board=global|arcade|referrals and /api/community
 * (published announcements + real governance poll with one vote per user).
 * Mock leaders/percentages are replaced with real rows or empty states.
 */
import { useState } from "react";
import { postJson, useApi } from "@/components/ui";
import { DesignerBadge, DesignerNotice, DesignerSubHeader, fmt } from "@/components/designer";

const BOARDS = [
  { id: "global", label: "Global" },
  { id: "arcade", label: "Arcade" },
  { id: "referrals", label: "Referrals" },
] as const;

export default function LeaderboardCommunity() {
  const [board, setBoard] = useState<string>("global");
  const api = useApi<any>(`/api/leaderboard?board=${board}`);
  const community = useApi<any>("/api/community");
  const [poll, setPoll] = useState<any>(null);
  const [voteMsg, setVoteMsg] = useState("");
  const activePoll = poll ?? community.data?.poll ?? null;
  const leaders: any[] = api.data?.leaders ?? [];
  const me = api.data?.me;
  const myName = me?.username ? `@${me.username}` : me?.first_name ?? "You";

  async function vote(optionIndex: number) {
    if (!activePoll) return;
    const { json } = await postJson("/api/community", { pollId: activePoll.id, optionIndex });
    if (json.ok) { setPoll(json.poll); setVoteMsg("Vote recorded."); }
    else setVoteMsg(json.message ?? "Could not record your vote.");
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      <DesignerSubHeader backHref="/app" backLabel="Back to Home" title="Leaderboards & Community"
        right={<DesignerBadge>Season 1</DesignerBadge>} />

      <section className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/designer/avatar-placeholder.png" alt="" className="w-12 h-12 rounded-full object-cover border border-brand-violet" />
          <div>
            <span className="font-label text-label-sm text-dark-on-surface-variant">YOUR SEASON 1 RANK</span>
            <h1 className="font-headline text-title-lg tabular-nums">
              {api.data?.myRank ? `#${fmt(api.data.myRank)} · ${myName}` : `— · ${myName}`}
            </h1>
          </div>
        </div>
        <span className="font-title text-title-md text-brand-gold tabular-nums">{fmt(me?.boardPoints)} PTS</span>
      </section>

      <div className="grid grid-cols-3 gap-gutter-xs p-1 rounded-full bg-dark-surface-container-low border border-dark-outline-variant">
        {BOARDS.map((b) => (
          <button key={b.id} type="button" aria-pressed={board === b.id} onClick={() => setBoard(b.id)}
            className={board === b.id
              ? "py-1.5 rounded-full bg-dark-surface-container-high text-dark-on-surface font-label text-label-md"
              : "py-1.5 rounded-full text-dark-on-surface-variant font-label text-label-md"}>
            {b.label}
          </button>
        ))}
      </div>

      {api.error ? <DesignerNotice message={api.error} /> : (
        <section className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant divide-y divide-dark-outline-variant">
          {leaders.length === 0 ? (
            <div className="p-gutter-md">
              <p className="font-body text-body-md text-dark-on-surface-variant">
                No verified points yet. Real leaders appear here — no fake names.
              </p>
            </div>
          ) : leaders.map((u: any, i: number) => (
            <div key={u.id} className="p-gutter-md flex items-center justify-between">
              <div className="flex items-center gap-gutter-md">
                <span className={i === 0
                  ? "w-7 h-7 rounded-full bg-brand-gold text-dark-on-tertiary flex items-center justify-center font-label text-label-md tabular-nums"
                  : "w-7 h-7 rounded-full bg-dark-surface-container-highest text-dark-on-surface flex items-center justify-center font-label text-label-md tabular-nums"}>
                  {i + 1}
                </span>
                <span className="font-title text-title-md">@{u.username ?? u.first_name ?? "user"}</span>
              </div>
              <span className="font-label text-label-lg text-brand-gold tabular-nums">{fmt(u.points_balance)} PTS</span>
            </div>
          ))}
        </section>
      )}

      <section className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <span className="font-label text-label-sm text-brand-lime">COMMUNITY GOVERNANCE POLL</span>
        {community.error ? <DesignerNotice message={community.error} /> : !activePoll ? (
          <p className="font-body text-body-md text-dark-on-surface-variant">No active poll right now.</p>
        ) : (
          <>
            <h2 className="font-title text-title-md">{activePoll.question}</h2>
            <div className="flex flex-col gap-gutter-sm">
              {activePoll.options.map((label: string, i: number) => {
                const pct = activePoll.totalVotes > 0
                  ? Math.round((activePoll.counts[i] / activePoll.totalVotes) * 100) : 0;
                const mine = activePoll.myVote === i;
                return (
                  <button key={label} type="button" onClick={() => vote(i)} aria-pressed={mine}
                    className={`p-gutter-md rounded-xl bg-dark-surface-container-low border flex items-center justify-between text-left ${mine ? "border-brand-lime" : "border-dark-outline-variant"}`}>
                    <span className="font-body text-body-md">{label}</span>
                    <span className={`font-label text-label-md tabular-nums ${i === 0 ? "text-brand-lime" : "text-dark-on-surface-variant"}`}>{pct}%</span>
                  </button>
                );
              })}
            </div>
            <p className="font-label text-label-sm text-dark-on-surface-variant">
              {fmt(activePoll.totalVotes)} {activePoll.totalVotes === 1 ? "vote" : "votes"} · tap an option to vote
              {voteMsg ? ` · ${voteMsg}` : ""}
            </p>
          </>
        )}
      </section>

      <section className="flex flex-col gap-gutter-sm">
        <h2 className="font-headline text-title-lg">Announcements</h2>
        {(community.data?.announcements ?? []).length === 0 ? (
          <div className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg">
            <p className="font-body text-body-md text-dark-on-surface-variant">
              No announcements yet. Official announcements published from the admin dashboard will appear here.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant divide-y divide-dark-outline-variant">
            {community.data.announcements.map((a: any) => (
              <div key={a.id} className="p-gutter-md flex flex-col gap-1">
                <h3 className="font-title text-title-md">{a.is_pinned ? "📌 " : ""}{a.title}</h3>
                <p className="font-body text-body-md text-dark-on-surface-variant">{a.body}</p>
              </div>
            ))}
          </div>
        )}
        <p className="font-body text-body-md text-dark-on-surface-variant">
          Revenue allocation: 50% community reserve / 25% business / 15% operations / 10% security by default, recorded at settlement.
        </p>
      </section>
    </div>
  );
}
