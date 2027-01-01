import { supabase } from '$lib/supabaseClient';

export const load = async () => {
  const { data: posts, error } = await supabase
    .from('posts')
    .select('id, post_type, full_name, age, height, weight, last_seen_date, last_seen_location, description, status, district, state, alternate_names, created_at')
    .order('created_at', { ascending: false });
    
  if (error) {
    console.error('Error fetching posts:', error);
    return { posts: [] };
  }
  
  return { posts };
};
