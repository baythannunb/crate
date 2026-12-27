/* Walks through every "Show me" topic in Crate's help the way a person would, pressing whatever is ringed, and says which ones
   don't reach the end. With --pictures it also makes the pictures in help/.
     node tools/help-check.js [--pictures] [--empty] [--light] [--size=390x760] [words from a topic's title]
   --empty starts with no songs or playlists. Needs Node and Playwright with Chromium. */
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const root=path.join(__dirname,'..'),args=process.argv.slice(2),flag=f=>args.includes('--'+f),opt=(args.find(a=>a.startsWith('--size='))||'--size=390x760').slice(7).split('x').map(Number);
const PICS=flag('pictures'),EMPTY=flag('empty'),only=args.filter(a=>!a.startsWith('--')).join(' ').toLowerCase(),[W,H]=opt,PW=390,PH=320;
const SONGS=[['Second Wind','Harbour Lights','Open Water',128,'#e0552f','#1b2a49'],['Paper Lanterns','Mira Vale','Late Bloom',110,'#e8b33c','#5b2333'],['Night Bus Home','Mira Vale','Late Bloom',96,'#e8b33c','#5b2333'],
  ['Low Tide','Harbour Lights','Open Water',74,'#e0552f','#1b2a49'],['Glasshouse','Ode to Tuesday','Greenhouse',122,'#3fa66b','#12281e'],['Copper Sky','Ode to Tuesday','Greenhouse',84,'#3fa66b','#12281e']];
function wav(i){const sr=8000,n=sr*(40+i*7),b=Buffer.alloc(44+n*2),beat=Math.round(sr*60/SONGS[i][3]);
  b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(sr,24);b.writeUInt32LE(sr*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);
  for(let t=0;t<n;t++){const v=(Math.exp(-(t%beat)/700)*Math.sin(t*.055)*.6+Math.sin(t*(.08+i*.01))*.25)*(.35+.65*Math.abs(Math.sin(t/n*9+i)));b.writeInt16LE(Math.round(v*26000),44+t*2)}
  return {name:SONGS[i][0]+'.wav',mimeType:'audio/wav',buffer:b}}
const files=SONGS.map((_,i)=>wav(i)),photo={name:'photo.png',mimeType:'image/png',buffer:fs.readFileSync(path.join(root,'icon-192.png'))};
const types={html:'text/html',js:'text/javascript',json:'application/json',woff2:'font/woff2',png:'image/png',webp:'image/webp',webmanifest:'application/json'};
const server=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]).replace(/\/$/,'/index.html'));
  if(!f.startsWith(root)||!fs.existsSync(f)){r.writeHead(404);r.end();return}r.writeHead(200,{'content-type':types[f.split('.').pop()]||'text/plain'});fs.createReadStream(f).pipe(r)});
/* give the sample songs artists, albums and covers, and make two playlists */
const dress=songs=>new Promise(done=>{const q=indexedDB.open('crate');q.onsuccess=()=>{const d=q.result,x=d.transaction(['meta','lists'],'readwrite'),m=x.objectStore('meta');
  m.getAll().onsuccess=e=>{const id={};e.target.result.forEach(t=>{const s=songs.find(s=>s[0]===t.title);id[t.title]=t.id;t.artist=s[1];t.album=s[2];
      const c=document.createElement('canvas');c.width=c.height=400;const g=c.getContext('2d');g.fillStyle=s[5];g.fillRect(0,0,400,400);g.fillStyle=s[4];
      if(s[2]==='Open Water'){g.beginPath();g.arc(200,170,95,0,7);g.fill();g.fillStyle='#f2f1ef';for(let i=0;i<4;i++)g.fillRect(0,270+i*32,400,12)}
      else if(s[2]==='Late Bloom')for(let i=0;i<4;i++){g.beginPath();g.arc(80+i*80,120+(i%2)*110,58,0,7);g.fill()}
      else for(let i=0;i<5;i++)g.fillRect(40+i*68,340-i*55-60,44,60+i*55);
      t.art=c.toDataURL('image/jpeg',.9);m.put(t)});
    const l=x.objectStore('lists');l.put({id:'one',name:'Late set',ids:['Second Wind','Low Tide','Glasshouse','Copper Sky'].map(n=>id[n]),created:1});l.put({id:'two',name:'Sunday drive',ids:['Paper Lanterns','Night Bus Home'].map(n=>id[n]),created:2})};
  x.oncomplete=()=>{d.close();done()}}});
