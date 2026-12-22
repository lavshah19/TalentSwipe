import type { MatchRow } from "../repository/match.repository.js";

// API shape: internal ids used for access checks are dropped, the candidate's name flattened.
export function toMatchResponse<T extends MatchRow>(match: T) {
  const { companyId: _companyId, ...job } = match.job;
  const { userId: _userId, user, ...candidate } = match.candidate;
  return { ...match, job, candidate: { ...candidate, fullName: user.fullName } };
}
