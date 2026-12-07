// A rendering/release layer over one frozen issue; no generation or sending.
import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const MPA='https://kamunity-org-mpa.netlify.app';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
const copy=issue=>({title:issue.title,subtitle:issue.subtitle,intro:issue.intro,sections:issue.sections,leftOut:issue.leftOut,feedback:issue.feedback,publicationDate:issue.publicationDate});
export const paperContentHash=issue=>createHash('sha256').update(JSON.stringify(canonical(copy(issue)))).digest('hex');
export function validatePaper(issue,{publish=false,now=new Date()}={}){
 const text=v=>typeof v==='string'&&v.trim().length>0&&v.length<=8000;
 if(issue?.schema!==1||![issue.title,issue.subtitle,issue.intro,issue.leftOut,issue.feedback].every(text)||!Array.isArray(issue.sections)||!issue.sections.length||issue.sections.length>8)throw Error('Invalid paper issue');
 for(const s of issue.sections){
  if(!text(s.title)||!text(s.action)||!Array.isArray(s.paragraphs)||!s.paragraphs.length||s.paragraphs.length>8||!s.paragraphs.every(text)||!Array.isArray(s.links)||s.links.length>8)throw Error('Invalid paper section');
  for(const l of s.links){let url;try{url=new URL(l.url);}catch{throw Error('Invalid paper source');}if(!text(l.title)||url.protocol!=='https:'||url.username||url.password||url.href.length>2048)throw Error('Invalid paper source');}
 }
 if(JSON.stringify(copy(issue)).length>70000)throw Error('Paper issue is too large');
 if(publish){
  const date=issue.publicationDate,today=now.toLocaleDateString('sv-SE',{timeZone:'Australia/Perth'}),parsed=new Date(date+'T00:00:00Z');
  if(issue.status!=='approved'||!text(issue.approvedBy)||!Number.isFinite(Date.parse(issue.approvedAt))||!/^\d{4}-\d{2}-\d{2}$/.test(date||'')||!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==date||date>today)throw Error('Paper needs Mike’s final approval and publication date before release');
  if(issue.approvalContentSha256!==paperContentHash(issue))throw Error('Approved paper copy changed; review it again');
  if(/christmas review|draft for mike|not approved|not sent|mike needs to review/i.test(JSON.stringify(copy(issue))))throw Error('Internal review wording remains in public copy');
 }
 return issue;
}
const css='body{max-width:760px;margin:40px auto;padding:0 24px;font:19px/1.65 Georgia,serif;color:#243e35;background:#f6f1e7}h1,h2{line-height:1.18}h1{font-size:clamp(38px,7vw,64px)}a{color:#165b74;overflow-wrap:anywhere}section{border-top:1px solid #cfbfa6;margin:30px 0;padding-top:18px}.note{padding:16px;background:#fff0d1;border-left:4px solid #ad4929}nav,footer,.meta{font:15px/1.6 system-ui}nav{display:flex;flex-wrap:wrap;gap:20px}footer{border-top:1px solid #cfbfa6;margin-top:36px;padding-top:20px}@media print{@page{size:A4;margin:18mm}body{max-width:none;margin:0;padding:0;background:white;font-size:11pt}nav{display:none}h1{font-size:28pt}h2{break-after:avoid}a{color:#000}section{break-inside:auto}}';
export function renderPaper(issue,{publish=false}={}){
 validatePaper(issue,{publish});const date=publish?issue.publicationDate:issue.assembledOn||'Undated review',url=MPA+'/papers/'+(issue.publicationDate||'review')+'/';
 const content='<h1>'+esc(issue.title)+'</h1><p><em>'+esc(issue.subtitle)+'</em></p><p class="meta">'+esc(date)+(publish?' · Published by Kamunity':' · Private review draft; not approved or sent')+'</p><p>'+esc(issue.intro)+'</p>'+issue.sections.map(s=>'<section><h2>'+esc(s.title)+'</h2>'+s.paragraphs.map(p=>'<p>'+esc(p)+'</p>').join('')+'<p><strong>Try this:</strong> '+esc(s.action)+'</p><p>'+s.links.map(l=>'<a href="'+esc(l.url)+'">'+esc(l.title)+'</a>').join(' · ')+'</p></section>').join('')+'<section><h2>What we left out</h2><p>'+esc(issue.leftOut)+'</p></section><p>'+esc(issue.feedback)+'</p>';
 const metadata=publish?'<link rel="canonical" href="'+url+'"><meta property="og:type" content="article"><meta property="og:title" content="'+esc(issue.title+' · '+date)+'"><meta property="og:description" content="'+esc(issue.subtitle)+'"><meta property="og:url" content="'+url+'"><meta property="og:image" content="https://kamunity-overview.netlify.app/assets/social-card.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">':'<meta name="robots" content="noindex, nofollow">';
 const web='<!doctype html><html lang="en-AU"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(issue.title+' · '+date)+'</title>'+metadata+'<style>'+css+'</style></head><body><nav><a href="'+MPA+'/">Kamunity</a><a href="https://kamunity-overview.netlify.app/">Kamunity explained</a><a href="'+MPA+'/news">News</a>'+(publish?'<a href="/papers/">Paper archive</a>':'')+'</nav><main>'+(!publish?'<p class="note">Private preview. Final editorial approval remains with Mike.</p>':'')+content+'</main><footer><a href="mailto:mike@kamunityconsulting.com">Email Mike</a> · <a href="'+MPA+'/briefings">Weekly audio</a></footer></body></html>';
 const email='<!doctype html><html lang="en-AU"><head><meta charset="utf-8"></head><body style="max-width:650px;margin:24px auto;padding:0 20px;font:18px/1.6 Georgia,serif;color:#243e35">'+content+'</body></html>';
 const plain=[issue.title,issue.subtitle,date+(publish?' · Published by Kamunity':' · PRIVATE REVIEW DRAFT'),issue.intro,...issue.sections.flatMap(s=>[s.title,...s.paragraphs,'Try this: '+s.action,...s.links.map(l=>l.title+': '+l.url)]),'What we left out',issue.leftOut,issue.feedback].join('\n\n')+'\n';
 return {web,email,plain,manifest:{schema:1,status:publish?'published':'private_review',title:issue.title,date,canonicalUrl:publish?url:null,contentSha256:paperContentHash(issue),publicationIds:issue.sections.map(s=>s.publicationId).filter(Boolean)}};
}
export async function preparePaperRelease(issue,{publish=false,out}={}){
 validatePaper(issue,{publish});
 const privateRoot=resolve('output'),folder=publish?resolve('site/papers',issue.publicationDate):resolve(out||'output/paper-review');
 if(!publish&&!folder.startsWith(privateRoot+'/'))throw Error('Private paper previews must stay under output/');
 const files=renderPaper(issue,{publish});await mkdir(folder,{recursive:true});
 for(const [file,value] of Object.entries({'index.html':files.web,'email.html':files.email,'plain-text.txt':files.plain,'issue-manifest.json':JSON.stringify(files.manifest,null,2)+'\n'}))await writeFile(resolve(folder,file),value);
 if(publish){
  const archive=resolve('site/papers'),editions=[];
  for(const item of await readdir(archive,{withFileTypes:true}))if(item.isDirectory()&&/^\d{4}-\d{2}-\d{2}$/.test(item.name)){const m=JSON.parse(await readFile(resolve(archive,item.name,'issue-manifest.json'),'utf8'));if(m.status==='published'&&m.date===item.name)editions.push(m);}
  editions.sort((a,b)=>b.date.localeCompare(a.date));
  await writeFile(resolve(archive,'index.html'),'<!doctype html><html lang="en-AU"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>The Keepers Paper — Kamunity</title><link rel="canonical" href="'+MPA+'/papers/"><style>'+css+'</style></head><body><nav><a href="/">Kamunity</a><a href="/news">News</a><a href="/briefings">Weekly audio</a></nav><h1>The Keepers Paper</h1><p>Published editions, with their original dates and source links.</p><ul>'+editions.map(e=>'<li><a href="'+esc(e.date)+'/">'+esc(e.date+' · '+e.title)+'</a></li>').join('')+'</ul></body></html>');
 }
 return {folder,status:files.manifest.status,contentSha256:files.manifest.contentSha256,publicFilesWritten:publish};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){const args=process.argv.slice(2),file=args[args.indexOf('--issue')+1];if(!args.includes('--issue')||!file)throw Error('Pass --issue with a frozen issue JSON');const issue=JSON.parse(await readFile(resolve(file),'utf8')),outIndex=args.indexOf('--out');console.log(JSON.stringify(await preparePaperRelease(issue,{publish:args.includes('--publish-to-site'),out:outIndex<0?undefined:args[outIndex+1]})));}
