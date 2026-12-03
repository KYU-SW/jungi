// Capture read responses from the synthetic scenario. Never read the operational spreadsheet.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

module.exports = function makePreview({ctx,patient,post,room,item}) {
  const routes = ['me','home','profile','care','care/chat','picks','auth/options','account/status','safety/settings','posts/'+post,'rooms/'+room,'items/'+item];
  for (const filter of ['hot','recent','mine']) routes.push('posts?filter='+filter+'&page=0');
  for (const filter of ['all','mine']) routes.push('rooms?filter='+filter);
  for (const filter of ['all','popular','mine','bidding']) routes.push('items?filter='+filter+'&page=0');
  const records = Object.fromEntries(routes.map(route => {
    const response = ctx.ginharuRequest(route,null,patient);
    assert.ok(!response.error,route);
    return [route,response];
  }));
  function offline(records) {
    function runner(done) {
      return {
        withSuccessHandler(callback){return runner(callback);},
        withFailureHandler(){return this;},
        ginharuRequest(route,body){
          let response = records[route];
          if (body != null) response = route.endsWith('/read') ? {data:{}} : {status:400,error:'읽기 전용 시연입니다. 입력은 로컬 서버에서 시험할 수 있어요.'};
          queueMicrotask(()=>done(response || {error:'이 경로의 시연 기록이 없습니다.'}));
        }
      };
    }
    window.google={script:{run:runner()}};
  }
  const bridge='<script>('+offline.toString()+')('+JSON.stringify(records).replace(/</g,'\\u003c')+');</script>';
  const banner='<aside style="padding:8px 14px;text-align:center;background:#c8e3e3;color:#132330;font:600 14px system-ui">긴하루 시연 기록 · 가상 환자 창가의 화면 · 하단 메뉴로 둘러보기</aside>';
  const html=ctx.doGet().getContent().replace('<head>','<head><meta name="viewport" content="width=device-width,initial-scale=1">'+bridge).replace('<body>','<body>'+banner);
  fs.writeFileSync(path.join(__dirname,'preview.html'),html);
};
