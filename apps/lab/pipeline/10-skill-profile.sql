-- Experiment 010 — skill profile per track, three tiering rule sets side by side
--
-- Per track of the target tree (09): df, share, global_share, lift (vs the whole
-- corpus), lift_out (vs positions outside the track, as 07/08 use it) and a
-- log-odds z-score with an informative prior (Monroe et al. 2008), adapted to
-- presence data: Beta(alpha·p, alpha·(1-p)) prior from the global share p.
--
--   (a) owner   core share>=.25 & lift>=1.5 · specific share>=.05 & lift>=3 ·
--               ambient global>=.10 & share>=.10 & lift<1.5
--   (b) 08      anchor · bridge · core (share>=max(.15,.5·top) & lift_out>=2, cap 8)
--               · common (share>=.20 & lift_out<2) · boost (lift_out>=3, cap 12)
--   (c) z       core share>=.25 & z>=3 · specific share>=.05 & z>=3 · ambient global>=.10 & z<3
--   (d) c + hub (extension): a hub (global share >= .15) is ambient unless lift >= 3
--
-- Tracks under 50 positions inherit their discipline's profile. Core stability
-- is a bootstrap over each track's positions. No node_tech_meta, no prod tracks.
-- Run after 09:  pipeline/psql.sh -f pipeline/10-skill-profile.sql

\set alpha 10
\set resamples 100
\set hub_share 0.15
\set hub_lift 3

DROP TABLE IF EXISTS metalab_track_size CASCADE;
CREATE TABLE metalab_track_size AS
SELECT t.id AS track_id, t.discipline, t.ord,
       count(DISTINCT tp.position_id) FILTER (WHERE s.position_id IS NOT NULL)::int AS n
FROM metalab_tree t
LEFT JOIN metalab_tree_position tp ON tp.track_id = t.id
LEFT JOIN (SELECT DISTINCT position_id FROM metalab_position_skill WHERE rule = 'rep') s USING (position_id)
GROUP BY t.id, t.discipline, t.ord;
ALTER TABLE metalab_track_size ADD COLUMN source text;
UPDATE metalab_track_size SET source = CASE WHEN n >= 50 OR track_id = discipline THEN track_id ELSE discipline END;

DROP TABLE IF EXISTS metalab_sibling_anchor;
CREATE TABLE metalab_sibling_anchor AS
SELECT DISTINCT t.id AS track_id, a.skill
FROM metalab_tree t
JOIN metalab_tree o ON o.discipline = t.discipline AND o.id <> t.id AND o.anchors IS NOT NULL
CROSS JOIN LATERAL unnest(o.anchors) a(skill)
WHERE NOT a.skill = ANY (coalesce(t.anchors, '{}'));

DROP TABLE IF EXISTS metalab_profile CASCADE;
CREATE TABLE metalab_profile AS
WITH corpus AS (SELECT n_positions::float8 AS n FROM metalab_corpus WHERE rule = 'rep'),
df AS (
  SELECT tp.track_id, ps.node_id, count(*)::float8 AS df
  FROM metalab_tree_position tp
  JOIN metalab_position_skill ps ON ps.rule = 'rep' AND ps.position_id = tp.position_id
  GROUP BY tp.track_id, ps.node_id
)
SELECT df.track_id, df.node_id, s.canonical_name AS skill,
       df.df::int, ts.n,
       df.df / ts.n AS share,
       s.support::int AS global_df,
       s.prevalence AS global_share,
       (df.df / ts.n) / s.prevalence AS lift,
       (df.df / ts.n) / greatest((s.support - df.df) / (corpus.n - ts.n), 0.5 / (corpus.n - ts.n)) AS lift_out,
       (ln((df.df + :alpha * s.prevalence) / (ts.n - df.df + :alpha * (1 - s.prevalence)))
        - ln((s.support - df.df + :alpha * s.prevalence) / (corpus.n - ts.n - (s.support - df.df) + :alpha * (1 - s.prevalence))))
       / sqrt(1 / (df.df + :alpha * s.prevalence) + 1 / (ts.n - df.df + :alpha * (1 - s.prevalence))
              + 1 / (s.support - df.df + :alpha * s.prevalence)
              + 1 / (corpus.n - ts.n - (s.support - df.df) + :alpha * (1 - s.prevalence))) AS z,
       s.canonical_name = ANY (coalesce(t.anchors, '{}')) AS is_anchor,
       sa.skill IS NOT NULL AS is_sibling_anchor
FROM df
JOIN metalab_track_size ts ON ts.track_id = df.track_id
JOIN metalab_tree t ON t.id = df.track_id
JOIN metalab_skill s ON s.rule = 'rep' AND s.node_id = df.node_id
LEFT JOIN metalab_sibling_anchor sa ON sa.track_id = df.track_id AND sa.skill = s.canonical_name
CROSS JOIN corpus;
ALTER TABLE metalab_profile ADD PRIMARY KEY (track_id, node_id);

