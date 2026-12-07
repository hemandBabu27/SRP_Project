import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': 'https://trace.invalid',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
});

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const authorization = req.headers.get('Authorization');
    if (!authorization?.startsWith('Bearer ')) return json({ error: 'Sign-in required' }, 401);

    const url = Deno.env.get('SUPABASE_URL');
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const faceApiUrl = Deno.env.get('TRACE_FACE_API_URL');
    const faceApiKey = Deno.env.get('TRACE_FACE_API_KEY');
    const reviewerIds = (Deno.env.get('TRACE_REVIEWER_USER_IDS') ?? '').split(',').map(v => v.trim()).filter(Boolean);
    if (!url || !anonKey || !serviceKey || !faceApiUrl || !faceApiKey || reviewerIds.length === 0) {
      return json({ error: 'Server-side face-review configuration is incomplete.' }, 503);
    }

    const userClient = createClient(url, anonKey, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false }
    });
    const { data: authData, error: authError } = await userClient.auth.getUser();
    if (authError || !authData.user) return json({ error: 'Invalid session' }, 401);
    if (!reviewerIds.includes(authData.user.id)) return json({ error: 'Authorized case reviewer access required.' }, 403);

    const body = await req.json();
    const missingId = typeof body.missingPostId === 'string' ? body.missingPostId : '';
    const foundId = typeof body.foundPostId === 'string' ? body.foundPostId : '';
    if (!missingId || !foundId || missingId === foundId) return json({ error: 'Two different case IDs are required.' }, 400);

    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: cases, error: casesError } = await admin.from('posts')
      .select('id,user_id,post_type,status,face_processing_consent,private_evidence_path')
      .in('id', [missingId, foundId]);
    if (casesError || !cases || cases.length !== 2) return json({ error: 'One or both cases were not found.' }, 404);

    const missing = cases.find(p => p.id === missingId);
    const found = cases.find(p => p.id === foundId);
    if (!missing || !found || missing.post_type !== 'MISSING' || found.post_type !== 'FOUND') {
      return json({ error: 'Provide one MISSING case and one FOUND case.' }, 400);
    }
    if (missing.status !== 'ACTIVE' || found.status !== 'ACTIVE') return json({ error: 'Only active cases can be compared.' }, 409);
    if (missing.face_processing_consent !== true || found.face_processing_consent !== true) {
      return json({ error: 'Both case reports must have explicit face-processing consent.' }, 403);
    }
    if (!missing.private_evidence_path || !found.private_evidence_path) {
      return json({ error: 'Both cases must have a private evidence image uploaded.' }, 409);
    }

    const [missingFile, foundFile] = await Promise.all([
      admin.storage.from('case-evidence').download(missing.private_evidence_path),
      admin.storage.from('case-evidence').download(found.private_evidence_path)
    ]);
    if (missingFile.error || !missingFile.data || foundFile.error || !foundFile.data) {
      return json({ error: 'Private case images could not be retrieved.' }, 404);
    }
    const [missingBytes, foundBytes] = await Promise.all([
      missingFile.data.arrayBuffer(), foundFile.data.arrayBuffer()
    ]);
    if (missingBytes.byteLength > 10 * 1024 * 1024 || foundBytes.byteLength > 10 * 1024 * 1024) {
      return json({ error: 'Each image must be 10 MB or smaller for face comparison.' }, 413);
    }

    const multipart = new FormData();
    multipart.append('reference', new Blob([missingBytes], { type: missingFile.data.type || 'image/jpeg' }), 'missing-image');
    multipart.append('candidate', new Blob([foundBytes], { type: foundFile.data.type || 'image/jpeg' }), 'found-image');
    const compareResponse = await fetch(new URL('/v1/compare', faceApiUrl), {
      method: 'POST',
      headers: { 'X-TRACE-FACE-KEY': faceApiKey },
      body: multipart
    });
    if (!compareResponse.ok) {
      const failure = await compareResponse.text();
      return json({ error: 'Face comparison service failed.', detail: failure.slice(0, 300) }, 502);
    }
    const comparison = await compareResponse.json();
    if (typeof comparison.cosine_similarity !== 'number' ||
        !['REVIEW_CANDIDATE', 'NO_REVIEW_FLAG'].includes(comparison.comparison)) {
      return json({ error: 'Face comparison service returned an invalid response.' }, 502);
    }

    const { data: review, error: saveError } = await admin.from('face_match_reviews').insert({
      missing_post_id: missingId,
      found_post_id: foundId,
      requested_by: authData.user.id,
      cosine_similarity: comparison.cosine_similarity,
      review_threshold: comparison.review_threshold,
      result: comparison.comparison
    }).select('id,result,cosine_similarity,review_threshold,human_review_status,created_at').single();
    if (saveError || !review) return json({ error: 'Comparison completed but the review record could not be saved.' }, 500);

    return json({
      review,
      disclaimer: 'This is an unverified lead, not an identity determination. An authorized human reviewer must independently assess it.'
    });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'Unexpected server error' }, 500);
  }
});
