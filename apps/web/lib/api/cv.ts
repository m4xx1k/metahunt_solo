import { MINUTE_S } from "../time";
import { apiBase, apiDelete, apiGet, apiPost } from "./client";
import { getToken } from "./auth-token";
import type { RecommendResponse, SkillRef } from "./ranking";

// CV ingestion + stored-candidate matching — mirrors apps/etl .../cv/.

export interface CvIngestResult {
  candidateId: string;
  reused: boolean;
  role: string | null;
  seniority: string | null;
  matched: Pick<SkillRef, "id" | "name">[];
  unmatched: string[];
}

export interface CandidateView extends CvIngestResult {
  englishLevel: string | null;
  experienceYears: number | null;
  extracted: Record<string, unknown>;
}

// A seeded demo profile for the reverse-ATS picker — ranked via the same
// candidateId path as an uploaded CV.
export interface SampleCandidate {
  candidateId: string;
  label: string;
  hint: string;
}

// A skill implied by one the candidate already listed (e.g. TypeScript ->
// JavaScript) but didn't state outright.
export interface SkillSuggestion {
  nodeId: string;
  name: string;
  impliedBy: string;
}

// "Which roles fit my skills" — mirrors ranking.contract RoleSuggestion(s).
// goodCount/totalCount are shown verbatim ("N of M vacancies fit").
export interface RoleSuggestion {
  roleId: string;
  slug: string | null;
  name: string;
  score: number;
  goodCount: number;
  totalCount: number;
}

export interface RoleSuggestionsResponse {
  /** No role cleared the GOOD+ score floor — items ranked by avg coverage instead. */
  reduced: boolean;
  items: RoleSuggestion[];
}

export const cvApi = {
  // Seeded demo profiles for the picker. ISR-cached — the sample set is static
  // (changes only on a re-seed / deploy).
  samples: () => apiGet<SampleCandidate[]>("/cv/samples", { next: { revalidate: 5 * MINUTE_S } }),

  // Multipart upload (PDF/.txt) — not via apiPost, which is JSON-only.
  uploadFile: async (file: File): Promise<CvIngestResult> => {
    const form = new FormData();
    form.append("file", file);
    const token = getToken();
    const res = await fetch(`${apiBase()}/cv`, {
      method: "POST",
      body: form,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`api ${res.status} /cv: ${body}`);
    }
    return (await res.json()) as CvIngestResult;
  },

  // Read-back for a stored candidate (role/seniority + current skill set) —
  // powers the account-side skill manager.
  get: (id: string) => apiGet<CandidateView>(`/cv/${id}`),

  roleSuggestions: (id: string) => apiGet<RoleSuggestionsResponse>(`/cv/${id}/role-suggestions`),

  sampleRoleSuggestions: (id: string) =>
    apiGet<RoleSuggestionsResponse>(`/cv/samples/${id}/role-suggestions`),

  recommendations: (id: string) => apiGet<RecommendResponse>(`/cv/${id}/recommendations`),

  skillSuggestions: (id: string) => apiGet<SkillSuggestion[]>(`/cv/${id}/skill-suggestions`),

  // Confirms a suggested (or manually-searched) skill onto the candidate's
  // profile; returns the updated full skill set.
  confirmSkill: (id: string, nodeId: string) =>
    apiPost<Pick<SkillRef, "id" | "name">[]>(`/cv/${id}/skills`, { nodeId }),

  // Removes a skill link; returns the remaining skill set.
  removeSkill: (id: string, nodeId: string) =>
    apiDelete<Pick<SkillRef, "id" | "name">[]>(`/cv/${id}/skills/${nodeId}`),

  // Dismisses a suggestion so it never resurfaces for this candidate.
  rejectSkill: (id: string, nodeId: string) =>
    apiPost<{ ok: true }>(`/cv/${id}/skills/reject`, { nodeId }),
};
