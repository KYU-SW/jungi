function once_(db,u,path,body,perform) {
  if(!body.requestId)return perform();
  if(!/^[a-f0-9-]{36}$/i.test(body.requestId))fail_('전송 번호를 확인해 주세요.');
  const key=u.id+':'+body.requestId,signature=hash_(path+JSON.stringify(body));
  const prior=byId_(db,'receipts',key);
  if(prior){
    if(prior.signature!==signature)fail_('같은 요청의 내용이 달라졌어요.',409);
    return JSON.parse(prior.answer);
  }
  const result=perform();
  db.put('receipts',{id:key,signature:signature,answer:JSON.stringify(result),created:Date.now()});
  return result;
}

function visibleStore_(db,u) {
  const blocked=new Set();
  db.all('blocks').forEach(b=>{
    if(b.owner===u.id)blocked.add(b.other);
    if(b.other===u.id)blocked.add(b.owner);
  });
  const hidden=new Set(db.all('hides').filter(h=>h.owner===u.id).map(h=>h.target));
  db.all('reports').filter(r=>r.state==='숨김 처리').forEach(r=>hidden.add(r.kind+'/'+r.target));
  const moderated=['posts','comments','messages','rooms'];
  const memo={};
  return Object.assign({},db,{
    all(key){
      if(!memo[key]){
        let rows=db.all(key);
        if(moderated.includes(key))rows=rows.filter(r=>!blocked.has(r.author||r.owner) && !hidden.has(key+'/'+r.id));
        memo[key]=rows;
      }
      return memo[key];
    },
    put(key,v){delete memo[key];return db.put(key,v);},
    erase(key,v){delete memo[key];db.erase(key,v);}
  });
}

function safetyTools_(db,u,action,d) {
  const admin=PropertiesService.getScriptProperties().getProperty('GINHARU_MODERATOR_ID')===u.id;
  if(action==='settings'&&!d){
    const notice=byId_(db,'notices',u.id)||{};
    return {admin,summary:admin?{members:db.all('people').filter(p=>p.space==='members').length,
      rooms:db.all('rooms').length,pending:db.all('reports').filter(r=>r.state==='접수').length}:null,
      enabled:notice.enabled===true,blocks:db.all('blocks').filter(r=>r.owner===u.id)
      .map(r=>({id:r.id,nick:person_(db,r.other).nickname})),hidden:db.all('hides').filter(r=>r.owner===u.id).map(r=>r.id)};
  }
  if(action==='queue'||action==='resolve'){
    if(!admin)fail_('운영자만 확인할 수 있어요.',403);
    if(action==='queue'&&!d)return db.all('reports').slice().reverse().map(r=>{
      const target=byId_(db,r.kind,r.target)||{};
      return {id:r.id,reason:r.reason,state:r.state,kind:r.kind,text:target.body||target.title||'삭제된 항목'};
    });
    if(action!=='resolve'||!d||!['숨김 처리','검토 완료'].includes(d.state))fail_('처리 방법을 선택해 주세요.');
    const report=byId_(db,'reports',d.id);
    if(!report)fail_('신고를 찾을 수 없어요.',404);
    db.put('reports',Object.assign({},report,{state:d.state}));return {ok:true};
  }
  if(!d)fail_('요청을 확인해 주세요.');
  if(action==='notices'){
    if(typeof d.enabled!=='boolean')fail_('알림 설정을 확인해 주세요.');
    db.put('notices',{id:u.id,enabled:d.enabled,seen:Date.now()});return {ok:true};
  }
  if(action==='seen'){
    const pref=byId_(db,'notices',u.id);
    if(pref)db.put('notices',Object.assign({},pref,{seen:Math.max(pref.seen,integer_(d.until,0,Date.now(),'확인 시각'))}));
    return {ok:true};
  }
  if(action==='unblock'||action==='unhide'){
    const key=action==='unblock'?'blocks':'hides',row=byId_(db,key,d.id);
    if(!row||row.owner!==u.id)fail_('등록 항목을 확인해 주세요.',404);
    db.erase(key,row);return {ok:true};
  }
  if(!['posts','comments','messages','rooms'].includes(d.kind))fail_('대상 종류를 확인해 주세요.');
  const scope=visibleStore_(db,u),row=byId_(scope,d.kind,d.id);
  if(!row)fail_('대상을 찾을 수 없어요.',404);
  if(d.kind==='comments')post_(scope,u,row.post);
  if(d.kind==='messages'){room_(scope,u,row.room);if(!membership_(scope,u,row.room))fail_('참여자만 이용할 수 있어요.',403);}
  if(row.space && row.space!==u.space)fail_('대상을 찾을 수 없어요.',404);
  const other=row.author||row.owner,target=d.kind+'/'+row.id;
  if(other===u.id)fail_('다른 회원의 항목을 선택해 주세요.');
  if(action==='block')db.put('blocks',{id:u.id+':'+other,owner:u.id,other});
  else if(action==='hide')db.put('hides',{id:u.id+':'+target,owner:u.id,target});
  else if(action==='report'){
    const key=u.id+':'+target;
    if(!byId_(db,'reports',key))db.put('reports',{id:key,owner:u.id,kind:d.kind,target:row.id,reason:text_(d.reason,300),state:'접수',created:Date.now()});
  }else fail_('지원하지 않는 요청이에요.',404);
  return {ok:true};
}

