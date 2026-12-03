// Add to a separate test spreadsheet's Apps Script project, with app/Code.gs.
function runGoogleVerification() {
  const props=PropertiesService.getScriptProperties();
  if(props.getProperty('GH_EVALUATION_ONLY')!=='true')
    throw Error('별도 테스트 프로젝트의 GH_EVALUATION_ONLY 속성을 true로 지정하세요.');
  const book=SpreadsheetApp.getActiveSpreadsheet();
  if(!book||book.getId()!==props.getProperty('GH_CLEAN_BOOK'))
    throw Error('테스트 시트에서 setup을 먼저 실행하세요.');
  if(smsMode_())throw Error('이 가상 번호 시험에는 문자 인증을 끄세요.');
  const db=store_(book);
  if(db.all('people').length)throw Error('회원이 없는 테스트 전용 시트에서 한 번 실행하세요.');
  const observed=[],started=Date.now(),password=hash_('evaluation-only').replace(/[^a-f0-9]/g,'a').slice(0,32).padEnd(64,'a');
  function call(route,body,token){
    const response=ginharuRequest(route,body,token||'');
    if(response.error)throw Error(route+' '+response.status+' '+response.error);
    return response;
  }
  function expect(name,actual,expected){
    if(actual!==expected)throw Error(name+' 예상 '+expected+' 관찰 '+actual);
    observed.push({name,actual});
  }
  function member(phone,role){
    return call('auth/signup',{phone,role,nick:'검증회원',age:24,password}).token;
  }
  const a=member('01000000001','환자'),b=member('01000000002','보호자'),c=member('01000000003','일반사용자');
  expect('실제 회원 탭 행',book.getSheetByName('회원').getLastRow()-1,3);
  expect('가입 직후 빈 인기글',call('home',null,a).data.posts.length,0);
  const post=call('posts',{title:'검증용 글',body:'가상 시험',requestId:id_()},a).data.id;
  expect('실제 게시글 탭 행',book.getSheetByName('게시글').getLastRow()-1,1);
  expect('재조회 제목',call('posts/'+post,null,b).data.post.title,'검증용 글');
  const room=call('rooms',{title:'검증방',about:'테스트 전용'},a).data.id;
  call('rooms/'+room+'/join',{},b);
  const message={body:'재전송 시험',requestId:id_()};
  call('rooms/'+room+'/message',message,b);
  call('rooms/'+room+'/message',message,b);
  expect('실제 시트 메시지 중복 방지',book.getSheetByName('채팅').getLastRow()-1,1);
  const item=call('items',{title:'모의물품',body:'시험',start:1000,ends:Date.now()+3600000},c).data.id;
  call('items/'+item+'/bid',{amount:1500},b);
  expect('모의 현재가',call('items/'+item,null,a).data.item.price,1500);
  call('care/invite',{},a);
  const share={signal:true,calendar:true,chat:true};
  call('care/request',{code:call('care',null,a).data.invite.token,share},b);
  call('care/accept',{id:call('care',null,a).data.requests[0].id,share},a);
  const pair=call('care',null,a).data.pair.id;
  call('care/event',{pair,title:'검증 면회',day:'2026-12-04',clock:'14:00'},a);
  expect('상대 일정 조회',call('care',null,b).data.events.length,1);
  expect('연결 밖 돌봄 거절',ginharuRequest('care/chat',null,c).status,403);
  call('care/scope',{pair,field:'calendar',enabled:false},a);
  expect('공유 중단 후 상대 일정',call('care',null,b).data.events.length,0);
  const result={environment:'Apps Script entry point and spreadsheet services',executedAt:new Date().toISOString(),
    elapsedMs:Date.now()-started,passed:observed.length,observed,
    scope:'Sequential backend integration. Web deployment UI and simultaneous requests require separate evidence.'};
  console.log(JSON.stringify(result,null,2));
  return result;
}
