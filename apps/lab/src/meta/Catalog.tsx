import type { CSSProperties } from "react";
import { FAMILIES, getFamilyIcon } from "../stacks/families";
import { data } from "../stacks/data";
import type { Stack } from "../stacks/types";
import { Mark } from "../stacks-v2/Mark";
import { VsCard } from "../stacks-v2/VsCard";
import { ACCENT, families, fmt, hasIcon, marketDilemmas, pct, signature, subStacks } from "../stacks-v2/model";
import { DomainLine } from "./DomainBars";
import { tracks } from "./domains";
import { TrackCard } from "./TrackCard";

const total = data.provenance.familyPositions;

export function Catalog() {
  const [product, ...rest] = families;
  return (
    <>
      <header className="hero">
        <p className="eyebrow">{fmt(total)} real IT jobs · Ukraine</p>
        <h1>What each stack really asks for</h1>
      </header>

      <section className="bento">
        <ProductTile stack={product} />
        {rest.map((f, i) => (
          <FamilyTile key={f.id} stack={f} wide={i < 2 || i >= rest.length - 2} />
        ))}
      </section>

      {tracks.length > 0 && (
        <section className="block">
          <h2>Tracks</h2>
          <p className="block-hint">a stack in one domain · skills × vs the same stack elsewhere</p>
          <div className="track-grid">
            {tracks.map((t) => <TrackCard key={t.stack + t.domain} track={t} />)}
          </div>
        </section>
      )}

      <section className="block">
        <h2>The market's big “or”s</h2>
        <div className="vs-grid">
          {marketDilemmas(6).map((d) => (
            <VsCard key={d.a + d.b} fork={d} caption={FAMILIES[d.where.id]?.title} shares={false} />
          ))}
        </div>
      </section>
    </>
  );
}

function FamilyTile({ stack, wide }: { stack: Stack; wide: boolean }) {
  const Icon = getFamilyIcon(stack.id);
  const subs = subStacks(stack.id);
  const sig = signature(stack, 4, hasIcon);
  return (
    <a href={`#/${stack.id}`} className={`tile ${wide ? "tile--wide" : ""}`} style={{ "--accent": ACCENT[stack.id] } as CSSProperties}>
      <div className="tile-top">
        <Icon className="tile-icon" size={20} strokeWidth={2} />
        <span className="tile-share">{pct(stack.positions / total)}</span>
      </div>
      <h3>{FAMILIES[stack.id]?.title ?? stack.name}</h3>
      <p className="tile-n">
        {fmt(stack.positions)} jobs{stack.thin && <span className="thin">small sample</span>}
      </p>
      <div className="tile-skills">
        {sig.map((s) => (
          <span key={s.name} className="tile-skill">
            <Mark name={s.name} size={24} tint={ACCENT[stack.id]} />
            {s.name}
          </span>
        ))}
      </div>
      {stack.domains?.length ? <DomainLine domains={stack.domains} /> : null}
      {subs.length > 0 && <p className="tile-subs">{subs.map((s) => s.name).join(" · ")}</p>}
    </a>
  );
}

function ProductTile({ stack }: { stack: Stack }) {
  const subs = subStacks(stack.id);
  const max = Math.max(...subs.map((s) => s.positions));
  return (
    <div className="tile tile--product" style={{ "--accent": ACCENT.product } as CSSProperties}>
      <div className="product-head">
        <a href={`#/${stack.id}`} className="product-title">
          <h3>Product engineering</h3>
          <p className="tile-n">
            {fmt(stack.positions)} jobs · {pct(stack.positions / total)} of the market
          </p>
          {stack.domains?.length ? <DomainLine domains={stack.domains} /> : null}
        </a>
        <p className="product-hint">Pick a language</p>
      </div>
      <div className="lang-grid">
        {subs.map((s) => {
          const anchor = s.layers.anchor?.[0]?.name;
          const lead = anchor ?? signature(s, 1, hasIcon)[0]?.name ?? s.name;
          return (
            <a key={s.id} href={`#/${s.id}`} className="lang">
              <Mark name={lead} size={40} tint={ACCENT.product} />
              <span className="lang-name">{s.name}</span>
              <span className="lang-n">{fmt(s.positions)}</span>
              <span className="lang-bar" style={{ width: `${(s.positions / max) * 100}%` }} />
            </a>
          );
        })}
      </div>
    </div>
  );
}