function recoverAccount_(db,d){
  const phone=String(d.phone||'').replace(/[\s-]/g,''),login=secretHash_('phone:'+phone);
  const cred=db.all('credentials').find(c=>c.login===login);
  const recovery=cred && byId_(db,'recovery',cred.id);
  if(!/^[a-f0-9]{64}$/.test(d.password||'')||!recovery ||
      !equal_(recovery.digest,secretHash_('recovery:'+String(d.key||'').trim())))fail_('번호와 복구키를 확인해 주세요.',400);
  const salt=random_();
  db.put('credentials',Object.assign({},cred,{salt,verifier:secretHash_(salt+':'+d.password)}));
  db.put('recovery',{id:cred.id,digest:'',epoch:Math.max(Date.now(),Number(recovery.epoch||0)+1)});
  db.put('attempts',{id:login,since:Date.now(),count:0});
  return {data:{ok:true}};
}
function accountTools_(db,u,action,d){
  const rec=byId_(db,'recovery',u.id);
  if(!d && action==='status')return {hasKey:Boolean(rec&&rec.digest),sms:smsMode_(),verified:!!byId_(db,'phoneChecks',u.id)};
  const cred=byId_(db,'credentials',u.id);
  if(!d||d.phone!==u.phone||!cred||!equal_(cred.verifier,secretHash_(cred.salt+':'+d.password)))fail_('현재 계정의 번호와 비밀번호를 확인해 주세요.',400);
  if(action==='key'){
    const key=random_();
    db.put('recovery',{id:u.id,digest:secretHash_('recovery:'+key),epoch:rec?rec.epoch:0});
    return {key};
  }
  if(action==='phone'){
    const phone=phoneNumber_(d.newPhone),login=secretHash_('phone:'+phone);
    if(db.all('credentials').some(c=>c.login===login&&c.id!==u.id))fail_('이미 사용 중인 번호예요.',409);
    if(!/^[a-f0-9]{64}$/.test(d.nextVerifier||''))fail_('비밀번호를 확인해 주세요.');
    verifyPhone_(phone,d.code);
    db.put('people',Object.assign({},u,{phone}));
    const salt=random_();
    db.put('credentials',{id:u.id,login,salt,verifier:secretHash_(salt+':'+d.nextVerifier)});
    db.put('phoneChecks',{id:u.id,phoneDigest:login,created:Date.now()});
    db.put('recovery',{id:u.id,digest:'',epoch:Math.max(Date.now(),Number(rec&&rec.epoch||0)+1)});
    return {ok:true};
  }
  if(action!=='close')fail_('지원하지 않는 요청이에요.',404);
  const pair=pair_(db,u);
  if(pair)db.put('pairs',Object.assign({},pair,{ended:Date.now(),signal:'',signal_at:0}));
  db.erase('credentials',cred);
  const checked=byId_(db,'phoneChecks',u.id);if(checked)db.erase('phoneChecks',checked);
  if(rec)db.erase('recovery',rec);
  const invite=byId_(db,'invites',u.id);if(invite)db.erase('invites',invite);
  db.put('people',Object.assign({},u,{phone:'',nickname:'탈퇴 회원',role:'',age:'',avatar:'',space:'closed'}));
  return {ok:true};
}

