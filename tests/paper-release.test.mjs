import test from 'node:test';
import assert from 'node:assert/strict';
import {paperContentHash,validatePaper,renderPaper,preparePaperRelease} from '../scripts/prepare-paper-release.mjs';
const sample=()=>({schema:1,status:'draft_for_mike',publicationDate:null,title:'The Keepers Paper',subtitle:'A useful test issue',intro:'Public introduction.',sections:[{title:'One useful idea',paragraphs:['Check the original evidence.'],action:'Discuss it with your team.',links:[{title:'Source',url:'https://example.org/report'}]}],leftOut:'Unverified deadlines.',feedback:'Reply with one useful item.'});
test('private issue stays private; a draft cannot write a public paper route',async()=>{
 const issue=sample();assert.match(renderPaper(issue).web,/noindex, nofollow/);assert.throws(()=>validatePaper(issue,{publish:true}),/approval/);await assert.rejects(preparePaperRelease(issue,{out:'site/papers/preview'}),/under output/);
});
test('approval is bound to frozen copy, and an edit or future date prevents publication',()=>{
 const issue={...sample(),status:'approved',approvedBy:'Fictional reviewer for test',approvedAt:'2026-12-07T00:00:00Z',publicationDate:'2026-12-07'};issue.approvalContentSha256=paperContentHash(issue);assert.doesNotThrow(()=>validatePaper(issue,{publish:true,now:new Date('2026-12-07T02:00:00Z')}));issue.intro+=' Changed after approval.';assert.throws(()=>validatePaper(issue,{publish:true,now:new Date('2026-12-07T02:00:00Z')}),/copy changed/);
 issue.publicationDate='2099-01-01';assert.throws(()=>validatePaper(issue,{publish:true}),/publication date/);
});
test('all three formats preserve the same source and approved text; HTML and credential URLs are rejected or escaped',()=>{
 const issue=sample();issue.sections[0].paragraphs=['A <script>alert(1)</script> test.'];const r=renderPaper(issue);assert.ok(!r.web.includes('<script>alert'));for(const v of [r.web,r.email,r.plain])assert.ok(v.includes('https://example.org/report'));assert.ok(r.plain.includes(issue.sections[0].paragraphs[0]));issue.sections[0].links[0].url='https://user:password@example.org/';assert.throws(()=>renderPaper(issue),/Invalid paper source/);
});
