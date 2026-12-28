export interface Post {
  id: string;
  user_id: string;
  post_type: 'MISSING' | 'FOUND';
  full_name: string;
  age: number;
  height: string;
  weight: string;
  last_seen_date: string;
  last_seen_location: string;
  description: string;
  image_url?: string;
  status: 'ACTIVE' | 'RESOLVED';
}

export interface MatchResult {
  post: Post;
  score: number;
}

/**
 * Calculates a match score between a missing post and a found post.
 */
export function calculateMatchScore(missing: Post, found: Post): number {
  let score = 0;

  // 1. Date Check: Found date should ideally be >= Missing Date
  const missingDate = new Date(missing.last_seen_date);
  const foundDate = new Date(found.last_seen_date);
  
  // If found before they were missing, it's very unlikely unless dates are slightly wrong
  const daysDiff = (foundDate.getTime() - missingDate.getTime()) / (1000 * 3600 * 24);
  if (daysDiff < -3) {
    return 0; // highly unlikely
  }
  
  if (daysDiff >= 0) {
    score += 2; // logical timeline
  }

  // 2. Age Check: allow up to +/- 5 years for a possible lead.
  const ageDiff = Math.abs(Number(missing.age) - Number(found.age));
  if (Number.isFinite(ageDiff)) {
    if (ageDiff === 0) {
      score += 4;
    } else if (ageDiff <= 5) {
      score += 2;
    }
  }

  // 3. Name Check. Unknown/unavailable names are neutral, not a mismatch.
  const missingName = (missing.full_name || '').trim().toLowerCase();
  const foundName = (found.full_name || '').trim().toLowerCase();
  const unknownNames = ['unknown', 'not known', 'unidentified', ''];
  const missingNameKnown = !unknownNames.includes(missingName);
  const foundNameKnown = !unknownNames.includes(foundName);

  if (missingNameKnown && foundNameKnown) {
    if (missingName === foundName) {
      score += 5;
    } else {
      const missingParts = missingName.split(/\s+/);
      const foundParts = foundName.split(/\s+/);
      const hasSharedName = missingParts.some(part => part.length > 2 && foundParts.includes(part));
      if (hasSharedName) score += 3;
    }
  }

  return score;
}

/**
 * Finds matches for a missing post from an array of found posts.
 * Returns sorted array of matches (highest score first) above a threshold.
 */
export function findMatchesForMissing(missing: Post, allFoundPosts: Post[]): MatchResult[] {
  if (missing.post_type !== 'MISSING' || missing.status !== 'ACTIVE') return [];

  const threshold = 2; // Conservative minimum for a possible lead; never confirms identity
  
  const matches = allFoundPosts
    .filter(found => found.status === 'ACTIVE') // Only match with active found posts
    .map(found => ({
      post: found,
      score: calculateMatchScore(missing, found)
    }))
    .filter(match => match.score >= threshold)
    .sort((a, b) => b.score - a.score);

  return matches;
}
