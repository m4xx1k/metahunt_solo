-- Experiment 011 — onboarding simulation on parsed CVs
--
-- For every candidate with parsed skills: tracks from CV role + held anchors,
-- coverage of each track core, 60-day positions covered at >= 80% of required
-- (an anyOf group is satisfied by any member), and +1-skill unlock gain, once
-- per tier rule set of 010. Suggestions are only core/specific skills of the
-- candidate's tracks, never a value of an axis the candidate already holds.
--
-- Candidate rows are personal data: tables stay in the lab DB, output is
-- labelled c01..cNN and goes outside the repo.
-- Run after 010:  pipeline/psql.sh -f pipeline/11-onboarding-sim.sql > ~/solo/notes/metahunt-lab/night/sim.txt

DROP TABLE IF EXISTS metalab_tier CASCADE;
CREATE TABLE metalab_tier AS
SELECT track_id, node_id, skill, 'a' AS rule, tier_a AS tier FROM metalab_profile WHERE tier_a IS NOT NULL
UNION ALL SELECT track_id, node_id, skill, 'b', tier_b FROM metalab_profile WHERE tier_b IS NOT NULL
UNION ALL SELECT track_id, node_id, skill, 'c', tier_c FROM metalab_profile WHERE tier_c IS NOT NULL
UNION ALL SELECT track_id, node_id, skill, 'd', tier_d FROM metalab_profile WHERE tier_d IS NOT NULL;

DROP TABLE IF EXISTS metalab_cv_role;
CREATE TABLE metalab_cv_role (cv_role text PRIMARY KEY, discipline text, child text);
INSERT INTO metalab_cv_role VALUES
  ('Backend Developer', 'backend', NULL), ('Backend Engineer', 'backend', NULL),
  ('Full Stack Developer', 'fullstack', NULL), ('Full Stack Engineer', 'fullstack', NULL), ('Fullstack Developer', 'fullstack', NULL),
  ('Frontend Developer', 'frontend', NULL), ('Frontend Engineer', 'frontend', NULL),
  ('Machine Learning Engineer', 'data-ai', 'data-ml'), ('ML Engineer', 'data-ai', 'data-ml'), ('Data Scientist', 'data-ai', 'data-ml'),
  ('Data Analyst', 'data-ai', 'data-analytics'), ('Data Engineer', 'data-ai', 'data-eng'),
  ('QA Engineer', 'qa', NULL), ('DevOps Engineer', 'infra', 'infra-devops'),
  ('Security Engineer', 'security', NULL), ('Business Analyst', 'lead-arch', NULL),
  ('Software Engineer', NULL, NULL), ('Project Manager', NULL, NULL);

DROP TABLE IF EXISTS metalab_cand CASCADE;
CREATE TABLE metalab_cand AS
SELECT 'c' || lpad(row_number() OVER (ORDER BY c.type DESC, c.created_at, c.id)::text, 2, '0') AS cand,
       c.id AS candidate_id, nullif(c.role, '') AS cv_role, r.discipline, r.child
FROM candidates c
LEFT JOIN metalab_cv_role r ON r.cv_role = c.role
WHERE EXISTS (SELECT 1 FROM candidate_nodes cn WHERE cn.candidate_id = c.id);

DROP TABLE IF EXISTS metalab_cand_skill;
CREATE TABLE metalab_cand_skill AS
SELECT c.cand, n.id AS node_id, n.canonical_name AS skill
FROM metalab_cand c
JOIN candidate_nodes cn ON cn.candidate_id = c.candidate_id
JOIN nodes n ON n.id = cn.node_id AND n.type = 'SKILL' AND n.status = 'VERIFIED';
ALTER TABLE metalab_cand_skill ADD PRIMARY KEY (cand, node_id);

-- Disciplines: the role's own, widened across backend/frontend/fullstack for a
-- product role (owner: a Node+React dev sits in backend-node, fullstack-node and
-- frontend-react). No mapped role = the generic path (Software Engineer).
DROP TABLE IF EXISTS metalab_cand_track;
CREATE TABLE metalab_cand_track AS
WITH held AS (SELECT cand, array_agg(skill) AS skills FROM metalab_cand_skill GROUP BY cand),
disc AS (
  SELECT c.cand, c.discipline AS discipline, true AS own FROM metalab_cand c WHERE c.discipline IS NOT NULL
  UNION
  SELECT c.cand, x, false FROM metalab_cand c CROSS JOIN unnest('{backend,frontend,fullstack}'::text[]) x
  WHERE c.discipline IN ('backend', 'frontend', 'fullstack') AND x <> c.discipline
),
children AS (
  SELECT d.cand, t.id AS track_id, d.discipline, d.own
  FROM disc d JOIN held h USING (cand) JOIN metalab_cand c USING (cand)
  JOIN metalab_tree t ON t.discipline = d.discipline AND t.id <> t.discipline
  WHERE (t.anchors IS NOT NULL AND h.skills && t.anchors)
     OR (t.anchors IS NULL AND t.id = c.child)
  UNION
  SELECT c.cand, t.id, t.discipline, false
  FROM metalab_cand c JOIN held h USING (cand)
  JOIN metalab_discipline d ON cardinality(d.generic_roles) > 0
  JOIN metalab_tree t ON t.discipline = d.id AND t.id <> t.discipline
  WHERE c.discipline IS NULL AND t.generic_anchors IS NOT NULL AND h.skills && t.generic_anchors
)
SELECT cand, track_id, discipline FROM children
UNION
SELECT d.cand, d.discipline, d.discipline FROM disc d
WHERE d.own AND NOT EXISTS (SELECT 1 FROM children ch WHERE ch.cand = d.cand AND ch.discipline = d.discipline);

