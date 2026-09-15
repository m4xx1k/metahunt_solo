"use client";

import { useCallback, useMemo } from "react";
import { useSearchParams } from "next/navigation";

import { cn, STICKY_RAIL } from "@/lib/utils";
import { useResults } from "@/features/vacancy-filters/use-results";
import { useUrlFilters } from "@/features/vacancy-filters/use-url-filters";
import { FeedListControls } from "@/features/vacancy-filters/FeedListControls";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { useShallowSearchParams } from "@/lib/hooks/use-shallow-search-params";
import type { TrackAxis } from "@/features/tracks/TrackAxisSection";
import type { VacancyAggregates } from "@/lib/api/aggregates";
import type { TrackDto } from "@/lib/api/tracks";
import type { ListVacanciesResponse } from "@/lib/api/vacancies";
import { FRESHNESS_DAYS, DEFAULT_FRESHNESS } from "@/features/vacancy-filters/types";
import { buildFeedListQuery, PAGE_SIZE, toSubscriptionParams } from "./feed-query";
import { FeedFilters } from "./market/FeedFilters";
import { FeedRail } from "./FeedRail";
import { SubscribeBlock } from "./subscribe/SubscribeBlock";
import { VacancyList } from "./vacancy-list/VacancyList";
import { useRoleSuggestions } from "../_hooks/use-role-suggestions";

const FILTER_SETTLE_MS = 200;

// The scoring viewer in view (a real active CV or a `?sample=`), or null. Drives
// the sort controls, the scored cards and the CV rail; the scores themselves
// still come from the `/feed` response, not from here (MET-144).
export interface FeedViewer {
  candidateId: string;
  isSample: boolean;
  profile: { title: string; role?: string | null; seniority?: string | null };
  onPickCv: (candidateId: string) => void;
  onCandidateGone: (candidateId: string) => void;
}

