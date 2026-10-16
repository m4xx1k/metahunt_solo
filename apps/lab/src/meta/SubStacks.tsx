import type { Stack } from "../stacks/types";
import { Mark } from "../stacks-v2/Mark";
import { fmt, hasIcon, pct, signature } from "../stacks-v2/model";
import { domainIcon } from "./domains";

/** A family's sub-stacks side by side: size, what each must-have is, where each hires. */
export function SubStacks({ family, subs, accent }: { family: Stack; subs: Stack[]; accent: string }) {
  const max = Math.max(...subs.map((s) => s.positions));
  return (
    <section className="block">
      <h2>Inside</h2>
      <p className="block-hint">{subs.length} stacks · a job can sit in more than one</p>
      <div className="subs">
        {subs.map((s) => {
          const anchor = s.layers.anchor?.[0]?.name;
          const lead = anchor ?? signature(s, 1, hasIcon)[0]?.name ?? s.name;
          const must = [...(s.layers.core ?? [])].sort((a, b) => b.share - a.share).slice(0, 4);
          const edge = [...(s.layers.boost ?? [])].sort((a, b) => b.share - a.share).slice(0, 3);
          const dom = s.domains?.[0];
          const DomIcon = dom ? domainIcon(dom.name) : null;
          return (
            <a key={s.id} href={`#/${s.id}`} className="sub">
              <div className="sub-head">
                <Mark name={lead} size={40} tint={accent} />
                <div>
                  <b className="sub-name">{s.name}</b>
                  <span className="sub-n">{fmt(s.positions)} jobs · {pct(s.positions / family.positions)}</span>
                </div>
              </div>
              <span className="sub-bar"><span style={{ width: `${(s.positions / max) * 100}%` }} /></span>
              <ul className="sub-skills">
                {must.map((k) => (
                  <li key={k.name}><Mark name={k.name} size={18} tint={accent} />{k.name}<em>{pct(k.share)}</em></li>
                ))}
              </ul>
              {edge.length > 0 && <p className="sub-edge">+ {edge.map((k) => k.name).join(" · ")}</p>}
              {dom && DomIcon && (
                <p className="sub-dom"><DomIcon size={13} strokeWidth={2} /> {dom.name} <b>{pct(dom.share)}</b></p>
              )}
            </a>
          );
        })}
      </div>
    </section>
  );
}
