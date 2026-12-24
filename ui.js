const $=id=>document.getElementById(id)
function put(parent,tag,text,cls=''){
 const node=document.createElement(tag)
 node.textContent=text;node.className=cls;parent.append(node);return node
}
let sources=[],result,page=0,scope=null,selection=[],mode='',ticket=0
const stamp=e=>e.time.slice(0,19).replace('T',' ')
function reset(events=null,title=''){
 scope=events;page=0
 $('case').hidden=!events;$('case').textContent=title
 $('status').value=$('service').value=$('q').value=''
 draw()
}
function draw(){
 selection=filterRows(scope||result.rows,$('q').value,$('status').value,$('service').value)
 const body=$('body');body.replaceChildren()
 for(const e of selection.slice(page*10,page*10+10)){
  const tr=body.insertRow()
  tr.insertCell().textContent=stamp(e)
  tr.insertCell().textContent=e.service.toUpperCase()
  put(tr.insertCell(),'button',e.action).onclick=()=>{
   $('origin').textContent=e.source+' · Records['+(e.line-1)+'] · '+e.flags.map(i=>result.findings[i].title).join(', ')
   $('raw').textContent=JSON.stringify(e.raw,null,2);$('detail').showModal()
  }
  const cell=tr.insertCell();cell.textContent=e.actor.split('/').pop()||'—';cell.title=e.actor
  tr.insertCell().textContent=e.ip||'—'
  const s=tr.insertCell();s.textContent=e.status;if(e.status!=='Hata kodu yok')s.className='high'
 }
 $('count').textContent=selection.length+' kayıt · Sayfa '+(page+1)+' / '+Math.max(1,Math.ceil(selection.length/10))
 $('prev').disabled=page===0;$('next').disabled=(page+1)*10>=selection.length
}
function render(){
 result=analyze(sources,Number($('threshold').value))
 const {rows,findings,duplicate,invalid}=result
 $('meta').textContent=mode+' · '+sources.length+' dosya · '+duplicate+' tekrar ve '+invalid+' geçersiz kayıt atlandı'
 $('metrics').replaceChildren()
 for(const [title,n] of [['Geçerli olay',rows.length],['Yüksek öncelik',findings.filter(f=>f.level==='Yüksek').length],['Erişim reddi',rows.filter(r=>r.status==='Erişim reddi').length],['AWS servisi',new Set(rows.map(r=>r.service)).size]]){
  put(put($('metrics'),'article',title),'strong',n)
 }
 $('service').replaceChildren(new Option('Tüm servisler',''))
 for(const s of [...new Set(rows.map(r=>r.service))].sort())$('service').add(new Option(s.toUpperCase(),s))
 $('alerts').replaceChildren()
 for(const f of findings){
  const btn=put($('alerts'),'button','')
  put(btn,'b',f.level,f.level==='Yüksek'?'high':'medium')
  put(btn,'span',f.title+' · '+f.events.length)
  btn.onclick=()=>reset(f.events,f.title+' — '+f.why+' '+f.next)
 }
 if(!findings.length)$('alerts').textContent='Bu kurallarla eşleşen olay yok.'
 $('chart').replaceChildren();$('begin').textContent=$('end').textContent=''
 if(rows.length){
  const first=rows[0],last=rows.at(-1)
  $('begin').textContent=stamp(first);$('end').textContent=stamp(last)
  const bins=Array.from({length:12},()=>[]),width=Math.ceil((last.t-first.t+1)/12)
  for(const e of rows)bins[Math.floor((e.t-first.t)/width)].push(e)
  const max=Math.max(...bins.map(b=>b.length))
  bins.forEach((b,i)=>{
   const btn=put($('chart'),'button','','bar')
   btn.style.height=90*b.length/max+'%'
   put(btn,'span','').style.height=100*b.filter(e=>e.status!=='Hata kodu yok').length/(b.length||1)+'%'
   put(btn,'i',b.length)
   btn.title=new Date(first.t+i*width).toISOString()+' · '+b.length+' olay'
   btn.disabled=!b.length;btn.onclick=()=>reset(b,'Zaman seçimi · '+stamp(b[0])+' – '+stamp(b.at(-1))+' UTC')
  })
 }
 reset()
}
async function load(files){
 const token=++ticket
 try{
  if(files.length>20||files.reduce((t,f)=>t+f.size,0)>10*1024*1024)throw Error('En fazla 20 dosya ve toplam 10 MiB seç.')
  const items=await Promise.all(files.map(async f=>{
   const bytes=await f.arrayBuffer()
   const data=JSON.parse(new TextDecoder().decode(bytes))
   const hash=crypto.subtle?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join(''):'Hesaplanamadı'
   return {name:f.name,hash,data}
  }))
  if(token!==ticket)return
  if(items.some(f=>!Array.isArray(f.data?.Records)))throw Error('Her dosyada Records dizisi olmalı.')
  sources=items;mode=files[0].demo?'Sentetik örnek':'Yerel veri'
  $('hashes').replaceChildren()
  for(const f of items)put($('hashes'),'p',f.name+' · '+f.hash)
  $('note').value='';$('error').textContent='';render()
 }catch(err){if(token===ticket)$('error').textContent='Yükleme başarısız. '+(err instanceof SyntaxError?'JSON biçimini kontrol et.':err.message)}
}
function report(){
 return {generatedAt:new Date().toISOString(),mode,files:sources.map(({name,hash})=>({name,sha256:hash})),
 threshold:Number($('threshold').value),windowSeconds:300,invalid:result.invalid,duplicates:result.duplicate,
 scope:$('case').textContent,query:$('q').value,status:$('status').value,service:$('service').value,
 note:$('note').value,events:selection.map(({raw,t,flags,...rest})=>({...rest,findings:flags.map(i=>result.findings[i].title)}))}
}
$('save').onclick=()=>{
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(report(),null,2)],{type:'application/json'}))
 a.download='trail-view-report.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
$('demoBtn').onclick=()=>load([Object.assign(new File([sample],'demo.json'),{demo:true})])
$('open').onclick=()=>$('files').click()
$('files').onchange=e=>{if(e.target.files.length)load([...e.target.files]);e.target.value=''}
$('prev').onclick=()=>{page--;draw()};$('next').onclick=()=>{page++;draw()}
$('threshold').onchange=render
$('clear').onclick=()=>reset();$('close').onclick=()=>$('detail').close()
for(const id of ['q','status','service'])$(id).oninput=()=>{page=0;draw()}
$('demoBtn').click()
