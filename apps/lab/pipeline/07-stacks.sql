-- Experiment 007 — stacks: the anatomy of a job family, computed from positions
--
-- A stack is a set of positions, never a set of skills. Membership is a role
-- (from the posting) and, where roles do not separate stacks, a required anchor
-- skill ("product engineering positions that require Java"). Every layer below
-- is then measured on those positions, so a hub like Docker cannot pull Java
-- and PHP into one blob: it shows up as common everywhere, not specific anywhere.
--
-- Only the stack list is hand-made. It names roles and anchors; it never says
-- which skill is core. Reads the tables 02-pairs.sql builds (rule = 'rep').
--
-- Run:  pipeline/psql.sh -f pipeline/07-stacks.sql   (then 08-export-stacks.sql)

DROP TABLE IF EXISTS metalab_stack_def CASCADE;
CREATE TABLE metalab_stack_def (
  id       text PRIMARY KEY,
  family   text NOT NULL,
  name     text NOT NULL,
  roles    text[] NOT NULL,
  anchors  text[],
  ord      int NOT NULL
);

-- A family row has id = family and no anchors; its stacks narrow it.
-- Roles not listed here (Software Architect, CTO, Business Analyst, ...) are
-- cross-cutting titles and stay out of every family.
INSERT INTO metalab_stack_def (id, family, name, roles, anchors, ord) VALUES
  ('product',    'product',  'Product engineering', '{Backend Engineer,Full Stack Engineer,Frontend Engineer,Web / CMS Engineer,Software Engineer}', NULL, 10),
  ('java',       'product',  'Java',        '{Backend Engineer,Full Stack Engineer,Software Engineer}', '{Java}', 11),
  ('dotnet',     'product',  '.NET',        '{Backend Engineer,Full Stack Engineer,Software Engineer}', '{.NET,C#}', 12),
  ('node',       'product',  'Node.js',     '{Backend Engineer,Full Stack Engineer,Software Engineer}', '{Node.js}', 13),
  ('python-web', 'product',  'Python',      '{Backend Engineer,Full Stack Engineer,Software Engineer}', '{Python}', 14),
  ('php',        'product',  'PHP',         '{Backend Engineer,Full Stack Engineer,Web / CMS Engineer,Software Engineer}', '{PHP}', 15),
  ('go',         'product',  'Go',          '{Backend Engineer,Full Stack Engineer,Software Engineer}', '{Go}', 16),
  ('frontend',   'product',  'Frontend',    '{Frontend Engineer}', NULL, 17),
  ('fullstack',  'product',  'Full stack',  '{Full Stack Engineer}', NULL, 18),
  ('mobile',     'mobile',   'Mobile',      '{Android Engineer,iOS Engineer,Cross-platform Mobile Engineer,Mobile Developer}', NULL, 20),
  ('android',    'mobile',   'Android',     '{Android Engineer,iOS Engineer,Cross-platform Mobile Engineer,Mobile Developer}', '{Kotlin,Jetpack Compose}', 21),
  ('ios',        'mobile',   'iOS',         '{Android Engineer,iOS Engineer,Cross-platform Mobile Engineer,Mobile Developer}', '{Swift}', 22),
  ('cross',      'mobile',   'Cross-platform', '{Android Engineer,iOS Engineer,Cross-platform Mobile Engineer,Mobile Developer}', '{Flutter,React Native}', 23),
  ('qa',         'qa',       'QA',          '{QA Engineer,Manual QA Engineer,Automation QA Engineer,QA Team Lead}', NULL, 30),
  ('qa-manual',  'qa',       'Manual QA',   '{Manual QA Engineer}', NULL, 31),
  ('qa-auto',    'qa',       'Automation QA', '{Automation QA Engineer}', NULL, 32),
  ('devops',     'devops',   'DevOps & Cloud', '{DevOps Engineer}', NULL, 40),
  ('infra',      'infra',    'IT & Networks', '{Systems Administrator,IT Support Engineer,Network Engineer,Systems Engineer}', NULL, 50),
  ('security',   'security', 'Security',    '{Security Engineer}', NULL, 60),
  ('data',       'data',     'Data',        '{Data Engineer,Analytics Engineer,Database Engineer,Data Analyst,BI Developer}', NULL, 70),
  ('data-eng',   'data',     'Data engineering', '{Data Engineer,Analytics Engineer,Database Engineer}', NULL, 71),
  ('analytics',  'data',     'Analytics & BI', '{Data Analyst,BI Developer}', NULL, 72),
  ('ai',         'ai',       'AI & ML',     '{AI Engineer,Machine Learning Engineer,Data Scientist,Computer Vision Engineer}', NULL, 80),
  ('ai-apps',    'ai',       'LLM apps',    '{AI Engineer}', NULL, 81),
  ('ml',         'ai',       'Machine learning', '{Machine Learning Engineer,Data Scientist,Computer Vision Engineer}', NULL, 82),
  ('embedded',   'embedded', 'Embedded & Hardware', '{Embedded Engineer,Hardware Engineer,FPGA Engineer}', NULL, 90),
  ('firmware',   'embedded', 'Firmware',    '{Embedded Engineer}', NULL, 91),
  ('hardware',   'embedded', 'Hardware',    '{Hardware Engineer,FPGA Engineer}', NULL, 92),
  ('uav',        'embedded', 'Drones',      '{Embedded Engineer,Hardware Engineer,FPGA Engineer,Software Engineer}', '{ArduPilot,Betaflight,MAVLink,UAV,PX4}', 93),
  ('business',   'business', 'ERP & CRM',   '{ERP / CRM Engineer}', NULL, 100),
  ('gamedev',    'gamedev',  'Game dev',    '{Game Engineer}', NULL, 110);