ALTER TABLE metalab_profile ADD COLUMN tier_a text, ADD COLUMN tier_b text, ADD COLUMN tier_c text, ADD COLUMN tier_d text;

UPDATE metalab_profile SET
  tier_a = CASE WHEN share >= .25 AND lift >= 1.5 THEN 'core'
                WHEN share >= .05 AND lift >= 3 THEN 'specific'
                WHEN global_share >= .10 AND share >= .10 AND lift < 1.5 THEN 'ambient' END,
  tier_c = CASE WHEN share >= .25 AND z >= 3 THEN 'core'
                WHEN share >= .05 AND z >= 3 THEN 'specific'
                WHEN global_share >= .10 AND z < 3 THEN 'ambient' END,
  tier_d = CASE WHEN global_share >= :hub_share AND lift < :hub_lift THEN 'ambient'
                WHEN share >= .25 AND z >= 3 THEN 'core'
                WHEN share >= .05 AND z >= 3 THEN 'specific'
                WHEN global_share >= .10 AND z < 3 THEN 'ambient' END;

WITH top AS (
  SELECT track_id, max(share) AS top FROM metalab_profile
  WHERE NOT is_anchor AND NOT is_sibling_anchor GROUP BY track_id
),
first_pass AS (
  SELECT p.track_id, p.node_id, p.share, p.lift_out,
         CASE WHEN p.is_anchor THEN 'anchor'
              WHEN p.is_sibling_anchor AND p.share >= .05 THEN 'bridge'
              WHEN NOT p.is_sibling_anchor AND p.share >= greatest(.15, .5 * top.top) AND p.lift_out >= 2 THEN 'core'
              WHEN p.share >= .20 AND p.lift_out < 2 THEN 'common'
              WHEN p.df >= greatest(5, .05 * p.n) AND p.lift_out >= 3 THEN 'boost' END AS layer0
  FROM metalab_profile p JOIN top USING (track_id)
),
capped AS (
  SELECT f.*, CASE WHEN f.layer0 = 'core' AND row_number() OVER (PARTITION BY f.track_id, f.layer0 ORDER BY f.share DESC) > 8
                   THEN 'boost' ELSE f.layer0 END AS layer
  FROM first_pass f
),
ranked AS (
  SELECT c.*, row_number() OVER (PARTITION BY c.track_id, c.layer ORDER BY c.lift_out * c.share DESC) AS rk FROM capped c
)
UPDATE metalab_profile p SET tier_b = CASE r.layer WHEN 'core' THEN 'core' WHEN 'boost' THEN 'specific'
                                                  WHEN 'common' THEN 'ambient' ELSE r.layer END
FROM ranked r
WHERE r.track_id = p.track_id AND r.node_id = p.node_id AND r.layer IS NOT NULL AND (r.layer <> 'boost' OR r.rk <= 12);

-- Bootstrap: resample each source track's positions with replacement; outside
-- counts stay fixed, so this measures how stable a core is to the track sample.
SELECT setseed(0.42);
CREATE TEMP TABLE boot_pos AS
SELECT tp.track_id, tp.position_id, row_number() OVER (PARTITION BY tp.track_id ORDER BY tp.position_id) AS i
FROM metalab_tree_position tp
JOIN metalab_track_size ts ON ts.track_id = tp.track_id AND ts.source = ts.track_id
WHERE EXISTS (SELECT 1 FROM metalab_position_skill ps WHERE ps.rule = 'rep' AND ps.position_id = tp.position_id);
CREATE INDEX ON boot_pos (track_id, i);

CREATE TEMP TABLE boot_df AS
WITH draw AS (
  SELECT ts.track_id, b, (floor(random() * ts.n) + 1)::bigint AS i
  FROM metalab_track_size ts
  CROSS JOIN generate_series(1, :resamples) b
  CROSS JOIN LATERAL generate_series(1, ts.n) j
  WHERE ts.source = ts.track_id
)
SELECT d.track_id, d.b, ps.node_id, count(*)::float8 AS df
FROM draw d
JOIN boot_pos bp ON bp.track_id = d.track_id AND bp.i = d.i
JOIN metalab_position_skill ps ON ps.rule = 'rep' AND ps.position_id = bp.position_id
GROUP BY d.track_id, d.b, ps.node_id;

