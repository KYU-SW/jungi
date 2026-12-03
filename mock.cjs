const fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),assert=require('node:assert/strict');

let failOnSheet='',injectOnce=false;
const clone=v=>v instanceof Date?new Date(v):v;
class Sheet {
 constructor(name){this.name=name;this.rows=[];this.max=1000;}
 getName(){return this.name;} getMaxRows(){return this.max;}
 getLastRow(){let n=this.rows.length;while(n&&!this.rows[n-1].some(v=>v!==''&&v!=null))n--;return n;}
 getRange(start,col,count=1,width=1){
  const self=this; let formats;
  return {getValues(){return Array.from({length:count},(_,i)=>Array.from({length:width},(_,j)=>clone((self.rows[start+i-1]||[])[col+j-1]??'')));},
   getValue(){return this.getValues()[0][0];},
   setNumberFormats(v){formats=v;return this;},setValues(values){assert.ok(values.flat().every(v=>typeof v!=='string'||v.length<=50000));if(injectOnce&&self.name===failOnSheet){injectOnce=false;throw Error('Injected write failure');}
    values.forEach((row,i)=>row.forEach((v,j)=>{self.rows[start+i-1]??=[];if(typeof v==='string' && /^0[0-9]{7,}$/.test(v)) assert.equal(formats?.[i]?.[j],'@');self.rows[start+i-1][col+j-1]=clone(v);}));return this;},
   setValue(v){return this.setValues([[v]]);},clearContent(){return this.setValues(Array.from({length:count},()=>Array(width).fill('')));},
   setBackground(){return this;},setFontColor(){return this;},setFontWeight(){return this;},setNumberFormat(){return this;}};
 }
 setFrozenRows(){} setColumnWidths(){} setColumnWidth(){} hideSheet(){} insertRowsAfter(a,n){this.max+=n;}
}
const sheets=[new Sheet('시트1')],book={getId:()=> 'test-book',getSheets:()=>sheets,getSheetByName:n=>sheets.find(s=>s.name===n),insertSheet:n=>{const s=new Sheet(n);sheets.push(s);return s;},setSpreadsheetTimeZone(){},toast(){}};
const p=new Map(),props={getProperty:k=>p.get(k)||null,setProperty(k,v){p.set(k,v);return this;}};
const u={getUuid:crypto.randomUUID,Charset:{UTF_8:1},DigestAlgorithm:{SHA_256:1},
 base64EncodeWebSafe:b=>Buffer.from(b).toString('base64url'),base64Encode:b=>Buffer.from(b).toString('base64'),base64Decode:b=>Array.from(Buffer.from(b,'base64')),
 computeDigest:(a,s)=>crypto.createHash('sha256').update(s).digest(),computeHmacSha256Signature:(s,k)=>crypto.createHmac('sha256',k).update(s).digest(),
 formatDate:(date,zone,format)=>new Date(+date+9*3600000).toISOString().slice(0,10),newBlob:(b,m,n)=>({b,m,n})};

const ctx=vm.createContext({Date,console:{log(){},error(){}},Utilities:u,PropertiesService:{getScriptProperties:()=>props},
 SpreadsheetApp:{getActiveSpreadsheet:()=>book,openById:()=>book,flush(){}},
 HtmlService:{createHtmlOutput(html){return {getContent:()=>html,setTitle(){return this},addMetaTag(){return this}}}},
 LockService:{getScriptLock:()=>({waitLock(){},tryLock:()=>true,releaseLock(){}})}});
vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../app/Code.gs'),'utf8'),ctx);
module.exports={ctx,book,sheets,p,failNext(name){failOnSheet=name;injectOnce=true;}};
