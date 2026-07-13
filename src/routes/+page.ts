import { supabase } from '$lib/supabaseClient';

export const load = async () => {
  const { data: posts, error } = await supabase
    .from('posts')
    .select('*')
    .order('created_at', { ascending: false });
    
  if (error) {
    console.error('Error fetching posts:', error);
    return { posts: [] };
  }
  
  return { posts };
};
