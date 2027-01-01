import { supabase } from '$lib/supabaseClient';

function toApproximateLocation(value: string | null | undefined): string {
  const parts = (value ?? '').split(',').map(part => part.trim()).filter(Boolean);
  if (parts.length >= 3) return parts.slice(-2).join(', ');
  if (parts.length === 2) return parts.join(', ');
  const last = parts[0] ?? '';
  return last && last.length <= 30 && !/\\d/.test(last) ? last : '—';
}

export const load = async () => {
  // Read the existing location field server-side and expose only a coarse summary.
  const { data: posts, error } = await supabase
    .from('posts')
    .select('id, post_type, full_name, age, height, weight, last_seen_location, status, created_at')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching community cases:', error);
    return { posts: [] };
  }

  return {
    posts: (posts ?? []).map(({ last_seen_location, ...post }) => ({
      ...post,
      approx_location: toApproximateLocation(last_seen_location)
    }))
  };
};
