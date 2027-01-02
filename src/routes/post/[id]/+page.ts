import { error } from '@sveltejs/kit';
import { supabase } from '$lib/supabaseClient';

function toApproximateLocation(value: string | null | undefined): string {
  const parts = (value ?? '').split(',').map(part => part.trim()).filter(Boolean);
  if (parts.length >= 3) return parts.slice(-2).join(', ');
  if (parts.length === 2) return parts.join(', ');
  const single = parts[0] ?? '';
  return single && single.length <= 30 && !/\d/.test(single) ? single : '—';
}

export const load = async ({ params }) => {
  const { data: post, error: fetchError } = await supabase
    .from('posts')
    .select('id,post_type,full_name,age,height,weight,last_seen_date,last_seen_location,description,status,created_at')
    .eq('id', params.id)
    .single();

  if (fetchError || !post) throw error(404, 'Post not found');

  const { last_seen_location, ...publicPost } = post;
  return {
    post: {
      ...publicPost,
      approx_location: toApproximateLocation(last_seen_location)
    }
  };
};
