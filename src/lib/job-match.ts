/**
 * Honest job–candidate skill-overlap scoring.
 *
 * Replaces fabricated match percentages (e.g. a hard-coded "85% Match") with a
 * deterministic calculation derived from real profile skills vs. job skills.
 *
 * Score semantics: percentage (0–100) of the job's required skills that the
 * candidate also has. Returns `null` when there is not enough data to score
 * (no candidate skills or no job skills) so callers can hide the signal.
 */

export type JobMatchResult = {
  /** Percentage (0–100) of the job's required skills matched by the candidate. */
  score: number;
  matchedSkills: string[];
  missingSkills: string[];
};

export function normalizeSkill(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function calculateJobMatch(
  candidateSkills: string[] | null | undefined,
  jobSkills: string[] | null | undefined
): JobMatchResult | null {
  const candidate = (candidateSkills ?? []).map(normalizeSkill).filter(Boolean);
  const job = (jobSkills ?? []).map(normalizeSkill).filter(Boolean);

  if (candidate.length === 0 || job.length === 0) {
    return null;
  }

  const candidateSet = new Set(candidate);
  const matchedSkills = job.filter((skill) => candidateSet.has(skill));
  const missingSkills = job.filter((skill) => !candidateSet.has(skill));
  const score = Math.round((matchedSkills.length / job.length) * 100);

  return { score, matchedSkills, missingSkills };
}
