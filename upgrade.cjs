// Exercise the built Apps Script entry point with synthetic accounts only.
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {ctx,book,p,sheets,failNext}=require('./mock.cjs');
const pw='a'.repeat(64);
const steps=[];
const raw=(route,data=null,token='')=>ctx.ginharuRequest(route,data,token);
function ok(route,data,token){
  const r=raw(route,data,token);
  assert.ok(!r.error,route+' '+r.error);
  return r.data;
}
function denied(code,route,data,token){
  assert.equal(raw(route,data,token).status,code,route);
}
function signup(phone,nick,role,extra={}){
  const r=raw('auth/signup',{phone,nick,role,password:pw,age:23,...extra});
  assert.ok(r.token,r.error);
  return {phone,id:r.data.user.id,token:r.token};
}
function check(name,task){task();steps.push(name);}
ctx.setup();
const a=signup('01000000001','첫회원','환자'),b=signup('01000000002','둘째','보호자'),c=signup('01000000003','운영자','일반사용자');
check('기존 회원과 설치 키를 보존한 시트 확장',()=>{
  const secret=p.get('GH_CLEAN_SECRET');
  for(const name of ['차단','공유설정','_번호확인','신고'])sheets.splice(sheets.indexOf(book.getSheetByName(name)),1);
  ctx.setup();ctx.setup();
  assert.equal(p.get('GH_CLEAN_SECRET'),secret);
  assert.equal(ok('me',null,a.token).user.id,a.id);
  assert.ok(book.getSheetByName('신고'));
});
const post=ok('posts',{title:'제목',body:'첫 문장'},a.token).id;
const path='posts/'+post;
check('글·댓글 소유자 수정 및 삭제',()=>{
  denied(403,path+'/edit',{title:'수정',body:'변경'},b.token);
  ok(path+'/edit',{title:'새 제목',body:'새 본문'},a.token);
  assert.equal(ok(path,null,b.token).post.title,'새 제목');
  ok(path+'/comment',{body:'댓글'},b.token);
  const comment=ok(path,null,a.token).comments[0].id;
  denied(403,path+'/deleteComment',{comment},a.token);
  ok(path+'/editComment',{comment,body:'고친 댓글'},b.token);
  assert.equal(ok(path,null,a.token).comments[0].body,'고친 댓글');
  ok(path+'/deleteComment',{comment},b.token);
  assert.equal(ok(path,null,b.token).comments.length,0);
});
check('숨김·차단 및 해제, 타인 설정 보호',()=>{
  const target={kind:'posts',id:post};
  ok('safety/hide',target,b.token);
  denied(404,path,null,b.token);
  assert.equal(ok(path,null,c.token).post.id,post);
  const hide=ok('safety/settings',null,b.token).hidden[0];
  denied(404,'safety/unhide',{id:hide},c.token);
  ok('safety/unhide',{id:hide},b.token);
  const second=ok('posts',{title:'둘',body:'둘째 글'},b.token).id;
  ok('safety/block',target,b.token);
  denied(404,path,null,b.token);
  denied(404,'posts/'+second,null,a.token);
  assert.ok(!ok('home',null,b.token).posts.some(row=>row.id===post));
  ok('safety/unblock',{id:ok('safety/settings',null,b.token).blocks[0].id},b.token);
  assert.equal(ok(path,null,b.token).post.id,post);
});
check('중복 신고, 운영자 권한과 숨김 처리',()=>{
  const report={id:post,kind:'posts',reason:'검토 요청'};
  ok('safety/report',report,b.token);ok('safety/report',report,b.token);
  denied(403,'safety/queue',null,b.token);
  p.set('GINHARU_MODERATOR_ID',c.id);
  const queue=ok('safety/queue',null,c.token);
  assert.equal(queue.length,1);
  assert.equal(ok('safety/settings',null,c.token).summary.pending,1);
  denied(403,'safety/resolve',{id:queue[0].id,state:'숨김 처리'},b.token);
  ok('safety/resolve',{id:queue[0].id,state:'숨김 처리'},c.token);
  denied(404,path,null,b.token);
  ok('safety/resolve',{id:queue[0].id,state:'검토 완료'},c.token);
  assert.equal(ok(path,null,b.token).post.id,post);
  ok(path+'/delete',{},a.token);denied(404,path,null,b.token);
});
const room='rooms/'+ok('rooms',{title:'방',about:'테스트 방'},a.token).id;
check('저장 중 끊긴 메시지 재전송 및 방 나가기',()=>{
  ok(room+'/join',{},b.token);
  const msg={body:'재전송',requestId:randomUUID()};
  failNext('_요청확인');
  denied(500,room+'/message',msg,b.token);
  ok(room+'/message',msg,b.token);ok(room+'/message',msg,b.token);
  assert.equal(ok(room,null,a.token).messages.length,1);
  denied(409,room+'/message',{...msg,body:'다른 요청'},b.token);
  ok(room+'/leave',{},b.token);denied(403,room+'/message',{body:'퇴장 후'},b.token);
  assert.equal(ok(room,null,b.token).messages.length,0);
  assert.equal(ok('rooms?filter=mine',null,b.token).rooms.length,0);
});
ok('care/invite',{},a.token);
ok('care/request',{code:ok('care',null,a.token).invite.token,share:{signal:true,calendar:false,chat:true}},b.token);
ok('care/accept',{id:ok('care',null,a.token).requests[0].id,share:{signal:false,calendar:true,chat:true}},a.token);
const pair=ok('care',null,b.token).pair.id;
check('요청자와 수락자의 최초 동의 교집합',()=>{
  const shared=ok('care',null,b.token).share.allowed;
  assert.equal(shared.signal,false);assert.equal(shared.calendar,false);assert.equal(shared.chat,true);
  denied(403,'care/signal',{pair,signal:'대화 가능해요'},a.token);
  ok('care/scope',{pair,field:'signal',enabled:true},a.token);
  ok('care/scope',{pair,field:'calendar',enabled:true},b.token);
});
const day=ok('home',null,a.token).today;
check('돌봄 공유를 중지하면 조회·전송·홈 모두 반영',()=>{
  ok('care/signal',{pair,signal:'휴식이 필요해요'},a.token);
  ok('care/message',{pair,body:'우리 대화'},b.token);
  ok('care/event',{pair,title:'오늘 면회',day,clock:'12:00'},a.token);
  assert.equal(ok('home',null,b.token).events.length,1);
  for(const field of ['calendar','chat','signal'])ok('care/scope',{pair,field,enabled:false},a.token);
  const d=ok('care',null,b.token);
  assert.equal(d.pair.signal,'');assert.equal(d.events.length,0);
  assert.equal(ok('home',null,b.token).events.length,0);
  denied(403,'care/chat',null,b.token);denied(403,'care/message',{pair,body:'차단'},b.token);
  ok('care/scope',{pair,calendar:true,signal:true,chat:true},b.token);
  assert.equal(ok('care',null,b.token).share.allowed.calendar,false);
  ok('care/scope',{pair,calendar:true,signal:true,chat:true},a.token);
  assert.equal(ok('care/chat',null,b.token).messages.length,1);
});
check('일정 수정 충돌·취소와 선택형 알림',()=>{
  assert.equal(ok('home',null,b.token).alerts.length,0);
  ok('safety/notices',{enabled:true},b.token);
  // Put the read cursor just before this test's events without depending on wall-clock resolution.
  const db=ctx.store_(book);db.put('notices',{id:b.id,enabled:true,seen:Date.now()-50});db.commit();
  const e=ok('care',null,a.token).events[0],before=JSON.stringify([e.day,e.clock,e.title]);
  const change={pair,id:e.id,day,clock:'13:15',title:'면회 시간 변경',before,requestId:randomUUID()};
  ok('care/event',change,a.token);ok('care/event',change,a.token);
  denied(409,'care/event',{...change,requestId:randomUUID(),clock:'14:00'},b.token);
  const alerts=ok('home',null,b.token).alerts;
  assert.ok(alerts.some(x=>x.kind.includes('13:15')));
  ok('safety/seen',{until:alerts[0].created},b.token);
  assert.equal(ok('home',null,b.token).alerts.length,0);
  ok('care/cancel',{pair,id:e.id,before:JSON.stringify([day,'13:15',change.title])},b.token);
  assert.equal(ok('care',null,a.token).events.length,0);
  assert.ok(ok('care',null,a.token).changes.some(x=>x.kind.includes('취소')));
});
check('연결 해제 즉시 차단과 보관기간 후 정리',()=>{
  ok('care/unlink',{pair},a.token);
  denied(403,'care/chat',null,b.token);
  assert.equal(ctx.maintainPrivacy_()>=0,true);
  let db=ctx.store_(book);
  assert.equal(db.all('careMessages').length,1);
  db.put('pairs',{...db.all('pairs')[0],ended:Date.now()-31*86400000});db.commit();
  ctx.maintainPrivacy_();db=ctx.store_(book);
  for(const k of ['pairs','signals','events','careMessages','updates','scopes'])assert.equal(db.all(k).length,0,k);
});
check('복구키 재발급·일회 사용·다른 기기 로그아웃·탈퇴',()=>{
  const auth={phone:a.phone,password:pw};
  denied(400,'account/key',{...auth,password:'b'.repeat(64)},a.token);
  const first=ok('account/key',auth,a.token).key,key=ok('account/key',auth,a.token).key;
  const password='b'.repeat(64);
  denied(400,'auth/recover',{phone:a.phone,key:first,password});
  ok('auth/recover',{phone:a.phone,key,password});
  denied(400,'auth/recover',{phone:a.phone,key,password});
  denied(401,'home',null,a.token);denied(401,'auth/login',auth);
  const newToken=raw('auth/login',{phone:a.phone,password}).token;
  assert.ok(newToken);
  ok('account/close',{phone:a.phone,password},newToken);
  denied(401,'home',null,newToken);
  assert.ok(!ctx.store_(book).all('people').some(row=>row.phone===a.phone));
  assert.ok(!ctx.store_(book).all('credentials').some(row=>row.id===a.id));
});
check('선택형 문자 인증의 실패·승인·발송 제한·번호 변경',()=>{
  assert.equal(ok('auth/options').sms,false);
  denied(503,'auth/sms',{phone:b.phone});
  p.set('GINHARU_SMS_REQUIRED','true');
  p.set('TWILIO_ACCOUNT_SID','AC'+'a'.repeat(32));
  p.set('TWILIO_VERIFY_SERVICE_SID','VA'+'a'.repeat(32));
  p.set('TWILIO_AUTH_TOKEN','local-fixture-only');
  ctx.UrlFetchApp={fetch(url,options){
    assert.ok(options.payload.To.startsWith('+8210'));
    const approved=options.payload.Code==='123456';
    return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({status:approved?'approved':'pending'})};
  }};
  const phone='01000000009',user={phone,nick:'새회원',role:'환자',age:20,password:pw};
  ok('auth/sms',{phone});denied(429,'auth/sms',{phone});
  denied(400,'auth/signup',{...user,code:'111111'});
  const signed=raw('auth/signup',{...user,code:'123456'});
  assert.equal(ok('account/status',null,signed.token).verified,true);
  const newPhone='01000000008',nextVerifier='c'.repeat(64);
  ok('account/phone',{phone,password:pw,newPhone,nextVerifier,code:'123456'},signed.token);
  denied(401,'home',null,signed.token);
  denied(401,'auth/login',{phone,password:pw});
  assert.ok(raw('auth/login',{phone:newPhone,password:nextVerifier}).token);
});
console.log(JSON.stringify({environment:'Synthetic Sheets, SMS stub, bundled Apps Script',passed:steps.length,steps},null,2));
