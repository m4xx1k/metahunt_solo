-- Experiment 009 — the split rule: which axes may define child tracks
--
-- Owner design (2026-10-16): a discipline may split on axis X only if, among
-- its positions, coverage (>= 1 value of X required) >= 80% and exclusivity
-- (exactly one value among those) >= 80%. Synonym groups count as one value.
-- Also a data-driven anchor search: per discipline, high-share skills that
-- rarely co-occur, compared against the hand anchors of 07 and the target tree.
--
-- Defines the target tree that 10 and 11 read. Reads 02 + 03 (rule = 'rep').
-- Run:  pipeline/psql.sh -f pipeline/09-split-rule.sql

DROP TABLE IF EXISTS metalab_discipline CASCADE;
CREATE TABLE metalab_discipline (
  id            text PRIMARY KEY,
  roles         text[] NOT NULL,
  generic_roles text[] NOT NULL DEFAULT '{}',
  ord           int NOT NULL
);

INSERT INTO metalab_discipline (id, roles, generic_roles, ord) VALUES
  ('backend',     '{Backend Engineer}', '{Software Engineer}', 10),
  ('frontend',    '{Frontend Engineer,Web / CMS Engineer}', '{}', 20),
  ('fullstack',   '{Full Stack Engineer}', '{}', 30),
  ('mobile',      '{Mobile Engineer,iOS Engineer,Android Engineer}', '{}', 40),
  ('qa',          '{QA Engineer,Manual QA Engineer,Automation QA Engineer}', '{}', 50),
  ('data-ai',     '{Data Analyst,Data Engineer,Data Scientist,Machine Learning Engineer,AI Engineer,Computer Vision Engineer}', '{}', 60),
  ('infra',       '{DevOps Engineer,Database Engineer,Systems Administrator,IT Support Engineer,Systems Engineer,Network Engineer}', '{}', 70),
  ('security',    '{Security Engineer}', '{}', 80),
  ('embedded-hw', '{Embedded Engineer,Hardware Engineer,FPGA Engineer}', '{Software Engineer}', 90),
  ('gamedev',     '{Game Engineer}', '{Software Engineer}', 100),
  ('blockchain',  '{Blockchain Engineer}', '{}', 110),
  ('erp-crm',     '{ERP / CRM Engineer}', '{}', 120),
  ('lead-arch',   '{Engineering Manager,Solutions Architect,Business Analyst}', '{}', 130);

DO $$
DECLARE missing text;
BEGIN
  SELECT string_agg(r, ', ') INTO missing
  FROM (SELECT DISTINCT unnest(roles || generic_roles) r FROM metalab_discipline) x
  WHERE NOT EXISTS (SELECT 1 FROM nodes n WHERE n.type = 'ROLE' AND n.status = 'VERIFIED' AND n.canonical_name = x.r);
  IF missing IS NOT NULL THEN RAISE EXCEPTION 'metalab_discipline: roles not VERIFIED: %', missing; END IF;
END $$;

-- Candidate axes. grp is the synonym group: one value for the split rule.
DROP TABLE IF EXISTS metalab_axis_value CASCADE;
CREATE TABLE metalab_axis_value (
  axis  text NOT NULL,
  grp   text NOT NULL,
  skill text NOT NULL,
  PRIMARY KEY (axis, skill)
);

