import raw from "../data/stacks.json";
import type { StacksData } from "./types";

export const data = raw as unknown as StacksData;
