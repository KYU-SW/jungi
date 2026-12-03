function doGet() {
  return HtmlService.createHtmlOutput(appHtml_())
    .setTitle('긴하루')
    .addMetaTag('viewport','width=device-width, initial-scale=1, viewport-fit=cover');
}

const TABLES_ = {
  phoneChecks: ['_번호확인',['id','phoneDigest','created'],['회원 ID','확인 번호 식별값','확인 일시']],
  blocks: ['차단',['id','owner','other'],['ID','회원 ID','상대 ID']],
  hides: ['숨김',['id','owner','target'],['ID','회원 ID','대상']],
  reports: ['신고',['id','owner','kind','target','reason','state','created'],['ID','신고자','구분','대상','사유','처리 상태','접수 일시']],
  scopes: ['공유설정',['id','pair','owner','signal','chat','calendar'],['ID','연결','회원','상태','대화','일정']],
  recovery: ['_복구키',['id','digest','epoch'],['회원 ID','복구키 검증값','세션 무효화 기준']],
  receipts: ['_요청확인',['id','signature','answer','created'],['요청 ID','검증값','결과','생성 시각']],
  updates: ['일정변경',['id','pair','person','kind','created'],['ID','연결','작성자','변경 종류','변경 일시']],
  notices: ['알림설정',['id','enabled','seen'],['회원 ID','앱 내 알림','확인 시각']],
  people: ['회원', ['id','nickname','age','role','phone','created','space','avatar','large','contrast'], ['회원 ID','닉네임','나이','회원 구분','전화번호','가입 일시','공간','프로필 사진','큰 글씨','높은 대비']],
  credentials: ['_인증', ['id','login','salt','verifier'], ['회원 ID','로그인 식별값','무작위 값','검증값']],
  sessions: ['_세션', ['id','person','expires'], ['세션 식별값','회원 ID','만료 일시']],
  attempts: ['_접속제한', ['id','since','count'], ['식별값','시작 일시','횟수']],
  posts: ['게시글', ['id','space','author','title','body','photo','created'], ['글 ID','공간','작성자 ID','제목','본문','사진','작성 일시']],
  likes: ['공감', ['id','post','person'], ['ID','글 ID','회원 ID']],
  comments: ['댓글', ['id','post','author','body','created'], ['댓글 ID','글 ID','작성자 ID','내용','작성 일시']],
  rooms: ['채팅방', ['id','space','owner','title','about','created'], ['채팅방 ID','공간','개설자 ID','이름','소개','개설 일시']],
  members: ['채팅방참여', ['id','room','person','seen'], ['ID','채팅방 ID','회원 ID','마지막 확인 일시']],
  messages: ['채팅', ['id','room','author','body','created'], ['메시지 ID','채팅방 ID','작성자 ID','내용','작성 일시']],
  items: ['상품', ['id','space','seller','title','body','photo','start','ends','created'], ['상품 ID','공간','판매자 ID','상품명','설명','사진','시작가','마감 일시','등록 일시']],
  bids: ['입찰', ['id','auction','bidder','amount','created'], ['입찰 ID','상품 ID','입찰자 ID','금액','입찰 일시']],
  picks: ['상품추천', ['id','auction','person','note','created'], ['추천 ID','상품 ID','회원 ID','추천 내용','작성 일시']],
  pairs: ['돌봄연결', ['id','space','patient','guardian','signal','signal_at','ended','created'], ['연결 ID','공간','환자 ID','보호자 ID','생활 신호','신호 일시','해제 일시','연결 일시']],
  invites: ['_초대', ['id','person','token','expires'], ['ID','회원 ID','초대 코드','만료 일시']],
  requests: ['돌봄요청', ['id','sender','recipient','invite','expires','closed'], ['요청 ID','보낸 회원','받은 회원','사용한 초대 코드','만료 일시','완료']],
  careMessages: ['돌봄대화', ['id','pair','author','body','created'], ['메시지 ID','연결 ID','작성자 ID','내용','작성 일시']],
  events: ['일정', ['id','pair','author','day','clock','title'], ['일정 ID','연결 ID','작성자 ID','날짜','시간','제목']],
  media: ['사진', ['id','person','space','created','filename','bytes'], ['사진 ID','올린 회원 ID','공간','등록 일시','첨부 파일명','저장 크기(바이트)']],
  signals: ['상태기록', ['id','pair','person','signal','created'], ['기록 ID','연결 ID','보낸 회원 ID','생활 신호','보낸 일시']],
  changes: ['변경기록', ['id','person','type','target','value','created'], ['기록 ID','회원 ID','항목','대상 ID','입력값','변경 일시']]
};
const ROLES_ = ['환자','보호자','일반사용자'];
const SIGNALS_ = ['대화 가능해요','메시지만 받을게요','휴식이 필요해요'];