INSERT INTO metalab_axis_value (axis, grp, skill)
SELECT axis, grp, unnest(skills) FROM (VALUES
  ('language', 'python', '{Python}'::text[]),
  ('language', 'jvm',    '{Java,Kotlin,Scala}'),
  ('language', 'js',     '{JavaScript,TypeScript,Node.js}'),
  ('language', 'go',     '{Go}'),
  ('language', 'php',    '{PHP}'),
  ('language', 'dotnet', '{C#,.NET}'),
  ('language', 'ruby',   '{Ruby}'),
  ('language', 'rust',   '{Rust}'),
  ('language', 'cpp',    '{C++}'),
  ('language', 'c',      '{C}'),
  ('language', 'swift',  '{Swift,Objective-C}'),
  ('language', 'elixir', '{Elixir}'),
  ('be_language', 'python', '{Python}'),
  ('be_language', 'jvm',    '{Java,Kotlin,Scala}'),
  ('be_language', 'node',   '{Node.js}'),
  ('be_language', 'go',     '{Go}'),
  ('be_language', 'php',    '{PHP}'),
  ('be_language', 'dotnet', '{C#,.NET}'),
  ('be_language', 'ruby',   '{Ruby}'),
  ('be_language', 'rust',   '{Rust}'),
  ('fe_framework', 'react',   '{React,Next.js}'),
  ('fe_framework', 'angular', '{Angular}'),
  ('fe_framework', 'vue',     '{Vue.js,Nuxt.js}'),
  ('fe_framework', 'svelte',  '{Svelte}'),
  ('fe_framework', 'cms',     '{WordPress,Shopify,Webflow}'),
  ('be_framework', 'spring',  '{Spring,Hibernate,Quarkus}'),
  ('be_framework', 'django',  '{Django,Django REST Framework}'),
  ('be_framework', 'fastapi', '{FastAPI}'),
  ('be_framework', 'flask',   '{Flask}'),
  ('be_framework', 'nest',    '{NestJS}'),
  ('be_framework', 'express', '{Express.js}'),
  ('be_framework', 'laravel', '{Laravel}'),
  ('be_framework', 'symfony', '{Symfony}'),
  ('be_framework', 'efcore',  '{Entity Framework Core,Blazor}'),
  ('platform', 'ios',          '{Swift,iOS SDK,Objective-C,Xcode}'),
  ('platform', 'android',      '{Kotlin,Android SDK,Jetpack Compose,Android Studio}'),
  ('platform', 'flutter',      '{Flutter}'),
  ('platform', 'react-native', '{React Native}'),
  ('cloud', 'aws',   '{AWS}'),
  ('cloud', 'azure', '{Azure}'),
  ('cloud', 'gcp',   '{Google Cloud}'),
  ('game_engine', 'unity',  '{Unity}'),
  ('game_engine', 'unreal', '{Unreal Engine}'),
  ('game_engine', 'html5',  '{PixiJS,Three.js,Phaser}'),
  ('db_engine', 'postgres',  '{PostgreSQL}'),
  ('db_engine', 'mysql',     '{MySQL}'),
  ('db_engine', 'mssql',     '{Microsoft SQL Server}'),
  ('db_engine', 'oracle',    '{Oracle,Oracle Database}'),
  ('db_engine', 'mongo',     '{MongoDB}'),
  ('db_engine', 'cassandra', '{Cassandra}'),
  ('qa_tool', 'playwright', '{Playwright}'),
  ('qa_tool', 'selenium',   '{Selenium,WebdriverIO}'),
  ('qa_tool', 'cypress',    '{Cypress}'),
  ('qa_tool', 'appium',     '{Appium}'),
  ('qa_tool', 'pytest',     '{PyTest}'),
  ('qa_tool', 'restassured','{REST Assured}'),
  ('erp_platform', '1c',         '{1C,BAS,BAS ERP}'),
  ('erp_platform', 'odoo',       '{Odoo}'),
  ('erp_platform', 'salesforce', '{Salesforce,Apex,Lightning Web Components}'),
  ('erp_platform', 'dynamics',   '{Microsoft Dynamics 365,Microsoft Dynamics 365 Business Central}'),
  ('erp_platform', 'sap',        '{SAP,SAP S/4HANA}'),
  ('erp_platform', 'creatio',    '{Creatio}')
) v(axis, grp, skills);

DO $$
DECLARE missing text;
BEGIN
  SELECT string_agg(skill, ', ') INTO missing FROM metalab_axis_value a
  WHERE NOT EXISTS (SELECT 1 FROM nodes n WHERE n.type = 'SKILL' AND n.status = 'VERIFIED' AND n.canonical_name = a.skill);
  IF missing IS NOT NULL THEN RAISE NOTICE 'metalab_axis_value: not VERIFIED skills: %', missing; END IF;
