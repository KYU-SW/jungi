// Pass a previous single-file release as an argument. Uses an in-memory sheet.
const {readFileSync}=require('node:fs');
const {createHash}=require('node:crypto');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const {ctx,book,p}=require('./mock.cjs');
const input=process.argv[2];
if(!input)throw Error('Usage: node tests/migration.cjs <previous-Code.gs>');
const previous=readFileSync(input,'utf8');
const services=Object.fromEntries(['Date','console','Utilities','SpreadsheetApp','PropertiesService','LockService','HtmlService'].map(k=>[k,ctx[k]]));
const old=vm.createContext(services);
vm.runInContext(previous,old);
old.setup();
const auth={phone:'01090000001',nick:'이전 회원',age:21,role:'환자',password:'a'.repeat(64)};
const guardian=old.ginharuRequest('auth/signup',{...auth,phone:'01090000002',nick:'기존 보호자',role:'보호자'},'').token;
const member=old.ginharuRequest('auth/signup',auth,'');
assert.ok(member.token);
function rpc(runtime,path,data,token=member.token){
  const result=runtime.ginharuRequest(path,data,token);assert.ok(!result.error,path+' '+result.error);return result.data;
}
const post=rpc(old,'posts',{title:'이전 글',body:'계속 열 수 있는 글'});
rpc(old,'care/invite',{});
rpc(old,'care/request',{code:rpc(old,'care',null).invite.token},guardian);
rpc(old,'care/accept',{id:rpc(old,'care',null).requests[0].id});
const pair=rpc(old,'care',null).pair.id;
rpc(old,'care/event',{pair,title:'기존 면회',day:'2026-12-02',clock:'11:00'});
const before=book.getSheets().length,secret=p.get('GH_CLEAN_SECRET');
ctx.setup();ctx.setup();
assert.equal(p.get('GH_CLEAN_SECRET'),secret);
assert.equal(rpc(ctx,'posts/'+post.id,null).post.title,'이전 글');
assert.equal(rpc(ctx,'me',null).user.id,member.data.user.id);
assert.equal(rpc(ctx,'care',null,guardian).events[0].title,'기존 면회');
assert.ok(ctx.ginharuRequest('auth/login',auth,'').token);
console.log(JSON.stringify({previousSha256:createHash('sha256').update(previous).digest('hex'),tabsAdded:book.getSheets().length-before,
  preserved:['credentials','session','member id','post','care pair','schedule','script secret'],setupRuns:2},null,2));
