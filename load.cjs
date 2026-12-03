// Local HTTP only. Each run uses an isolated, empty in-memory spreadsheet.
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {randomUUID}=require('node:crypto');
const path=require('node:path');

async function trial(users){
  const server=spawn(process.execPath,[path.join(__dirname,'../demo/server.cjs')],{
    env:{...process.env,PORT:'0'},windowsHide:true,stdio:['ignore','pipe','inherit']
  });
  try{
    const [line]=await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Server did not start');})]);
    const origin=line.toString().match(/http:\/\/127\.0\.0\.1:\d+/)[0];
    const samples={home:[],chat:[],bid:[]};
    async function call(route,data,token='',metric){
      const start=performance.now();
      const res=await fetch(origin+'/rpc',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify([route,data,token])});
      assert.equal(res.status,200);
      const json=await res.json();
      if(metric)samples[metric].push(performance.now()-start);
      return json;
    }
    async function success(route,data,token,metric){
      const r=await call(route,data,token,metric);
      assert.ok(!r.error,route+' '+r.error);return r;
    }
    async function signup(i){
      return (await success('auth/signup',{phone:'010'+String(i).padStart(8,'0'),nick:'회원'+i,age:22,role:'일반사용자',password:'a'.repeat(64)})).token;
    }
    const seller=await signup(0);
    const room=(await success('rooms',{title:'시험방',about:'빈 시트 시험'},seller)).data.id;
    const item=(await success('items',{title:'시험 상품',body:'모의',start:1000,ends:Date.now()+3600000},seller)).data.id;
    const accounts=await Promise.all(Array.from({length:users},(_,i)=>signup(i+1)));
    await Promise.all(accounts.map(t=>success('rooms/'+room+'/join',{},t)));
    await Promise.all(accounts.map(t=>success('home',null,t,'home')));
    const messages=accounts.map((_,i)=>({requestId:randomUUID(),body:'전송 '+i}));
    const send=(token,i)=>success('rooms/'+room+'/message',messages[i],token,'chat');
    await Promise.all(accounts.map(send));
    await Promise.all(accounts.map(send));
    const bids=await Promise.all(accounts.map(token=>call('items/'+item+'/bid',{requestId:randomUUID(),amount:1500},token,'bid')));
    const accepted=bids.filter(b=>!b.error).length,conflicts=bids.filter(b=>b.status===409).length;
    assert.equal(accepted,1);assert.equal(conflicts,users-1);
    const saved=(await success('rooms/'+room,null,seller)).data.messages;
    assert.equal(saved.length,users);assert.equal(new Set(saved.map(m=>m.body)).size,users);
    assert.equal((await success('items/'+item,null,seller)).data.item.bids,1);
    const latency=Object.fromEntries(Object.entries(samples).map(([k,v])=>{
      const sorted=v.sort((a,b)=>a-b);
      return [k,{requests:v.length,p95_ms:Math.round(sorted[Math.ceil(v.length*0.95)-1])}];
    }));
    return {clients:users,requests:Object.values(samples).reduce((n,v)=>n+v.length,0),latency,unexpectedErrors:0,
      messagesStored:saved.length,duplicateMessages:0,acceptedEqualBids:accepted,expectedBidConflicts:conflicts};
  }finally{server.kill();}
}
(async()=>{
  const rows=[];
  for(const count of [5,20,50])rows.push(await trial(count));
  console.log(JSON.stringify({environment:'Loopback HTTP, single Node process, simulated Sheets and lock; one burst per operation, no Google quota measurement',rows},null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});