END $$;

-- Owner's target tree. A child is a set of the discipline's positions: its
-- roles with anchors (NULL anchors = the role alone defines it). Generic roles
-- reach a child only through generic_anchors, never through the role.
DROP TABLE IF EXISTS metalab_tree CASCADE;
CREATE TABLE metalab_tree (
  id              text PRIMARY KEY,
  discipline      text NOT NULL REFERENCES metalab_discipline (id),
  roles           text[],
  anchors         text[],
  generic_anchors text[],
  ord             int NOT NULL
);

INSERT INTO metalab_tree (id, discipline, roles, anchors, generic_anchors, ord) VALUES
  ('backend-python', 'backend', NULL, '{Python}', '{Python}', 11),
  ('backend-jvm',    'backend', NULL, '{Java,Kotlin,Scala}', '{Java,Kotlin,Scala}', 12),
  ('backend-node',   'backend', NULL, '{Node.js}', '{Node.js}', 13),
  ('backend-go',     'backend', NULL, '{Go}', '{Go}', 14),
  ('backend-php',    'backend', NULL, '{PHP}', '{PHP}', 15),
  ('backend-dotnet', 'backend', NULL, '{C#,.NET}', '{C#,.NET}', 16),
  ('backend-ruby',   'backend', NULL, '{Ruby}', '{Ruby}', 17),
  ('backend-rust',   'backend', NULL, '{Rust}', '{Rust}', 18),
  ('frontend-react',   'frontend', NULL, '{React,Next.js}', NULL, 21),
  ('frontend-angular', 'frontend', NULL, '{Angular}', NULL, 22),
  ('frontend-vue',     'frontend', NULL, '{Vue.js,Nuxt.js}', NULL, 23),
  ('frontend-cms',     'frontend', NULL, '{WordPress,Shopify,Webflow}', NULL, 24),
  ('fullstack-python', 'fullstack', NULL, '{Python}', NULL, 31),
  ('fullstack-jvm',    'fullstack', NULL, '{Java,Kotlin,Scala}', NULL, 32),
  ('fullstack-node',   'fullstack', NULL, '{Node.js}', NULL, 33),
  ('fullstack-php',    'fullstack', NULL, '{PHP}', NULL, 34),
  ('fullstack-dotnet', 'fullstack', NULL, '{C#,.NET}', NULL, 35),
  ('fullstack-go',     'fullstack', NULL, '{Go}', NULL, 36),
  ('fullstack-ruby',   'fullstack', NULL, '{Ruby}', NULL, 37),
  ('mobile-ios',     'mobile', NULL, '{Swift,iOS SDK,Objective-C}', NULL, 41),
  ('mobile-android', 'mobile', NULL, '{Kotlin,Android SDK,Jetpack Compose}', NULL, 42),
  ('mobile-flutter', 'mobile', NULL, '{Flutter}', NULL, 43),
  ('mobile-rn',      'mobile', NULL, '{React Native}', NULL, 44),
  ('qa-manual',      'qa', '{Manual QA Engineer}', NULL, NULL, 51),
  ('qa-automation',  'qa', '{Automation QA Engineer}', NULL, NULL, 52),
  ('data-analytics', 'data-ai', '{Data Analyst}', NULL, NULL, 61),
  ('data-eng',       'data-ai', '{Data Engineer}', NULL, NULL, 62),
  ('data-ml',        'data-ai', '{Data Scientist,Machine Learning Engineer}', NULL, NULL, 63),
  ('data-ai-eng',    'data-ai', '{AI Engineer}', NULL, NULL, 64),
  ('data-cv',        'data-ai', '{Computer Vision Engineer}', NULL, NULL, 65),
  ('infra-devops',   'infra', '{DevOps Engineer}', NULL, NULL, 71),
  ('infra-dba',      'infra', '{Database Engineer}', NULL, NULL, 72),
  ('infra-itops',    'infra', '{Systems Administrator,IT Support Engineer,Systems Engineer}', NULL, NULL, 73),
  ('infra-network',  'infra', '{Network Engineer}', NULL, NULL, 74),
  ('eh-embedded', 'embedded-hw', '{Embedded Engineer}', NULL, '{STM32,RTOS,Embedded Systems,Microcontrollers,ESP32,Embedded Linux,Embedded C,Zephyr,Yocto,ArduPilot,PX4}', 91),
  ('eh-hardware', 'embedded-hw', '{Hardware Engineer}', NULL, '{Altium Designer,KiCad,PCB,PCB Layout,Circuit Design}', 92),
  ('eh-fpga',     'embedded-hw', '{FPGA Engineer}', NULL, '{FPGA,Verilog}', 93),
  ('game-unity',  'gamedev', NULL, '{Unity}', '{Unity}', 101),
  ('game-unreal', 'gamedev', NULL, '{Unreal Engine}', '{Unreal Engine}', 102),
  ('game-html5',  'gamedev', NULL, '{PixiJS,Three.js,Phaser}', '{PixiJS,Three.js,Phaser}', 103);

