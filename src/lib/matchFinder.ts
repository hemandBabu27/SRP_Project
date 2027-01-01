export interface Post {
  id: string;
  user_id: string;
  post_type: 'MISSING' | 'FOUND';
  full_name: string;
  age: number | null;
  height: string | null;
  weight: string | null;
  last_seen_date: string;
  last_seen_location: string;
  description: string;
  image_url?: string;
  status: 'ACTIVE' | 'RESOLVED';
}
export interface MatchResult {
  post: Post;
  percentage: number;
  signals: string[];
  evidenceCoverage: number;
}

// This is a report-detail compatibility percentage, not a probability of identity.
export const MIN_MATCH_PERCENTAGE = 68;
const UNKNOWN_NAMES = new Set(['', 'unknown', 'not known', 'unidentified', 'name unknown', 'not available', 'n/a', 'na', 'anonymous']);
const normalize = (value: string | null | undefined) =>
  (value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const tokens = (value: string) => normalize(value).split(/\s+/).filter(word => word.length > 2);
const numeric = (value: string | number | null | undefined) => {
  const parsed = Number.parseFloat(String(value ?? '').trim());
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};
const bounded = (value: number) => Math.max(0, Math.min(100, value));

function nameSimilarity(a: string, b: string): number {
  const left = normalize(a), right = normalize(b);
  if (UNKNOWN_NAMES.has(left) || UNKNOWN_NAMES.has(right)) return -1;
  if (left === right) return 100;
  const aa = new Set(tokens(left)), bb = new Set(tokens(right));
  if (!aa.size || !bb.size) return 0;
  const overlap = [...aa].filter(token => bb.has(token)).length;
  const jaccard = overlap / new Set([...aa, ...bb]).size;
  return bounded(jaccard * 100);
}
function numericSimilarity(a: number | null, b: number | null, bands: [number, number][]): number {
  if (a === null || b === null) return -1;
  const difference = Math.abs(a - b);
  for (const [limit, similarity] of bands) if (difference <= limit) return similarity;
  return 0;
}
function locationSimilarity(a: string, b: string): number {
  const aa = new Set(tokens(a)), bb = new Set(tokens(b));
  if (!aa.size || !bb.size) return -1;
  const overlap = [...aa].filter(token => bb.has(token)).length;
  return bounded((overlap / new Set([...aa, ...bb]).size) * 100);
}
function dateSimilarity(a: string, b: string): number {
  const da = Date.parse(a), db = Date.parse(b);
  if (!Number.isFinite(da) || !Number.isFinite(db)) return -1;
  const days = Math.abs(Math.floor((db - da) / 86400000));
  if (days <= 7) return 100;
  if (days <= 30) return 85;
  if (days <= 90) return 65;
  if (days <= 180) return 40;
  if (days <= 365) return 20;
  return 0;
}

export function calculateMatchScore(missing: Post, found: Post): { percentage: number; signals: string[]; evidenceCoverage: number } {
  const features: { key: string; weight: number; similarity: number }[] = [
    { key: 'name', weight: 30, similarity: nameSimilarity(missing.full_name, found.full_name) },
    { key: 'age', weight: 20, similarity: numericSimilarity(numeric(missing.age), numeric(found.age), [[2,100],[5,85],[8,65],[12,40],[16,15]]) },
    { key: 'height', weight: 15, similarity: numericSimilarity(numeric(missing.height), numeric(found.height), [[2,100],[5,85],[10,60],[15,30]]) },
    { key: 'weight', weight: 15, similarity: numericSimilarity(numeric(missing.weight), numeric(found.weight), [[3,100],[7,85],[15,60],[25,30]]) },
    { key: 'location', weight: 15, similarity: locationSimilarity(missing.last_seen_location, found.last_seen_location) },
    { key: 'date', weight: 5, similarity: dateSimilarity(missing.last_seen_date, found.last_seen_date) }
  ];
  const available = features.filter(feature => feature.similarity >= 0);
  const availableWeight = available.reduce((sum, feature) => sum + feature.weight, 0);
  const weighted = available.reduce((sum, feature) => sum + feature.weight * feature.similarity, 0);
  const percentage = availableWeight ? Math.round(weighted / availableWeight) : 0;
  return {
    percentage,
    signals: available.filter(feature => feature.key !== 'date' && feature.similarity >= 55).map(feature => feature.key),
    evidenceCoverage: Math.round(availableWeight)
  };
}

export function findMatchesForMissing(missing: Post, foundPosts: Post[]): MatchResult[] {
  if (missing.post_type !== 'MISSING' || missing.status !== 'ACTIVE') return [];
  return foundPosts
    .filter(post => post.post_type === 'FOUND' && post.status === 'ACTIVE')
    .map(post => {
      const result = calculateMatchScore(missing, post);
      return { post, ...result };
    })
    .filter(match => match.percentage >= MIN_MATCH_PERCENTAGE && match.signals.length >= 3 && match.evidenceCoverage >= 65)
    .sort((a, b) => b.percentage - a.percentage)
    .slice(0, 5);
}