// The interactive feed grid: server-seeded, client-driven. Reads the URL, reads
// the list from the react-query cache the server dehydrated for this URL, and
// refetches client-side on every filter change (the store commits shallowly, no
// RSC round-trip). The static chrome (header, hero, footer) stays in the server
// page — it doesn't depend on filters.
export function FeedShell({
  aggregates,
  tracks,
  activeTrackSlug,
  presetRoles,
  presetSkills,
  contextualSkills,
  roleCatalog,
  skillCatalog,
  domainCatalog,
  hideTrackTree,
  sampleIds,
  viewer = null,
}: {
  aggregates: VacancyAggregates;
  tracks?: TrackDto[];
  activeTrackSlug?: string | null;
  presetRoles?: TrackAxis[];
  presetSkills?: TrackAxis[];
  contextualSkills?: TrackAxis[];
  roleCatalog?: TrackAxis[];
  skillCatalog?: TrackAxis[];
  domainCatalog?: TrackAxis[];
  /** Drop the sidebar browse tree (the merged route uses a top-band instead). */
  hideTrackTree?: boolean;
  /** Allowlisted sample candidate ids — a `?sample` outside this set is ignored. */
  sampleIds: string[];
  /** A scoring viewer → sort controls, scored cards and the CV rail. */
  viewer?: FeedViewer | null;
}) {
  const searchParams = useSearchParams();
  const push = useShallowSearchParams();
  const filterApi = useUrlFilters();

  // Role fit for the picker only (no URL side effect); undefined without a viewer.
  const roleSuggestions = useRoleSuggestions(viewer?.candidateId ?? "", viewer?.isSample ?? false);

  const presetRoleIds = useMemo(() => (presetRoles ?? []).map((r) => r.id), [presetRoles]);
  const presetSkillIds = useMemo(() => (presetSkills ?? []).map((s) => s.id), [presetSkills]);

  const { query, offset } = useMemo(
    () =>
      buildFeedListQuery(searchParams, {
        trackActive: activeTrackSlug != null,
        presetRoleIds,
        presetSkillIds,
        sources: aggregates.sources,
        sampleIds,
      }),
    [searchParams, activeTrackSlug, presetRoleIds, presetSkillIds, aggregates.sources, sampleIds],
  );

  // Ticking three skills in a row is one intent, not three: settle the filters
  // before fetching so rapid toggles cost one request. Pagination is a single
  // deliberate click, so splice the live page back in — that also keeps the
  // pager, the header count and the rows on the same page during the window.
  const settledFilters = useDebouncedValue(query, FILTER_SETTLE_MS);
  const settledQuery = useMemo(
    () => (settledFilters && query ? { ...settledFilters, page: query.page } : settledFilters),
    [settledFilters, query],
  );
  const settling = query != null && settledFilters !== query;

  // A track with no effective axes matches nothing — render empty, don't query.
  const { data, isFetching, isError } = useResults({
    query: settledQuery ?? { page: 1, pageSize: PAGE_SIZE },
    enabled: settledQuery != null,
  });

  const EMPTY_RESULT: ListVacanciesResponse = {
    items: [],
    page: 1,
    pageSize: PAGE_SIZE,
    total: 0,
    offStackHidden: 0,
  };
  const result: ListVacanciesResponse =
    settledQuery == null ? EMPTY_RESULT : (data ?? EMPTY_RESULT);
  // Present only when the server actually scored the viewer (JWT CV or sample).
  const viewerSkills = data?.viewerSkills ?? null;

  const subscriptionParams = query ? toSubscriptionParams(query) : null;

  // Null = the count is genuinely unknown (request failed, or nothing cached
  // yet). A track with no effective axes is a real zero, not an unknown. Both
  // the count and its window come from the SETTLED query so the rate can never
  // divide a 30-day total by a 7-day window mid-refetch.
  const knownTotal = isError ? null : settledQuery == null ? 0 : (data?.total ?? null);
  const countedDays = settledQuery?.postedWithinDays ?? FRESHNESS_DAYS[DEFAULT_FRESHNESS];

  const goToOffset = useCallback(
    (target: number) =>
      push((n) => {
        if (target > 0) n.set("offset", String(target));
        else n.delete("offset");
      }),
    [push],
  );

  const threeCol = viewer != null;

  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-8 lg:items-start",
        threeCol
          ? "xl:grid-cols-[300px_minmax(0,1fr)_300px]"
          : "lg:grid-cols-[300px_minmax(0,1fr)]",
      )}
    >
      <div className={cn("flex flex-col gap-4", threeCol && STICKY_RAIL)}>
        {/* The plain feed digest — the CV-ranked one lives in the viewer rail. */}
        {!viewer && subscriptionParams ? (
          <SubscribeBlock
            params={subscriptionParams}
            total={knownTotal}
            days={countedDays}
            isFetching={isFetching || settling}
          />
        ) : null}
        <FeedFilters
          aggregates={aggregates}
          tracks={tracks}
          activeTrackSlug={activeTrackSlug}
          presetRoles={presetRoles}
          presetSkills={presetSkills}
          contextualSkills={contextualSkills}
          roleCatalog={roleCatalog}
          skillCatalog={skillCatalog}
          domainCatalog={domainCatalog}
          hideTrackTree={hideTrackTree}
          hasViewer={viewer != null}
          roleSuggestions={roleSuggestions}
        />
      </div>
      <VacancyList
        result={result}
        offset={offset}
        onNavigate={goToOffset}
        isFetching={isFetching || settling}
        hasViewer={viewer != null}
        viewerSkills={viewerSkills}
        controls={
          <FeedListControls
            api={filterApi}
            hasViewer={viewer != null}
            offStackHidden={result.offStackHidden}
          />
        }
      />
      {viewer ? (
        <FeedRail
          candidateId={viewer.candidateId}
          viewerSkills={viewerSkills ?? []}
          isSample={viewer.isSample}
          profile={viewer.profile}
          totalVacancies={result.total}
          onPickCv={viewer.onPickCv}
          onCandidateGone={viewer.onCandidateGone}
        />
      ) : null}
    </div>
  );
}
