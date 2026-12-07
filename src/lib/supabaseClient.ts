import { createClient } from '@supabase/supabase-js';
import { env } from '$env/dynamic/public';

// SvelteKit exposes only PUBLIC_-prefixed variables to browser code.
// Existing unprefixed Vercel secrets are intentionally never read here.
// These safe public defaults match the Supabase project configured for SAHAYA.
const supabaseUrl =
  env.PUBLIC_SUPABASE_URL ||
  'https://xljqlrefddjjvebjbxao.supabase.co';

const supabaseAnonKey =
  env.PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  env.PUBLIC_SUPABASE_ANON_KEY ||
  'sb_publishable_D_e0Z9vVGv_DSVRI33oIIw_w0_HdUU_';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
