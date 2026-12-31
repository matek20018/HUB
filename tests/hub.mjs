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
const memory=new Map();
const localStorage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
const app={assert,document,window:element(),navigator:{platform:"MacIntel",onLine:true},localStorage,sessionStorage:localStorage,
  setInterval:noop,setTimeout:noop,clearTimeout:noop,console:{warn:noop}};
const checks=async()=>{
  current="test";
  {
    const a={daily:{ru:{date:"2026-12-29",done:[true,false],counts:{build:6,forms:2}}}};
    const b={daily:{ru:{date:"2026-12-29",done:[false,true],counts:{forms:5,listen:3}}}};
    const synced=mergeLango(a,b);
    assert.deepEqual(synced.daily.ru.counts,{build:6,forms:5,listen:3});
    assert.deepEqual(synced.daily.ru.done,[true,true]);
    assert.deepEqual(mergeLango(b,a).daily.ru,synced.daily.ru);
    assert.deepEqual(mergeLango(a,synced).daily.ru,synced.daily.ru);
    b.daily.ru.date="2026-12-30";
    assert.deepEqual(mergeLango(b,a).daily.ru,b.daily.ru);
  }
  {
    const a={ruActivity:{"2026-12-29":7,"2026-12-30":16}};
    const b={ruActivity:{"2026-12-30":9,"2026-12-31":35}};
    const synced=mergeLango(a,b);
    assert.deepEqual(synced.ruActivity,{"2026-12-29":7,"2026-12-30":16,"2026-12-31":35});
    assert.deepEqual(mergeLango(b,a),synced);
    assert.deepEqual(mergeLango(synced,a),synced);
    assert.deepEqual(mergeLango({},a),a);
  }
  {
    const a={srs:{ru:{a:{hits:2,box:2,manual:true,practiced:4}}},ruPrefs:{forms:2}};
    const b={srs:{ru:{a:{hits:3,box:0,manual:false,practiced:5},b:{box:5},old:{due:0,archived:true}},es:{c:{box:4}}},ruPrefs:{listen:3}};
    for(const v of [mergeLango(a,b),mergeLango(b,a)]){
      assert.equal(v.srs.ru.a.manual,true);
      assert.equal(v.srs.ru.a.practiced,5);
      assert.equal(v.srs.ru.a.box,0);
      assert.deepEqual(v.ruPrefs,{forms:2,listen:3});
      S.kv.lango={v};
      assert.equal(langoSummary().mastered,2);
      assert.equal(langoSummary().due,0);
      delete S.kv.lango;
    }
  }
  const d=today(),day="h:"+keyOf(d),y=new Date(d);
  y.setDate(y.getDate()-1);
  const read=habitsOn(d)[0];
  habitEl(read,d,true).querySelector(".check").onclick();
  assert.equal(get(day).readMin,20);
  const recordedAt=dayData(d)._t.readTotalSec;
  const changed=changeGoal(read,40);
  saveHabits([changed,...habitsAll().slice(1)]);
  assert.equal(minutesOf(get(day),changed),20);
  assert.equal(minutesOf({read:"done"},changed),20);
  assert.equal(isDone(d,"read"),false);
  assert.equal(dayData(d).read,undefined);
  assert.equal(dayData(d)._t.readTotalSec,recordedAt);
  assert.equal(habitSub(changed,dayData(d)),"20 min / 40 min");
  assert.equal(daySummary(d).score,"0 z 3");
  assert.equal(daySummary(d).dots.includes("background:"),false);
  // Simulate a stale flag received separately from the current goal.
  const prior=dayData(d);
  setDay(d,{read:"done"});
  assert.equal(isDone(d,"read"),false);
  assert.equal(daySummary(d).score,"0 z 3");
  assert.equal(totalSeconds(prior,changed),1200);
  setDay(y,{read:"done"});
  const history=JSON.stringify(dayData(y));
  saveHabits([changeGoal(changed,15),...habitsAll().slice(1)]);
  assert.equal(daySummary(d).score,"1 z 3");
  assert.equal(dayData(d).readTotalSec,1200);
  assert.equal(dayData(d).read,"done");
  saveHabits([changed,...habitsAll().slice(1)]);
  assert.equal(JSON.stringify(dayData(y)),history);
  assert.equal(isDone(y,"read"),true);
  delete S.kv["h:"+keyOf(y)];
  assert.equal(goalOn(changed,y),20);
  assert.equal(goalOn(changed,d),40);
  assert.equal(goalOn(changeGoal(changed,50),y),20);
  assert.equal(habitsOn(y)[0].base,20);
  assert.equal(habitsOn(d)[0].base,40);
  setDay(d,timeEntry(changed,15*60));
  assert.equal(isDone(d,"read"),false);
  assert.equal(minutesOf(dayData(d),changed),15);
  setDay(d,timeEntry(changed,0*60));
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
  setDay(d,timeEntry(changed,55*60));
  addListening(20*60);
  assert.equal(minutesOf(dayData(d),changed),75);
  assert.equal(sumTotals([d],habitsOn(d)).read,75);
  const lengths=(a,b,live)=>comparisonDays(Array(a),Array(b),live).map(x=>x.length).join(",");
  assert.equal(lengths(3,7,true),"3,3");
  assert.equal(lengths(30,28,true),"28,28");
  assert.equal(lengths(31,28,false),"31,28");
  renderSummary();
  assert.match($("#sumBars").innerHTML,/1 h 15 min/);
  assert.equal(fmtMin(7524),"125 h 24 min");
  assert.equal(fmtMin(90),"1 h 30 min");
  assert.equal(fmtMin(120),"2 h");
  assert.equal(fmtDuration(90),"1 min 30 s");
  editTime(changed,d,20*60,false);
  addListening(35*60);
  editTime(changed,d,15*60,true);
  assert.equal(totalSeconds(dayData(d),changed),4200);
  $("#toast").children.at(-1).onclick();
  assert.equal(totalSeconds(dayData(d),changed),3300);
  const med=habitsOn(d)[1];
  const realNow=Date.now;
  let clock=new Date(d).setHours(10,30,0,0);
  Date.now=()=>clock;
  watchToggle(med);
  clock+=300000;
  assert.equal(watchSeconds(readWatch()),300);
  watchToggle(med);
  clock+=600000;
  assert.equal(watchSeconds(readWatch()),300);
  watchToggle(med);clock+=299000;
  saveWatch();
  assert.equal(watch,null);
  assert.equal(totalSeconds(dayData(d),med),599);
  assert.equal(isDone(d,med.k),false);
  watchToggle(med);clock+=1000;saveWatch();saveWatch();
  assert.equal(totalSeconds(dayData(d),med),600);
  assert.equal(isDone(d,med.k),true);
  watchToggle(changed);clock+=25000;pauseForAuto("read");
  assert.equal(watch.start,0);
  clock+=60000;
  saveWatch();
  assert.equal(totalSeconds(dayData(d),changed),3325);
  const midnight=d.getTime();
  clock=midnight-5000;watchToggle(med);clock+=17000;
  const originalWrite=localStorage.setItem;
  localStorage.setItem=()=>{throw Error("Quota")};
  assert.equal(saveHabits([changeGoal(changed,10),...habitsAll().slice(1)]),false);
  assert.equal(habitsOn(d)[0].base,40);
  assert.equal(setDay(d,{note:"Nie zapisano"}),false);
  assert.equal(dayData(d).note,undefined);
  saveWatch();
  assert.ok(watch);
  assert.equal(totalSeconds(dayData(d),med),600);
  localStorage.setItem=originalWrite;
  saveWatch();
  assert.equal(totalSeconds(dayData(y),med),5);
  assert.equal(totalSeconds(dayData(d),med),612);
  Date.now=realNow;
  current="start";renderStart();
  assert.match($("#sRemaining").textContent,/2 min/);
  current="test";

  sel=y;noteEl.value="Wczoraj";noteEl.input();
  sel=d;sNoteEl.value="Dzisiaj";sNoteEl.input();
  sNoteEl.blur();
  assert.equal(dayData(y).note,"Wczoraj");
  assert.equal(dayData(d).note,"Dzisiaj");
  assert.equal(highlight("test","\u0301"),"test");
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

  const newYear=new Date(2027,0,1);
  visibleDay=sel=sumRef=new Date(2026,11,31);jYear=2026;
  assert.equal(refreshDate(newYear),true);
  assert.equal(+sel,+newYear);
  assert.equal(+sumRef,+newYear);
  assert.equal(jYear,2027);
  assert.equal(view.getMonth(),0);
  sel=y;refreshDate(d);
  assert.equal(+sel,+y);

  cur={book:{id:"sample",name:"Test"},track:1,startAt:12};
  A.ended=false;A.readyState=0;A.currentTime=0;
  saveProgress(true);
  assert.equal(get("ab:sample").pos,12);
  A.readyState=4;A.currentTime=29.3;saveProgress(true);
  assert.equal(get("ab:sample").pos,29.3);
  putQuiet("ab:sample",{done:1,pos:0});A.ended=true;
  flushPending();
  assert.equal(get("ab:sample").done,1);
  cur=null;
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
  // A second edit may have the same millisecond timestamp as a request in flight.
  const mockRest=rest;
  Date.now=()=>clock;
  put("example",1);
  rest=async()=>{put("example",2)};
  await push(new Set());
  assert.equal(S.kv.example.d,1);
  assert.equal(get("example"),2);
  delete S.kv.example;
  Date.now=realNow;rest=mockRest;
  const backup={app:"hub",kv:{[key]:{v:"backup",t:20},habits:{v:habitsAll(),t:1}}};
  await $("#impFile").change({target:{files:[{text:async()=>JSON.stringify(backup)}]}});
  assert.equal(coverData("x"),"backup");
  assert.equal(blobs.get("cover:x"),"backup");

  // Directory and file APIs simulated without touching real user files.
  let writes=0,closed=0,permission="prompt",json="",failClose=false;
  const dir={name:"Kopie",queryPermission:async()=>permission,
    async getFileHandle(name,opts){
      if(!opts)throw Object.assign(Error(),{name:"NotFoundError"});
      return {createWritable:async()=>({
        async write(t){writes++;json=t},
        async close(){if(failClose)throw Error("Disk full");closed++},
        async abort(){}
      })};
    }};
  syncState="ok";weekly={dir,uid:S.session.uid};
  await idb.putBlob(WEEKLY_KEY,weekly);
  await checkWeekly();
  assert.equal(writes,0);
  assert.equal(weeklyPermission,true);
  permission="granted";
  syncState="off";await checkWeekly();assert.equal(writes,0);
  syncState="ok";failClose=true;await checkWeekly();
  assert.equal(weekly.week,undefined);
  assert.equal(closed,0);
  failClose=false;
  await Promise.all([checkWeekly(),checkWeekly()]);
  await checkWeekly();
  assert.equal(closed,1);
  assert.equal(writes,2);
  assert.equal(weekly.week,weekKey(today()));
  assert.match(weekly.file,/^HUB-tydzien-.*[.]json$/);
  const payload=JSON.parse(json);
  assert.equal(payload.app,"hub");
  assert.equal(payload.kv[key].v,"backup");
  assert.equal(payload.kv[day].v.medTotalSec,612);
  assert.equal(payload.session,undefined);
  assert.equal(payload.kv[WEEKLY_KEY],undefined);
  assert.equal(payload.cfg,undefined);
  weekly={dir,uid:S.session.uid,week:"2000-01-03"};
  await idb.putBlob(WEEKLY_KEY,weekly);
  await checkWeekly();assert.equal(closed,2);
  assert.equal(weekKey(new Date(2026,11,27)),"2026-12-21");
  assert.equal(weekKey(new Date(2026,11,28)),"2026-12-28");
};
await runInNewContext(source.split("/* ================= boot")[0]+"\n("+checks.toString()+")()",app);
console.log("HUB OK");
