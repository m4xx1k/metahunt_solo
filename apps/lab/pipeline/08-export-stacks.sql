-- Experiment 008 — emit the stacks artifact from the tables 07-stacks.sql builds
--
-- Run:  pipeline/psql.sh -tAf pipeline/08-export-stacks.sql > src/data/stacks.json
--
-- Layers of a stack (first match wins):
--   anchor   the skill that defines the stack
--   bridge   a sibling stack's anchor ("Android positions that also ask for Swift")
--   core     asked for often (relative to the stack's most-asked skill), and more
--            than everywhere else; capped, the overflow reads as boost
--   common   asked for often, but no more than everywhere else (Docker, SQL)
--   boost    rarer here, but strongly specific to the stack
-- A fork is a pair the stack's postings phrase as "A or B".
-- A track is a (stack, domain) cell with enough skills of its own (see 07).

WITH params AS (
  SELECT 0.15::float8 AS core_min_share, 0.5::float8 AS core_rel, 8 AS core_cap, 2.0::float8 AS core_lift,
         0.20::float8 AS common_share,
         3.0::float8 AS boost_lift, 5 AS boost_min_support, 0.05::float8 AS boost_min_share,
         12 AS boost_cap,
         0.5::float8 AS fork_rate, 4 AS fork_min_pairs, 0.05::float8 AS fork_min_share,
         4 AS market_fork_stacks,
         50 AS thin_positions,
         5 AS domain_top, 5 AS domain_min_positions,
         20 AS track_min_positions, 5 AS track_min_support, 2.0::float8 AS track_lift,
         3 AS track_min_skills, 6 AS track_skill_cap
),
sibling_anchor AS (
  SELECT DISTINCT d.id AS stack_id, unnest(o.anchors) AS name
  FROM metalab_stack_def d
  JOIN metalab_stack_def o ON o.family = d.family AND o.id <> d.id AND o.anchors IS NOT NULL
),
top_share AS (
  SELECT ss.stack_id, max(ss.share) AS top
  FROM metalab_stack_skill ss
  JOIN metalab_stack_def d ON d.id = ss.stack_id
  LEFT JOIN sibling_anchor sa ON sa.stack_id = ss.stack_id AND sa.name = ss.canonical_name
  WHERE NOT ss.canonical_name = ANY (coalesce(d.anchors, '{}')) AND sa.name IS NULL
  GROUP BY ss.stack_id
),
first_pass AS (
  SELECT ss.*, d.ord,
         CASE
           WHEN ss.canonical_name = ANY (coalesce(d.anchors, '{}')) THEN 'anchor'
           WHEN sa.name IS NOT NULL AND ss.share >= p.boost_min_share THEN 'bridge'
           WHEN ss.share >= greatest(p.core_min_share, p.core_rel * ts.top) AND ss.lift >= p.core_lift THEN 'core'
           WHEN ss.share >= p.common_share AND ss.lift < p.core_lift THEN 'common'
           WHEN ss.support >= greatest(p.boost_min_support, p.boost_min_share * ss.stack_positions)
                AND ss.lift >= p.boost_lift THEN 'boost'
         END AS layer0
  FROM metalab_stack_skill ss
  JOIN metalab_stack_def d ON d.id = ss.stack_id
  LEFT JOIN sibling_anchor sa ON sa.stack_id = ss.stack_id AND sa.name = ss.canonical_name
  JOIN top_share ts ON ts.stack_id = ss.stack_id
  CROSS JOIN params p
),
layered AS (
  SELECT f.*,
         CASE WHEN f.layer0 = 'core'
                   AND row_number() OVER (PARTITION BY f.stack_id, f.layer0 ORDER BY f.share DESC) > p.core_cap
              THEN 'boost' ELSE f.layer0 END AS layer
  FROM first_pass f CROSS JOIN params p
),
ranked AS (
  SELECT l.*, row_number() OVER (PARTITION BY l.stack_id, l.layer ORDER BY l.lift * l.share DESC) AS rk
  FROM layered l WHERE l.layer IS NOT NULL
),
skill_rows AS (
  SELECT r.stack_id, r.layer,
         jsonb_agg(jsonb_build_object(
           'name', r.canonical_name, 'slug', r.slug, 'support', r.support,
           'share', round(r.share::numeric, 3), 'lift', round(r.lift::numeric, 2),
           'owned', round(r.owned::numeric, 3)
         ) ORDER BY r.share DESC) AS v
  FROM ranked r CROSS JOIN params p
  WHERE r.layer <> 'boost' OR r.rk <= p.boost_cap
  GROUP BY r.stack_id, r.layer
),
fork_candidates AS (
  SELECT f.*, na.canonical_name AS a_name, nb.canonical_name AS b_name,
         f.substitute_positions::float8 / f.pair_positions AS rate,
         sa.share AS a_share, sb.share AS b_share
  FROM metalab_stack_fork f
  JOIN nodes na ON na.id = f.a_id
  JOIN nodes nb ON nb.id = f.b_id
  JOIN metalab_stack_skill sa ON sa.stack_id = f.stack_id AND sa.node_id = f.a_id
  JOIN metalab_stack_skill sb ON sb.stack_id = f.stack_id AND sb.node_id = f.b_id
  CROSS JOIN params p
  WHERE f.pair_positions >= p.fork_min_pairs
    AND f.substitute_positions::float8 / f.pair_positions >= p.fork_rate
    AND sa.share >= p.fork_min_share AND sb.share >= p.fork_min_share
),
market AS (
  SELECT a_id, b_id FROM fork_candidates, params p
  GROUP BY a_id, b_id, p.market_fork_stacks HAVING count(*) >= p.market_fork_stacks
),
fork_rows AS (
  SELECT fc.stack_id,
         jsonb_agg(jsonb_build_object(
           'a', fc.a_name, 'b', fc.b_name, 'pairs', fc.pair_positions,
           'or', fc.substitute_positions, 'rate', round(fc.rate::numeric, 3),
           'aShare', round(fc.a_share::numeric, 3), 'bShare', round(fc.b_share::numeric, 3),
           'marketWide', m.a_id IS NOT NULL
         ) ORDER BY m.a_id IS NOT NULL, fc.substitute_positions DESC) AS v
  FROM fork_candidates fc
  LEFT JOIN market m ON m.a_id = fc.a_id AND m.b_id = fc.b_id
  GROUP BY fc.stack_id
),
domain_rows AS (
  SELECT x.stack_id,
         jsonb_agg(jsonb_build_object(
           'name', x.domain, 'positions', x.positions,
           'share', round(x.share::numeric, 3), 'lift', round(x.lift::numeric, 2)
         ) ORDER BY x.positions DESC) AS v
  FROM (SELECT sd.*, row_number() OVER (PARTITION BY sd.stack_id ORDER BY sd.positions DESC) AS rk
        FROM metalab_stack_domain sd) x
  CROSS JOIN params p
  WHERE x.rk <= p.domain_top AND x.positions >= p.domain_min_positions
  GROUP BY x.stack_id
),
track_skill AS (
  SELECT t.*, row_number() OVER (PARTITION BY t.stack_id, t.domain ORDER BY t.lift * sqrt(t.share) DESC) AS rk
  FROM metalab_track_skill t CROSS JOIN params p
  WHERE t.cell_positions >= p.track_min_positions AND t.support >= p.track_min_support AND t.lift >= p.track_lift
),
track_rows AS (
  SELECT jsonb_agg(jsonb_build_object(
           'stack', t.stack_id, 'domain', t.domain, 'positions', t.cell_positions,
           'distinct', t.distinct_skills, 'skills', t.skills
         ) ORDER BY t.distinct_skills DESC, t.cell_positions DESC) AS v
  FROM (
    SELECT ts.stack_id, ts.domain, ts.cell_positions, count(*)::int AS distinct_skills,
           jsonb_agg(jsonb_build_object(
             'name', ts.canonical_name, 'slug', ts.slug, 'support', ts.support,
             'share', round(ts.share::numeric, 3), 'lift', round(ts.lift::numeric, 2)
           ) ORDER BY ts.rk) FILTER (WHERE ts.rk <= p.track_skill_cap) AS skills
    FROM track_skill ts CROSS JOIN params p
    GROUP BY ts.stack_id, ts.domain, ts.cell_positions, p.track_min_skills, p.track_skill_cap
    HAVING count(*) >= p.track_min_skills
  ) t
),
stack_rows AS (
  SELECT jsonb_agg(jsonb_build_object(
           'id', d.id, 'family', d.family, 'name', d.name,
           'isFamily', d.id = d.family,
           'roles', to_jsonb(d.roles), 'anchors', to_jsonb(d.anchors),
           'positions', n.n, 'thin', n.n < p.thin_positions,
           'layers', coalesce((SELECT jsonb_object_agg(sr.layer, sr.v) FROM skill_rows sr WHERE sr.stack_id = d.id), '{}'),
           'forks', coalesce((SELECT fr.v FROM fork_rows fr WHERE fr.stack_id = d.id), '[]'),
           'domains', coalesce((SELECT dr.v FROM domain_rows dr WHERE dr.stack_id = d.id), '[]')
         ) ORDER BY d.ord) AS v
  FROM metalab_stack_def d
  JOIN (SELECT stack_id, count(*)::int AS n FROM metalab_stack_position GROUP BY stack_id) n ON n.stack_id = d.id
  CROSS JOIN params p
)
SELECT jsonb_build_object(
  'provenance', jsonb_build_object(
    'experiment', 'pipeline/07-stacks.sql + pipeline/08-export-stacks.sql',
    'cohortPositions', (SELECT count(*) FROM metalab_cohort),
    'familyPositions', (SELECT count(DISTINCT sp.position_id) FROM metalab_stack_position sp
                        JOIN metalab_stack_def d ON d.id = sp.stack_id AND d.id = d.family),
    'domainPositions', (SELECT count(*) FROM metalab_cohort c JOIN positions p ON p.position_id = c.position_id
                        WHERE p.domain_node_id IS NOT NULL),
    'generatedAt', now()
  ),
  'thresholds', (SELECT to_jsonb(p) FROM params p),
  'stacks', (SELECT v FROM stack_rows),
  'tracks', coalesce((SELECT v FROM track_rows), '[]')
);
