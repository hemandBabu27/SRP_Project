import { error } from '@sveltejs/kit';
import { supabase } from '$lib/supabaseClient';

export const load = async ({ params }) => {
  const { data: post, error: fetchError } = await supabase
    .from('posts')
    .select('*')
    .eq('id', params.id)
    .single();
    
  if (fetchError || !post) {
    throw error(404, 'Post not found');
  }
  
  return { post };
};
