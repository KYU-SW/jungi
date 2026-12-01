// 로컬 시연 전용. 배포본 화면과 서버 함수를 사용하고 시트 API만 메모리로 대체한다.
const http = require('node:http');
const {ctx} = require('../tests/mock.cjs');
const address = '127.0.0.1';
const port = Number(process.env.PORT || 4173);
let origin;
ctx.setup();

function connectBrowser() {
  function runner(success, failure) {
    return {
      withSuccessHandler(fn) { return runner(fn, failure); },
      withFailureHandler(fn) { return runner(success, fn); },
      async ginharuRequest(...args) {
        try {
          const response = await fetch('/rpc', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(args)});
          if (!response.ok) throw new Error('시연 서버 연결 실패');
          success(await response.json());
        } catch (error) { failure(error); }
      }
    };
  }
  window.google = {script:{run:runner()}};
}

const page = ctx.doGet().getContent().replace('<head>', '<head><meta name="viewport" content="width=device-width,initial-scale=1"><script>(' + connectBrowser.toString() + ')();</script>');
const server = http.createServer(async (req, res) => {
  res.setHeader('Cache-Control','no-store');
  if ('http://' + req.headers.host !== origin) { res.writeHead(403).end(); return; }
  if (req.method === 'GET' && req.url === '/') {
    res.writeHead(200, {'Content-Type':'text/html; charset=utf-8'}).end(page);
    return;
  }
  if (req.method !== 'POST' || req.url !== '/rpc') { res.writeHead(404).end(); return; }
  if (req.headers.origin !== origin || req.headers['content-type'] !== 'application/json') { res.writeHead(403).end(); return; }
  try {
    let length = 0;
    const chunks = [];
    for await (const chunk of req) {
      length += chunk.length;
      if (length > 1200000) { res.writeHead(413).end(); return; }
      chunks.push(chunk);
    }
    const args = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    const result = ctx.ginharuRequest(...args);
    res.writeHead(200, {'Content-Type':'application/json; charset=utf-8'}).end(JSON.stringify(result));
  } catch { res.writeHead(400).end(); }
});
server.on('error',error=>{console.error(error.message);process.exitCode=1;});
server.listen(port,address,()=>{
  origin = 'http://' + address + ':' + server.address().port;
  console.log('긴하루 로컬 시연 '+origin+'  |  종료 Ctrl+C · 종료하면 시연 데이터가 사라집니다.');
});
