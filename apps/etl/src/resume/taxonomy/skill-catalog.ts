import { and, eq } from "drizzle-orm";

import { schema, type DrizzleDB } from "@metahunt/database";

import { joinNamesByType } from "../../platform/shared/node-names";
import { normalizeAliasName } from "../../platform/shared/normalize-alias";

// Read-only view of VERIFIED skills: resumes resolve against the taxonomy, never extend it.
export class SkillCatalog {
  private constructor(
    private readonly byKey: Map<string, string>,
    private readonly names: Map<string, string>,
    readonly promptList: string,
  ) {}

  static async load(db: DrizzleDB): Promise<SkillCatalog> {
    const verified = await db
      .select({ id: schema.nodes.id, type: schema.nodes.type, name: schema.nodes.canonicalName })
      .from(schema.nodes)
      .where(and(eq(schema.nodes.status, "VERIFIED"), eq(schema.nodes.type, "SKILL")));
    const aliases = await db
      .select({ nodeId: schema.nodeAliases.nodeId, name: schema.nodeAliases.name })
      .from(schema.nodeAliases)
      .where(eq(schema.nodeAliases.type, "SKILL"));
    const names = new Map(verified.map((n) => [n.id, n.name]));
    const byKey = new Map<string, string>();
    for (const alias of aliases) {
      if (names.has(alias.nodeId)) byKey.set(normalizeAliasName(alias.name), alias.nodeId);
    }
    for (const node of verified) byKey.set(normalizeAliasName(node.name), node.id);
    return new SkillCatalog(byKey, names, joinNamesByType(verified, "SKILL"));
  }

  resolve(name: string): string | null {
    return this.byKey.get(normalizeAliasName(name)) ?? null;
  }

  nameOf(nodeId: string): string | undefined {
    return this.names.get(nodeId);
  }
}
