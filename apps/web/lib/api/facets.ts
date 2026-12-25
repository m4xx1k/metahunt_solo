// Full verified ROLE / SKILL catalogs for the filter sidebar's search.
// The market snapshot only ships a topN (for the headline widgets);
// search/add needs the whole list. Source of truth:
// apps/etl/src/feed/feed.contract.ts. Hand-mirrored per ADR-0005.

import { HOUR_S } from "../time";
import { apiGet } from "./client";

export interface NodeFacet {
  /** Node slug — the URL-facing filter key (`?roles=backend-engineer`). */
  id: string;
  name: string;
  count: number;
  /** SKILL only (mirrors nodes.kind) — a style hint, never a sort key. */
  kind?: "TECH" | "CONCEPT" | "SOFT" | null;
}

export interface RoleFacetsResponse {
  roles: NodeFacet[];
  /**
   * Retired slug → surviving slug, for 308s off merged-away role hubs.
   * Optional so a web deploy that lands before the API one still parses.
   */
  retired?: Record<string, string>;
}

export interface SkillFacetsResponse {
  skills: NodeFacet[];
}

export interface DomainFacetsResponse {
  domains: NodeFacet[];
}

// ISR-cache the catalogs: they only change on the hourly RSS ingest, but the
// filter sidebar re-fetches them on every role/skill toggle (a URL change
// re-runs the server page). Without this they hit the backend each toggle.
const ISR = { next: { revalidate: HOUR_S } } satisfies RequestInit;

export const facetsApi = {
  roles: (init?: RequestInit) => apiGet<RoleFacetsResponse>("/feed/roles", init ?? ISR),
  skills: () => apiGet<SkillFacetsResponse>("/feed/skills", ISR),
  domains: () => apiGet<DomainFacetsResponse>("/feed/domains", ISR),
};
