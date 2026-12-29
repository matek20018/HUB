// Run with node tests/hub.mjs from the project root. No network or user data.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import assert from "node:assert/strict";

const source=readFileSync("index.html","utf8").split("<script>")[1].split("</script>")[0];
const nodes=new Map();
function element(){
  const children=[],selectors=new Map();
  return {
    children,style:{setProperty(){}},classList:{toggle(){}},dataset:{},
    appendChild(child){children.push(child)},
    addEventListener(name,fn){this[name]=fn},
    querySelector(key){if(!selectors.has(key))selectors.set(key,element());return selectors.get(key)},
    querySelectorAll(){return []},setAttribute(){},contains(){return false},
  };
}
const document={...element(),createElement:element,querySelector(key){
  if(!nodes.has(key))nodes.set(key,element());
  return nodes.get(key);
}};
const noop=()=>{};
const localStorage={getItem(){return null},setItem:noop};
const app={assert,document,window:element(),navigator:{},localStorage,sessionStorage:localStorage,
  setInterval:noop,setTimeout:noop,clearTimeout:noop,console:{warn:noop}};
const checks=async()=>{
  current="test";
  const d=today(),day="h:"+keyOf(d),y=new Date(d);
  y.setDate(y.getDate()-1);
  const read=habitsOn(d)[0];
  habitEl(read,d,true).querySelector(".check").onclick();
  assert.equal(get(day).readMin,20);
  const changed=changeGoal(read,40);
  saveHabits([changed,...habitsAll().slice(1)]);
  assert.equal(minutesOf(get(day),changed),20);
  assert.equal(minutesOf({read:"done"},changed),20);
  assert.equal(goalOn(changed,y),20);
  assert.equal(goalOn(changed,d),40);
  assert.equal(goalOn(changeGoal(changed,50),y),20);
  assert.equal(habitsOn(y)[0].base,20);
  assert.equal(habitsOn(d)[0].base,40);
  setDay(d,manualEntry(changed,15));
  assert.equal(isDone(d,"read"),false);
  assert.equal(minutesOf(dayData(d),changed),15);
  setDay(d,manualEntry(changed,0));
  addListening(18*60);
  autoTick("lang","langSec",8*60);
  const partial=sumTotals([d],habitsOn(d));
  assert.equal(partial.read,18);
  assert.equal(partial.lang,8);
  assert.equal(isDone(d,"lang"),false);
  assert.equal(isDone(d,"read"),false);
  current="start";renderStart();
  assert.match($("#sYear").innerHTML,/18 min/);
  assert.match($("#sYear").innerHTML,/8 min/);
  current="test";
  addListening(22*60);
  assert.equal(isDone(d,"read"),true);
  assert.equal(minutesOf(dayData(d),changed),40);
  setDay(d,manualEntry(changed,55));
  addListening(20*60);
  assert.equal(minutesOf(dayData(d),changed),55);
  assert.equal(sumTotals([d],habitsOn(d)).read,55);
  const lengths=(a,b,live)=>comparisonDays(Array(a),Array(b),live).map(x=>x.length).join(",");
  assert.equal(lengths(3,7,true),"3,3");
  assert.equal(lengths(30,28,true),"28,28");
  assert.equal(lengths(31,28,false),"31,28");
  renderSummary();
  assert.match($("#sumBars").innerHTML,/55 min/);

  saveSentence(d,"Zdanie");saveSentence(d,"");
  $("#toast").children.at(-1).onclick();
  assert.equal(dayData(d).note,"Zdanie");
  put("bn:x",[{id:1,text:"A"}]);delBookNote({id:"x"},1);
  put("bn:x",[{id:2,text:"B"}]);
  $("#toast").children.at(-1).onclick();
  assert.equal(get("bn:x").map(n=>n.text).join(""),"AB");
  saveMarks("y",[{id:1,note:"A",pos:27}]);
  delBookNote({id:"y",audio:true},1,"B");
  $("#toast").children.at(-1).onclick();
  assert.equal(marksOf("y")[0].note,"B");
  assert.equal(marksOf("y")[0].pos,27);

  const fail=async()=>{throw new Error("QuotaExceededError")};
  const key="bcov:x";
  S.kv[key]={v:"original",t:1,d:0};
  idb.putBlob=fail;
  await loadCovers();
  assert.equal(get(key),"original");
  assert.equal(coverData("x"),"original");
  await assert.rejects(receiveCover(key,"other",2,true));
  assert.equal(S.kv[key].t,1);
  assert.equal(await setCover("x","other"),false);
  assert.equal(coverData("x"),"original");
  const blobs=new Map();
  idb.putBlob=async(k,v)=>blobs.set(k,v);
  idb.getBlob=async k=>blobs.get(k);
  await loadCovers();
  assert.equal(get(key),1);
  assert.equal(blobs.get("cover:x"),"original");
  idb.delBlob=fail;
  assert.equal(await setCover("x",null),false);
  assert.equal(coverData("x"),"original");
  delete COVERS.x;
  await receiveCover(key,"original",1,false);
  assert.equal(coverData("x"),"original");
  await receiveCover(key,"new",4,true);
  await receiveCover(key,"old",3,false);
  assert.equal(coverData("x"),"new");
  assert.equal(S.kv[key].d,1);
  idb.putBlob=fail;
  const uploaded=[];
  S.session={uid:"test"};
  S.cursor=null;
  rest=async(q,opts)=>{
    if(opts){uploaded.push(...JSON.parse(opts.body));return []}
    return [
      {key,value:"remote",updated_at:10,server_at:"2026-02-10T00:00:00Z"},
      {key:"h:2025-02-11",value:{readMin:17},updated_at:11,server_at:"2026-02-11T00:00:00Z"}
    ];
  };
  const failed=await pull();
  await push(failed);
  assert.equal(failed.has(key),true);
  assert.equal(uploaded.some(item=>item.key===key),false);
  assert.equal(uploaded.some(item=>item.key===day),true);
  assert.equal(S.cursor,null);
  assert.equal(get("h:2025-02-11").readMin,17);
  assert.equal(coverData("x"),"new");
  idb.putBlob=async(k,v)=>blobs.set(k,v);
  assert.equal((await pull()).size,0);
  assert.equal(coverData("x"),"remote");
  assert.equal(S.cursor,"2026-02-11T00:00:00Z");
  const backup={app:"hub",kv:{[key]:{v:"backup",t:20},habits:{v:habitsAll(),t:1}}};
  await $("#impFile").change({target:{files:[{text:async()=>JSON.stringify(backup)}]}});
  assert.equal(coverData("x"),"backup");
  assert.equal(blobs.get("cover:x"),"backup");
};
await runInNewContext(source.split("/* ================= boot")[0]+"\n("+checks.toString()+")()",app);
console.log("HUB OK");
