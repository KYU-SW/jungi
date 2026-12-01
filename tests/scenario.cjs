const assert = require('node:assert/strict');
const {ctx,book} = require('./mock.cjs');
ctx.setup();
const evidence = [];
function call(path, body, token='') {
  const result = ctx.ginharuRequest(path,body,token);
  assert.ok(!result.error, path + ': ' + result.error);
  return result;
}
function record(action,observed,expected) {
  assert.deepEqual(observed,expected);
  evidence.push({action,observed});
}
function signup(nick,role,phone) {
  return call('auth/signup',{nick,role,phone,age:24,password:'a'.repeat(64)}).token;
}
const patient=signup('창가','환자','01000000001');
const guardian=signup('산책','보호자','01000000002');
const visitor=signup('이웃','일반사용자','01000000003');
const home=call('home',null,patient).data;
record('세 계정 가입 뒤 빈 홈 확인',{members:book.getSheetByName('회원').getLastRow()-1,posts:home.posts.length,products:home.products.length},{members:3,posts:0,products:0});
const title='오늘 산책의 반환점은 충전선 끝';
const post=call('posts',{title,body:'내일은 긴 케이블을 챙기기로 했다.'},patient).data.id;
call('posts/'+post+'/like',{liked:true},visitor);
const story=call('posts/'+post,null,guardian).data.post;
record('일반 회원이 환자의 글에 공감',{title:story.title,likes:story.hearts},{title,likes:1});
const room=call('rooms',{title:'점심 수다',about:'점심 메뉴 이야기'},visitor).data.id;
call('rooms/'+room+'/join',{},patient);
call('rooms/'+room+'/message',{body:'오늘 메뉴는 뭐예요?'},patient);
record('채팅방 참여 후 메시지 전송',call('rooms/'+room,null,visitor).data.messages[0].body,'오늘 메뉴는 뭐예요?');
const item=call('items',{title:'책갈피',body:'종이 책갈피',start:1000,ends:Date.now()+3600000},visitor).data.id;
call('items/'+item+'/bid',{amount:1500},guardian);
record('모의 경매 입찰 후 현재가 조회',call('items/'+item,null,patient).data.item.price,1500);
call('care/invite',{},patient);
call('care/request',{code:call('care',null,patient).data.invite.token},guardian);
const request=call('care',null,patient).data.requests[0];
call('care/accept',{id:request.id},patient);
const pair=call('care',null,patient).data.pair.id;
call('care/signal',{pair,signal:'휴식이 필요해요'},patient);
call('care/event',{pair,title:'오후 면회',day:'2026-12-01',clock:'15:00'},guardian);
record('연결 상대가 상태와 공유 일정 확인',{signal:call('care',null,guardian).data.pair.signal,event:call('care',null,patient).data.events[0].title},{signal:'휴식이 필요해요',event:'오후 면회'});
record('연결 밖 일반 회원의 돌봄 대화 조회',ctx.ginharuRequest('care/chat',null,visitor).status,403);
console.log(JSON.stringify({environment:'Local / simulated Sheets',runtime:process.version,steps:evidence},null,2));
if(process.argv.includes('--preview')) {
  require('../demo/make-preview.cjs')({ctx,patient,post,room,item});
}
