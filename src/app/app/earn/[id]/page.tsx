"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useApi, postJson } from "@/components/ui";
import {
  fmt, CAT_STYLE, designerCategory, verificationLabel, DesignerState,
} from "@/components/earn/designer";

/**
 * Designer Task Details & Verification (aime_task_details_verification.html)
 * applied exactly, bound to the real task (by id or slug) with the existing
 * /api/tasks start/submit/verify flow: external link opening, proof input
 * for review tasks, quiz answers when the task config carries questions,
 * and Ready / In Progress / Pending / Submitted / Completed / Rejected
 * states from real completions + submissions.
 */
export default function TaskDetail({ params }: { params: { id: string } }) {
  const api = useApi<any>("/api/tasks");
  const [proof, setProof] = useState("");
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [started, setStarted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<"" | "submitted" | "completed">("");

  const task = useMemo(() => (api.data?.tasks ?? []).find(
    (t: any) => t.id === params.id || t.slug === params.id), [api.data, params.id]);

  if (api.loading) return <DesignerState title="Task Details" message="Loading task…" />;
  if (api.error) return <DesignerState title="Task Details" message={api.error} />;
  if (!task) return <DesignerState title="Task Details" message="Task not found or no longer active. It may have been paused by admin or its budget finished." />;

  const todayKey = new Date().toISOString().slice(0, 10);
  const n = new Date();
  const weekKey = `${n.getUTCFullYear()}-W${String(Math.ceil(((n.getTime() - Date.UTC(n.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7)).padStart(2, "0")}`;
  const periodKey = task.period === "daily" ? todayKey : task.period === "weekly" ? weekKey
    : task.period === "seasonal" ? "season" : "once";
  const done = (api.data.completions ?? []).some((c: any) => c.task_id === task.id && c.period_key === periodKey);
  const subs = (api.data.submissions ?? []).filter((s: any) => s.task_id === task.id);
  const pending = subs.find((s: any) => s.status === "pending");
  const lastRejected = subs.find((s: any) => s.status === "rejected");

  const questions: any[] = Array.isArray(task.config?.questions) ? task.config.questions : [];
  const isQuiz = task.type === "quiz" && questions.length > 0;
  const proofRequired = task.verification === "review" || task.requires_proof;
  const proofLabel = task.config?.proofLabel
    ?? (isQuiz ? "Quiz Answers (Required)" : proofRequired ? "Proof / Submission (Required)" : "Verification Note (Optional)");

  const state = result === "completed" || done ? { text: "Completed", cls: "bg-success/15 text-success" }
    : result === "submitted" || pending ? { text: "Pending", cls: "bg-warning/15 text-warning" }
    : lastRejected && !started ? { text: "Rejected", cls: "bg-dark-error-container text-dark-on-error-container" }
    : started ? { text: "In Progress", cls: "bg-warning/15 text-warning" }
    : { text: "Ready", cls: "bg-warning/15 text-warning" };

  const steps: string[] = Array.isArray(task.config?.steps) && task.config.steps.length
    ? task.config.steps.map(String)
    : [
        task.url ? "Open the task link and complete the activity there." : (task.description ?? "Read the task instructions carefully."),
        isQuiz ? `Answer all ${questions.length} questions. Score at least 60% to earn.`
          : proofRequired ? "Complete the activity honestly — never share private keys, seed phrases or OTPs."
          : "Complete the activity honestly in the app.",
        proofRequired ? "Return here and submit your verification proof for review."
          : "Return here and submit your verification check.",
      ];

  const submit = async () => {
    if (busy || done || pending || result) return;
    if (task.url && !started) {
      window.open(task.url, "_blank", "noopener");
      setStarted(true); setError("");
      return;
    }
    if (proofRequired && !isQuiz && !proof.trim()) {
      setError("Please provide the required verification proof before submitting.");
      return;
    }
    if (isQuiz && Object.keys(answers).length < questions.length) {
      setError("Please answer every question before submitting.");
      return;
    }
    setBusy(true); setError("");
    const { json } = await postJson("/api/tasks", {
      taskId: task.id,
      submission: proof.trim() || undefined,
      answers: isQuiz ? questions.map((_, i) => answers[i]) : undefined,
    });
    setBusy(false);
    if (json.ok) {
      setResult(json.status === "under_verification" ? "submitted" : "completed");
      api.reload();
    } else {
      setError(json.message ?? "Could not complete this task. Please try again.");
    }
  };

  const btnLabel = result === "completed" || done ? `Completed (+${fmt(task.points)} PTS)`
    : result === "submitted" || pending ? "Submitted — Pending Review"
    : busy ? "Verifying..."
    : task.url && !started ? `Open Task & Start (+${fmt(task.points)} PTS)`
    : `Submit & Verify (+${fmt(task.points)} PTS)`;
  const btnDisabled = busy || done || Boolean(pending) || Boolean(result);
  const style = CAT_STYLE[designerCategory(task)];

  return (
    <>

      {/* Task Flow Header */}
      <header className="sticky top-0 z-20 -mx-4 flex items-center justify-between px-page-margin py-gutter-md bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant dark:border-dark-outline-variant">
        <Link href="/app/earn" aria-label="Back to Earn Hub" className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface">
          <span className="material-symbols-outlined text-[20px]">arrow_back</span>
        </Link>
        <span className="font-title text-title-md">Task Details</span>
        <span className={`px-gutter-sm py-0.5 rounded-full ${state.cls}`}>
          <span className="font-label text-label-sm">{state.text}</span>
        </span>
      </header>


        {/* Sponsor & Reward Hero */}
        <section className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex items-start justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-md">
              <div className="w-12 h-12 rounded-xl bg-brand-cyan/15 flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-brand-cyan text-[24px]">{task.config?.icon ?? style.icon}</span>
              </div>
              <div>
                <span className="font-label text-label-sm text-dark-on-surface-variant">
                  {String(task.sponsor ? `SPONSORED · ${task.sponsor}` : task.category_name ?? task.category_slug).toUpperCase()}
                </span>
                <h1 className="font-headline text-headline-md">{task.title}</h1>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-gutter-sm pt-gutter-sm border-t border-dark-outline-variant">
            <div>
              <span className="font-label text-label-sm text-dark-on-surface-variant block">Reward</span>
              <span className="font-title text-title-md text-brand-gold tabular-nums">+{fmt(task.points)} PTS</span>
            </div>
            <div>
              <span className="font-label text-label-sm text-dark-on-surface-variant block">Est. Time</span>
              <span className="font-title text-title-md tabular-nums">{task.estimated_minutes ? `~${task.estimated_minutes} min` : task.period}</span>
            </div>
            <div>
              <span className="font-label text-label-sm text-dark-on-surface-variant block">Verification</span>
              <span className="font-title text-title-md">{verificationLabel(task)}</span>
            </div>
          </div>

          <div className="flex items-center justify-between pt-gutter-xs border-t border-dark-outline-variant text-label-sm text-dark-on-surface-variant">
            <span>{task.config?.eligibility ?? "Eligibility: Global · Verified Telegram"}</span>
            <span className="text-brand-lime tabular-nums">{task.config?.budgetLabel ?? `Frequency: ${task.period}`}</span>
          </div>
        </section>

        {/* Step-by-Step Instructions */}
        <section className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <h2 className="font-headline text-title-lg">Completion Steps</h2>
          <ol className="flex flex-col gap-gutter-md">
            {steps.map((s, i) => (
              <li key={i} className="flex items-start gap-gutter-md">
                <span className="w-6 h-6 rounded-full bg-dark-primary text-dark-on-primary flex items-center justify-center shrink-0">
                  <span className="font-label text-label-sm tabular-nums">{i + 1}</span>
                </span>
                <p className="font-body text-body-md text-dark-on-surface-variant">{s}</p>
              </li>
            ))}
          </ol>
          {task.description && !Array.isArray(task.config?.steps) && (
            <p className="font-body text-body-md text-dark-on-surface-variant">{task.description}</p>
          )}
        </section>

        {/* Quiz questions (real task config) in designer card styling */}
        {isQuiz && (
          <section className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
            {questions.map((qq: any, qi: number) => (
              <div key={qi} className="flex flex-col gap-gutter-sm">
                <p className="font-label text-label-lg">{qi + 1}. {qq.q ?? qq.question ?? qq.text}</p>
                <div className="flex flex-col gap-gutter-xs">
                  {(qq.options ?? qq.choices ?? []).map((opt: string, oi: number) => (
                    <button key={oi} type="button" aria-pressed={answers[qi] === oi}
                      onClick={() => setAnswers((a) => ({ ...a, [qi]: oi }))}
                      className={`text-left rounded-lg border px-gutter-md py-gutter-sm font-body text-body-md ${answers[qi] === oi
                        ? "bg-dark-primary text-dark-on-primary border-dark-primary"
                        : "bg-dark-surface-container-low border-dark-outline-variant text-dark-on-surface"}`}>
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </section>
        )}

        {/* Proof / Verification Input */}
        <section className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
          <label htmlFor="proof-input" className="font-label text-label-lg">{proofLabel}</label>
          <input id="proof-input" type="text" value={proof} onChange={(e) => setProof(e.target.value)}
            placeholder={task.config?.proofPlaceholder ?? "e.g. your proof link or username"}
            className="w-full rounded-lg bg-dark-surface-container-low border border-dark-outline-variant px-gutter-md py-gutter-sm text-dark-on-surface font-mono text-mono-sm focus:border-brand-violet focus:ring-0" />
          {(error || (lastRejected && !result)) && (
            <p className="font-label text-label-sm text-dark-error">
              {error || `Previous submission rejected${lastRejected.review_note ? `: ${lastRejected.review_note}` : ""}. You may submit again.`}
            </p>
          )}
          {result === "submitted" && (
            <p className="font-label text-label-sm text-success">Submitted — under verification. Points credit only after approval.</p>
          )}
          {result === "completed" && (
            <p className="font-label text-label-sm text-success">Task completed, points credited to your ledger.</p>
          )}
        </section>

        {/* Action Buttons */}
        <div className="mt-auto flex flex-col gap-gutter-sm">
          <button type="button" onClick={submit} disabled={btnDisabled}
            className={`w-full py-gutter-lg rounded-full bg-dark-secondary-container text-dark-on-secondary-container hover:opacity-90 active:scale-95 transition-transform duration-state-change ${btnDisabled ? "opacity-40" : ""}`}>
            <span className="font-label text-label-lg">{btnLabel}</span>
          </button>
        </div>
    </>
  );
}
