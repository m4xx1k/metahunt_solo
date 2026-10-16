import type { CSSProperties } from "react";
import type { Track } from "../stacks/types";
import { Mark } from "../stacks-v2/Mark";
import { accentOf, fmt, hasIcon, pct, signature, times } from "../stacks-v2/model";
import { domainIcon, trackStack } from "./domains";

/** A stack × domain cell whose jobs ask for skills the stack as a whole does not. */
export function TrackCard({ track }: { track: Track }) {
  const stack = trackStack(track);
  const accent = accentOf(stack);
  const Icon = domainIcon(track.domain);
  const lead = stack.layers.anchor?.[0]?.name ?? signature(stack, 1, hasIcon)[0]?.name ?? stack.name;
  return (
    <a href={`#/${stack.id}`} className="track" style={{ "--accent": accent } as CSSProperties}>
      <div className="track-head">
        <Mark name={lead} size={36} tint={accent} />
        <span className="track-x">×</span>
        <span className="dom-icon dom-icon--lg"><Icon size={18} strokeWidth={2} /></span>
        <span className="track-n">{fmt(track.positions)} jobs</span>
      </div>
      <h3>
        {stack.name} <span>·</span> {track.domain}
      </h3>
      <ul className="track-skills">
        {track.skills.slice(0, 5).map((s) => (
          <li key={s.name}>
            <span>{s.name}</span>
            <em>{pct(s.share)}</em>
            <b>{times(s.lift)}</b>
          </li>
        ))}
      </ul>
      <p className="track-foot">{track.distinct} skills above the {stack.name} baseline</p>
    </a>
  );
}
