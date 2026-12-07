import { createClient } from '@supabase/supabase-js';
import { env } from '$env/dynamic/public';

// These public defaults let SvelteKit complete build-time server analysis.
// Vercel/local environment variables override them at runtime.
const supabaseUrl = env.PUBLIC_SUPABASE_URL || 'https://xljqlrefddjjvebjbxao.supabase.co';
const supabaseAnonKey = env.PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_D_e0Z9vVGv_DSVRI33oIIw_w0_HdUU_';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
