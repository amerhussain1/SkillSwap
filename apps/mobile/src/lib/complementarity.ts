import { normalizeSkillName } from '@skillswap/shared';

export interface SkillNameList {
  teaches: string[];
  learns: string[];
}

/**
 * The server only allows a connection request when the pair is fully
 * complementary in BOTH directions (see has_complementary_skills in the
 * migrations): the other person teaches something I want to learn AND I
 * teach something they want to learn. This client-side check mirrors that
 * rule by skill name so the UI can explain a disabled request button
 * before the server rejects the insert. The server remains the authority.
 */
export function isFullyComplementary(
  me: SkillNameList,
  other: SkillNameList,
): boolean {
  const myTeach = new Set(me.teaches.map(normalizeSkillName));
  const myLearn = new Set(me.learns.map(normalizeSkillName));
  const theirTeach = new Set(other.teaches.map(normalizeSkillName));
  const theirLearn = new Set(other.learns.map(normalizeSkillName));

  const theyTeachWhatILearn = [...theirTeach].some(skill => myLearn.has(skill));
  const iTeachWhatTheyLearn = [...myTeach].some(skill => theirLearn.has(skill));
  return theyTeachWhatILearn && iTeachWhatTheyLearn;
}

/** One-direction overlap (used for informational hints only). */
export function hasAnyOverlap(
  me: SkillNameList,
  other: SkillNameList,
): boolean {
  const myTeach = new Set(me.teaches.map(normalizeSkillName));
  const myLearn = new Set(me.learns.map(normalizeSkillName));
  const theirTeach = new Set(other.teaches.map(normalizeSkillName));
  const theirLearn = new Set(other.learns.map(normalizeSkillName));
  return (
    [...theirTeach].some(skill => myLearn.has(skill)) ||
    [...myTeach].some(skill => theirLearn.has(skill))
  );
}
