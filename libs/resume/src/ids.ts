export const BASICS_ID = "basics";
export const ROOT_ID = "ROOT";

export const ID_PREFIX = {
  CONTACT: "con",
  SECTION: "sec",
  EXPERIENCE: "exp",
  PROJECT: "prj",
  EDUCATION: "edu",
  SKILL_GROUP: "skg",
  CERTIFICATION: "crt",
  LANGUAGE: "lng",
  ENTRY: "ent",
  BULLET: "bul",
  SKILL: "skl",
} as const;

export type NodeKind = keyof typeof ID_PREFIX;

const ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const ID_LENGTH = 10;

export function idPattern(prefix: string): RegExp {
  return new RegExp(`^${prefix}_[0-9A-Za-z]{${ID_LENGTH}}$`);
}

export function mintId(kind: NodeKind): string {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(ID_LENGTH));
  let suffix = "";
  for (const byte of bytes) suffix += ALPHABET[byte % ALPHABET.length];
  return `${ID_PREFIX[kind]}_${suffix}`;
}