-- Discipline rows: their own positions (non-generic roles), plus generic-role
-- positions that reach any child.
INSERT INTO metalab_tree (id, discipline, roles, anchors, generic_anchors, ord)
SELECT d.id, d.id, d.roles, NULL, NULL, d.ord FROM metalab_discipline d;

DO $$
DECLARE missing text;
BEGIN
  SELECT string_agg(DISTINCT a, ', ') INTO missing
  FROM (SELECT unnest(coalesce(anchors, '{}') || coalesce(generic_anchors, '{}')) a FROM metalab_tree) x
  WHERE NOT EXISTS (SELECT 1 FROM nodes n WHERE n.type = 'SKILL' AND n.status = 'VERIFIED' AND n.canonical_name = x.a);
  IF missing IS NOT NULL THEN RAISE NOTICE 'metalab_tree: anchors not VERIFIED: %', missing; END IF;
END $$;

DROP TABLE IF EXISTS metalab_tree_position CASCADE;
CREATE TABLE metalab_tree_position AS
WITH held AS (
  SELECT ps.position_id, array_agg(n.canonical_name) AS skills
  FROM metalab_position_skill ps JOIN nodes n ON n.id = ps.node_id
  WHERE ps.rule = 'rep' GROUP BY ps.position_id
),
pos AS (
  SELECT m.position_id, m.role_name, coalesce(h.skills, '{}') AS skills
  FROM metalab_position_meta m
  JOIN metalab_cohort c USING (position_id)
  LEFT JOIN held h USING (position_id)
),
child AS (
  SELECT t.id AS track_id, p.position_id
  FROM metalab_tree t
  JOIN metalab_discipline d ON d.id = t.discipline
  JOIN pos p ON (
       (p.role_name = ANY (coalesce(t.roles, d.roles)) AND (t.anchors IS NULL OR p.skills && t.anchors))
    OR (p.role_name = ANY (d.generic_roles) AND t.generic_anchors IS NOT NULL AND p.skills && t.generic_anchors))
  WHERE t.id <> t.discipline
)
SELECT track_id, position_id FROM child
UNION
SELECT d.id, p.position_id FROM metalab_discipline d JOIN pos p ON p.role_name = ANY (d.roles)
UNION
SELECT t.discipline, c.position_id FROM child c JOIN metalab_tree t ON t.id = c.track_id;
ALTER TABLE metalab_tree_position ADD PRIMARY KEY (track_id, position_id);

