import type { Domain } from "../stacks/types";
import { fmt, pct, times } from "../stacks-v2/model";
import { domainIcon } from "./domains";

/** Where a stack hires: top domains, each with its share and how far it beats the market. */
export function DomainBars({ domains }: { domains: Domain[] }) {
  const max = Math.max(...domains.map((d) => d.share));
  return (
    <ol className="bars">
      {domains.map((d) => {
        const Icon = domainIcon(d.name);
        return (
          <li key={d.name} className="bar-row dom-row" title={`${fmt(d.positions)} jobs · ${times(d.lift)} the market`}>
            <span className="dom-icon"><Icon size={16} strokeWidth={2} /></span>
            <span className="bar-name">{d.name}</span>
            <span className="bar-track"><span style={{ width: `${Math.max(4, (d.share / max) * 100)}%` }} /></span>
            <span className="bar-share">{pct(d.share)}</span>
            <span className="dom-n">{fmt(d.positions)}</span>
            <span className={`bar-lift ${d.lift < 1.5 ? "bar-lift--flat" : ""}`}>{times(d.lift)}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** One line for a tile: the top three domains. */
export function DomainLine({ domains }: { domains: Domain[] }) {
  return (
    <p className="dom-line">
      {domains.slice(0, 3).map((d) => {
        const Icon = domainIcon(d.name);
        return (
          <span key={d.name}>
            <Icon size={13} strokeWidth={2} /> {d.name} <b>{pct(d.share)}</b>
          </span>
        );
      })}
    </p>
  );
}
