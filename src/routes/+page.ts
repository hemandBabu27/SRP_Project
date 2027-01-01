import { supabase } from '$lib/supabaseClient';

export const load = async () => {
  // Public community board deliberately fetches only non-contact, non-image summary fields.
  const { data: posts, error } = await supabase
    .from('posts')
    .select('id, post_type, full_name, age, height, weight, last_seen_location, district, state, status, created_at')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching community cases:', error);
    return { posts: [] };
  }
  return { posts: posts ?? [] };
};
