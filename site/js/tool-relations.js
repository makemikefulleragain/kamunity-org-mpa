/* Reviewed ecosystem resources and article relationships. Drafts never enter
   these public feeds. Retain existing independent-provider cards on failure. */
(function(){
 'use strict';
 var endpoint=window.PHOENIX_ECOSYSTEM_ENDPOINT||'https://phoenix-node.netlify.app/.netlify/functions/public-mpa-ecosystem';
 var toolEndpoint=window.PHOENIX_TOOLS_ENDPOINT||'https://phoenix-node.netlify.app/.netlify/functions/public-mpa-tools';
 var pending,activeStory='',generation=0;
 function el(tag,text,attrs){var n=document.createElement(tag);if(text!==undefined)n.textContent=text;Object.entries(attrs||{}).forEach(function(p){n.setAttribute(p[0],p[1]);});return n;}
 function safe(value){try{var u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}catch(e){return '';}}
 function storyLink(a){try{var u=new URL(a.url);return safe(a.url)&&u.hostname==='kamunity-org-mpa.netlify.app'&&u.pathname==='/news'&&u.searchParams.get('story')===a.id;}catch(e){return false;}}
 async function read(url,schema){var r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('unavailable');var d=await r.json();if(d.schema_version!==schema||!Array.isArray(d.items))throw Error('invalid');return d;}
 function ecosystem(){if(!pending)pending=read(endpoint,'phoenix-mpa-ecosystem/v1').then(function(d){return d.items.filter(function(i){return i.id&&i.title&&i.summary&&safe(i.url)&&Array.isArray(i.articleLinks);});});return pending;}
 var aisle=document.getElementById('aisle-ecosystem');
 if(aisle){
  var status=el('p','Loading reviewed ecosystem resources…',{class:'wh-aisle-intro',role:'status'});aisle.append(status);
  ecosystem().then(function(items){var row=aisle.querySelector('[role="list"]');var existing=new Set(Array.from(row.querySelectorAll('a[href]')).map(function(a){return a.href.replace(/\/$/,'');}));
   items.forEach(function(i){if(existing.has(i.url.replace(/\/$/,'')))return;var card=el('article',undefined,{class:'wh-tool-card',role:'listitem','data-ecosystem-id':i.id,'data-search':[i.title,i.summary,i.user,i.task].join(' ')});
    card.append(el('span','Reviewed ecosystem resource',{class:'wh-tool-badge'}),el('h3',i.title),el('p',i.summary),el('p',i.access||'Check access conditions with the provider.'));
    if(i.formats&&i.formats.length)card.append(el('p',i.formats.join(' · ')));
    if(i.checkedAt)card.append(el('p','Checked '+new Date(i.checkedAt).toLocaleDateString('en-AU'),{class:'shop-card-meta'}));
    card.append(el('a','Explore provider resource',{href:i.url,target:'_blank',rel:'noopener noreferrer',class:'ask-kai-btn'}));
    i.articleLinks.filter(storyLink).forEach(function(a){var related=el('p');related.append(el('a','Related article: '+a.title,{href:a.url}));card.append(related);});
    if(i.limitations)card.append(el('p',i.limitations,{class:'shop-card-meta'}));row.prepend(card);existing.add(i.url.replace(/\/$/,''));
   });status.textContent=items.length?items.length+' reviewed resources alongside the provider options below.':'New reviewed resources will appear here after approval.';document.dispatchEvent(new Event('warehouse-catalogue-updated'));
  }).catch(function(){status.textContent='Reviewed resource updates could not load. Existing provider options remain available.';});
 }
 async function tools(){var items=[],cursor=0;for(var n=0;n<10;n++){var u=new URL(toolEndpoint,location.origin);u.searchParams.set('limit','100');u.searchParams.set('cursor',String(cursor));var d=await read(u.href,'phoenix-mpa-tools/v1');items=items.concat(d.items);if(d.next_cursor==null)return items;if(!Number.isSafeInteger(d.next_cursor)||d.next_cursor<=cursor)throw Error('cursor');cursor=d.next_cursor;}throw Error('incomplete');}
 async function showStory(id){
  activeStory=id;var turn=++generation;var body=document.getElementById('sm-body');if(!body)return;var old=document.getElementById('sm-tool-links');if(old)old.remove();
  var results=await Promise.allSettled([ecosystem(),tools()]);if(turn!==generation||body.dataset.storyId!==id)return;
  var items=[];
  results.forEach(function(r,index){if(r.status!=='fulfilled')return;r.value.forEach(function(i){var links=index===0?i.articleLinks:i.article_links;if(!Array.isArray(links)||!links.some(function(a){return a.id===id&&storyLink(a);}))return;var url=index===0?i.url:i.public_url;if(safe(url))items.push({id:i.id,title:i.title,url:url,summary:i.summary,kind:index===0?'External resource':'Kamunity tool'});});});
  if(!items.length)return;
  var section=el('section',undefined,{id:'sm-tool-links',class:'panel','aria-label':'Tools and resources for this article'});section.append(el('h2','Tools and resources for this article'));
  items.forEach(function(i){var p=el('p');p.append(el('a',i.title,{href:i.url}),el('span',' · '+i.kind));section.append(p,el('p',i.summary));});body.append(section);
 }
 document.addEventListener('kamunity-story-rendered',function(event){showStory(event.detail.id).catch(function(){});});
 var body=document.getElementById('sm-body');if(body&&body.dataset.storyId)showStory(body.dataset.storyId).catch(function(){});
})();
