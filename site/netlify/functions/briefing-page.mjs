import {createHash} from 'node:crypto';
import {resolvePhoenixOrigin} from './phoenix-proxy.mjs';
const MPA='https://kamunity-org-mpa.netlify.app';
const escape=value=>String(value||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const headers={'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const safeUrl=value=>{try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null;}catch{return null;}};
export function validEditionId(id){const value=new Date(id+'T00:00:00Z');return /^\d{4}-\d{2}-\d{2}$/.test(id||'')&&Number.isFinite(value.getTime())&&value.toISOString().slice(0,10)===id&&value.getUTCDay()===0;}
export function validEdition(e,origin){
  return !!e&&validEditionId(e.id)&&typeof e.title==='string'&&e.title.length<=140&&typeof e.description==='string'&&typeof e.script==='string'&&e.script.length<=14000&&Number.isFinite(e.duration)&&e.duration>1&&e.duration<=720&&e.period&&Number.isFinite(Date.parse(e.period.start))&&Number.isFinite(Date.parse(e.period.end))&&e.audioUrl===origin+'/.netlify/functions/weekly-summary-audio?id='+e.id&&Array.isArray(e.sources)&&e.sources.every(s=>typeof s.title==='string'&&safeUrl(s.url));
}
function shell(title,body,{canonical=MPA+'/briefings',description='Weekly community-sector recordings, transcripts and source links.',image}={}){
  return '<!doctype html><html lang="en-AU"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escape(title)+' — Kamunity</title><meta name="description" content="'+escape(description)+'"><link rel="canonical" href="'+escape(canonical)+'"><meta property="og:type" content="article"><meta property="og:title" content="'+escape(title)+'"><meta property="og:description" content="'+escape(description)+'"><meta property="og:url" content="'+escape(canonical)+'">'+(image?'<meta property="og:image" content="'+escape(image)+'"><meta property="og:image:type" content="image/png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">':'')+'<link rel="stylesheet" href="/fonts/fonts.css"><link rel="stylesheet" href="/css/briefings.css"></head><body><a class="skip" href="#main">Skip to content</a><header class="briefing-nav"><a class="brand" href="/">kamunity</a><nav aria-label="Main navigation"><a href="https://kamunity-overview.netlify.app/">Kamunity explained</a><a href="/news">News</a><a href="/briefings">Weekly audio</a><a href="/warehouse">Tools</a></nav></header><main id="main">'+body+'</main><footer><p>Built in Boorloo/Perth, on Whadjuk Noongar country. Sovereignty was never ceded.</p><p><a href="https://kamunity-consulting-new.netlify.app/">Mike Fuller / Consulting</a> · <a href="mailto:mike@kamunityconsulting.com">Email Mike</a></p></footer></body></html>';
}
const date=value=>new Date(value).toLocaleDateString('en-AU',{timeZone:'Australia/Perth',weekday:'long',day:'numeric',month:'long',year:'numeric'});
const coverage=e=>date(e.period.start)+' – '+date(Date.parse(e.period.end)-1);
const path=id=>'/briefings/'+id;
const hash=value=>createHash('sha256').update(value).digest('hex');
export function transcriptFile(e){return e.title+'\n'+coverage(e)+'\nAI-generated narration · Published by Kamunity\n\n'+e.script+'\n\nSources\n'+e.sources.map(s=>s.title+'\n'+s.url).join('\n\n')+'\n';}
export function episodePage(e,origin){
  const canonical=MPA+path(e.id),seconds=Math.floor(e.duration),length=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
  // This is an explicit calendar correction, not a rewritten transcript or audio.
  const correction=e.id==='2026-12-06'&&/Saturday the twenty.ninth of November/.test(e.script)?'<aside class="correction" role="note"><strong>Calendar correction, 7 December 2026.</strong> This recording names the coverage weekdays incorrectly. The correct window is Sunday 29 November to Saturday 5 December 2026. The transcript below preserves the words in the recording.</aside>':'';
  const actions=e.briefing?.actions?.filter(a=>typeof a.text==='string'&&e.script.includes(a.text))||[];
  return shell(e.title,'<article><p class="eyebrow">Weekly community-sector briefing · '+escape(length)+'</p><h1>'+escape(e.title)+'</h1><p class="coverage">'+escape(coverage(e))+'</p><p class="lead">'+escape(e.description)+'</p><p>AI-generated narration · Check current dates and availability in the linked sources.</p>'+correction+'<audio controls preload="metadata" aria-label="'+escape(e.title)+'" src="'+escape(e.audioUrl)+'"></audio><div class="downloads"><a href="'+path(e.id)+'?download=audio">Download recording</a><a href="'+path(e.id)+'?download=transcript">Download transcript</a><a href="'+path(e.id)+'?download=manifest">Download edition details</a></div><p><a href="'+escape(canonical)+'">Link to this edition</a></p>'+(actions.length?'<section><h2>Practical next steps</h2><ul>'+actions.map(a=>'<li>'+escape(a.text)+'</li>').join('')+'</ul></section>':'')+'<section aria-labelledby="transcript"><h2 id="transcript">Transcript</h2>'+e.script.split(/\n\s*\n/).map(p=>'<p>'+escape(p)+'</p>').join('')+'</section><section><h2>Sources</h2><ul>'+e.sources.map(s=>'<li><a href="'+escape(s.url)+'">'+escape(s.title)+'</a></li>').join('')+'</ul></section><p><a href="/briefings">All weekly briefings</a> · <a href="/news">Read current stories</a></p></article>',{canonical,description:e.description,image:origin+'/.netlify/functions/public-weekly-image?id='+e.id});
}
export function createBriefingPage({fetchImpl=fetch,origin=resolvePhoenixOrigin}={}){return async event=>{
  if(!['GET','HEAD'].includes(event.httpMethod))return {statusCode:405,headers:{...headers,Allow:'GET, HEAD'},body:''};
  // Netlify preserves the incoming path but does not consistently add query
  // parameters from a rewrite destination to the v1 function event.
  const params=event.queryStringParameters||{};
  let rawPath='';try{rawPath=new URL(event.rawUrl).pathname;}catch{}
  const routed=[event.path,rawPath].find(p=>/^\/briefings\/[^/]+\/?$/.test(p||''));
  const id=routed?routed.split('/')[2]:params.edition,upstream=origin(event),head=event.httpMethod==='HEAD';
  const unavailable=code=>({statusCode:code,headers:{...headers,'X-Robots-Tag':'noindex, nofollow'},body:head?'':shell(code===404?'Edition unavailable':'Briefings temporarily unavailable','<h1>'+(code===404?'Edition unavailable':'Briefings temporarily unavailable')+'</h1><p><a href="/briefings">Browse weekly briefings</a></p>')});
  if(id&&!validEditionId(id))return unavailable(404);
  if(!upstream)return unavailable(503);
  try{
    const response=await fetchImpl(upstream+'/.netlify/functions/public-weekly-summaries'+(id?'?id='+id:''),{headers:{accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(20000)});
    if(!response.ok)throw Error('unavailable');const feed=await response.json();
    if(feed.schema_version!=='phoenix-weekly-summaries/v1'||!Array.isArray(feed.items)||feed.items.some(e=>!validEdition(e,upstream)))throw Error('invalid_feed');
    if(!id){const html=shell('Weekly community-sector briefings','<p class="eyebrow">Listen and read</p><h1>Weekly community-sector briefings</h1><p class="lead">Stories, themes and practical next steps for community organisations and groups. New editions arrive on Sundays at 7am Perth.</p>'+(feed.delayed?'<p role="status">The next edition is delayed. Earlier recordings remain available below.</p>':'')+'<div class="edition-list">'+(feed.items.length?feed.items.map(e=>'<article><p class="coverage">'+escape(coverage(e))+'</p><h2><a href="'+path(e.id)+'">'+escape(e.title)+'</a></h2><p>'+escape(e.description)+'</p><a href="'+path(e.id)+'">Listen, read and download</a></article>').join(''):'<p>The first published edition is being prepared.</p>')+'</div><p>Earlier editions are also available in the <a href="/warehouse#weekly-summaries">Warehouse audio archive</a>.</p>');return {statusCode:200,headers,body:head?'':html};}
    const e=feed.items.find(e=>e.id===id);if(!e)return unavailable(404);
    if(params.download==='transcript')return {statusCode:200,headers:{...headers,'Content-Type':'text/plain; charset=utf-8','Content-Disposition':'attachment; filename="kamunity-'+id+'-transcript.txt"'},body:head?'':transcriptFile(e)};
    if(params.download==='manifest')return {statusCode:200,headers:{...headers,'Content-Type':'application/json','Content-Disposition':'attachment; filename="kamunity-'+id+'-edition.json"'},body:head?'':JSON.stringify({schema:1,id,title:e.title,coverage:e.period,canonicalUrl:MPA+path(id),publishedAt:e.publishedAt,duration:e.duration,scriptSha256:hash(e.script),audioUrl:e.audioUrl,sources:e.sources},null,2)+'\n'};
    if(params.download==='audio'){
      // Re-check publication through the guarded endpoint. Storage supplies the
      // attachment without proxying a large WAV through a synchronous function.
      return {statusCode:302,headers:{...headers,Location:e.audioUrl+'&download=1'},body:''};
    }
    return {statusCode:200,headers,body:head?'':episodePage(e,upstream)};
  }catch{return unavailable(503);}
};}
export const handler=createBriefingPage();
