import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
});

type CasePost = {
  id: string;
  user_id: string;
  post_type: 'MISSING' | 'FOUND';
  status: 'ACTIVE' | 'RESOLVED';
  full_name: string | null;
  age: number | null;
  last_seen_date: string | null;
  last_seen_location: string | null;
  description: string | null;
  face_processing_consent: boolean;
  private_evidence_path: string | null;
};

const tokens = (value: string | null | undefined) =>
  (value ?? '').toLowerCase().match(/[a-z0-9]+/g)?.filter(word => word.length > 2) ?? [];

function detailsCompatibility(missing: CasePost, found: CasePost) {
  let score = 0;
  const evidence: Record<string, string | number | boolean> = {};

  const missingName = (missing.full_name ?? '').trim().toLowerCase();
  const foundName = (found.full_name ?? '').trim().toLowerCase();
  if (missingName && foundName && foundName !== 'unknown') {
    if (missingName === foundName) {
      score += 25;
      evidence.name = 'exact';
    } else {
      const a = new Set(tokens(missingName));
      const shared = tokens(foundName).some(word => a.has(word));
      if (shared) {
        score += 12;
        evidence.name = 'partial';
      } else {
        evidence.name = 'different';
      }
    }
  } else {
    evidence.name = 'insufficient';
  }

  if (typeof missing.age === 'number' && typeof found.age === 'number' && missing.age > 0 && found.age > 0) {
    const difference = Math.abs(missing.age - found.age);
    if (difference <= 2) score += 20;
    else if (difference <= 5) score += 12;
    else if (difference <= 10) score += 5;
    evidence.ageDifference = difference;
  } else {
    evidence.ageDifference = 'unknown';
  }

  if (missing.last_seen_date && found.last_seen_date) {
    const deltaDays = (Date.parse(found.last_seen_date) - Date.parse(missing.last_seen_date)) / 86400000;
    if (Number.isFinite(deltaDays)) {
      if (deltaDays >= 0) score += 15;
      else if (deltaDays >= -2) score += 5;
      evidence.dateOrderDays = Math.round(deltaDays);
    }
  }

  const missingLocation = new Set(tokens(missing.last_seen_location));
  const foundLocation = new Set(tokens(found.last_seen_location));
  const sharedLocation = [...missingLocation].filter(word => foundLocation.has(word)).length;
  if (sharedLocation > 0) score += Math.min(25, 10 + sharedLocation * 5);
  evidence.sharedLocationTerms = sharedLocation;

  const missingDescription = new Set(tokens(missing.description));
  const foundDescription = new Set(tokens(found.description));
  const sharedDescription = [...missingDescription].filter(word => foundDescription.has(word)).length;
  const denominator = Math.max(1, Math.min(missingDescription.size, foundDescription.size));
  const descriptionOverlap = sharedDescription / denominator;
  score += Math.round(15 * Math.min(1, descriptionOverlap));
  evidence.descriptionOverlap = Number(descriptionOverlap.toFixed(2));

  return { score: Math.min(100, score), evidence };
}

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
      .select('id,user_id,post_type,status,full_name,age,last_seen_date,last_seen_location,description,face_processing_consent,private_evidence_path')
      .in('id', [missingId, foundId]);
    if (casesError || !cases || cases.length !== 2) return json({ error: 'One or both cases were not found.' }, 404);

    const missing = cases.find(p => p.id === missingId) as CasePost | undefined;
    const found = cases.find(p => p.id === foundId) as CasePost | undefined;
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

    const details = detailsCompatibility(missing, found);
    const faceFlag = comparison.comparison === 'REVIEW_CANDIDATE';
    const hybridPriority = faceFlag
      ? (details.score >= 50 ? 'HIGHER_PRIORITY_REVIEW' : 'FACE_SIGNAL_DETAILS_CONFLICT')
      : (details.score >= 50 ? 'DETAILS_SIGNAL_FACE_NOT_FLAGGED' : 'LOWER_PRIORITY_REVIEW');

    const { data: review, error: saveError } = await admin.from('face_match_reviews').insert({
      missing_post_id: missingId,
      found_post_id: foundId,
      requested_by: authData.user.id,
      cosine_similarity: comparison.cosine_similarity,
      review_threshold: comparison.review_threshold,
      result: comparison.comparison,
      details_score: details.score,
      details_evidence: details.evidence,
      hybrid_review_priority: hybridPriority
    }).select('id,result,cosine_similarity,review_threshold,details_score,details_evidence,hybrid_review_priority,human_review_status,created_at').single();
    if (saveError || !review) return json({ error: 'Comparison completed but the review record could not be saved. Apply the hybrid review migration first.' }, 500);

    return json({
      review,
      disclaimer: 'Face similarity and report details are separate evidence signals used to prioritize review. Neither score proves identity. An authorized human reviewer must independently verify any possible match.'
    });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'Unexpected server error' }, 500);
  }
});
