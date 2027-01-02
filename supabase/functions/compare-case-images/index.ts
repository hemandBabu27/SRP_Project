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
  id: string; user_id: string; post_type: 'MISSING' | 'FOUND'; status: 'ACTIVE' | 'RESOLVED';
  full_name: string | null; age: number | null; height: string | null; weight: string | null;
  last_seen_date: string | null; last_seen_location: string | null; description: string | null;
  face_processing_consent: boolean; private_evidence_path: string | null;
};
const unknownNames = new Set(['', 'unknown', 'not known', 'unidentified', 'name unknown', 'not available', 'n/a', 'na', 'anonymous']);
const tokens = (value: string | null | undefined) =>
  (value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[a-z0-9]+/g)?.filter(x => x.length > 2) ?? [];
const numeric = (value: string | null | undefined) => {
  const n = Number.parseFloat(value ?? '');
  return Number.isFinite(n) && n > 0 ? n : null;
};
function similarity(a: string | null, b: string | null) {
  const aa = new Set(tokens(a)), bb = new Set(tokens(b));
  if (!aa.size || !bb.size) return null;
  const intersection = [...aa].filter(x => bb.has(x)).length;
  return intersection / new Set([...aa, ...bb]).size;
}
function detailsCompatibility(m: CasePost, f: CasePost) {
  const parts: { weight: number; score: number }[] = [];
  const ma = numeric(m.age?.toString() ?? null), fa = numeric(f.age?.toString() ?? null);
  if (ma !== null && fa !== null) {
    const diff = Math.abs(ma-fa);
    parts.push({ weight: 40, score: diff <= 2 ? 100 : diff <= 5 ? 85 : diff <= 8 ? 65 : diff <= 12 ? 40 : diff <= 16 ? 15 : 0 });
  }
  const mh = numeric(m.height), fh = numeric(f.height);
  if (mh !== null && fh !== null) {
    const diff = Math.abs(mh-fh);
    parts.push({ weight: 30, score: diff <= 2 ? 100 : diff <= 5 ? 85 : diff <= 10 ? 60 : diff <= 15 ? 30 : 0 });
  }
  const mw = numeric(m.weight), fw = numeric(f.weight);
  if (mw !== null && fw !== null) {
    const diff = Math.abs(mw-fw);
    parts.push({ weight: 30, score: diff <= 3 ? 100 : diff <= 7 ? 85 : diff <= 15 ? 60 : diff <= 25 ? 30 : 0 });
  }
  const totalWeight = parts.reduce((sum, part) => sum + part.weight, 0);
  return {
    score: totalWeight ? Math.round(parts.reduce((sum, part) => sum + part.weight * part.score, 0) / totalWeight) : 0,
    coverage: totalWeight
  };
}