function smsMode_(){
  return PropertiesService.getScriptProperties().getProperty('GINHARU_SMS_REQUIRED')==='true';
}
function phoneNumber_(value){
  const phone=String(value||'').replace(/[\s-]/g,'');
  if(!/^01[016789]\d{7,8}$/.test(phone))fail_('휴대전화 번호를 확인해 주세요.');
  return phone;
}
function smsApi_(endpoint,form){
  const prop=PropertiesService.getScriptProperties();
  const sid=prop.getProperty('TWILIO_ACCOUNT_SID'),service=prop.getProperty('TWILIO_VERIFY_SERVICE_SID'),token=prop.getProperty('TWILIO_AUTH_TOKEN');
  if(!smsMode_()||!/^AC[a-f0-9]{32}$/i.test(sid||'')||!/^VA[a-f0-9]{32}$/i.test(service||'')||!token)
    fail_('운영자 문자 인증 설정을 확인해 주세요.',503);
  const res=UrlFetchApp.fetch('https://verify.twilio.com/v2/Services/'+service+'/'+endpoint,{
    method:'post',payload:form,headers:{Authorization:'Basic '+Utilities.base64Encode(sid+':'+token)},muteHttpExceptions:true
  });
  if(res.getResponseCode()<200||res.getResponseCode()>=300)fail_('문자 인증 요청을 확인해 주세요.');
  return JSON.parse(res.getContentText());
}
function sendPhoneCode_(value){
  if(!smsMode_())fail_('문자 인증이 설정되지 않았어요.',503);
  const phone=phoneNumber_(value),props=PropertiesService.getScriptProperties(),now=Date.now();
  const day=Utilities.formatDate(new Date(),'Asia/Seoul','yyyy-MM-dd');
  const prior=JSON.parse(props.getProperty('GH_SMS_BUDGET')||'{}');
  const ledger=prior.day===day?prior:{day,count:0,last:{}};
  const key=secretHash_('sms:'+phone);
  if(ledger.count>=30||now-(ledger.last[key]||0)<60000)fail_('발송 한도에 도달했어요. 잠시 후 다시 시도하세요.',429);
  ledger.last[key]=now;ledger.count++;props.setProperty('GH_SMS_BUDGET',JSON.stringify(ledger));
  smsApi_('Verifications',{To:'+82'+phone.slice(1),Channel:'sms'});return {ok:true};
}
function verifyPhone_(phone,code){
  if(!/^\d{4,10}$/.test(String(code||'')))fail_('문자로 받은 인증번호를 입력해 주세요.');
  const result=smsApi_('VerificationCheck',{To:'+82'+phone.slice(1),Code:String(code)});
  if(result.status!=='approved')fail_('인증번호 또는 유효시간을 확인해 주세요.');
}

function sharing_(db,p,u) {
  const defaults={signal:true,chat:true,calendar:true};
  const own=byId_(db,'scopes',p.id+':'+u.id)||defaults;
  const peer=byId_(db,'scopes',p.id+':'+(p.patient===u.id?p.guardian:p.patient))||defaults;
  const allowed={};Object.keys(defaults).forEach(k=>allowed[k]=own[k] && peer[k]);
  return {own:{signal:own.signal,chat:own.chat,calendar:own.calendar},allowed};
}
function requestedScope_(choice){
  if(choice===undefined)return {signal:true,chat:true,calendar:true};
  if(!choice||['signal','chat','calendar'].some(k=>typeof choice[k]!=='boolean'))fail_('공유 항목을 선택해 주세요.');
  return {signal:choice.signal,chat:choice.chat,calendar:choice.calendar};
}

// Run from the Apps Script editor or its owner-only daily trigger.
function maintainPrivacy_(){
  const props=PropertiesService.getScriptProperties(),book=SpreadsheetApp.openById(props.getProperty('GH_CLEAN_BOOK'));
  const lock=LockService.getScriptLock();lock.waitLock(30000);
  try{
    recover_(book);
    const db=store_(book), cutoff=Date.now()-30*86400000;
    const expired=new Set(db.all('pairs').filter(p=>p.ended&&p.ended<=cutoff).map(p=>p.id));
    const closed=new Set(db.all('people').filter(u=>u.space==='closed').map(u=>u.id));
    const posts=new Set(db.all('posts').map(row=>row.id));
    const pending=new Set(db.all('requests').filter(r=>!r.closed&&r.expires>Date.now()).map(r=>'request:'+r.id));
    const linkedPhotos=new Set(db.all('posts').concat(db.all('items')).map(row=>row.photo));
    let count=0;
    for(const key of ['careMessages','events','signals','updates','scopes','changes','receipts','sessions','invites','requests','blocks','hides','notices','members','comments','likes','attempts','media']){
      for(const row of db.all(key)){
        const stale=expired.has(row.pair) || (key==='scopes'&&String(row.pair).startsWith('request:')&&!pending.has(row.pair)) || (key==='changes'&&closed.has(row.person)) ||
          (key==='receipts'&&row.created<cutoff) || (row.expires && row.expires<=Date.now()) ||
          closed.has(row.owner)||closed.has(row.sender)||closed.has(row.recipient)||closed.has(row.other)||
          (key==='notices'&&closed.has(row.id))||(['sessions','members'].includes(key)&&closed.has(row.person))||
          (['comments','likes'].includes(key)&&!posts.has(row.post))||(key==='attempts'&&row.since<cutoff)||
          (key==='media'&&row.created<cutoff&&!linkedPhotos.has('/api/photo/'+row.id));
        if(stale){
          if(key==='media')book.getSheetByName('_사진내용').getRange(row._row,1,1,24).clearContent();
          db.erase(key,row);count++;
        }
        if(count===100){db.commit();return count;}
      }
    }
    for(const pair of db.all('pairs'))if(expired.has(pair.id)){
      db.erase('pairs',pair);if(++count===100)break;
    }
    db.commit();return count;
  }finally{lock.releaseLock();}
}
function installRetention_(){
  if(!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='maintainPrivacy_'))
    ScriptApp.newTrigger('maintainPrivacy_').timeBased().everyDays(1).create();
}
