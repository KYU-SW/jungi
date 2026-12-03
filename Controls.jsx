import {useState} from 'react';
import {Form,Modal,Pending,Section,request,useApp,useData,go} from './shared';

export function ContentMenu({kind,row,post,refresh}) {
  const [mode,set]=useState('');
  const {notify}=useApp();
  const personal=row.mine && (kind==='posts'||kind==='comments');
  if(row.mine&&!personal)return null;
  const actions=personal?[['edit','수정'],['delete','삭제']]:[['hide','내 화면에서 숨기기'],['block','작성자 차단'],['report','신고']];
  async function save(values){
    if(personal){
      const verb=mode+(kind==='comments'?'Comment':'');
      await request('posts/'+(post||row.id)+'/'+verb,{...values,comment:row.id});
    }else await request('safety/'+mode,{kind,id:row.id,...values});
    notify(mode==='report'?'신고를 접수했어요.':'반영했어요.');
    set('');
    if(kind==='posts'&&['hide','block','delete'].includes(mode))go('social',true);
    else refresh();
  }
  return <>
    <button type="button" className="soft" aria-label={(row.nick||row.title||'콘텐츠')+' 관리 메뉴'} onClick={()=>set('menu')}>⋯</button>
    {mode&&<Modal title={mode==='menu'?'관리 메뉴':actions.find(([key])=>key===mode)?.[1]} onClose={()=>set('')}>
      {mode==='menu'?actions.map(([key,label])=><button key={key} className="list-row" onClick={()=>set(key)}>{label}</button>):
      <Form label={actions.find(([key])=>key===mode)?.[1]} onSave={save}>
        {mode==='edit'&&<>{kind==='posts'&&<label>제목<input name="title" defaultValue={row.title} maxLength={80} required/></label>}
          <label>내용<textarea name="body" defaultValue={row.body} maxLength={kind==='posts'?1200:600} required/></label></>}
        {mode==='report'&&<label>신고 이유<textarea name="reason" maxLength={300} required/></label>}
        {mode==='delete'&&<p>삭제 후에는 복구할 수 없어요.</p>}
        {mode==='block'&&<p>서로의 소셜 글·댓글과 공개 채팅 메시지·개설한 방이 숨겨져요. 돌봄 연결은 돌봄 메뉴에서 별도로 관리해요.</p>}
      </Form>}
    </Modal>}
  </>;
}