async function comparePair(admin: any, faceApiUrl: string, faceApiKey: string, missing: CasePost, found: CasePost, requestedBy: string) {
  if (missing.status !== 'ACTIVE' || found.status !== 'ACTIVE' ||
      !missing.face_processing_consent || !found.face_processing_consent ||
      !missing.private_evidence_path || !found.private_evidence_path) return null;

  const [mf, ff] = await Promise.all([
    admin.storage.from('case-evidence').download(missing.private_evidence_path),
    admin.storage.from('case-evidence').download(found.private_evidence_path)
  ]);
  if (mf.error || !mf.data || ff.error || !ff.data) {
    return { skipped: true, reason: 'One or both private photos could not be downloaded.' };
  }
  const [mb, fb] = await Promise.all([mf.data.arrayBuffer(), ff.data.arrayBuffer()]);
  if (mb.byteLength > 10*1024*1024 || fb.byteLength > 10*1024*1024) {
    return { skipped: true, reason: 'A photo exceeds the 10 MB comparison limit.' };
  }
  const form = new FormData();
  form.append('reference', new Blob([mb], {type:mf.data.type || 'image/jpeg'}), 'missing-image');
  form.append('candidate', new Blob([fb], {type:ff.data.type || 'image/jpeg'}), 'found-image');
  const response = await fetch(new URL('/v1/compare', faceApiUrl), {
    method:'POST', headers:{'X-TRACE-FACE-KEY':faceApiKey}, body:form
  });
  if (!response.ok) {
    let detail = '';
    try {
      const payload = await response.json();
      detail = typeof payload.detail === 'string' ? payload.detail : '';
    } catch { /* response body may not be JSON */ }
    return { skipped: true, reason: detail || `Face service returned HTTP ${response.status}.` };
  }
  const result = await response.json();
  // Use the threshold returned by the actual running model service so the
  // gateway cannot silently drift from Render configuration.
  const serviceThreshold = Number(result.review_threshold);
  const threshold = Number.isFinite(serviceThreshold) && serviceThreshold >= -1 && serviceThreshold <= 1
    ? serviceThreshold : 0.363;
  // Accept only an actual numeric model score; do not coerce null/strings to zero.
  const cosine = result.cosine_similarity;
  if (typeof cosine !== 'number' || !Number.isFinite(cosine) || cosine < -1 || cosine > 1) {
    return { skipped: true, reason: 'Face service returned an invalid similarity score.' };
  }

  // Cosine similarity is a model score, not a probability. Convert it to a
  // clearly-labelled 0-100 similarity index for ranking only.
  const details = detailsCompatibility(missing,found);
  const photoScore = Math.round(((cosine + 1) / 2) * 100);
  const faceDecision = cosine >= threshold ? 'REVIEW_CANDIDATE' : 'NO_REVIEW_FLAG';
  // Give face evidence more weight; use all available details without penalizing
  // missing fields. If details are absent, the face score remains usable on its own.
  const detailWeight = details.coverage > 0 ? 0.3 : 0;
  const combined = Math.round(photoScore * (1 - detailWeight) + details.score * detailWeight);
  const priority = combined >= 75 ? 'HIGHER_PRIORITY_REVIEW' : combined >= 50 ? 'REVIEW' : 'LOWER_PRIORITY_REVIEW';

  const { error: reviewError } = await admin.from('face_match_reviews').insert({
    missing_post_id:missing.id, found_post_id:found.id, requested_by:requestedBy,
    cosine_similarity:cosine, review_threshold:threshold, result:faceDecision,
    details_score:details.score, details_evidence:{coverage:details.coverage, photo_similarity_index:photoScore, raw_cosine_similarity:cosine},
    hybrid_review_priority:priority, hybrid_score:combined
  });
  if (reviewError) throw reviewError;

  // Only create a reporter-facing photo alert when the model crosses its
  // screening threshold. Below-threshold comparisons remain in the restricted
  // reviewer table as NO_REVIEW_FLAG and must not create noisy public-facing alerts.
  if (faceDecision === 'REVIEW_CANDIDATE') {
    const { error } = await admin.from('trace_possible_matches').upsert({
      missing_post_id:missing.id, found_post_id:found.id,
      missing_reporter_id:missing.user_id, found_reporter_id:found.user_id,
      match_percentage:combined, missing_share_approved:false, found_share_approved:false,
      rejected:false, updated_at:new Date().toISOString()
    }, {onConflict:'missing_post_id,found_post_id'});
    if (error) throw error;
  }
  return { comparison:faceDecision, cosine_similarity:cosine, photo_similarity_index:photoScore, details_score:details.score, details_coverage:details.coverage, hybrid_score:combined, priority };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', {headers:corsHeaders});
  if (req.method !== 'POST') return json({error:'Method not allowed'},405);
  try {
    const authorization=req.headers.get('Authorization');
    if (!authorization?.startsWith('Bearer ')) return json({error:'Sign-in required'},401);
    const url=Deno.env.get('SUPABASE_URL'), anonKey=Deno.env.get('SUPABASE_ANON_KEY');
    const serviceKey=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const faceApiUrl=Deno.env.get('TRACE_FACE_API_URL'), faceApiKey=Deno.env.get('TRACE_FACE_API_KEY');
    if (!url || !anonKey || !serviceKey || !faceApiUrl || !faceApiKey) return json({error:'Server-side face comparison configuration is incomplete.'},503);
    const userClient=createClient(url,anonKey,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
    const {data:authData,error:authError}=await userClient.auth.getUser();
    if (authError || !authData.user) return json({error:'Invalid session'},401);
    const body=await req.json();
    const postId=typeof body.postId==='string'?body.postId:'';
    if (!postId) return json({error:'A report ID is required.'},400);
    const admin=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
    const columns='id,user_id,post_type,status,full_name,age,height,weight,last_seen_date,last_seen_location,description,face_processing_consent,private_evidence_path';
    const {data:source,error:sourceError}=await admin.from('posts').select(columns).eq('id',postId).single();
    if (sourceError || !source) return json({error:'Report not found.'},404);
    if (source.user_id!==authData.user.id) return json({error:'You can only initiate matching for your own report.'},403);
    if (source.status!=='ACTIVE') return json({error:'Only active reports can be matched.'},409);
    if (!source.face_processing_consent || !source.private_evidence_path) {
      return json({matched:0,skipped:true,message:'Photo matching requires an uploaded photo and explicit consent.'});
    }
    const opposite=source.post_type==='MISSING'?'FOUND':'MISSING';
    // Page through every eligible opposite-type case. A fixed first-page limit caused
    // older/featured community reports to be silently ignored once the board grew.
    const results=[];
    const pageSize=40;
    let offset=0;
    let eligible=0;
    let failed=0;
    let skipped=0;
    const skipReasons: string[]=[];
    while (true) {
      const {data:candidates,error:candidateError}=await admin.from('posts').select(columns)
        .eq('post_type',opposite).eq('status','ACTIVE').eq('face_processing_consent',true)
        .not('private_evidence_path','is',null).neq('user_id',source.user_id)
        .order('created_at',{ascending:false}).order('id',{ascending:true})
        .range(offset,offset+pageSize-1);
      if (candidateError) return json({error:'Could not retrieve eligible reports.'},500);
      const batch=(candidates??[]) as CasePost[];
      if (!batch.length) break;
      eligible+=batch.length;
      // Keep external face-service load bounded while ensuring one failed pair does
      // not prevent later reports from being checked.
      for (let i=0;i<batch.length;i+=4) {
        const group=batch.slice(i,i+4);
        const checked=await Promise.all(group.map(async candidate=>{
          const missing=(source.post_type==='MISSING'?source:candidate) as CasePost;
          const found=(source.post_type==='FOUND'?source:candidate) as CasePost;
          try {
            const item=await comparePair(admin,faceApiUrl,faceApiKey,missing,found,authData.user.id);
            if (item && 'skipped' in item && item.skipped) {
              skipped++;
              if (skipReasons.length < 8) skipReasons.push(item.reason);
              return null;
            }
            return item ? {post_id:candidate.id,...item} : null;
          } catch (error) {
            failed++;
            console.error('TRACE pair comparison failed:',candidate.id,error instanceof Error?error.message:'unknown');
            return null;
          }
        }));
        results.push(...checked.filter(Boolean));
      }
      if (batch.length<pageSize) break;
      offset+=pageSize;
    }
    return json({matched:results.filter(x=>x.comparison==='REVIEW_CANDIDATE').length,
      checked:results.length,eligible,failed,skipped,skipReasons,results,
      disclaimer:'Face similarity is a review lead, not identity confirmation. Human verification is required.'});
  } catch(error) {
    return json({error:error instanceof Error?error.message:'Unexpected server error'},500);
  }
});