function onOpen() {
  SpreadsheetApp.getUi().createMenu('긴하루').addItem('처음 설정하기','setup').addToUi();
}

function setup() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  if (!book) throw Error('새 스프레드시트의 확장 프로그램 → Apps Script에서 실행하세요.');
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  let step='스프레드시트 연결';
  try {
    const props = PropertiesService.getScriptProperties();
    const linked = props.getProperty('GH_CLEAN_BOOK');
    if (linked && linked !== book.getId()) throw Error('다른 문서에 연결된 프로젝트예요.');
    if (!linked && book.getSheets().some(s => Object.keys(TABLES_).some(k => TABLES_[k][0] === s.getName()) || ['_복구','_사진내용'].includes(s.getName()))) {
      throw Error('앱 전용으로 새 빈 스프레드시트를 만들어 주세요.');
    }
    props.setProperty('GH_CLEAN_BOOK',book.getId());
    if (!props.getProperty('GH_CLEAN_SECRET')) props.setProperty('GH_CLEAN_SECRET', random_());
    book.setSpreadsheetTimeZone('Asia/Seoul');
    Object.keys(TABLES_).forEach(key => {
      const spec = TABLES_[key];
      step=spec[0]+' 탭 준비';
      const sheet = book.getSheetByName(spec[0]) || book.insertSheet(spec[0]);
      if (!sheet.getLastRow()) {
        sheet.getRange(1,1,1,spec[2].length).setValues([spec[2]])
          .setBackground('#26313b').setFontColor('#ffffff').setFontWeight('bold');
        sheet.setFrozenRows(1);
      }
      checkHeaders_(sheet,spec);
      if (spec[0].charAt(0)==='_') sheet.hideSheet();
    });
    step='저장 복구 탭 준비';
    let journal = book.getSheetByName('_복구');
    if (!journal) {
      journal=book.insertSheet('_복구');
      journal.getRange(1,1).setValue('진행 중인 저장 복구 기록');
    }
    journal.hideSheet();
    step='사진 데이터 탭 준비';
    const pictures = book.getSheetByName('_사진내용') || book.insertSheet('_사진내용');
    if (!pictures.getLastRow()) {
      const headers = ['사진 ID'];
      for (let i=1; i<=23; i++) headers.push('사진 데이터 '+i);
      pictures.getRange(1,1,1,headers.length).setValues([headers]);
    }
    pictures.hideSheet();
    SpreadsheetApp.flush();
    props.setProperty('GH_CLEAN_READY','1');
    if(typeof ScriptApp!=='undefined'){step='자동 정리 예약';installRetention_();}
    console.log('긴하루 설치 완료. 배포 → 새 배포 → 웹 앱으로 진행하세요.');
  } catch (error) {
    throw Error('설치 단계 ['+step+'] '+error.message);
  } finally { lock.releaseLock(); }
}

