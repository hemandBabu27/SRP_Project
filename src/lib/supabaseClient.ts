import { createClient } from '@supabase/supabase-js';
import { env } from '$env/dynamic/public';

// These public values must both belong to the same Supabase project.
// Never place a service-role key in browser-visible PUBLIC_* variables.
const supabaseUrl =
  env.PUBLIC_SUPABASE_URL ||
  'https://lwtfusrzdgzdmhshchln.supabase.co';

const supabaseAnonKey =
  env.PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  env.PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseAnonKey) {
  throw new Error(
    'Missing Supabase public key. Set PUBLIC_SUPABASE_PUBLISHABLE_KEY in Vercel.'
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true
  }
});
