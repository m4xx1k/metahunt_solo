import type { LucideIcon } from "lucide-react";
import {
  Boxes,
  Briefcase,
  Building2,
  Circle,
  Clapperboard,
  Cloud,
  Coins,
  Cpu,
  Dices,
  Gamepad2,
  GraduationCap,
  HeartPulse,
  House,
  Landmark,
  LayoutGrid,
  Leaf,
  Lock,
  Megaphone,
  Plane,
  RadioTower,
  Shield,
  ShoppingCart,
  Sparkles,
  Truck,
  Wifi,
} from "lucide-react";
import { data } from "../stacks/data";
import type { Stack, Track } from "../stacks/types";
import { byId } from "../stacks-v2/model";

const ICONS: Record<string, LucideIcon> = {
  DefTech: Shield,
  Fintech: Landmark,
  SaaS: LayoutGrid,
  AI: Sparkles,
  iGaming: Dices,
  HealthTech: HeartPulse,
  Ecommerce: ShoppingCart,
  AdTech: Megaphone,
  CyberSec: Lock,
  Hardware: Cpu,
  GameDev: Gamepad2,
  Logistics: Truck,
  Telecom: RadioTower,
  EdTech: GraduationCap,
  "Public Sector": Building2,
  IoT: Wifi,
  Crypto: Coins,
  Consulting: Briefcase,
  Media: Clapperboard,
  Travel: Plane,
  Cloud: Cloud,
  GreenTech: Leaf,
  PropTech: House,
  ERP: Boxes,
};

export const domainIcon = (name: string) => ICONS[name] ?? Circle;

export const tracks: Track[] = data.tracks ?? [];

/** Tracks of a stack; a family also collects the tracks of its sub-stacks. */
export function tracksOf(stack: Stack): Track[] {
  return tracks.filter((t) => t.stack === stack.id || (stack.isFamily && byId.get(t.stack)?.family === stack.id));
}

export const trackStack = (t: Track) => byId.get(t.stack)!;