-- Split rule, per discipline × axis, on the discipline's own (non-generic) positions.
DROP TABLE IF EXISTS metalab_split_rule;
CREATE TABLE metalab_split_rule AS
WITH dp AS (
  SELECT d.id AS discipline, m.position_id
  FROM metalab_discipline d
  JOIN metalab_position_meta m ON m.role_name = ANY (d.roles)
  JOIN metalab_cohort c USING (position_id)
  WHERE EXISTS (SELECT 1 FROM metalab_position_skill ps WHERE ps.rule = 'rep' AND ps.position_id = m.position_id)
),
hits AS (
  SELECT dp.discipline, dp.position_id, a.axis, count(DISTINCT a.grp) AS groups
  FROM dp
  JOIN metalab_position_skill ps ON ps.rule = 'rep' AND ps.position_id = dp.position_id
  JOIN nodes n ON n.id = ps.node_id
  JOIN metalab_axis_value a ON a.skill = n.canonical_name
  GROUP BY dp.discipline, dp.position_id, a.axis
),
n AS (SELECT discipline, count(*) AS positions FROM dp GROUP BY discipline)
SELECT n.discipline, ax.axis, n.positions,
       count(h.position_id) AS covered,
       count(h.position_id) FILTER (WHERE h.groups = 1) AS exclusive,
       count(h.position_id)::float8 / n.positions AS coverage,
       count(h.position_id) FILTER (WHERE h.groups = 1)::float8 / nullif(count(h.position_id), 0) AS exclusivity
FROM n
CROSS JOIN (SELECT DISTINCT axis FROM metalab_axis_value) ax
LEFT JOIN hits h ON h.discipline = n.discipline AND h.axis = ax.axis
GROUP BY n.discipline, ax.axis, n.positions;

-- Data-driven anchor search. Candidates: skills with share >= 10% of the
-- discipline; two conflict if their overlap |A∩B| / min(|A|,|B|) >= 0.2.
-- Anchors = a greedy max-weight independent set (pick share / (conflicts + 1)),
-- so a hub that overlaps everything loses to the values it overlaps.
-- absorbs: skills (share >= 5%) whose positions mostly (>= 70%) carry the anchor.
DROP TABLE IF EXISTS metalab_anchor_search;
CREATE TABLE metalab_anchor_search (
  discipline text, rank int, skill text, share float8, conflicts int, absorbs text, kept_coverage float8
);

DO $$
DECLARE
  d record; pick record; k int; kept text[];
BEGIN
  FOR d IN SELECT id FROM metalab_discipline ORDER BY ord LOOP
    CREATE TEMP TABLE dpos ON COMMIT DROP AS
      SELECT m.position_id FROM metalab_position_meta m JOIN metalab_cohort USING (position_id)
      JOIN metalab_discipline x ON x.id = d.id AND m.role_name = ANY (x.roles);
    CREATE TEMP TABLE dskill ON COMMIT DROP AS
      SELECT n.canonical_name AS skill, ps.position_id
      FROM metalab_position_skill ps JOIN dpos USING (position_id) JOIN nodes n ON n.id = ps.node_id
      WHERE ps.rule = 'rep';
    CREATE TEMP TABLE df ON COMMIT DROP AS
      SELECT skill, count(*) AS df, count(*)::float8 / (SELECT count(*) FROM dpos) AS share
      FROM dskill GROUP BY skill;
    CREATE TEMP TABLE cand ON COMMIT DROP AS SELECT * FROM df WHERE share >= 0.10;
    CREATE TEMP TABLE conflict ON COMMIT DROP AS
      SELECT a.skill AS a, b.skill AS b
      FROM cand a JOIN cand b ON b.skill <> a.skill
      JOIN LATERAL (SELECT count(*) AS both FROM dskill x JOIN dskill y ON y.position_id = x.position_id
                    WHERE x.skill = a.skill AND y.skill = b.skill) o ON true
      WHERE o.both::float8 / least(a.df, b.df) >= 0.2;
    k := 0; kept := '{}';
    LOOP
      SELECT c.skill, c.share, (SELECT count(*) FROM conflict f JOIN cand c2 ON c2.skill = f.b WHERE f.a = c.skill)::int AS deg
      INTO pick FROM cand c
      ORDER BY c.share / ((SELECT count(*) FROM conflict f JOIN cand c2 ON c2.skill = f.b WHERE f.a = c.skill) + 1) DESC
      LIMIT 1;
      EXIT WHEN pick IS NULL OR pick.skill IS NULL;
      k := k + 1; kept := kept || pick.skill;
      INSERT INTO metalab_anchor_search
      SELECT d.id, k, pick.skill, pick.share, pick.deg,
             (SELECT string_agg(o.skill, ', ' ORDER BY o.df DESC) FROM (
                SELECT b.skill, f.df, count(*)::float8 / f.df AS p_anchor
                FROM dskill a JOIN dskill b ON b.position_id = a.position_id AND b.skill <> a.skill
                JOIN df f ON f.skill = b.skill
                WHERE a.skill = pick.skill AND f.share >= 0.05
                GROUP BY b.skill, f.df) o WHERE o.p_anchor >= 0.7),
             (SELECT count(DISTINCT position_id)::float8 / (SELECT count(*) FROM dpos) FROM dskill WHERE skill = ANY (kept));
      DELETE FROM cand WHERE skill = pick.skill OR skill IN (SELECT b FROM conflict WHERE a = pick.skill);
    END LOOP;
    DROP TABLE dpos; DROP TABLE dskill; DROP TABLE df; DROP TABLE cand; DROP TABLE conflict;
  END LOOP;