DROP TABLE IF EXISTS metalab_req CASCADE;
CREATE TABLE metalab_req AS
SELECT ps.position_id, coalesce(ps.requirement_group::text, 'n' || ps.node_id) AS req, ps.node_id
FROM metalab_position_skill ps
JOIN positions p ON p.position_id = ps.position_id
WHERE ps.rule = 'rep' AND p.first_observed_at >= now() - interval '60 days';
CREATE INDEX ON metalab_req (position_id);
CREATE INDEX ON metalab_req (node_id);

DROP TABLE IF EXISTS metalab_cand_pos;
CREATE TABLE metalab_cand_pos AS
WITH r AS (
  SELECT c.cand, q.position_id, q.req, bool_or(cs.node_id IS NOT NULL) AS sat
  FROM metalab_cand c CROSS JOIN metalab_req q
  LEFT JOIN metalab_cand_skill cs ON cs.cand = c.cand AND cs.node_id = q.node_id
  GROUP BY c.cand, q.position_id, q.req
)
SELECT cand, position_id, count(*) AS reqs, count(*) FILTER (WHERE sat) AS sat
FROM r GROUP BY cand, position_id;
ALTER TABLE metalab_cand_pos ADD PRIMARY KEY (cand, position_id);

-- Unlock gain: a near-miss position (one requirement short of 80%) crosses the
-- threshold when the added skill sits in one of its unsatisfied requirements.
DROP TABLE IF EXISTS metalab_unlock;
CREATE TABLE metalab_unlock AS
WITH near AS (SELECT cand, position_id FROM metalab_cand_pos WHERE sat < .8 * reqs AND sat + 1 >= .8 * reqs),
open_req AS (
  SELECT n.cand, n.position_id, q.req
  FROM near n JOIN metalab_req q USING (position_id)
  LEFT JOIN metalab_cand_skill cs ON cs.cand = n.cand AND cs.node_id = q.node_id
  GROUP BY n.cand, n.position_id, q.req HAVING bool_and(cs.node_id IS NULL)
)
SELECT o.cand, q.node_id, count(DISTINCT o.position_id)::int AS gain
FROM open_req o JOIN metalab_req q ON q.position_id = o.position_id AND q.req = o.req
GROUP BY o.cand, q.node_id;
ALTER TABLE metalab_unlock ADD PRIMARY KEY (cand, node_id);

DROP TABLE IF EXISTS metalab_suggest;
CREATE TABLE metalab_suggest AS
WITH src AS (
  SELECT ct.cand, ct.track_id, ts.source, ct.discipline FROM metalab_cand_track ct
  JOIN metalab_track_size ts ON ts.track_id = ct.track_id
),
held_axis AS (
  SELECT DISTINCT cs.cand, a.axis FROM metalab_cand_skill cs JOIN metalab_axis_value a ON a.skill = cs.skill
),
blocked AS (
  SELECT DISTINCT h.cand, a.skill FROM held_axis h JOIN metalab_axis_value a USING (axis)
),
pool AS (
  SELECT s.cand, t.rule, t.node_id, t.skill,
         string_agg(DISTINCT t.tier, '/') AS tier,
         array_agg(DISTINCT s.discipline) AS disciplines
  FROM src s JOIN metalab_tier t ON t.track_id = s.source
  WHERE t.tier IN ('core', 'specific')
    AND NOT EXISTS (SELECT 1 FROM metalab_cand_skill cs WHERE cs.cand = s.cand AND cs.node_id = t.node_id)
    AND NOT EXISTS (SELECT 1 FROM blocked b WHERE b.cand = s.cand AND b.skill = t.skill)
  GROUP BY s.cand, t.rule, t.node_id, t.skill
)
SELECT p.*, coalesce(u.gain, 0) AS gain,
       row_number() OVER (PARTITION BY p.cand, p.rule ORDER BY coalesce(u.gain, 0) DESC, p.skill) AS rk,
       CASE WHEN p.skill IN ('REST-API', 'API', 'Git', 'CI/CD', 'Agile', 'Scrum', 'OOP') THEN 'junk'
            WHEN p.skill = 'Docker' AND NOT 'infra' = ANY (p.disciplines) THEN 'junk'
            WHEN p.skill = 'SQL' AND NOT 'data-ai' = ANY (p.disciplines) THEN 'junk'
            WHEN p.skill IN ('Microservices', 'Unit Testing', 'Design Patterns', 'SOLID', 'Jira', 'Confluence',
                             'Claude Code', 'Cursor', 'GitHub Copilot', 'ChatGPT', 'Codex', 'Linux', 'Bash')
                 AND NOT p.disciplines && '{infra,security,embedded-hw}'::text[] THEN 'soft'
            WHEN p.skill IN ('Microservices', 'Unit Testing', 'Design Patterns', 'SOLID', 'Jira', 'Confluence',
                             'Claude Code', 'Cursor', 'GitHub Copilot', 'ChatGPT', 'Codex') THEN 'soft'
       END AS junk