-- An anchor name that is not a VERIFIED skill silently empties its stack.
DO $$
DECLARE missing text;
BEGIN
  SELECT string_agg(a, ', ') INTO missing
  FROM (SELECT DISTINCT unnest(anchors) a FROM metalab_stack_def) x
  WHERE NOT EXISTS (SELECT 1 FROM nodes n WHERE n.type = 'SKILL' AND n.status = 'VERIFIED' AND n.canonical_name = x.a);
  IF missing IS NOT NULL THEN RAISE NOTICE 'metalab_stack_def: anchors not in the taxonomy: %', missing; END IF;
END $$;

DROP TABLE IF EXISTS metalab_stack_position;
CREATE TABLE metalab_stack_position AS
SELECT d.id AS stack_id, m.position_id
FROM metalab_stack_def d
JOIN metalab_position_meta m ON m.role_name = ANY (d.roles)
JOIN metalab_cohort c ON c.position_id = m.position_id
WHERE d.anchors IS NULL
   OR EXISTS (SELECT 1 FROM metalab_position_skill ps JOIN nodes n ON n.id = ps.node_id
              WHERE ps.rule = 'rep' AND ps.position_id = m.position_id AND n.canonical_name = ANY (d.anchors));
ALTER TABLE metalab_stack_position ADD PRIMARY KEY (stack_id, position_id);

-- Per stack and skill:
--   share   P(skill | stack)        how often the stack asks for it
--   lift    share / share outside the stack   how much more than everyone else;
--           vs the whole market, a stack that IS 40% of it could never score high
--   owned   P(stack | skill)        how rarely the skill is asked for elsewhere
DROP TABLE IF EXISTS metalab_stack_skill;
CREATE TABLE metalab_stack_skill AS
WITH n AS (SELECT stack_id, count(*)::float8 AS n FROM metalab_stack_position GROUP BY stack_id),
corpus AS (SELECT n_positions::float8 AS n FROM metalab_corpus WHERE rule = 'rep')
SELECT sp.stack_id, ps.node_id, s.canonical_name, s.slug,
       count(*)::int AS support,
       n.n::int AS stack_positions,
       count(*) / n.n AS share,
       (count(*) / n.n) / greatest((s.support - count(*)) / (corpus.n - n.n), 0.5 / (corpus.n - n.n)) AS lift,
       count(*)::float8 / s.support AS owned,
       s.support AS global_support
FROM metalab_stack_position sp
JOIN metalab_position_skill ps ON ps.rule = 'rep' AND ps.position_id = sp.position_id
JOIN metalab_skill s ON s.rule = 'rep' AND s.node_id = ps.node_id
JOIN n ON n.stack_id = sp.stack_id
CROSS JOIN corpus
GROUP BY sp.stack_id, ps.node_id, s.canonical_name, s.slug, s.support, s.prevalence, n.n, corpus.n;