END $$;

\echo '=== tree sizes (cohort positions) ==='
SELECT t.id, t.discipline, count(tp.position_id) AS positions, count(tp.position_id) < 50 AS thin
FROM metalab_tree t LEFT JOIN metalab_tree_position tp ON tp.track_id = t.id
GROUP BY t.id, t.discipline, t.ord ORDER BY t.ord, t.id = t.discipline DESC;

\echo '=== split rule: discipline × axis (coverage >= .8 and exclusivity >= .8 → split) ==='
SELECT discipline, axis, positions, round(coverage::numeric, 2) AS cov, round(exclusivity::numeric, 2) AS excl,
       CASE WHEN coverage >= .8 AND exclusivity >= .8 THEN 'SPLIT'
            WHEN coverage >= .5 THEN 'facet' ELSE '-' END AS verdict
FROM metalab_split_rule s JOIN metalab_discipline d ON d.id = s.discipline
WHERE coverage >= .3
ORDER BY d.ord, coverage DESC;

\echo '=== anchor search ==='
SELECT discipline, rank, skill, round(share::numeric, 2) AS share, conflicts, round(kept_coverage::numeric, 2) AS cum_cov, absorbs
FROM metalab_anchor_search a JOIN metalab_discipline d ON d.id = a.discipline
ORDER BY d.ord, rank;

\echo '=== split rule one level down: child track × axis (tracks >= 50 positions, coverage >= .5) ==='
WITH tp AS (
  SELECT tp.track_id, tp.position_id FROM metalab_tree_position tp
  JOIN metalab_tree t ON t.id = tp.track_id AND t.id <> t.discipline
  WHERE EXISTS (SELECT 1 FROM metalab_position_skill ps WHERE ps.rule = 'rep' AND ps.position_id = tp.position_id)
),
n AS (SELECT track_id, count(*) AS positions FROM tp GROUP BY track_id HAVING count(*) >= 50),
hits AS (
  SELECT tp.track_id, tp.position_id, a.axis, count(DISTINCT a.grp) AS groups
  FROM tp JOIN metalab_position_skill ps ON ps.rule = 'rep' AND ps.position_id = tp.position_id
  JOIN nodes nd ON nd.id = ps.node_id JOIN metalab_axis_value a ON a.skill = nd.canonical_name
  GROUP BY tp.track_id, tp.position_id, a.axis
)
SELECT n.track_id, h.axis, n.positions,
       round(count(*)::numeric / n.positions, 2) AS cov,
       round((count(*) FILTER (WHERE h.groups = 1))::numeric / count(*), 2) AS excl,
       CASE WHEN count(*) >= .8 * n.positions AND count(*) FILTER (WHERE h.groups = 1) >= .8 * count(*) THEN 'SPLIT' ELSE 'facet' END AS verdict
FROM n JOIN hits h USING (track_id) JOIN metalab_tree t ON t.id = n.track_id
GROUP BY n.track_id, h.axis, n.positions, t.ord
HAVING count(*) >= .5 * n.positions AND h.axis NOT IN ('language', 'be_language', 'platform')
ORDER BY t.ord, cov DESC;
