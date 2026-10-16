import { useState, type CSSProperties } from "react";
import { FAMILIES, getFamilyIcon } from "../stacks/families";
import type { Skill, Stack } from "../stacks/types";
import { Mark } from "../stacks-v2/Mark";
import { VsCard } from "../stacks-v2/VsCard";
import { accentOf, byId, familyOf, fmt, hasIcon, localForks, pct, subStacks, times } from "../stacks-v2/model";
import { DomainBars } from "./DomainBars";
import { SubStacks } from "./SubStacks";
import { tracksOf } from "./domains";
import { TrackCard } from "./TrackCard";

export function StackPage({ stack }: { stack: Stack }) {
  const family = familyOf(stack);
  const accent = accentOf(stack);
  const Icon = getFamilyIcon(family.id);
  const siblings = subStacks(family.id);
  const anchors = stack.isFamily ? [] : (stack.layers.anchor ?? []);
  const core = [...anchors, ...[...(stack.layers.core ?? [])].sort((a, b) => b.share - a.share)];
  const boost = [...(stack.layers.boost ?? [])].sort((a, b) => b.share - a.share);
  const forks = localForks(stack);
  const bridge = stack.layers.bridge ?? [];
  const common = stack.layers.common ?? [];
  const domains = stack.domains ?? [];
  const tracks = tracksOf(stack);
  const title = stack.isFamily ? (FAMILIES[family.id]?.title ?? stack.name) : stack.name;

  return (
    <div style={{ "--accent": accent } as CSSProperties}>
      <nav className="crumbs">
        <a href="#/" className="back">← All stacks</a>
        {siblings.length > 0 && (
          <div className="pills">
            <a href={`#/${family.id}`} className={`pill ${stack.isFamily ? "pill--on" : ""}`}>All</a>
            {siblings.map((s) => (
              <a key={s.id} href={`#/${s.id}`} className={`pill ${s.id === stack.id ? "pill--on" : ""}`}>
                {s.name}
              </a>
            ))}
          </div>
        )}
      </nav>

      <header className="stack-hero">
        <div className="stack-hero-marks">
          {anchors.length && hasIcon(anchors[0].name) ? (
            anchors.slice(0, 3).map((s) => <Mark key={s.name} name={s.name} size={64} tint={accent} />)
          ) : (
            <span className="mark mark--family" style={{ width: 64, height: 64 }}>
              <Icon size={30} strokeWidth={1.8} />
            </span>
          )}
        </div>
        <div>
          <p className="eyebrow">{stack.isFamily ? "Job family" : (FAMILIES[family.id]?.title ?? family.name)}</p>
          <h1>{title}</h1>
          <p className="stack-n">
            <b>{fmt(stack.positions)}</b> jobs
            {stack.thin && <span className="thin">small sample</span>}
          </p>
        </div>
      </header>

      {stack.isFamily && siblings.length > 0 && <SubStacks family={stack} subs={siblings} accent={accent} />}

      {core.length > 0 && (
        <section className="block">
          <h2>The must</h2>
          <p className="block-hint">in most jobs here</p>
          <div className="rings">
            {core.map((s) => <Ring key={s.name} skill={s} accent={accent} />)}
          </div>
        </section>
      )}

      {domains.length > 0 && (
        <section className="block">
          <h2>Where they hire</h2>
          <p className="block-hint">share of jobs with a known domain · jobs · × vs everyone else</p>
          <DomainBars domains={domains} />
        </section>
      )}

      {tracks.length > 0 && (
        <section className="block">
          <h2>Tracks</h2>
          <p className="block-hint">the domain changes the job · × vs this stack elsewhere</p>
          <div className="track-grid">
            {tracks.map((t) => <TrackCard key={t.stack + t.domain} track={t} />)}
          </div>
        </section>
      )}

      {boost.length > 0 && <Boosters skills={boost} />}

      {forks.shown.length > 0 && (
        <section className="block">
          <h2>Pick a side</h2>
          <p className="block-hint">jobs accept either</p>
          <div className="vs-grid">
            {forks.shown.map((f) => <VsCard key={f.a + f.b} fork={f} />)}
          </div>
        </section>
      )}

      {(bridge.length > 0 || common.length > 0 || forks.market.length > 0) && (
        <section className="block block--quiet">
          {bridge.length > 0 && (
            <div className="quiet-row">
              <h3>Also asks</h3>
              <div className="chips">
                {bridge.map((s) => {
                  const target = siblings.find((x) => x.anchors?.includes(s.name));
                  const chip = (
                    <>
                      <Mark name={s.name} size={22} tint={accent} />
                      {s.name} <em>{pct(s.share)}</em>
                    </>
                  );
                  return target ? (
                    <a key={s.name} href={`#/${target.id}`} className="chip chip--link">{chip} →</a>
                  ) : (
                    <span key={s.name} className="chip">{chip}</span>
                  );
                })}
              </div>
            </div>
          )}
          {common.length > 0 && (
            <div className="quiet-row">
              <h3>Everyone asks</h3>
              <div className="chips">
                {common.map((s) => (
                  <span key={s.name} className="chip chip--muted">{s.name} <em>{pct(s.share)}</em></span>
                ))}
              </div>
            </div>
          )}
          {forks.market.length > 0 && (
            <div className="quiet-row">
              <h3>Market-wide “or”</h3>
              <div className="chips">
                {forks.market.map((f) => (
                  <span key={f.a + f.b} className="chip chip--muted">{f.a} / {f.b}</span>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      <footer className="stack-foot">
        {stack.roles.join(" · ")}
        {stack.anchors && <> · requires {stack.anchors.join(" or ")}</>}
        {!stack.isFamily && byId.get(family.id) && <> · part of {FAMILIES[family.id]?.title}</>}
      </footer>
    </div>
  );
}

function Ring({ skill, accent }: { skill: Skill; accent: string }) {
  const r = 42;
  const c = 2 * Math.PI * r;
  return (
    <div className="ring" title={`${pct(skill.share)} of jobs · ${times(skill.lift)} the market`}>
      <div className="ring-art">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r={r} className="ring-track" />
          <circle
            cx="50" cy="50" r={r} className="ring-fill"
            strokeDasharray={`${c * skill.share} ${c}`}
            style={{ stroke: accent }}
          />
        </svg>
        <span className="ring-mark"><Mark name={skill.name} size={40} tint={accent} /></span>
      </div>
      <span className="ring-pct">{pct(skill.share)}</span>
      <span className="ring-name">{skill.name}</span>
    </div>
  );
}

function Boosters({ skills }: { skills: Skill[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? skills : skills.slice(0, 7);
  const max = Math.max(...skills.map((s) => s.share));
  return (
    <section className="block">
      <h2>Your edge</h2>
      <p className="block-hint">share of jobs · × vs everyone else</p>
      <ol className="bars">
        {shown.map((s) => (
          <li key={s.name} className="bar-row" title={`${pct(s.share)} of jobs here`}>
            <Mark name={s.name} size={30} />
            <span className="bar-name">{s.name}</span>
            <span className="bar-track"><span style={{ width: `${Math.max(4, (s.share / max) * 100)}%` }} /></span>
            <span className="bar-share">{pct(s.share)}</span>
            <span className="bar-lift" title="vs everyone else">{times(s.lift)}</span>
          </li>
        ))}
      </ol>
      {skills.length > 7 && (
        <button type="button" className="more" onClick={() => setAll(!all)}>
          {all ? "Show less" : `Show all ${skills.length}`}
        </button>
      )}
    </section>
  );
}