DROP TABLE IF EXISTS metalab_boot_core;
CREATE TABLE metalab_boot_core AS
WITH corpus AS (SELECT n_positions::float8 AS n FROM metalab_corpus WHERE rule = 'rep'),
m AS (
  SELECT bd.track_id, bd.b, bd.node_id, bd.df / ts.n AS share,
         (bd.df / ts.n) / s.prevalence AS lift,
         (bd.df / ts.n) / greatest((s.support - p.df) / (corpus.n - ts.n), 0.5 / (corpus.n - ts.n)) AS lift_out,
         (ln((bd.df + :alpha * s.prevalence) / (ts.n - bd.df + :alpha * (1 - s.prevalence)))
          - ln((s.support - p.df + :alpha * s.prevalence) / (corpus.n - ts.n - (s.support - p.df) + :alpha * (1 - s.prevalence))))
         / sqrt(1 / (bd.df + :alpha * s.prevalence) + 1 / greatest(ts.n - bd.df + :alpha * (1 - s.prevalence), 1e-9)
                + 1 / (s.support - p.df + :alpha * s.prevalence)
                + 1 / (corpus.n - ts.n - (s.support - p.df) + :alpha * (1 - s.prevalence))) AS z,
         p.is_anchor, p.is_sibling_anchor, s.prevalence AS global_share
  FROM boot_df bd
  JOIN metalab_track_size ts ON ts.track_id = bd.track_id
  JOIN metalab_skill s ON s.rule = 'rep' AND s.node_id = bd.node_id
  JOIN metalab_profile p ON p.track_id = bd.track_id AND p.node_id = bd.node_id
  CROSS JOIN corpus
),
top AS (SELECT track_id, b, max(share) AS top FROM m WHERE NOT is_anchor AND NOT is_sibling_anchor GROUP BY track_id, b),
b_core AS (
  SELECT m.track_id, m.b, m.node_id,
         row_number() OVER (PARTITION BY m.track_id, m.b ORDER BY m.share DESC) AS rk
  FROM m JOIN top USING (track_id, b)
  WHERE NOT m.is_anchor AND NOT m.is_sibling_anchor AND m.share >= greatest(.15, .5 * top.top) AND m.lift_out >= 2
)
SELECT m.track_id, m.node_id,
       count(*) FILTER (WHERE m.share >= .25 AND m.lift >= 1.5)::float8 / :resamples AS stab_a,
       count(bc.node_id) FILTER (WHERE bc.rk <= 8)::float8 / :resamples AS stab_b,
       count(*) FILTER (WHERE m.share >= .25 AND m.z >= 3)::float8 / :resamples AS stab_c,
       count(*) FILTER (WHERE m.share >= .25 AND m.z >= 3 AND (m.global_share < :hub_share OR m.lift >= :hub_lift))::float8 / :resamples AS stab_d
FROM m LEFT JOIN b_core bc USING (track_id, b, node_id)
GROUP BY m.track_id, m.node_id;
ALTER TABLE metalab_boot_core ADD PRIMARY KEY (track_id, node_id);

\echo '=== core stability per rule set (source tracks): full-sample core size, mean bootstrap stability, members < .8 ==='
SELECT r.rule, count(*) AS core_members,
       round(avg(r.stab)::numeric, 3) AS mean_stability,
       count(*) FILTER (WHERE r.stab < .8) AS unstable,
       round(avg(r.stab) FILTER (WHERE r.n >= 100)::numeric, 3) AS mean_stability_n100
FROM (
  SELECT 'a' AS rule, bc.stab_a AS stab, p.n FROM metalab_profile p JOIN metalab_boot_core bc USING (track_id, node_id) WHERE p.tier_a = 'core'
  UNION ALL SELECT 'b', bc.stab_b, p.n FROM metalab_profile p JOIN metalab_boot_core bc USING (track_id, node_id) WHERE p.tier_b = 'core'
  UNION ALL SELECT 'c', bc.stab_c, p.n FROM metalab_profile p JOIN metalab_boot_core bc USING (track_id, node_id) WHERE p.tier_c = 'core'
  UNION ALL SELECT 'd', bc.stab_d, p.n FROM metalab_profile p JOIN metalab_boot_core bc USING (track_id, node_id) WHERE p.tier_d = 'core'
) r GROUP BY r.rule ORDER BY r.rule;

\echo '=== tier counts per rule set ==='
SELECT 'a' AS rule, tier_a AS tier, count(*) FROM metalab_profile p JOIN metalab_track_size ts USING (track_id) WHERE ts.source = ts.track_id AND tier_a IS NOT NULL GROUP BY 2
UNION ALL SELECT 'b', tier_b, count(*) FROM metalab_profile p JOIN metalab_track_size ts USING (track_id) WHERE ts.source = ts.track_id AND tier_b IS NOT NULL GROUP BY 2
UNION ALL SELECT 'c', tier_c, count(*) FROM metalab_profile p JOIN metalab_track_size ts USING (track_id) WHERE ts.source = ts.track_id AND tier_c IS NOT NULL GROUP BY 2
UNION ALL SELECT 'd', tier_d, count(*) FROM metalab_profile p JOIN metalab_track_size ts USING (track_id) WHERE ts.source = ts.track_id AND tier_d IS NOT NULL GROUP BY 2
ORDER BY 1, 2;