(async()=>{
  await new Promise(r=>server.listen(0,r));const url='http://localhost:'+server.address().port+'/',browser=await chromium.launch(),got=new Set(),want=new Set(),bad=[];
  const open=async away=>{
    const ctx=await browser.newContext({viewport:{width:W,height:H},deviceScaleFactor:PICS?2:1,colorScheme:flag('light')?'light':'dark',hasTouch:true}),p=await ctx.newPage();await ctx.route(/supabase\.co/,r=>r.abort()); /* nothing made up goes online */
    p.on('pageerror',e=>bad.push('page error: '+e.message));await p.addInitScript(()=>{localStorage.setItem('crate-intro','off');localStorage.setItem('crate-ver','');localStorage.setItem('crate-tour','{"done":1,"g":2}')});
    await p.goto(url);await p.waitForTimeout(300);
    if(!EMPTY){await p.setInputFiles('#pick',files);await p.waitForFunction(()=>/Added 6/.test(document.querySelector('#toast').textContent),null,{timeout:30000});await p.evaluate(dress,SONGS);await p.reload();await p.waitForSelector('.row');
      await p.evaluate(()=>{document.querySelector('#toast').style.display='none'})}
    p.on('filechooser',async c=>{const id=await c.element().getAttribute('id');await c.setFiles(id==='pickCover'?photo:id==='restore'||id==='pickShared'?[]:EMPTY?files.slice(0,2):files[0]).catch(()=>{})});
    if(away)await p.click('#tabs [data-id=lists]');
    await p.click('#setBtn');await p.click('#modal [data-h=open]');return p};
  const pic=async(p,step,box)=>{if(!step||got.has(step))return;got.add(step);
    const st=await p.addStyleTag({content:'#tip,#ink .a,#ink .h{visibility:hidden}#spot{box-shadow:0 0 0 200vmax rgba(0,0,0,.42)!important}#ink *{animation:none!important}'});await p.waitForTimeout(60);
    const y=Math.max(0,Math.min(H-PH,box.y+box.h/2-PH/2)),png=await p.screenshot({clip:{x:0,y,width:PW,height:PH}});await st.evaluate(s=>s.remove());
    const webp=await p.evaluate(async b=>{const i=new Image();i.src='data:image/png;base64,'+b;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;c.getContext('2d').drawImage(i,0,0);return c.toDataURL('image/webp',.78).split(',')[1]},png.toString('base64'));
    fs.writeFileSync(path.join(root,'help',step+'.webp'),Buffer.from(webp,'base64'))};
  let p=await open();const topics=await p.$$eval('.hp-row',r=>r.map(x=>({i:x.firstElementChild.dataset.i,title:x.firstElementChild.textContent,show:!!x.querySelector('.hp-show')})));
  for(const t of topics){await p.click('.hp-row [data-h=topic][data-i="'+t.i+'"]');(await p.evaluate(()=>[...document.querySelector('#hpBody').innerHTML.matchAll(/help\/(\w+)\.webp/g)].map(m=>m[1]))).forEach(k=>want.add(k));await p.click('#hpBack')}
  await p.context().close();
  const walk=async t=>{
    const p=await open(t.title==='Play a song');await p.click('.hp-show[data-i="'+t.i+'"]');const way=[];let ok=false,last='',same=0;
    for(let k=0;k<40&&same<4;k++){
      await p.waitForTimeout(450);
      const s=await p.evaluate(()=>{const t=document.querySelector('#tip'),r=document.querySelector('#ink .r'),b=t.querySelector('b'),z=t.getBoundingClientRect(),g=r&&r.getAttribute('d')?r.getBBox():null;
        return {end:t.classList.contains('end'),gone:t.hidden,step:document.querySelector('#ink').dataset.step,say:b?b.textContent:'',box:g&&{x:g.x,y:g.y,w:g.width,h:g.height},off:z.left<0||z.top<0||z.right>innerWidth||z.bottom>innerHeight}});
      if(s.end){ok=true;break}if(s.gone)break;
      if(!s.box){same++;continue}
      way.push(s.say+(s.off?' (WORDS OFF SCREEN)':''));if(s.off)bad.push(t.title+': words off screen');same=s.say===last?same+1:0;last=s.say;
      if(PICS)await pic(p,s.step,s.box);
      const x=s.box.x+s.box.w/2,y=s.box.y+s.box.h/2,tap=(dx=0)=>p.mouse.click(x+dx,y),type=async w=>{await tap();await p.keyboard.type(w)};
      switch(s.step){
        case 'name':case 'shname':await type('New one');break;
        case 'find':case 'note':await type('low');await p.waitForTimeout(2000);break;
        case 'sort':await p.selectOption('#sort','title');break;
        case 'drag':await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x,y+75,{steps:6});await p.waitForTimeout(120);await p.mouse.up();break;
        case 'minibar':await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+80,y,{steps:6});await p.mouse.up();break;
        case 'djscratch':{const q=y-s.box.h*.36;await p.mouse.move(x,q);await p.mouse.down();await p.mouse.move(x+30,q,{steps:4});await p.mouse.move(x-30,q,{steps:8});await p.mouse.up();await p.waitForTimeout(500);break}
        case 'djeq':case 'djfilter':case 'djvol':case 'djslide':case 'griddrag':{const d=s.step==='djslide'||s.step==='griddrag'?[40,0]:[0,30];await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+d[0],y+d[1],{steps:5});await p.mouse.up();await p.waitForTimeout(500);break}
        case 'queued':case 'facts':case 'shjoin':await p.click('#tip [data-h=done]');break;
        case 'editform':await p.fill('#eT','New title');await tap();break;
        case 'renamed':await p.fill('#nameIn','Other name');await tap();break;
        case 'usersave':await p.fill('#nameIn','New one');await tap();break;
        case 'loopb':await p.waitForTimeout(900);await tap();break;
        case 'del':case 'dellist':await tap();await p.waitForTimeout(60);await tap();break;
        case 'tick':case 'picksong':{await tap();const r=await p.$$('.row[data-act=seltog]');if(r[1])await r[1].dispatchEvent('click');break}
        case 'xfade':case 'status':case 'tint':case 'intro':case 'theme':case 'seek':await tap(-40);break;
        case 'add':case 'addfirst':case 'addsecond':await tap();await p.waitForTimeout(1200);break;
        default:await tap()}}
    if(!ok)bad.push(t.title+': did not finish');console.log((ok?'ok    ':'FAILED ')+t.title+': '+way.join(' > '));await p.context().close()};
  const todo=topics.filter(t=>t.show&&(!only||t.title.toLowerCase().includes(only)));
  await Promise.all([0,1,2,3].map(async()=>{let t;while((t=todo.shift()))await walk(t).catch(e=>bad.push(t.title+': '+e.message.split('\n')[0]))}));
  const lost=[...want].filter(k=>!fs.existsSync(path.join(root,'help',k+'.webp')));if(lost.length)bad.push('no picture for: '+lost.join(', '));
  console.log(bad.length?'\nPROBLEMS\n'+bad.join('\n'):'\nAll good');await browser.close();server.close();process.exitCode=bad.length?1:0})();
