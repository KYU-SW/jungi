
function byId_(db,key,id) { return db.all(key).find(r=>r.id===id); }
function person_(db,id) { return byId_(db,'people',id)||{nickname:'탈퇴 회원'}; }
function newest_(rows) { return rows.slice().sort((a,b)=>b.created-a.created||a.id.localeCompare(b.id)); }
function page_(rows,page,limit) { return rows.slice(page*limit,(page+1)*limit); }
function ownedPhoto_(db,u,photo) {
  if(!photo)return '';
  if(typeof photo!=='string'||!db.all('media').some(m=>m.id===photo&&m.person===u.id&&m.space===u.space))
    fail_('내가 올린 사진을 선택해 주세요.');
  return '/api/photo/'+photo;
}
function postView_(db,u,p) {
  const author=person_(db,p.author);
  return {id:p.id,title:p.title,body:p.body,photo:p.photo,created:p.created,nick:author.nickname,avatar:author.avatar,
    hearts:db.all('likes').filter(l=>l.post===p.id&&l.person).length,
    comments:db.all('comments').filter(c=>c.post===p.id).length,
    liked:db.all('likes').some(l=>l.post===p.id&&l.person===u.id),mine:p.author===u.id};
}
function postList_(db,u,mode,page,limit) {
  let list=newest_(db.all('posts').filter(p=>p.space===u.space&&(mode!=='mine'||p.author===u.id))).map(p=>postView_(db,u,p));
  if(mode==='hot')list.sort((a,b)=>b.hearts-a.hearts||b.created-a.created);
  return page_(list,page||0,limit||20);
}
function post_(db,u,id) {
  const p=byId_(db,'posts',id);
  if(!p||p.space!==u.space)fail_('글을 찾을 수 없어요.',404);
  return p;
}
function messageView_(db,u,row) {
  return {id:row.id,body:row.body,created:row.created,nick:person_(db,row.author).nickname,mine:row.author===u.id};
}
function room_(db,u,id) {
  const r=byId_(db,'rooms',id);
  if(!r||r.space!==u.space)fail_('채팅방을 찾을 수 없어요.',404);
  return r;
}
function membership_(db,u,id) { return db.all('members').find(m=>m.room===id&&m.person===u.id); }
function roomView_(db,u,r) {
  const m=membership_(db,u,r.id);
  return {id:r.id,title:r.title,about:r.about,created:r.created,mine:r.owner===u.id,
    members:db.all('members').filter(x=>x.room===r.id).length,joined:!!m,
    unread:m?db.all('messages').filter(x=>x.room===r.id&&x.author!==u.id&&x.created>m.seen).length:0};
}
function rooms_(db,u,mine) {
  return newest_(db.all('rooms').filter(r=>r.space===u.space&&(!mine||membership_(db,u,r.id))))
    .map(r=>roomView_(db,u,r)).sort((a,b)=>b.unread-a.unread).slice(0,100);
}
function item_(db,u,id) {
  const a=byId_(db,'items',id);
  if(!a||a.space!==u.space)fail_('상품을 찾을 수 없어요.',404);
  return a;
}
function itemView_(db,u,a) {
  const bids=db.all('bids').filter(b=>b.auction===a.id);
  return {id:a.id,title:a.title,body:a.body,photo:a.photo,created:a.created,ends:a.ends,start:a.start,seller:person_(db,a.seller).nickname,mine:a.seller===u.id,
    bids:bids.length,price:bids.reduce((n,b)=>Math.max(n,b.amount),a.start),participating:bids.some(b=>b.bidder===u.id)};
}
function items_(db,u,mode,page,limit) {
  let list=newest_(db.all('items').filter(a=>a.space===u.space &&
    (mode!=='mine'||a.seller===u.id) &&
    (mode!=='active'||a.ends>Date.now()) &&
    (mode!=='bidding'||db.all('bids').some(b=>b.auction===a.id&&b.bidder===u.id))))
    .map(a=>itemView_(db,u,a));
  if(mode==='popular')list.sort((a,b)=>Number(b.ends>Date.now())-Number(a.ends>Date.now())||b.bids-a.bids||b.created-a.created);
  return page_(list,page||0,limit||24);
}
function picks_(db,u,limit) {
  return newest_(db.all('picks')).filter(p=>{
    const a=byId_(db,'items',p.auction);return a&&a.space===u.space;
  }).slice(0,limit||100).map(p=>{
    const a=byId_(db,'items',p.auction);
    return {id:p.id,item:a.id,note:p.note,title:a.title,photo:a.photo,nick:person_(db,p.person).nickname};
  });
}
function pair_(db,u) {
  return db.all('pairs').find(p=>p.space===u.space&&!p.ended&&(p.patient===u.id||p.guardian===u.id));
}
function events_(db,p) {
  return db.all('events').filter(e=>e.pair===p.id).map(e=>({id:e.id,day:e.day,clock:e.clock,title:e.title}))
    .sort((a,b)=>(a.day+a.clock).localeCompare(b.day+b.clock));
}
function care_(db,u) {
  const pair=pair_(db,u),now=Date.now();
  if(!pair)return {pair:null,events:[],invite:db.all('invites').find(i=>i.person===u.id&&i.expires>now)||null,
    requests:db.all('requests').filter(r=>!r.closed&&r.expires>now&&(r.sender===u.id||r.recipient===u.id))
      .map(r=>({id:r.id,nick:person_(db,r.sender===u.id?r.recipient:r.sender).nickname,incoming:r.recipient===u.id}))};
  const peer=person_(db,pair.patient===u.id?pair.guardian:pair.patient);
  const share=sharing_(db,pair,u);
  return {share,pair:{id:pair.id,signal:share.allowed.signal?pair.signal:'',signalAt:share.allowed.signal?pair.signal_at:0,patient:pair.patient===u.id},
    partner:{nick:peer.nickname,role:peer.role},events:share.allowed.calendar?events_(db,pair):[],
    changes:share.allowed.calendar?newest_(db.all('updates').filter(r=>r.pair===pair.id)).slice(0,5).map(r=>({kind:r.kind,created:r.created})):[]};
}
function home_(db,u) {
  const today=Utilities.formatDate(new Date(),'Asia/Seoul','yyyy-MM-dd'),p=pair_(db,u);
  const pref=byId_(db,'notices',u.id);
  const alerts=p&&pref&&pref.enabled&&sharing_(db,p,u).allowed.calendar?
    newest_(db.all('updates').filter(r=>r.pair===p.id&&r.person!==u.id&&r.created>pref.seen)).slice(0,5).map(r=>({kind:r.kind,created:r.created})): [];
  const lots=db.all('items').filter(a=>a.space===u.space&&a.ends>Date.now() &&
    (a.seller===u.id||db.all('bids').some(b=>b.auction===a.id&&b.bidder===u.id))).sort((a,b)=>a.ends-b.ends);
  return {today:today,alerts,posts:postList_(db,u,'hot',0,4),products:items_(db,u,'popular',0,2),picks:picks_(db,u,2),
    room:rooms_(db,u,true)[0]||null,events:p&&sharing_(db,p,u).allowed.calendar?events_(db,p).filter(e=>e.day===today):[],lot:lots.length?{id:lots[0].id,title:lots[0].title,ends:lots[0].ends}:null};
}
function read_(db,u,name,id,q) {
  const page=Number(q.page)||0;
  if(!Number.isSafeInteger(page)||page<0||page>100000)fail_('페이지를 확인해 주세요.');
  if(name==='home')return home_(db,u);
  if(name==='profile')return {user:viewUser_(u),posts:postList_(db,u,'mine',0,30),items:items_(db,u,'mine',0,12)};
  if(name==='posts'){
    if(!id)return {posts:postList_(db,u,q.filter,page,20)};
    const p=post_(db,u,id);
    return {post:postView_(db,u,p),comments:db.all('comments').filter(c=>c.post===id).map(c=>messageView_(db,u,c))};
  }
  if(name==='rooms'){
    if(!id)return {rooms:rooms_(db,u,q.filter==='mine')};
    const r=room_(db,u,id),m=membership_(db,u,id);
    return {room:roomView_(db,u,r),messages:m?newest_(db.all('messages').filter(x=>x.room===id)).slice(0,150).reverse().map(x=>messageView_(db,u,x)):[]};
  }
  if(name==='items'){
    if(!id)return {items:items_(db,u,q.filter,page,24)};
    const a=item_(db,u,id),bids=db.all('bids').filter(b=>b.auction===id).sort((a,b)=>b.amount-a.amount);
    return {item:itemView_(db,u,a),bids:bids.slice(0,50).map(b=>({id:b.id,amount:b.amount,created:b.created,nick:person_(db,b.bidder).nickname,mine:b.bidder===u.id}))};
  }
  if(name==='picks')return {picks:picks_(db,u)};
  if(name==='care'){
    if(id!=='chat')return care_(db,u);
    const p=pair_(db,u); if(!p||!sharing_(db,p,u).allowed.chat)fail_('돌봄 대화 공유가 꺼져 있어요.',403);
    return {messages:newest_(db.all('careMessages').filter(m=>m.pair===p.id)).slice(0,150).reverse().map(m=>messageView_(db,u,m))};
  }
  if(name==='photo')return readPhoto_(db,u,id);
  fail_('페이지를 찾을 수 없어요.',404);
}
function recordChange_(db,u,type,target,value) {
  db.put('changes',{id:id_(),person:u.id,type:type,target:target,value:value,created:Date.now()});
}
function write_(db,u,name,id,verb,d) {
  const now=Date.now();
  if(name==='profile'&&!id){
    const nickname=text_(d.nick,16,'닉네임');
    if(nickname!==u.nickname)recordChange_(db,u,'닉네임',u.id,nickname);
    db.put('people',Object.assign({},u,{nickname:nickname}));return {ok:true};
  }
  if(name==='settings'&&!id){
    if(typeof d.large!=='boolean'||typeof d.contrast!=='boolean')fail_('화면 설정을 확인해 주세요.');
    if(d.large!==u.large)recordChange_(db,u,'큰 글씨',u.id,d.large);
    if(d.contrast!==u.contrast)recordChange_(db,u,'높은 대비',u.id,d.contrast);
    db.put('people',Object.assign({},u,{large:d.large,contrast:d.contrast}));
    return {large:d.large,contrast:d.contrast};
  }
  if(name==='posts'){
    if(!id){
      const p={id:id_(),space:u.space,author:u.id,title:text_(d.title,80,'제목'),body:text_(d.body,1200),photo:ownedPhoto_(db,u,d.photo),created:now};
      db.put('posts',p);return {id:p.id};
    }
    const post=post_(db,u,id);
    if(verb==='edit'||verb==='delete'){
      if(post.author!==u.id)fail_('내 게시글만 변경할 수 있어요.',403);
      if(verb==='delete')db.erase('posts',post);
      else db.put('posts',Object.assign({},post,{title:text_(d.title,80),body:text_(d.body,1200)}));
      return {ok:true};
    }
    if(verb==='editComment'||verb==='deleteComment'){
      const c=byId_(db,'comments',d.comment);
      if(!c||c.post!==id||c.author!==u.id)fail_('내 댓글만 변경할 수 있어요.',403);
      if(verb==='deleteComment')db.erase('comments',c);
      else db.put('comments',Object.assign({},c,{body:text_(d.body,600)}));
      return {ok:true};
    }
    if(verb==='like'){
      if(typeof d.liked!=='boolean')fail_('공감 상태를 확인해 주세요.');
      const key=id+':'+u.id;
      if(Boolean((byId_(db,'likes',key)||{}).person)!==d.liked)recordChange_(db,u,'공감',id,d.liked);
      db.put('likes',{id:key,post:id,person:d.liked?u.id:''});return {ok:true};
    }
    if(verb==='comment'){
      db.put('comments',{id:id_(),post:id,author:u.id,body:text_(d.body,600),created:now});return {ok:true};
    }
  }
  if(name==='rooms'){
    if(!id){
      const r={id:id_(),space:u.space,owner:u.id,title:text_(d.title,40,'채팅방 이름'),about:text_(d.about,120,'소개'),created:now};
      db.put('rooms',r);db.put('members',{id:r.id+':'+u.id,room:r.id,person:u.id,seen:now});return {id:r.id};
    }
    room_(db,u,id);
    const member=membership_(db,u,id);
    if(verb==='join'){
      if(!member)db.put('members',{id:id+':'+u.id,room:id,person:u.id,seen:now});return {ok:true};
    }
    if(!member)fail_('채팅방에 먼저 참여해 주세요.',403);
    if(verb==='leave'){db.erase('members',member);return {ok:true};}
    if(verb==='read'){
      const until=integer_(d.until,0,Number.MAX_SAFE_INTEGER,'확인 시각');
      db.put('members',Object.assign({},member,{seen:Math.max(member.seen,Math.min(until,now))}));return {ok:true};
    }
    if(verb==='message'){
      db.put('messages',{id:id_(),room:id,author:u.id,body:text_(d.body,800),created:now});return {ok:true};
    }
  }
  if(name==='items'){
    if(!id){
      const a={id:id_(),space:u.space,seller:u.id,title:text_(d.title,60,'상품명'),body:text_(d.body,600),
        photo:ownedPhoto_(db,u,d.photo),start:integer_(d.start,1,999999999,'시작가'),
        ends:integer_(d.ends,now+1000,now+90*86400000,'마감 시각'),created:now};
      db.put('items',a);return {id:a.id};
    }
    const a=item_(db,u,id);
    if(verb==='bid'){
      const amount=integer_(d.amount,1,1000000000,'입찰 금액');
      const view=itemView_(db,u,a);
      if(a.seller===u.id||a.ends<=now||amount<(view.bids?view.price+1:a.start))fail_('마감 시각과 현재가를 확인해 주세요.',409);
      db.put('bids',{id:id_(),auction:id,bidder:u.id,amount:amount,created:now});return {ok:true};
    }
    if(verb==='recommend'){
      if(a.seller===u.id)fail_('다른 회원의 상품을 추천할 수 있어요.',403);
      const note=text_(d.note,100,'추천 한마디');
      recordChange_(db,u,'상품 추천',id,note);
      db.put('picks',{id:id+':'+u.id,auction:id,person:u.id,note:note,created:now});return {ok:true};
    }
  }
  if(name==='care')return writeCare_(db,u,id,d);
  if(name==='photo'&&!id)return uploadPhoto_(db,u,d);
  fail_('지원하지 않는 요청이에요.',404);
}
function writeCare_(db,u,action,d) {
  if(ROLES_.indexOf(u.role)>1)fail_('환자와 보호자 계정으로 이용할 수 있어요.',403);
  const now=Date.now(),p=pair_(db,u);
  if(action==='dismiss'){
    const r=byId_(db,'requests',text_(d.id,100));
    if(!r||(r.sender!==u.id&&r.recipient!==u.id))fail_('요청을 확인해 주세요.',403);
    db.put('requests',Object.assign({},r,{closed:true}));return {ok:true};
  }
  if(action==='invite'||action==='request'||action==='accept'){
    if(p)fail_('이미 돌봄 상대와 연결되어 있어요.',409);
    if(action==='invite'){
      let code;
      do{code=random_().slice(0,10).toUpperCase();}while(db.all('invites').some(i=>i.token===code&&i.expires>now));
      db.put('invites',{id:u.id,person:u.id,token:code,expires:now+86400000});return {ok:true};
    }
    if(action==='request'){
      const code=text_(d.code,12,'초대 코드').toUpperCase();
      const invite=db.all('invites').find(i=>i.token===code&&i.expires>now);
      const other=invite?person_(db,invite.person):null;
      if(!other||other.id===u.id||other.space!==u.space||other.role===u.role||other.role==='일반사용자'||pair_(db,other))
        fail_('상대방과 초대 코드를 확인해 주세요.');
      const prior=db.all('requests').find(r=>!r.closed&&r.expires>now&&((r.sender===u.id&&r.recipient===other.id)||(r.sender===other.id&&r.recipient===u.id)));
      if(prior)fail_('이미 대기 중인 요청이 있어요.',409);
      const choice=requestedScope_(d.share),request=id_(),pending='request:'+request;
      db.put('requests',{id:request,sender:u.id,recipient:other.id,invite:code,expires:now+86400000,closed:false});
      db.put('scopes',Object.assign({id:pending+':'+u.id,pair:pending,owner:u.id},choice));return {ok:true};
    }
    const r=byId_(db,'requests',text_(d.id,100));
    if(!r||r.recipient!==u.id||r.closed||r.expires<=now)fail_('연결 요청을 확인해 주세요.',403);
    const other=person_(db,r.sender);
    if(!other.id||other.space!==u.space||other.role===u.role||other.role==='일반사용자'||pair_(db,other))fail_('상대방의 연결 상태가 바뀌었어요.',409);
    const pair={id:id_(),space:u.space,patient:u.role==='환자'?u.id:other.id,guardian:u.role==='보호자'?u.id:other.id,created:now,signal:'',signal_at:0,ended:0};
    db.put('pairs',pair);
    const senderChoice=byId_(db,'scopes','request:'+r.id+':'+other.id);
    db.put('scopes',Object.assign({id:pair.id+':'+other.id,pair:pair.id,owner:other.id},requestedScope_(senderChoice)));
    db.put('scopes',Object.assign({id:pair.id+':'+u.id,pair:pair.id,owner:u.id},requestedScope_(d.share)));
    if(senderChoice)db.erase('scopes',senderChoice);
    [u.id,other.id].forEach(uid=>{
      const inv=byId_(db,'invites',uid);if(inv)db.put('invites',Object.assign({},inv,{expires:now-1}));
    });
    db.all('requests').filter(q=>!q.closed&&[u.id,other.id].some(uid=>q.sender===uid||q.recipient===uid))
      .forEach(q=>db.put('requests',Object.assign({},q,{closed:true})));
    return {ok:true};
  }
  if(!p||d.pair!==p.id)fail_('현재 돌봄 연결을 확인해 주세요.',403);
  if(action==='scope'){
    const fields=['signal','chat','calendar'];
    const values=sharing_(db,p,u).own;
    if(d.field!==undefined){
      if(!fields.includes(d.field)||typeof d.enabled!=='boolean')fail_('공유 범위를 확인해 주세요.');
      values[d.field]=d.enabled;
    }else{
      if(fields.some(k=>typeof d[k]!=='boolean'))fail_('공유 범위를 선택해 주세요.');
      fields.forEach(k=>values[k]=d[k]);
    }
    db.put('scopes',Object.assign({id:p.id+':'+u.id,pair:p.id,owner:u.id},values));return {ok:true};
  }
  const allowed=sharing_(db,p,u).allowed;
  if((action==='signal'&&!allowed.signal)||(action==='message'&&!allowed.chat)||(['event','cancel'].includes(action)&&!allowed.calendar))fail_('공유 설정을 확인해 주세요.',403);
  if(action==='signal'){
    if(p.patient!==u.id||(d.signal!==''&&SIGNALS_.indexOf(d.signal)<0))fail_('환자 본인만 상태를 보낼 수 있어요.',403);
    db.put('signals',{id:id_(),pair:p.id,person:u.id,signal:d.signal,created:now});
    db.put('pairs',Object.assign({},p,{signal:d.signal,signal_at:now}));return {ok:true};
  }
  if(action==='message'){
    db.put('careMessages',{id:id_(),pair:p.id,author:u.id,body:text_(d.body,800),created:now});return {ok:true};
  }
  if(action==='event'||action==='cancel'){
    const prior=d.id?byId_(db,'events',d.id):null;
    if((d.id||action==='cancel')&&(!prior||prior.pair!==p.id))fail_('현재 연결의 일정을 찾을 수 없어요.',404);
    if(prior && d.before!==JSON.stringify([prior.day,prior.clock,prior.title]))fail_('상대가 일정을 변경했어요. 화면에서 다시 확인해 주세요.',409);
    if(action==='cancel'){
      db.erase('events',prior);
      db.put('updates',{id:id_(),pair:p.id,person:u.id,kind:prior.day+' '+prior.clock+' '+prior.title+' 취소',created:now});return {ok:true};
    }
    const day=String(d.day),clock=String(d.clock),ms=Date.parse(day+'T00:00:00Z');
    if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(ms)||new Date(ms).toISOString().slice(0,10)!==day||!/^([01]\d|2[0-3]):[0-5]\d$/.test(clock))
      fail_('날짜와 시간을 확인해 주세요.');
    const title=text_(d.title,60,'일정 이름');
    db.put('events',{id:prior?prior.id:id_(),pair:p.id,author:u.id,day,clock,title});
    const summary=prior?prior.day+' '+prior.clock+' '+prior.title+' → '+day+' '+clock+' '+title:day+' '+clock+' '+title+' 추가';
    db.put('updates',{id:id_(),pair:p.id,person:u.id,kind:summary,created:now});return {ok:true};
  }
  if(action==='unlink'){
    db.put('pairs',Object.assign({},p,{ended:now}));return {ok:true};
  }
  fail_('지원하지 않는 요청이에요.',404);
}
function uploadPhoto_(db,u,d) {
  if(typeof d.b64!=='string'||d.b64.length>1024000||!/^[A-Za-z0-9+/]+=*$/.test(d.b64))fail_('사진을 확인해 주세요.');
  const bytes=Utilities.base64Decode(d.b64),head=bytes.slice(0,12).map(b=>(b+256)%256);
  if(bytes.length>768000||head.slice(0,4).join(',')!=='82,73,70,70'||head.slice(8,12).join(',')!=='87,69,66,80')
    fail_('768KB 이하 WebP 사진을 선택해 주세요.');
  const id=id_(),filename=text_(d.filename,255,'파일 이름');
  const meta=db.put('media',{id:id,person:u.id,space:u.space,created:Date.now(),filename:filename,bytes:bytes.length});
  const sheet=db.book.getSheetByName('_사진내용');
  if(meta._row>sheet.getMaxRows())sheet.insertRowsAfter(sheet.getMaxRows(),meta._row-sheet.getMaxRows());
  const cells=[id].concat(d.b64.match(/.{1,45000}/g).map(chunk=>'~'+chunk));
  while(cells.length<24)cells.push('');
  // Stage bytes first. The row only becomes visible through the committed metadata.
  sheet.getRange(meta._row,1,1,24).setValues([cells]);
  SpreadsheetApp.flush();
  return {id:id};
}
function readPhoto_(db,u,id) {
  const m=byId_(db,'media',id);
  const src='/api/photo/'+id;
  if(!m||m.space!==u.space||!(m.person===u.id||db.all('posts').some(p=>p.space===u.space&&p.photo===src)||db.all('items').some(a=>a.space===u.space&&a.photo===src)))
    fail_('사진을 찾을 수 없어요.',404);
  const row=db.book.getSheetByName('_사진내용').getRange(m._row,1,1,24).getValues()[0];
  const b64=row.slice(1).filter(Boolean).map(s=>String(s).slice(1)).join('');
  if(row[0]!==id||b64.length!==4*Math.ceil(m.bytes/3))fail_('저장된 사진 데이터를 확인해 주세요.',500);
  return 'data:image/webp;base64,'+b64;
}
function route_(db,path,body,token) {
  const sections=path.split('?'),parts=sections[0].split('/'),q={};
  if(sections[1])sections[1].split('&').forEach(p=>{const a=p.split('=');q[a[0]]=a[1];});
  const name=parts[0],id=parts[1],verb=parts[2],write=body!==null;
  if(path==='auth/options'&&!write)return {data:{sms:smsMode_()}};
  if(path==='auth/sms'&&write)return {data:sendPhoneCode_(body.phone)};
  if(path==='auth/recover'&&write)return recoverAccount_(db,body);
  if(name==='auth'&&write){
    if(id==='signup'||id==='login')return account_(db,id,body,token);
    if(id==='logout'){
      const session=db.all('sessions').find(s=>s.id===hash_(token));
      if(session)db.put('sessions',Object.assign({},session,{expires:Date.now()-1}));
      return {data:{user:null},token:''};
    }
  }
  const u=current_(db,token);
  if(name==='me'&&!write)return {data:{user:u?viewUser_(u):null}};
  if(!u)fail_('로그인해 주세요.',401);
  if(write&&body._actor&&body._actor!==u.id)fail_('계정이 바뀌었어요. 화면을 새로고침해 주세요.',409);
  if(name==='account')return {data:accountTools_(db,u,id,body)};
  if(name==='safety')return {data:safetyTools_(db,u,id,body)};
  const scoped=visibleStore_(db,u);
  if(!write)return {data:read_(scoped,u,name,id,q)};
  return {data:once_(db,u,path,body,()=>write_(scoped,u,name,id,verb,body))};
}

