// Bundle the editable React screens and Apps Script sources into a single deployable file.
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const read = relative => fs.readFileSync(path.join(root,relative),'utf8');
function binary() {
  if (process.env.ESBUILD_BINARY_PATH) return process.env.ESBUILD_BINARY_PATH;
  const metadata = require.resolve('@esbuild/'+process.platform+'-'+process.arch+'/package.json');
  return path.join(path.dirname(metadata), process.platform==='win32'?'esbuild.exe':'bin/esbuild');
}
function compile(args,input) {
  return execFileSync(binary(),[...args,'--charset=utf8','--target=es2017','--line-limit=1000','--log-level=error'],{
    cwd:root, input, encoding:'utf8', maxBuffer:4*1024*1024
  });
}
const screen = compile(['src/ui/entry.jsx','--bundle','--jsx=automatic','--format=iife',
  '--define:process.env.NODE_ENV="production"','--minify','--legal-comments=inline']);
const images = {};
for (const name of fs.readdirSync(path.join(root,'src/assets')).sort()) {
  images['/images/'+name] = 'data:image/webp;base64,'+fs.readFileSync(path.join(root,'src/assets',name)).toString('base64');
}
const notices = ['react','react-dom','scheduler','lucide-react'].map(name => {
  const directory = path.dirname(require.resolve(name+'/package.json'));
  return name+'\n'+fs.readFileSync(path.join(directory,'LICENSE'),'utf8');
}).join('\n\n');
const html = '<!doctype html>\n<html lang="ko"><head><meta charset="utf-8"><title>긴하루</title><style>\n'+
  read('src/ui/globals.css')+'\n</style></head><body><div id="root"></div><script>window.GINHARU_IMAGES='+
  JSON.stringify(images)+';</script><script>'+screen.replace(/<\/script/gi,'<\\/script')+
  '</script><!--\n'+notices.replace(/--/g,'- -')+'\n--></body></html>';
const server = compile(['--loader=js'],['storage','features','controls'].map(name=>read('src/server/'+name+'.gs')).join('\n'));
const chunks = html.match(/[\s\S]{1,800}/g).map(s=>'    '+JSON.stringify(s).replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029'));
const code = server+'\nfunction appHtml_() {\n  return [\n'+chunks.join(',\n')+"\n  ].join('');\n}\n// 긴하루 설치 코드 끝\n";
const context = vm.createContext({});
vm.runInContext(code,context);
assert.equal(context.appHtml_(),html);
assert.equal(typeof context.doGet,'function');
fs.writeFileSync(path.join(root,'app/Code.gs'),code);
const copyPage=read('scripts/install-template.html').replace('<!--DEPLOY_CODE-->',()=>
  code.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'));
fs.writeFileSync(path.join(root,'app/설치하기.html'),copyPage);
console.log('Built app/Code.gs ('+Buffer.byteLength(code)+' bytes).');
