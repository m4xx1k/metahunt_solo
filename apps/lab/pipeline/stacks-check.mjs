#!/usr/bin/env node
// Sanity check for src/data/stacks.json: does every stack still make sense to a
// person who knows the market? Run after every `lab:data`.
//
//   node pipeline/stacks-check.mjs [path/to/stacks.json]
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const file = process.argv[2] ?? fileURLToPath(new URL("../src/data/stacks.json", import.meta.url));
const data = JSON.parse(readFileSync(file, "utf8"));
const byId = new Map(data.stacks.map((s) => [s.id, s]));

// A skill must sit in one of these layers of the stack; "any" accepts all.
const EXPECT = [
  ["java", "Spring", ["core"]],
  ["java", "Kafka", ["core", "boost"]],
  ["dotnet", "Entity Framework Core", ["core", "boost"]],
  ["node", "NestJS", ["core", "boost"]],
  ["python-web", "FastAPI", ["core", "boost"]],
  ["python-web", "Django", ["core", "boost"]],
  ["php", "Laravel", ["core", "boost"]],
  ["go", "gRPC", ["core", "boost"]],
  ["frontend", "React", ["core"]],
  ["frontend", "TypeScript", ["core"]],
  ["android", "Jetpack Compose", ["anchor", "core", "boost"]],
  ["cross", "Flutter", ["anchor"]],
  ["qa-manual", "Manual Testing", ["core"]],
  ["qa-auto", "Playwright", ["core", "boost"]],
  ["devops", "Terraform", ["core"]],
  ["devops", "Kubernetes", ["core"]],
  ["infra", "Active Directory", ["core", "boost"]],
  ["security", "SIEM", ["core", "boost"]],
  ["data-eng", "Airflow", ["core", "boost"]],
  ["data-eng", "Apache Spark", ["core", "boost"]],
  ["analytics", "Power BI", ["core", "boost"]],
  ["ai-apps", "RAG", ["core", "boost"]],
  ["ml", "PyTorch", ["core", "boost"]],
  ["firmware", "STM32", ["core", "boost"]],
  ["hardware", "PCB", ["core", "boost"]],
  ["uav", "Mission Planner", ["core", "boost"]],
];

// Pairs every hiring manager reads as "one or the other".
const FORKS = [
  ["frontend", "Vue.js", "React", false],
  ["node", "Express.js", "NestJS", true],
  ["python-web", "Django", "FastAPI", true],
  ["php", "Symfony", "Laravel", true],
  ["qa-auto", "Cypress", "Playwright", true],
  ["analytics", "Power BI", "Tableau", true],
  ["ml", "TensorFlow", "PyTorch", true],
  ["hardware", "KiCad", "Altium Designer", true],
];

// Skills asked for everywhere reach core only where the stack asks for them at
// least twice as often as the market (Docker in DevOps, SQL in analytics).
const HUBS = ["Docker", "SQL", "CI/CD", "REST-API", "Git", "Jira", "Linux", "PostgreSQL", "Python"];

const layerOf = (stack, name) => {
  for (const [layer, skills] of Object.entries(stack.layers)) if (skills.some((s) => s.name === name)) return layer;
  return null;
};

const problems = [];
const fail = (msg) => problems.push(msg);

for (const [id, skill, layers] of EXPECT) {
  const s = byId.get(id);
  if (!s) { fail(`missing stack ${id}`); continue; }
  const got = layerOf(s, skill);
  if (!layers.includes(got)) fail(`${id}: ${skill} expected in ${layers.join("/")}, got ${got ?? "nothing"}`);
}

for (const [id, a, b, required] of FORKS) {
  const s = byId.get(id);
  const hit = s?.forks.some((f) => (f.a === a && f.b === b) || (f.a === b && f.b === a));
  if (!hit && required) fail(`${id}: fork ${a} | ${b} missing`);
  if (!hit && !required) console.log(`note ${id}: fork ${a} | ${b} below threshold`);
}

for (const s of data.stacks) {
  for (const hub of HUBS) {
    const core = s.layers.core?.find((x) => x.name === hub);
    if (core && core.lift < 2) fail(`${s.id}: hub ${hub} sold as core (lift ${core.lift})`);
  }
  if (!s.isFamily && s.anchors && !s.layers.anchor?.length) fail(`${s.id}: anchored stack has no anchor skill`);
  const empty = ["core", "boost", "anchor"].every((l) => !s.layers[l]?.length);
  if (empty) fail(`${s.id}: no core, boost or anchor — the stack says nothing`);
}

const families = data.stacks.filter((s) => s.isFamily);
const coverage = data.provenance.familyPositions / data.provenance.cohortPositions;
if (coverage < 0.9) fail(`families cover ${(coverage * 100).toFixed(1)}% of the cohort, want >= 90%`);

console.log(`${data.stacks.length} stacks · ${families.length} families · coverage ${(coverage * 100).toFixed(1)}% · thin: ${data.stacks.filter((s) => s.thin).map((s) => s.id).join(", ") || "none"}`);
if (problems.length) {
  for (const p of problems) console.log(`FAIL ${p}`);
  process.exit(1);
}
console.log(`ok   ${EXPECT.length} layer expectations, ${FORKS.filter((f) => f[3]).length} forks, hub rule`);
