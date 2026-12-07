import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import exifr from 'npm:exifr';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const authorization = req.headers.get('Authorization');
    if (!authorization?.startsWith('Bearer ')) return json({ error: 'Sign-in required' }, 401);

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
    if (!supabaseUrl || !anonKey) return json({ error: 'Supabase function configuration is missing' }, 500);

    const supabase = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false }
    });

    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) return json({ error: 'Invalid session' }, 401);

    const body = await req.json();
    const postId = typeof body.postId === 'string' ? body.postId : '';
    const storagePath = typeof body.storagePath === 'string' ? body.storagePath : '';

    // Require the uploader's own folder; never accept arbitrary public URLs.
    if (!postId || !storagePath || !storagePath.startsWith(`${userData.user.id}/`) || storagePath.includes('..')) {
      return json({ error: 'A valid postId and user-owned storagePath are required' }, 400);
    }

    const { data: post, error: postError } = await supabase
      .from('posts')
      .select('id,user_id,metadata')
      .eq('id', postId)
      .single();

    if (postError || !post) return json({ error: 'Case not found or access denied' }, 404);
    if (post.user_id !== userData.user.id) return json({ error: 'Only the case owner can extract metadata' }, 403);

    const { data: file, error: fileError } = await supabase.storage
      .from('case-evidence')
      .download(storagePath);
    if (fileError || !file) return json({ error: 'Private evidence image could not be accessed' }, 404);

    const buffer = await file.arrayBuffer();
    if (buffer.byteLength > 15 * 1024 * 1024) return json({ error: 'Image exceeds the 15 MB processing limit' }, 413);

    // Deliberately disable GPS parsing: precise location must never be silently extracted.
    const exif = await exifr.parse(buffer, {
      tiff: true, exif: true, gps: false, iptc: false, xmp: false, icc: false
    }) ?? {};

    const safeMetadata = {
      capturedAt: exif.DateTimeOriginal instanceof Date
        ? exif.DateTimeOriginal.toISOString()
        : typeof exif.DateTimeOriginal === 'string' ? exif.DateTimeOriginal : null,
      deviceMake: typeof exif.Make === 'string' ? exif.Make.slice(0, 80) : null,
      deviceModel: typeof exif.Model === 'string' ? exif.Model.slice(0, 80) : null,
      orientation: Number.isInteger(exif.Orientation) ? exif.Orientation : null,
      software: typeof exif.Software === 'string' ? exif.Software.slice(0, 80) : null,
      extraction: 'EXIF; GPS intentionally not read',
      reviewed: false
    };

    const { error: updateError } = await supabase
      .from('posts')
      .update({
        metadata: { ...(post.metadata ?? {}), image: safeMetadata },
        metadata_extracted_at: new Date().toISOString()
      })
      .eq('id', postId)
      .eq('user_id', userData.user.id);

    if (updateError) return json({ error: 'Metadata could not be saved. Check the posts update policy.' }, 403);
    return json({ ok: true, metadata: safeMetadata, requiresUserReview: true });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'Unexpected processing error' }, 500);
  }
});
