// Check rendered React markup and theme tokens. Device and assistive-technology trials are separate.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const {createRequire}=require('node:module');
const root=path.resolve(__dirname,'..');
const appRequire=createRequire(path.join(root,'package.json'));
function compile(){
  let binary=process.env.ESBUILD_BINARY_PATH;
  if(!binary){
    const metadata=appRequire.resolve('@esbuild/'+process.platform+'-'+process.arch+'/package.json');
    binary=path.join(path.dirname(metadata),process.platform==='win32'?'esbuild.exe':'bin/esbuild');
  }
  const input=[
    'export {Auth} from "./src/ui/Account.jsx";',
    'export {Social} from "./src/ui/SocialChat.jsx";',
    'export {AppContext,Modal,Composer,MessageList,Pending,Tabs} from "./src/ui/shared.jsx";'
  ].join('\n');
  const code=execFileSync(binary,['--bundle','--platform=node','--format=cjs','--jsx=automatic','--packages=external','--log-level=error'],{cwd:root,input,encoding:'utf8'});
  const module={exports:{}};
  new Function('module','exports','require',code)(module,module.exports,appRequire);
  return module.exports;
}
const components=compile();
const React=appRequire('react');
const {renderToStaticMarkup}=appRequire('react-dom/server');
globalThis.window={GINHARU_IMAGES:{}};
const h=React.createElement;
function markup(component,props){
  const context={user:{id:'synthetic',nick:'합성회원'},notify(){}};
  return renderToStaticMarkup(h(components.AppContext.Provider,{value:context},h(component,props)));
}
function checkControls(html,names){
  const labels=[...html.matchAll(/<label\b[^>]*>([\s\S]*?)<\/label>/g)].map(m=>m[1]);
  for(const name of names){
    assert.ok(labels.some(l=>l.includes('name="'+name+'"')&&/[가-힣]/.test(l)),name+' label');
  }
}
checkControls(markup(components.Auth,{signup:true}),['nick','age','role','phone','password']);
checkControls(markup(components.Social,{part:'new'}),['title','body','photo']);
assert.match(markup(components.Modal,{title:'일정 취소'}),/<dialog[^>]*aria-label="일정 취소"/);
assert.match(markup(components.Modal,{title:'일정 취소'}),/<button[^>]*aria-label="닫기"/);
assert.match(markup(components.Composer,{label:'댓글',draftKey:'test'}),/<input[^>]*aria-label="댓글"/);
assert.match(markup(components.MessageList,{messages:[{id:'1',created:0,nick:'회원',body:'첫 메시지'}]}),/role="log" aria-label="대화 내용"/);
assert.match(markup(components.Pending,{q:{error:'실패',refresh(){}}}),/role="alert"/);
assert.match(markup(components.Pending,{q:{}}),/role="status"/);
assert.match(markup(components.Tabs,{items:[['recent','최신']],value:'recent'}),/aria-pressed="true"/);
const css=fs.readFileSync(path.join(root,'src/ui/globals.css'),'utf8');
const theme=selector=>Object.fromEntries([...css.slice(css.indexOf(selector)).split('}')[0].matchAll(/--([\w-]+):\s*(#[a-f\d]{6}|white);/gi)].map(m=>[m[1],m[2]==='white'?'#ffffff':m[2]]));
const normal=theme(':root {'),high={...normal,...theme(':root[data-contrast="high"]')};
function lum(hex){
  const v=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4);
  return v[0]*.2126+v[1]*.7152+v[2]*.0722;
}
let minimum=Infinity;
for(const t of [normal,high])for(const fg of ['text','muted','ice','blue','green','amber','pink'])for(const bg of ['bg','panel']){
  const ratio=(lum(t[fg])+.05)/(lum(t[bg])+.05);
  assert.ok(ratio>=4.5,fg+' over '+bg);minimum=Math.min(minimum,ratio);
}
console.log(JSON.stringify({environment:'Server-rendered components and CSS theme tokens',labels:'signup, new post and comment',dialog:'named, close control named',status:'error, loading, message list, selected tab',themePairs:28,minimumContrast:Number(minimum.toFixed(2)),manualFollowup:'TalkBack/VoiceOver, keyboard-only tab order, 200% zoom and real participant tasks'},null,2));
