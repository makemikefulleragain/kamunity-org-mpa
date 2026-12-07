import test from 'node:test';
import assert from 'node:assert/strict';
import {createBriefingPage,episodePage,validEditionId} from '../site/netlify/functions/briefing-page.mjs';
const origin='https://phoenix-node.netlify.app',id='2026-12-06';
const edition={id,title:'A practical briefing & sources',description:'A complete public explanation.',duration:488.6,publishedAt:'2026-12-05T23:00:00Z',period:{start:'2026-11-28T16:00:00Z',end:'2026-12-05T16:00:00Z'},script:'Coverage runs from Saturday the twenty-ninth of November to Friday the fifth of December 2026.\n\nA complete explanation of published evidence.',audioUrl:origin+'/.netlify/functions/weekly-summary-audio?id='+id,sources:[{title:'The approved article',url:'https://kamunity-org-mpa.netlify.app/news?story=90000000-0000-4000-a000-000000000010'}]};
const event={httpMethod:'GET',headers:{host:'kamunity-org-mpa.netlify.app'},queryStringParameters:{edition:id}};
const response=items=>({ok:true,json:async()=>({schema_version:'phoenix-weekly-summaries/v1',items})});
test('episode HTML is readable without JavaScript and has its own metadata, recording and source links',()=>{
 const html=episodePage(edition,origin);assert.match(html,/rel="canonical" href="https:\/\/kamunity-org-mpa.netlify.app\/briefings\/2026-12-06"/);assert.match(html,/public-weekly-image\?id=2026-12-06/);assert.match(html,/Sunday,? 29 November 2026/);assert.match(html,/Saturday,? 5 December 2026/);assert.match(html,/Calendar correction/);assert.match(html,/preserves the words in the recording/);assert.match(html,/<audio controls/);assert.match(html,/Download transcript/);assert.match(html,/The approved article/);assert.ok(!html.includes('<script'));
 const hostile=episodePage({...edition,title:'</title><script>alert(1)</script>',script:'<img src=x onerror=alert(1)>'},origin);assert.ok(!hostile.includes('<script>alert'));assert.ok(!hostile.includes('<img src=x'));
});
test('invalid and unpublished editions never expose a transcript, image or download',async()=>{
 let calls=0;const handler=createBriefingPage({fetchImpl:async()=>{calls++;return response([]);}});
 for(const bad of ['private','2026-99-01','2026-12-07','2026-02-30']){assert.equal(validEditionId(bad),false);assert.equal((await handler({...event,queryStringParameters:{edition:bad}})).statusCode,404);}
 assert.equal(calls,0);const held=await handler(event);assert.equal(held.statusCode,404);assert.ok(!held.body.includes('og:image'));
});
test('downloads use a currently public edition and never publish a storage path or secret',async()=>{
 const urls=[],handler=createBriefingPage({fetchImpl:async url=>{urls.push(url);return response([edition]);}});
 const transcript=await handler({...event,queryStringParameters:{edition:id,download:'transcript'}});assert.equal(transcript.statusCode,200);assert.match(transcript.headers['Content-Disposition'],/attachment/);assert.ok(transcript.body.includes(edition.script));
 const manifest=JSON.parse((await handler({...event,queryStringParameters:{edition:id,download:'manifest'}})).body);assert.equal(manifest.scriptSha256.length,64);assert.ok(!JSON.stringify(manifest).includes('snapshot'));
 const audio=await handler({...event,queryStringParameters:{edition:id,download:'audio'}});assert.equal(audio.statusCode,302);assert.equal(audio.headers.Location,edition.audioUrl+'&download=1');assert.ok(urls.every(u=>u.includes('public-weekly-summaries')));
});
test('upstream errors and forged audio destinations fail closed; archive works independently of scripts',async()=>{
 const good=createBriefingPage({fetchImpl:async()=>response([edition])});assert.match((await good({...event,queryStringParameters:{}})).body,/Listen, read and download/);assert.equal((await good({...event,httpMethod:'POST'})).statusCode,405);
 const bad=createBriefingPage({fetchImpl:async()=>response([{...edition,audioUrl:'https://example.org/private'}])});assert.equal((await bad(event)).statusCode,503);
 const failed=createBriefingPage({fetchImpl:async()=>{throw Error('private details');}});const out=await failed(event);assert.equal(out.statusCode,503);assert.ok(!out.body.includes('private details'));
});
test('rewritten episode paths work without injected query parameters and preserve download actions',async()=>{
 const handler=createBriefingPage({fetchImpl:async()=>response([edition])});
 for(const route of [{path:'/briefings/'+id},{path:'/.netlify/functions/briefing-page',rawUrl:'https://kamunity-org-mpa.netlify.app/briefings/'+id}]){
  const r=await handler({...event,...route,queryStringParameters:{}});assert.equal(r.statusCode,200);assert.ok(r.body.includes(edition.script.split('\n')[0]));
  const d=await handler({...event,...route,queryStringParameters:{download:'transcript'}});assert.match(d.headers['Content-Disposition'],/attachment/);assert.ok(d.body.includes(edition.script));
 }
 assert.equal((await handler({...event,path:'/briefings/2026-12-07',queryStringParameters:{edition:id}})).statusCode,404);
});
