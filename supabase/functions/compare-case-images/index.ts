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
  const mn = (m.full_name ?? '').trim().toLowerCase(), fn = (f.full_name ?? '').trim().toLowerCase();
  if (!unknownNames.has(mn) && !unknownNames.has(fn)) {
    const sim = similarity(mn, fn) ?? 0;
    parts.push({ weight: 25, score: sim * 100 });
  }
  const ma = numeric(m.age?.toString() ?? null), fa = numeric(f.age?.toString() ?? null);
  if (ma !== null && fa !== null) {
    const diff = Math.abs(ma-fa);
    parts.push({ weight: 20, score: diff <= 2 ? 100 : diff <= 5 ? 85 : diff <= 8 ? 65 : diff <= 12 ? 40 : diff <= 16 ? 15 : 0 });
  }
  for (const [a,b,weight,tolerance] of [[m.height,f.height,15,[[2,100],[5,85],[10,60],[15,30]]],[m.weight,f.weight,15,[[3,100],[7,85],[15,60],[25,30]]]] as const) {
    const x=numeric(a), y=numeric(b);
    if (x===null || y===null) continue;
    const diff=Math.abs(x-y);
    let score=0;
    for (const [limit,value] of tolerance) if (diff<=limit) { score=value; break; }
    parts.push({weight,score});
  }
  const loc = similarity(m.last_seen_location, f.last_seen_location);
  if (loc !== null) parts.push({ weight: 15, score: loc*100 });
  if (m.last_seen_date && f.last_seen_date) {
    const delta=Math.abs(Date.parse(m.last_seen_date)-Date.parse(f.last_seen_date))/86400000;
    if (Number.isFinite(delta)) parts.push({weight:5,score:delta<=7?100:delta<=30?85:delta<=90?65:delta<=180?40:delta<=365?20:0});
  }
  const desc=similarity(m.description,f.description);
  if (desc !== null) parts.push({weight:5,score:desc*100});
  const weight=parts.reduce((s,p)=>s+p.weight,0);
  return { score: weight ? Math.round(parts.reduce((s,p)=>s+p.weight*p.score,0)/weight) : 0, coverage: weight };
}

async function comparePair(admin: any, faceApiUrl: string, faceApiKey: string, missing: CasePost, found: CasePost, requestedBy: string) {
  if (missing.status !== 'ACTIVE' || found.status !== 'ACTIVE' ||
      !missing.face_processing_consent || !found.face_processing_consent ||
      !missing.private_evidence_path || !found.private_evidence_path) return null;

  const [mf, ff] = await Promise.all([
    admin.storage.from('case-evidence').download(missing.private_evidence_path),
    admin.storage.from('case-evidence').download(found.private_evidence_path)
  ]);
  if (mf.error || !mf.data || ff.error || !ff.data) return null;
  const [mb, fb] = await Promise.all([mf.data.arrayBuffer(), ff.data.arrayBuffer()]);
  if (mb.byteLength > 10*1024*1024 || fb.byteLength > 10*1024*1024) return null;
  const form = new FormData();
  form.append('reference', new Blob([mb], {type:mf.data.type || 'image/jpeg'}), 'missing-image');
  form.append('candidate', new Blob([fb], {type:ff.data.type || 'image/jpeg'}), 'found-image');
  const response = await fetch(new URL('/v1/compare', faceApiUrl), {
    method:'POST', headers:{'X-TRACE-FACE-KEY':faceApiKey}, body:form
  });
  if (!response.ok) return { skipped: true, reason: 'Face service could not compare this pair.' };
  const result = await response.json();
  if (typeof result.cosine_similarity !== 'number' ||
      !['REVIEW_CANDIDATE','NO_REVIEW_FLAG'].includes(result.comparison)) return null;

  const details = detailsCompatibility(missing,found);
  const faceFlag = result.comparison === 'REVIEW_CANDIDATE';
  const threshold = Number(result.review_threshold ?? 0.363);
  // A screening compatibility score, not a probability or identity assertion.
  const faceScore = Math.max(0,Math.min(100, faceFlag ? 70 + (result.cosine_similarity-threshold)*30/Math.max(0.01,1-threshold) : 0));
  const combined = Math.round(faceFlag ? faceScore*0.65 + details.score*0.35 : details.score*0.35);
  const priority = faceFlag ? (details.score >= 50 ? 'HIGHER_PRIORITY_REVIEW' : 'FACE_SIGNAL_DETAILS_CONFLICT') : 'DETAILS_SIGNAL_FACE_NOT_FLAGGED';

  const { error: reviewError } = await admin.from('face_match_reviews').insert({
    missing_post_id:missing.id, found_post_id:found.id, requested_by:requestedBy,
    cosine_similarity:result.cosine_similarity, review_threshold:threshold, result:result.comparison,
    details_score:details.score, details_evidence:{coverage:details.coverage},
    hybrid_review_priority:priority, hybrid_score:combined
  });
  if (reviewError) throw reviewError;

  if (faceFlag && combined >= 55) {
    const { error } = await admin.from('trace_possible_matches').upsert({
      missing_post_id:missing.id, found_post_id:found.id,
      missing_reporter_id:missing.user_id, found_reporter_id:found.user_id,
      match_percentage:combined, missing_share_approved:false, found_share_approved:false,
      rejected:false, updated_at:new Date().toISOString()
    }, {onConflict:'missing_post_id,found_post_id'});
    if (error) throw error;
  }
  return { comparison:result.comparison, cosine_similarity:result.cosine_similarity, details_score:details.score, hybrid_score:combined, priority };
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
    const {data:candidates,error:candidateError}=await admin.from('posts').select(columns)
      .eq('post_type',opposite).eq('status','ACTIVE').eq('face_processing_consent',true)
      .not('private_evidence_path','is',null).neq('user_id',source.user_id).limit(100);
    if (candidateError) return json({error:'Could not retrieve eligible reports.'},500);
    const results=[];
    for (const candidate of (candidates??[]) as CasePost[]) {
      const missing=(source.post_type==='MISSING'?source:candidate) as CasePost;
      const found=(source.post_type==='FOUND'?source:candidate) as CasePost;
      try {
        const item=await comparePair(admin,faceApiUrl,faceApiKey,missing,found,authData.user.id);
        if (item) results.push({post_id:candidate.id,...item});
      } catch (error) {
        console.error('TRACE pair comparison failed:',error instanceof Error?error.message:'unknown');
      }
    }
    return json({matched:results.filter(x=>x.comparison==='REVIEW_CANDIDATE').length,checked:results.length,results,
      disclaimer:'Face similarity is a review lead, not identity confirmation. Human verification is required.'});
  } catch(error) {
    return json({error:error instanceof Error?error.message:'Unexpected server error'},500);
  }
});
