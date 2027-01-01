export interface Post { id:string; user_id:string; post_type:'MISSING'|'FOUND'; full_name:string; age:number; height:string; weight:string; last_seen_date:string; last_seen_location:string; description:string; image_url?:string; status:'ACTIVE'|'RESOLVED'; }
export interface MatchResult { post:Post; score:number; signals:string[]; }
export const MIN_MATCH_SCORE = 45;
const UNKNOWN = new Set(['','unknown','not known','unidentified','name unknown','not available','n/a','na','anonymous']);
const norm = (s:string|null|undefined) => (s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const words = (s:string) => norm(s).split(/\s+/).filter(x=>x.length>2);
const num = (v:string|number|null|undefined) => { const n=Number.parseFloat(String(v??'').trim()); return Number.isFinite(n)&&n>0?n:null; };
export function calculateMatchScore(missing:Post,found:Post):{score:number;signals:string[]} {
 let score=0; const signals:string[]=[];
 const a=norm(missing.full_name),b=norm(found.full_name);
 if(!UNKNOWN.has(a)&&!UNKNOWN.has(b)){if(a===b){score+=40;signals.push('name');}else{const aa=new Set(words(a)),bb=new Set(words(b));const overlap=[...aa].filter(x=>bb.has(x)).length;if(overlap){score+=overlap>=2?30:22;signals.push('name');}}}
 const aa=num(missing.age),ab=num(found.age); if(aa!==null&&ab!==null){const d=Math.abs(aa-ab);if(d<=2){score+=22;signals.push('age');}else if(d<=5){score+=15;signals.push('age');}else if(d<=8){score+=8;signals.push('age');}}
 const ha=num(missing.height),hb=num(found.height); if(ha!==null&&hb!==null){const d=Math.abs(ha-hb);if(d<=3){score+=15;signals.push('height');}else if(d<=6){score+=10;signals.push('height');}else if(d<=10){score+=5;signals.push('height');}}
 const wa=num(missing.weight),wb=num(found.weight); if(wa!==null&&wb!==null){const d=Math.abs(wa-wb);if(d<=3){score+=12;signals.push('weight');}else if(d<=7){score+=8;signals.push('weight');}else if(d<=12){score+=4;signals.push('weight');}}
 const la=new Set(words(missing.last_seen_location)),lb=new Set(words(found.last_seen_location));const shared=[...la].filter(x=>lb.has(x)).length;if(shared>=2){score+=15;signals.push('location');}else if(shared===1){score+=10;signals.push('location');}
 const da=Date.parse(missing.last_seen_date),db=Date.parse(found.last_seen_date);if(Number.isFinite(da)&&Number.isFinite(db)){const days=Math.floor((db-da)/86400000);if(days < -3)return {score:0,signals:[]};if(days>=0&&days<=30)score+=8;else if(days>30&&days<=90)score+=5;else if(days>90&&days<=365)score+=2;else if(days<0)score+=2;}
 return {score:Math.min(100,score),signals};
}
export function findMatchesForMissing(missing:Post,foundPosts:Post[]):MatchResult[]{
 if(missing.post_type!=='MISSING'||missing.status!=='ACTIVE')return[];
 return foundPosts.filter(p=>p.post_type==='FOUND'&&p.status==='ACTIVE').map(post=>{const r=calculateMatchScore(missing,post);return{post,score:r.score,signals:r.signals};}).filter(m=>m.score>=MIN_MATCH_SCORE&&m.signals.length>=2).sort((x,y)=>y.score-x.score).slice(0,5);
}