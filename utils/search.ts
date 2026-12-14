export interface SearchableFamily {
  id: string;
  familyName?: string;
  houseName?: string;
  wardName?: string;
  unitName?: string;
  photoUrl?: string;
}

export interface SearchableMember {
  id: string;
  familyId?: string;
  name?: string;
  fullName?: string;
  relation?: string;
  relationship?: string;
  role?: string;
  isHead?: boolean;
  profilePhoto?: string;
}

export type RankedFamilyResult<F extends SearchableFamily = SearchableFamily> = F & {
  searchScore: number;
  matchedBy: 'familyName' | 'houseName';
};

export type RankedMemberResult<M extends SearchableMember = SearchableMember> = M & {
  searchScore: number;
  matchType: 'direct' | 'familyCrossMatch';
};

export interface ParishSearchResults<
  F extends SearchableFamily = SearchableFamily,
  M extends SearchableMember = SearchableMember,
> {
  families: RankedFamilyResult<F>[];
  members: RankedMemberResult<M>[];
}

function compareAlpha(a?: unknown, b?: unknown): number {
  const strA = String(a ?? '').trim();
  const strB = String(b ?? '').trim();
  return strA.localeCompare(strB, undefined, {
    numeric: true,
    sensitivity: 'base',
  });
}

function isHeadOfFamily(member: SearchableMember): boolean {
  if (member?.isHead === true) return true;
  const label = String(
    member?.relation ?? member?.relationship ?? member?.role ?? ''
  ).trim();
  return /^head(\s+of\s+family)?$/i.test(label);
}

export function normalizeSearchText(value?: unknown): string {
  if (typeof value !== 'string' && typeof value !== 'number') {
    return '';
  }
  return String(value).trim().toLowerCase().replace(/\s+/g, ' ');
}

export function tokenizeWords(value?: unknown): string[] {
  const normalized = normalizeSearchText(value);
  if (!normalized) return [];
  return normalized.split(/[\s.,\-_/()]+/).filter(Boolean);
}

export function scoreWordPrefixMatch(
  text: unknown,
  queryTokens: string[],
  fullQuery: string
): number {
  const norm = normalizeSearchText(text);
  const normQuery = normalizeSearchText(fullQuery);
  if (!norm || !normQuery || !Array.isArray(queryTokens) || queryTokens.length === 0) {
    return 0;
  }

  const words = tokenizeWords(norm);
  if (words.length === 0) {
    return 0;
  }

  if (queryTokens.length === 1) {
    const token = normalizeSearchText(queryTokens[0]) || normQuery;
    if (!token) return 0;

    if (norm === normQuery || norm === token) return 100;
    if (norm.startsWith(token)) return 80;
    if (words.some((w) => w.startsWith(token))) return 60;
    return 0;
  }

  const allTokensMatched = queryTokens.every((qt) => {
    const cleanToken = normalizeSearchText(qt);
    return cleanToken.length > 0 && words.some((w) => w.startsWith(cleanToken));
  });

  if (!allTokensMatched) {
    return 0;
  }

  if (norm === normQuery) return 100;
  if (norm.startsWith(normQuery)) return 85;
  return 70;
}

export function searchParishDirectory<
  F extends SearchableFamily = SearchableFamily,
  M extends SearchableMember = SearchableMember,
>(
  queryText: string,
  families: F[],
  members: M[]
): ParishSearchResults<F, M> {
  const fullQuery = normalizeSearchText(queryText);
  const queryTokens = tokenizeWords(fullQuery);

  if (!fullQuery || queryTokens.length === 0) {
    return { families: [], members: [] };
  }

  const safeFamilies = Array.isArray(families) ? families : [];
  const safeMembers = Array.isArray(members) ? members : [];

  const matchedFamilies: RankedFamilyResult<F>[] = [];

  for (const family of safeFamilies) {
    if (!family) continue;
    const familyScore = scoreWordPrefixMatch(family.familyName, queryTokens, fullQuery);
    const rawHouseScore = scoreWordPrefixMatch(family.houseName, queryTokens, fullQuery);
    const houseScore =
      rawHouseScore > 0 ? Math.min(45, Math.round(rawHouseScore * 0.5)) : 0;

    const bestScore = Math.max(familyScore, houseScore);
    if (bestScore === 0) continue;

    matchedFamilies.push({
      ...family,
      searchScore: bestScore,
      matchedBy: familyScore >= houseScore ? 'familyName' : 'houseName',
    });
  }

  matchedFamilies.sort((a, b) => {
    if (b.searchScore !== a.searchScore) {
      return b.searchScore - a.searchScore;
    }
    const famDiff = compareAlpha(a.familyName, b.familyName);
    if (famDiff !== 0) return famDiff;
    return compareAlpha(a.houseName, b.houseName);
  });

  const allowCrossMatch = fullQuery.length >= 2;
  const matchedFamilyMap = new Map<string, RankedFamilyResult<F>>();
  if (allowCrossMatch) {
    for (const fam of matchedFamilies) {
      if (fam.id) {
        matchedFamilyMap.set(fam.id, fam);
      }
    }
  }

  const matchedMembers: RankedMemberResult<M>[] = [];

  for (const member of safeMembers) {
    if (!member) continue;
    const memberName = member.fullName ?? member.name ?? '';
    const directScore = scoreWordPrefixMatch(memberName, queryTokens, fullQuery);
    const isCrossMatched =
      directScore === 0 &&
      allowCrossMatch &&
      Boolean(member.familyId && matchedFamilyMap.has(member.familyId));
    const crossMatchScore = isCrossMatched ? 30 : 0;

    const bestScore = Math.max(directScore, crossMatchScore);
    if (bestScore === 0) continue;

    matchedMembers.push({
      ...member,
      searchScore: bestScore,
      matchType: directScore > 0 ? 'direct' : 'familyCrossMatch',
    });
  }

  matchedMembers.sort((a, b) => {
    if (b.searchScore !== a.searchScore) {
      return b.searchScore - a.searchScore;
    }
    const aHead = isHeadOfFamily(a);
    const bHead = isHeadOfFamily(b);
    if (aHead !== bHead) return aHead ? -1 : 1;

    return compareAlpha(a.fullName ?? a.name, b.fullName ?? b.name);
  });

  return {
    families: matchedFamilies,
    members: matchedMembers,
  };
}