function fail_(message,status) {
  const error=new Error(message); error.status=status || 400; throw error;
}
function id_() { return Utilities.getUuid(); }
function random_() { return (id_()+id_()).replace(/-/g,''); }
function hash_(text) {
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,String(text),Utilities.Charset.UTF_8));
}
function secretHash_(text) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(
    String(text),PropertiesService.getScriptProperties().getProperty('GH_CLEAN_SECRET')));
}
function equal_(a,b) {
  if (typeof a!=='string' || typeof b!=='string' || a.length!==b.length) return false;
  let diff=0; for(let i=0;i<a.length;i++) diff |= a.charCodeAt(i)^b.charCodeAt(i);
  return diff===0;
}
function text_(value,max,label) {
  if(typeof value!=='string'||!value.trim()||value.trim().length>max) fail_((label||'내용')+'을 확인해 주세요.');
  return value.trim();
}
function integer_(value,min,max,label) {
  if(!Number.isSafeInteger(value)||value<min||value>max) fail_((label||'숫자')+'을 확인해 주세요.');
  return value;
}
function viewUser_(u) {
  return {id:u.id,nick:u.nickname,age:u.age,role:u.role,suffix:String(u.phone).slice(-4),avatar:u.avatar,prefs:{large:u.large===true,contrast:u.contrast===true}};
}
function checkHeaders_(sheet,spec) {
  if(JSON.stringify(sheet.getRange(1,1,1,spec[2].length).getValues()[0])!==JSON.stringify(spec[2]))
    fail_('시트의 열 제목이 바뀌었어요. '+spec[0]+' 탭을 확인해 주세요.',503);
}
function encodeCell_(value,key) {
  if(typeof value==='number' && ['created','expires','since','seen','ends','signal_at','ended'].indexOf(key)>=0)
    return value ? new Date(value) : '';
  if(typeof value==='string' && /^[\s]*['=+@\-\u200B]/.test(value)) return '\u200B'+value;
  return value==null ? '' : value;
}
function decodeCell_(value) {
  if(value instanceof Date) return value.getTime();
  if(typeof value==='string' && value.charAt(0)==='\u200B') return value.slice(1);
  return value;
}

function store_(book) {
  const cache={}; const staged={};
  function table(key) {
    if(cache[key]) return cache[key];
    const spec=TABLES_[key],sheet=book.getSheetByName(spec[0]);
    if(!sheet) fail_('먼저 setup을 실행해 주세요.',503);
    checkHeaders_(sheet,spec);
    const lastRow=sheet.getLastRow();
    const data=lastRow>1 ? sheet.getRange(2,1,lastRow-1,spec[1].length).getValues() : [];
    cache[key]=data.map((cells,i)=>{
      const row={_row:i+2};
      spec[1].forEach((col,j)=>{row[col]=decodeCell_(cells[j]);});
      return row;
    });
    return cache[key];
  }
  function put(key,record) {
    const list=table(key);
    const existing=list.find(r=>r.id===record.id);
    const next=Object.assign({},existing||{},record,{_row:existing?existing._row:list.length+2});
    if(existing)list[list.indexOf(existing)]=next; else list.push(next);
    staged[key+':'+next._row]={table:key,row:next._row,record:next};
    return next;
  }
  function erase(key, row) {
    const blank={_row:row._row,id:''};
    staged[key+':'+row._row]={table:key,row:row._row,record:blank};
    table(key)[row._row-2]=blank;
  }
  return {book:book,all:key=>table(key).filter(row=>row.id),erase:erase,put:put,commit:function(){
    const ops=Object.keys(staged).map(k=>staged[k]);
    if(!ops.length)return;
    const payload=JSON.stringify(ops);
    if(payload.length>47000)fail_('한 번에 저장할 데이터가 너무 많아요.',413);
    const journal=book.getSheetByName('_복구');
    journal.getRange(2,1).setValue(payload);
    SpreadsheetApp.flush();
    applyOps_(book,ops);
    journal.getRange(2,1).clearContent();
    SpreadsheetApp.flush();
  }};
}
function applyOps_(book,ops) {
  ops.forEach(op=>{
    const spec=TABLES_[op.table],sheet=book.getSheetByName(spec[0]);
    if(op.row>sheet.getMaxRows())sheet.insertRowsAfter(sheet.getMaxRows(),op.row-sheet.getMaxRows());
    const cells=spec[1].map(key=>encodeCell_(op.record[key],key));
    const range=sheet.getRange(op.row,1,1,cells.length);
    // Apply text format before writing. Preserve leading zeroes, ISO dates and times.
    const formats=cells.map(cell => cell instanceof Date ? 'yyyy-mm-dd hh:mm:ss' : typeof cell==='string' ? '@' : 'General');
    range.setNumberFormats([formats]).setValues([cells]);
  });
  SpreadsheetApp.flush();
}
function recover_(book) {
  const cell=book.getSheetByName('_복구').getRange(2,1);
  const value=cell.getValue();
  if(value){applyOps_(book,JSON.parse(value));cell.clearContent();SpreadsheetApp.flush();}
}

// google.script.run에서 호출하는 유일한 데이터 진입점입니다.
function ginharuRequest(path,body,token) {
  const props=PropertiesService.getScriptProperties();
  if(props.getProperty('GH_CLEAN_READY')!=='1')return {status:503,error:'설치가 끝나지 않았어요. 스프레드시트에서 확장 프로그램 → Apps Script를 열고 setup을 실행해 주세요.'};
  if(typeof path!=='string'||path.length>350|| (body!==null && (!body || typeof body!=='object'||Array.isArray(body))))
    return {status:400,error:'요청 형식을 확인해 주세요.'};
  if(JSON.stringify(body).length>(path==='photo'?1100000:20000))return {status:413,error:'입력 용량을 줄여 주세요.'};
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(15000))return {status:503,error:'다른 요청을 처리 중이에요. 잠시 후 다시 시도해 주세요.'};
  let db;
  try {
    const book=SpreadsheetApp.openById(props.getProperty('GH_CLEAN_BOOK'));
    recover_(book); db=store_(book);
    const result=route_(db,path,body,String(token||''));
    db.commit();
    return result;
  } catch(error) {
    if(db && path==='auth/login' && (error.status===401||error.status===429))db.commit();
    if(error.status)return {status:error.status,error:error.message};
    const ref=id_().slice(0,8);
    console.error('GH-'+ref+' '+path.split('/')[0]+' '+String(error.name||'Error'));
    return {status:500,error:'요청을 처리하지 못했어요. 실행 기록에서 GH-'+ref+'를 확인해 주세요.'};
  } finally {lock.releaseLock();}
}

function startSession_(db,user,oldToken) {
  if(oldToken){
    const old=db.all('sessions').find(s=>s.id===hash_(oldToken));
    if(old)db.put('sessions',Object.assign({},old,{expires:Date.now()-1}));
  }
  const token=random_();
  const rec=byId_(db,'recovery',user.id);
  db.put('sessions',{id:hash_(token),person:user.id,expires:Math.max(Date.now(),Number(rec&&rec.epoch||0)+1)+7*86400000});
  const result={data:{user:viewUser_(user)},token:token};
  return result;
}
function current_(db,token) {
  if(!/^[a-f0-9]{64}$/.test(token))return null;
  const session=db.all('sessions').find(s=>s.id===hash_(token)&&s.expires>Date.now());
  if(!session)return null;
  const recovery=byId_(db,'recovery',session.person);
  if(recovery && session.expires-7*86400000 <= Number(recovery.epoch))return null;
  return db.all('people').find(u=>u.id===session.person && u.space==='members');
}
function account_(db,method,d,oldToken) {
  const phone=typeof d.phone==='string'?d.phone.replace(/[\s-]/g,''):'';
  if(!/^01[016789]\d{7,8}$/.test(phone)||!/^([a-f0-9]{64})$/.test(d.password||''))fail_('전화번호와 비밀번호를 확인해 주세요.');
  const login=secretHash_('phone:'+phone),now=Date.now();
  const existing=db.all('credentials').find(c=>c.login===login);
  if(method==='signup'){
    if(existing)fail_('이미 가입한 전화번호예요.',409);
    const nick=text_(d.nick,16,'닉네임'),age=integer_(d.age,1,120,'나이');
    if(ROLES_.indexOf(d.role)<0)fail_('회원 구분을 확인해 주세요.');
    if(smsMode_())verifyPhone_(phone,d.code);
    const user={id:id_(),nickname:nick,age:age,role:d.role,phone:phone,created:now,space:'members',avatar:'',large:false,contrast:false};
    const salt=random_();
    db.put('people',user);
    if(smsMode_())db.put('phoneChecks',{id:user.id,phoneDigest:login,created:now});
    db.put('credentials',{id:user.id,login:login,salt:salt,verifier:secretHash_(salt+':'+d.password)});
    return startSession_(db,user,oldToken);
  }
  const attempt=db.all('attempts').find(a=>a.id===login);
  const fresh=!attempt||now-attempt.since>=600000;
  const next={id:login,since:fresh?now:attempt.since,count:fresh?1:attempt.count+1};
  db.put('attempts',next);
  if(next.count>16)fail_('로그인 시도가 많아요. 10분 후 다시 시도해 주세요.',429);
  const valid=equal_(secretHash_((existing?existing.salt:'invalid')+':'+d.password),existing?existing.verifier:'');
  if(!valid)fail_('전화번호 또는 비밀번호를 확인해 주세요.',401);
  const user=db.all('people').find(u=>u.id===existing.id);
  if(!user)fail_('계정 정보를 확인해 주세요.',401);
  db.put('attempts',{id:login,since:now,count:0});
  return startSession_(db,user,oldToken);
}

