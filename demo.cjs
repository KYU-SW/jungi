// Test the bundled preview and the HTTP entry point an evaluator can open.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {spawn} = require('node:child_process');
const {once} = require('node:events');

const root = path.resolve(__dirname, '..');
function scriptFrom(html, marker) {
  const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(match => match[1].includes(marker));
  assert.ok(script, marker);
  return script[1];
}

async function check() {
  const preview = fs.readFileSync(path.join(root, 'demo/preview.html'), 'utf8');
  const sandbox = {window:{}, queueMicrotask};
  vm.runInNewContext(scriptFrom(preview,'function offline(records)'), sandbox);
  const offline = (route, body=null) => new Promise(resolve =>
    sandbox.window.google.script.run.withSuccessHandler(resolve).ginharuRequest(route,body));
  assert.equal((await offline('me')).data.user.nick,'창가');
  assert.equal((await offline('home')).data.posts.length,1);
  assert.equal((await offline('care')).data.events[0].title,'오후 면회');
  assert.equal((await offline('posts',{})).status,400);

  const server = spawn(process.execPath,[path.join(root,'demo/server.cjs')],{
    env:{...process.env,PORT:'0'}, windowsHide:true,
    stdio:['ignore','pipe','inherit']
  });
  try {
    const [ready] = await Promise.race([
      once(server.stdout,'data'),
      once(server,'exit').then(([code])=>{throw Error('Local server exited: '+code);})
    ]);
    const origin = ready.toString().match(/http:\/\/127\.0\.0\.1:\d+/)[0];
    const page = await fetch(origin);
    assert.equal(page.status,200);
    const html = await page.text();
    assert.ok(scriptFrom(html,'function connectBrowser()'));
    const rpc = async (route,body,token='') => {
      const res = await fetch(origin+'/rpc',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify([route,body,token])});
      assert.equal(res.status,200);
      return res.json();
    };
    const signup = await rpc('auth/signup',{nick:'체험',age:24,role:'환자',phone:'01000000004',password:'a'.repeat(64)});
    assert.ok(signup.token);
    assert.equal((await rpc('home',null,signup.token)).data.posts.length,0);
    const post = await rpc('posts',{title:'첫 글',body:'로컬 시연입니다.'},signup.token);
    assert.ok(post.data.id);
    assert.equal((await rpc('home',null,signup.token)).data.posts[0].title,'첫 글');
    console.log('Passed offline preview records and local web server signup, empty home, post and refresh.');
  } finally { server.kill(); }
}
check().catch(error=>{ console.error(error); process.exitCode=1; });
