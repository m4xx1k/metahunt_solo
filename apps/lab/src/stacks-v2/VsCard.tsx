import type { Fork } from "../stacks/types";
import { Mark } from "./Mark";

/** "A or B": which side the stack's postings lean to, and how often they accept either. */
export function VsCard({ fork, caption, shares = true }: { fork: Fork; caption?: string; shares?: boolean }) {
  const a = fork.aShare ?? 0;
  const b = fork.bShare ?? 0;
  const [left, right, l, r] = a >= b ? [fork.a, fork.b, a, b] : [fork.b, fork.a, b, a];
  const split = l + r > 0 ? (l / (l + r)) * 100 : 50;
  return (
    <div className="vs">
      <div className="vs-sides">
        <div className="vs-side">
          <Mark name={left} size={48} />
          <span className="vs-name">{left}</span>
          {shares && <span className="vs-pct">{Math.round(l * 100)}% of jobs</span>}
        </div>
        <span className="vs-badge">or</span>
        <div className="vs-side">
          <Mark name={right} size={48} />
          <span className="vs-name">{right}</span>
          {shares && <span className="vs-pct">{Math.round(r * 100)}% of jobs</span>}
        </div>
      </div>
      <div className="vs-bar" aria-hidden="true">
        <span style={{ width: `${split}%` }} />
      </div>
      <p className="vs-foot">
        {Math.round(fork.rate * 100)}% accept either · {fork.pairs} jobs{caption ? ` · ${caption}` : ""}
      </p>
    </div>
  );
}