-- "Pick one" inside a stack: both skills in the same anyOf group of a posting.
-- Measured on the stack's own positions, so "Kotlin or Swift" in mobile is not
-- diluted by the Kotlin backend postings that never mention Swift.
DROP TABLE IF EXISTS metalab_stack_fork;
CREATE TABLE metalab_stack_fork AS
SELECT sp.stack_id, a.node_id AS a_id, b.node_id AS b_id,
       count(*)::int AS pair_positions,
       count(*) FILTER (WHERE a.requirement_group = b.requirement_group)::int AS substitute_positions
FROM metalab_stack_position sp
JOIN metalab_position_skill a ON a.rule = 'rep' AND a.position_id = sp.position_id
JOIN metalab_position_skill b ON b.rule = 'rep' AND b.position_id = sp.position_id AND b.node_id > a.node_id
GROUP BY sp.stack_id, a.node_id, b.node_id
HAVING count(*) FILTER (WHERE a.requirement_group = b.requirement_group) >= 3;

-- Domain of a stack's positions (positions.domain_node_id; ~75% of the cohort
-- has one). lift = share / the domain's share outside the stack, both
-- measured on positions that have a domain.
DROP TABLE IF EXISTS metalab_stack_domain;
CREATE TABLE metalab_stack_domain AS
WITH pd AS (
  SELECT c.position_id, d.canonical_name AS domain
  FROM metalab_cohort c
  JOIN positions p ON p.position_id = c.position_id
  JOIN nodes d ON d.id = p.domain_node_id
),
market AS (SELECT domain, count(*)::float8 AS n FROM pd GROUP BY domain),
total AS (SELECT count(*)::float8 AS n FROM pd),
counted AS (
  SELECT sp.stack_id, pd.domain, count(*)::int AS positions,
         sum(count(*)) OVER (PARTITION BY sp.stack_id)::int AS stack_with_domain
  FROM metalab_stack_position sp JOIN pd USING (position_id)
  GROUP BY sp.stack_id, pd.domain
)
SELECT c.*, c.positions::float8 / c.stack_with_domain AS share,
       (c.positions::float8 / c.stack_with_domain)
         / greatest((m.n - c.positions) / (t.n - c.stack_with_domain), 0.5 / (t.n - c.stack_with_domain)) AS lift
FROM counted c JOIN market m USING (domain) CROSS JOIN total t;

-- Track candidates: a (stack, domain) cell whose positions ask for skills the
-- stack as a whole does not. lift here is P(skill | cell) / P(skill | stack),
-- so a domain that only relabels the stack (firmware x DefTech, 80% of it)
-- scores nothing, and one that changes the job (Python x AI → LLM, RAG) does.
DROP TABLE IF EXISTS metalab_track_skill;
CREATE TABLE metalab_track_skill AS
WITH leaf AS (
  SELECT d.id FROM metalab_stack_def d
  WHERE d.id <> d.family
     OR NOT EXISTS (SELECT 1 FROM metalab_stack_def o WHERE o.family = d.id AND o.id <> d.id)
),
cell AS (
  SELECT sp.stack_id, d.canonical_name AS domain, sp.position_id
  FROM metalab_stack_position sp
  JOIN positions p ON p.position_id = sp.position_id
  JOIN nodes d ON d.id = p.domain_node_id
  WHERE sp.stack_id IN (SELECT id FROM leaf)
),
cell_n AS (SELECT stack_id, domain, count(*)::int AS n FROM cell GROUP BY stack_id, domain)
SELECT c.stack_id, c.domain, cn.n AS cell_positions, ss.canonical_name, ss.slug,
       count(*)::int AS support,
       count(*)::float8 / cn.n AS share,
       ss.share AS stack_share,
       (count(*)::float8 / cn.n) / ss.share AS lift
FROM cell c
JOIN cell_n cn USING (stack_id, domain)
JOIN metalab_position_skill ps ON ps.rule = 'rep' AND ps.position_id = c.position_id
JOIN metalab_stack_skill ss ON ss.stack_id = c.stack_id AND ss.node_id = ps.node_id
GROUP BY c.stack_id, c.domain, cn.n, ss.canonical_name, ss.slug, ss.share;
