import { panel, panelHead, panelTitle } from "../ui";

export function Faq() {
  return (
    <div className="grid gap-5">
      <section className={panel}>
        <div className={panelHead}>
          <h2 className={panelTitle}>What is a position?</h2>
        </div>
        <p className="px-4 py-3 text-sm leading-relaxed text-ink-2">
          One canonical vacancy. Reposts on different job boards are counted once, so the map describes
          observed hiring demand rather than reposting habits.
        </p>
      </section>
      <section className={panel}>
        <div className={panelHead}>
          <h2 className={panelTitle}>What does “asked alongside” mean?</h2>
        </div>
        <p className="px-4 py-3 text-sm leading-relaxed text-ink-2">
          It is a conditional share: among positions that explicitly require one skill, the share that
          also require the other at the same time. A vacancy that says “A or B” does not count here —
          that pair is an alternative, not a companion. It is an observation, not causation or a
          learning plan.
        </p>
      </section>
      <section className={panel}>
        <div className={panelHead}>
          <h2 className={panelTitle}>Why do some pairs say “choose one”?</h2>
        </div>
        <p className="px-4 py-3 text-sm leading-relaxed text-ink-2">
          Extraction keeps “A or B” from a vacancy as one requirement. When most positions that
          mention both skills offer them as alternatives, the pair is shown as a choice. A few pairs
          also carry a hand-reviewed label; those are marked “reviewed”.
        </p>
      </section>
      <section className={panel}>
        <div className={panelHead}>
          <h2 className={panelTitle}>What are the limits?</h2>
        </div>
        <p className="px-4 py-3 text-sm leading-relaxed text-ink-2">
          This is a fixed snapshot of two job boards over about five weeks — only positions extracted
          after “or” started being recorded. The requirement groups and the REQUIRED/optional split
          are LLM output with a small golden set behind them, so these figures remain research
          evidence rather than user-specific advice.
        </p>
      </section>
    </div>
  );
}
