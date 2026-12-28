import { error } from '@sveltejs/kit';
import { supabase } from '$lib/supabaseClient';

export const load = async ({ params }) => {
  const { data: post, error: fetchError } = await supabase
    .from('posts')
    .select('id,user_id,post_type,full_name,age,height,weight,last_seen_date,last_seen_location,description,image_url,status,created_at')
    .eq('id', params.id)
    .single();
    
  if (fetchError || !post) {
    throw error(404, 'Post not found');
  }
  
  return { post };
};
