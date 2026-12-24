'use strict'
function analyze(files, threshold=3){
 if(!Number.isInteger(threshold)||threshold<2||threshold>10)throw Error('Eşik 2–10 arasında olmalı.')
 const rows=[],seen=new Set(),findings=[]
 let invalid=0,duplicate=0
 const str=x=>typeof x==='string'?x.trim():''
 for(const file of files){
  if(!Array.isArray(file.data?.Records)) throw Error(file.name+' içinde Records dizisi bulunamadı.')
  file.data.Records.forEach((r,index)=>{
   const t=Date.parse(str(r?.eventTime))
   if(!Number.isFinite(t)||!str(r?.eventName)||!str(r?.eventSource)){invalid++;return}
   const id=str(r.eventID)
   if(id&&seen.has(id)){duplicate++;return}
   if(id)seen.add(id)
   const u=r.userIdentity||{}, code=str(r.errorCode)
   const actor=str(u.arn)||str(u.principalId)||str(u.userName)||str(u.type)
   const denied=/^(AccessDenied(Exception)?|UnauthorizedOperation|Client\.UnauthorizedOperation)$/i.test(code)
   const failed=r.eventName==='ConsoleLogin'&&r.responseElements?.ConsoleLogin==='Failure'
   const status=failed?'Giriş hatası':denied?'Erişim reddi':code?'Diğer hata':'Hata kodu yok'
   rows.push({t,time:new Date(t).toISOString(),id,actor,account:str(u.accountId)||str(r.recipientAccountId),
    ip:str(r.sourceIPAddress),action:r.eventName,service:r.eventSource.split('.')[0],region:str(r.awsRegion),
    status,code,source:file.name,line:index+1,raw:r,flags:[]})
  })
 }
 rows.sort((a,b)=>a.t-b.t)
 function add(title,level,events,why,next){
  const n=findings.length
  findings.push({title,level,events,why,next})
  for(const e of events)e.flags.push(n)
 }
 const groups=new Map()
 for(const e of rows){
  const r=e.raw
  if(r.userIdentity?.type==='Root'&&r.eventName==='ConsoleLogin'&&r.responseElements?.ConsoleLogin==='Success')
    add('Kök hesapla oturum açıldı','Yüksek',[e],'Root kimliğiyle başarılı konsol girişi kaydedildi.','Oturumu hesap sahibiyle doğrula ve MFA bilgisini incele.')
  if(e.service==='cloudtrail'&&['StopLogging','DeleteTrail'].includes(e.action)&&!e.code)
    add('Günlük kaydı değişikliği','Yüksek',[e],e.action+' çağrısında hata kodu yok.','Değişiklik kaydını ve ilgili trail için kayıt durumunu kontrol et.')
  if(e.service==='iam'&&['AttachUserPolicy','AttachRolePolicy','PutUserPolicy','PutRolePolicy'].includes(e.action)&&!e.code)
    add('IAM politikası değişikliği','Orta',[e],'Bir kullanıcı veya rol politikası için değişiklik çağrısı var.','Hedef kimliği, verilen izinleri ve onay kaydını karşılaştır.')
  if(!['Giriş hatası','Erişim reddi'].includes(e.status)||!e.ip||!e.actor||!e.account)continue
  const key=JSON.stringify([e.account,e.actor,e.ip,e.status])
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(e)
 }
 for(const group of groups.values()){
  let start=0
  for(let i=0;i<group.length;i++){
   while(group[i].t-group[start].t>300000)start++
   if(i-start+1>=threshold){
    add(group[i].status+' tekrarı','Orta',group.slice(start,i+1),
     'Aynı hesap, kimlik ve IP için 5 dakika içinde '+threshold+' olay bulundu.',
     'İşlem sırasını incele. Yanlış izin ayarı veya hatalı otomasyon olasılığını kontrol et.')
    start=i+1
   }
  }
 }
 return {rows,findings,invalid,duplicate}
}
function filterRows(rows,q,status,service){
 return rows.filter(e=>(!status||e.status===status)&&(!service||e.service===service)&&
 [e.actor,e.ip,e.id,e.action,e.service,e.region,e.code,e.account].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
}
if(typeof module!=='undefined')module.exports={analyze,filterRows}
