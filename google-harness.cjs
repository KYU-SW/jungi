// Verify the integration procedure itself locally. Does not claim a Google run.
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const {ctx,p}=require('./mock.cjs');
ctx.setup();
vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../scripts/GoogleVerification.gs'),'utf8'),ctx);
assert.throws(()=>ctx.runGoogleVerification(),/GH_EVALUATION_ONLY/);
p.set('GH_EVALUATION_ONLY','true');
const r=ctx.runGoogleVerification();
assert.equal(r.passed,9);
assert.throws(()=>ctx.runGoogleVerification(),/회원이 없는/);
console.log('Passed Google verification procedure locally, opt-in gate, 9 checks and existing-user guard. Actual Google execution pending.');
