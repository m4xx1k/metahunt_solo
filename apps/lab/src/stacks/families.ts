import type { LucideIcon } from "lucide-react";
import {
  Brain,
  Briefcase,
  Bug,
  Circle,
  Cloud,
  CodeXml,
  Cpu,
  Database,
  Gamepad2,
  Network,
  ShieldCheck,
  Smartphone,
} from "lucide-react";

export type FamilyConfig = {
  id: string;
  title: string;
  icon: LucideIcon;
};

export const FAMILIES: Record<string, FamilyConfig> = {
  product: { id: "product", title: "Product engineering", icon: CodeXml },
  mobile: { id: "mobile", title: "Mobile", icon: Smartphone },
  qa: { id: "qa", title: "QA", icon: Bug },
  devops: { id: "devops", title: "DevOps & Cloud", icon: Cloud },
  infra: { id: "infra", title: "IT & Networks", icon: Network },
  security: { id: "security", title: "Security", icon: ShieldCheck },
  data: { id: "data", title: "Data", icon: Database },
  ai: { id: "ai", title: "AI & ML", icon: Brain },
  embedded: { id: "embedded", title: "Embedded & Hardware", icon: Cpu },
  business: { id: "business", title: "ERP & CRM", icon: Briefcase },
  gamedev: { id: "gamedev", title: "Game dev", icon: Gamepad2 },
};

export function getFamilyIcon(id: string): LucideIcon {
  return FAMILIES[id]?.icon ?? Circle;
}