function Credentials({fresh=false}){
  return <><label>전화번호<input name="phone" type="tel" autoComplete="tel" required/></label>
    <label>{fresh?'새 비밀번호':'현재 비밀번호'}<input name="password" type="password" minLength={fresh?8:1} maxLength={128} autoComplete={fresh?'new-password':'current-password'} required/></label></>;
}
export function SmsCode({field='phone'}){
  const [message,setMessage]=useState(''),[sending,setSending]=useState(false);
  return <><button type="button" className="soft" disabled={sending} onClick={async e=>{
    const phone=e.currentTarget.form.elements[field].value;
    setSending(true);
    try{await request('auth/sms',{phone});setMessage('인증번호를 발송했어요.');}
    catch(error){setMessage(error.message);}finally{setSending(false);}
  }}>인증번호 받기</button><small role="status">{message}</small>
  <label>문자 인증번호<input name="code" autoComplete="one-time-code" inputMode="numeric" required/></label></>;
}
export function Recovery(){
  const [open,set]=useState(false),[done,finish]=useState(false);
  return <><button type="button" className="textlink" onClick={()=>{set(true);finish(false);}}>비밀번호 찾기</button>
    {open&&<Modal title="계정 복구" onClose={()=>set(false)}>{done?<p role="status">새 비밀번호로 로그인하세요. 사용한 복구키는 만료됐어요.</p>:
      <Form label="비밀번호 재설정" onSave={async d=>{await request('auth/recover',d);finish(true);}}>
        <Credentials fresh/><label>설정에서 발급받은 복구키<input name="key" required autoComplete="off"/></label>
      </Form>}</Modal>}</>;
}
export function AccountControls(){
  const [mode,set]=useState(''),[key,showKey]=useState('');
  const q=useData('safety/settings'),recovery=useData('account/status');
  const {notify,setUser}=useApp();
  const [queue,setQueue]=useState([]);
  async function action(task){
    try{await task();q.refresh();}catch(e){notify(e.message);}
  }
  async function openQueue(){setQueue(await request('safety/queue'));set('queue');}
  return <Section title="개인정보와 안전">
    {q.error&&<Pending q={q}/>}
    {recovery.error&&<Pending q={recovery}/>}
    <div className="list">
      <button className="list-row" onClick={()=>{set('key');showKey('');}}>{recovery.data?.hasKey?'복구키 재발급':'계정 복구키 발급'}</button>
      <button className="list-row" onClick={()=>set('lists')}>차단·숨김 관리</button>
      {recovery.data?.sms&&<button className="list-row" onClick={()=>set('phone')}>휴대전화 번호 확인·변경</button>}
      {q.data&&<label className="list-row">앱 안에서 일정 변경 알림 받기<input type="checkbox" checked={q.data.enabled} onChange={e=>action(()=>request('safety/notices',{enabled:e.target.checked}))}/></label>}
      {q.data?.admin&&<><p>회원 {q.data.summary.members}명 · 채팅방 {q.data.summary.rooms}개 · 미처리 신고 {q.data.summary.pending}건</p>
        <button className="list-row" onClick={()=>action(openQueue)}>신고 처리함</button></>}
      <button className="list-row" onClick={()=>set('close')}>회원 탈퇴</button>
    </div>
    {mode==='lists'&&<Modal title="차단·숨김 관리" onClose={()=>set('')}>
      {!q.data?.blocks.length&&!q.data?.hidden.length&&<p>등록된 항목이 없어요.</p>}
      {q.data?.blocks.map(b=><button className="list-row" key={b.id} onClick={()=>action(()=>request('safety/unblock',{id:b.id}))}>{b.nick} 차단 해제</button>)}
      {q.data?.hidden.map((id,i)=><button className="list-row" key={id} onClick={()=>action(()=>request('safety/unhide',{id}))}>숨긴 항목 {i+1} 다시 표시</button>)}
    </Modal>}
    {mode==='queue'&&<Modal title="신고 처리함" onClose={()=>set('')}>
      {!queue.length&&<p>접수된 신고가 없어요.</p>}
      {queue.map(r=><article key={r.id}><b>{r.state}</b><p>{r.text}</p><p>신고 이유 · {r.reason}</p>
        {['숨김 처리','검토 완료'].map(state=><button className="soft" key={state} onClick={()=>action(async()=>{await request('safety/resolve',{id:r.id,state});await openQueue();})}>{state}</button>)}</article>)}
    </Modal>}
    {mode==='phone'&&<Modal title="휴대전화 번호 확인·변경" onClose={()=>set('')}>
      <Form label="확인하고 다시 로그인" onSave={async d=>{await request('account/phone',d);setUser(null);go('login',true);}}>
        <Credentials/><label>인증할 번호<input type="tel" name="newPhone" required/></label><SmsCode field="newPhone"/>
        <p>인증 후 모든 기기에서 다시 로그인하고 복구키를 새로 발급하세요.</p>
      </Form></Modal>}
    {(mode==='key'||mode==='close')&&<Modal title={mode==='key'?'계정 복구키':'회원 탈퇴'} onClose={()=>{set('');showKey('');}}>
      {key&&mode==='key'?<label>한 번만 표시돼요. 안전한 곳에 보관하세요.<textarea readOnly value={key}/></label>:
      <Form label={mode==='key'?'새 복구키 발급':'회원 탈퇴 확정'} onSave={async d=>{
        const result=await request('account/'+mode,d);
        if(mode==='key'){showKey(result.key);recovery.refresh();}
        else{setUser(null);go('login',true);}
      }}>
        <p>{mode==='key'?'재발급하면 이전 복구키는 만료돼요.':'로그인이 종료되고 회원 정보에서 번호·나이·닉네임이 제거돼요. 공개 글·댓글·거래 기록은 탈퇴 회원으로 남아요. 삭제할 글과 댓글은 먼저 삭제하세요. 돌봄 연결은 해제돼요.'}</p>
        <Credentials/>
      </Form>}
    </Modal>}
  </Section>;
}