FROM pool p LEFT JOIN metalab_unlock u ON u.cand = p.cand AND u.node_id = p.node_id;

\echo '=== sim: candidates, tracks, covered positions (60d cohort) ==='
SELECT c.cand, coalesce(c.cv_role, '-') AS cv_role,
       (SELECT count(*) FROM metalab_cand_skill cs WHERE cs.cand = c.cand) AS skills,
       coalesce((SELECT string_agg(ct.track_id || CASE WHEN ts.source <> ts.track_id THEN '(→' || ts.source || ')' ELSE '' END, ' ' ORDER BY ct.track_id)
                 FROM metalab_cand_track ct JOIN metalab_track_size ts ON ts.track_id = ct.track_id WHERE ct.cand = c.cand), 'NONE') AS tracks,
       (SELECT count(*) FROM metalab_cand_pos cp WHERE cp.cand = c.cand AND cp.sat >= .8 * cp.reqs) AS covered_all,
       (SELECT count(DISTINCT cp.position_id) FROM metalab_cand_pos cp
        JOIN metalab_tree_position tp ON tp.position_id = cp.position_id
        JOIN metalab_cand_track ct ON ct.cand = cp.cand AND ct.track_id = tp.track_id
        WHERE cp.cand = c.cand AND cp.sat >= .8 * cp.reqs) AS covered_in_track,
       (SELECT count(DISTINCT tp.position_id) FROM metalab_tree_position tp
        JOIN metalab_cand_track ct ON ct.track_id = tp.track_id AND ct.cand = c.cand
        JOIN metalab_cand_pos cp ON cp.cand = c.cand AND cp.position_id = tp.position_id) AS track_positions_60d
FROM metalab_cand c ORDER BY c.cand;

\echo '=== sim: core coverage per track and rule set (held / core size) ==='
SELECT ct.cand, ct.track_id, t.rule,
       count(*) FILTER (WHERE cs.node_id IS NOT NULL) || '/' || count(*) AS core_cov,
       string_agg(t.skill, ', ' ORDER BY t.skill) FILTER (WHERE cs.node_id IS NULL) AS missing_core
FROM metalab_cand_track ct
JOIN metalab_track_size ts ON ts.track_id = ct.track_id
JOIN metalab_tier t ON t.track_id = ts.source AND t.tier = 'core'
LEFT JOIN metalab_cand_skill cs ON cs.cand = ct.cand AND cs.node_id = t.node_id
GROUP BY ct.cand, ct.track_id, t.rule ORDER BY ct.cand, ct.track_id, t.rule;

\echo '=== sim: top-3 unlocks per rule set ==='
SELECT cand, rule, string_agg(skill || ' +' || gain || ' [' || tier || coalesce(',' || junk, '') || ']', ' · ' ORDER BY rk) AS top3
FROM metalab_suggest WHERE rk <= 3 GROUP BY cand, rule ORDER BY cand, rule;

\echo '=== junk counts per rule set (top-3 / top-10 suggestions) ==='
SELECT rule,
       count(*) FILTER (WHERE rk <= 3) AS top3,
       count(*) FILTER (WHERE rk <= 3 AND junk = 'junk') AS top3_junk,
       count(*) FILTER (WHERE rk <= 3 AND junk = 'soft') AS top3_soft,
       count(*) FILTER (WHERE rk <= 10) AS top10,
       count(*) FILTER (WHERE rk <= 10 AND junk = 'junk') AS top10_junk,
       count(*) FILTER (WHERE rk <= 10 AND junk = 'soft') AS top10_soft,
       count(*) FILTER (WHERE rk <= 3 AND gain = 0) AS top3_zero_gain,
       count(DISTINCT cand) AS candidates
FROM metalab_suggest GROUP BY rule ORDER BY rule;

\echo '=== junk skills in top-3, by rule set ==='
SELECT rule, skill, junk, count(*) AS times FROM metalab_suggest
WHERE rk <= 3 AND junk IS NOT NULL GROUP BY rule, skill, junk ORDER BY rule, times DESC;

\echo '=== sanity: candidates with zero tracks, tracks under 50 positions in use ==='
SELECT 'zero-track candidate' AS flag, c.cand AS item, coalesce(c.cv_role, '-') AS detail
FROM metalab_cand c WHERE NOT EXISTS (SELECT 1 FROM metalab_cand_track ct WHERE ct.cand = c.cand)
UNION ALL
SELECT 'thin track (<50)', ts.track_id, ts.n || ' positions, profile from ' || ts.source
FROM metalab_track_size ts WHERE ts.n < 50
ORDER BY 1, 2;
