// Run with node tests/hub.mjs from the project root. No network or user data.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import assert from "node:assert/strict";

const html=readFileSync("index.html","utf8");
assert.doesNotMatch(html,/sumFilter|Filtr nawyków|dayTracks/);
const source=html.split("<script>")[1].split("</script>")[0];
const nodes=new Map();
function element(){
  const children=[],selectors=new Map(),attrs=new Map();
  return {
    children,style:{setProperty(){}},classList:{toggle(){}},dataset:{},
    appendChild(child){children.push(child)},
    addEventListener(name,fn){this[name]=fn},
    querySelector(key){if(!selectors.has(key))selectors.set(key,element());return selectors.get(key)},
    querySelectorAll(){return []},setAttribute(k,v){attrs.set(k,v)},getAttribute(k){return attrs.get(k)},contains(){return false},
    showModal(){this.open=true},close(){this.open=false},
  };
}
const document={...element(),body:element(),createElement:element,querySelector(key){
  if(!nodes.has(key))nodes.set(key,element());
  return nodes.get(key);
}};
const noop=()=>{};
const memory=new Map();
const localStorage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
const app={assert,document,window:{...element(),scrollTo:noop},navigator:{platform:"MacIntel",onLine:true},localStorage,sessionStorage:localStorage,
  setInterval:noop,setTimeout:noop,clearTimeout:noop,console:{warn:noop}};
const checks=async()=>{
  current="test";
  {
    const a={daily:{ru:{date:"2026-12-29",done:[true,false],counts:{build:6,forms:2},freshTopics:["Rodzina"]}}};
    const b={daily:{ru:{date:"2026-12-29",done:[false,true],counts:{forms:5,listen:3}}}};
    const synced=mergeLango(a,b);
    assert.deepEqual(synced.daily.ru.counts,{build:6,forms:5,listen:3});
    assert.deepEqual(synced.daily.ru.done,[true,true]);
    assert.deepEqual(synced.daily.ru.freshTopics,["Rodzina"]);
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
    const day="2026-12-30";
    const rated={srs:{ru:{x:{hits:3,manual:true},y:{hits:1,manual:true}}},daily:{ru:{date:day,done:[],counts:{fresh:1,srs:1}}},streak:{date:day,count:1},ruActivity:{[day]:2}};
    const undone={srs:{ru:{x:{hits:2}}},daily:{ru:{date:day,done:[],counts:{},undoAt:5}},ruCorrections:{x:4,y:5},streak:null,ruActivity:{[day]:0}};
    for(const synced of [mergeLango(rated,undone),mergeLango(undone,rated)]){
      assert.deepEqual(synced,undone);
      assert.deepEqual(mergeLango(synced,rated),undone);
    }
  }
  {
    const a={srs:{ru:{a:{hits:2,box:2,manual:true,practiced:4}}},ruPrefs:{forms:2}};
    const b={srs:{ru:{a:{hits:3,box:0,manual:false,practiced:5},b:{box:5},old:{due:0,archived:true},sentence:{due:0,source:"verb.test"}},es:{c:{box:4}}},ruPrefs:{listen:3}};
    for(const v of [mergeLango(a,b),mergeLango(b,a)]){
      assert.equal(v.srs.ru.a.manual,true);
      assert.equal(v.srs.ru.a.practiced,5);
      assert.equal(v.srs.ru.a.box,0);
      assert.deepEqual(v.ruPrefs,{forms:2,listen:3});
      S.kv.lango={v};
      assert.equal(langoSummary().mastered,2);
      assert.equal(langoSummary().due,0);
      S.kv.lango.v=mergeLango(v,{srs:{en:{past:{box:4,due:0}}}});
      assert.equal(langoSummary().due,1);
      assert.equal(langoSummary().mastered,2);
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
  current="start";recordLangoSeconds(5);assert.equal(langAcc,0);
  current="lango";recordLangoSeconds(29);
  assert.equal(langAcc,29);
  $("#langoFrame").contentWindow={pauseLangoTimer(){recordLangoSeconds(2)}};
  pauseLang();
  assert.equal(dayData(d).langSec,31);assert.equal(langAcc,0);
  delete $("#langoFrame").contentWindow;
  recordLangoSeconds(8*60-31);
  assert.equal(dayData(d).langSec,480);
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
  editValue(changed,d,20*60,false);
  addListening(35*60);
  editValue(changed,d,15*60,true);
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
  visibleDay=sel=sumRef=new Date(2026,11,31);view=new Date(2026,11,1);jYear=2026;
  assert.equal(refreshDate(newYear),true);
  assert.equal(+sel,+newYear);
  assert.equal(+sumRef,+newYear);
  assert.equal(jYear,2027);
  assert.equal(view.getMonth(),0);
  const earlier=new Date(2026,11,30);
  sel=earlier;refreshDate(d);
  assert.equal(+sel,+earlier);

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

  // Opening a week day also selects its month and chart period.
  S={kv:{},cfg:{},session:null};
  const monday=new Date(2024,11,30),tuesday=new Date(2024,11,31),wed=new Date(2025,0,1);
  current="start";renderStart();
  const week=$("#sWeek").children.slice(-7);
  week[0].onclick();
  assert.equal(current,"habits");
  assert.equal(keyOf(sel),weekKey(d));
  assert.equal(+sel,+sumRef);
  assert.equal(view.getMonth(),sel.getMonth());
  assert.equal(week.filter(b=>b.disabled).length,6-weekday(d));
  openDay(monday);
  assert.equal(keyOf(view),"2024-12-01");
  assert.equal(keyOf(sel),"2024-12-30");
  assert.equal(keyOf(sumRange("week",sel)[1]),"2025-01-05");
  // Calendar arrows open a linked monthly summary, even across the new year.
  sumMode="week";$("#nextM").onclick();
  assert.equal(sumMode,"month");
  assert.equal(keyOf(view),"2025-01-01");
  assert.equal($("#sumRange").textContent,"styczeń 2025");
  assert.equal($("#monthTitle").textContent,$("#sumRange").textContent);
  assert.equal(+sel,+monday);
  $("#sumPrev").onclick();
  assert.equal(keyOf(view),"2024-12-01");
  assert.equal($("#sumRange").textContent,"grudzień 2024");
  $("#sumNext").onclick();$("#prevM").onclick();
  assert.equal(keyOf(view),"2024-12-01");
  selectPeriod("week");$("#sumPrev").onclick();selectPeriod("month");
  assert.equal($("#sumRange").textContent,$("#monthTitle").textContent);
  $("#todayBtn").onclick();
  assert.equal(+sel,+today());
  assert.equal($("#nextM").disabled,true);
  assert.equal($("#sumNext").disabled,true);
  $("#nextM").onclick();assert.equal(+view,+sumRange("month",today())[0]);
  current="test";
  noteEl.value="Pierwszy wiersz\nDrugi wiersz";noteEl.scrollHeight=78;
  sel=monday;noteEl.input();noteEl.blur();
  assert.equal(dayData(monday).note,noteEl.value);
  assert.equal(noteEl.style.height,"80px");
  assert.equal(highlight(dayData(monday).note,"Drugi"),"Pierwszy wiersz\n<mark>Drugi</mark> wiersz");

  // Counters never feed duration or stopwatch calculations.
  const counter=withSchedule({k:"push",kind:"count",name:"Pompki",unit:"powt.",base:100,opts:[10,20,50],from:keyOf(monday)},21,monday);
  assert.equal(isOn(counter,tuesday),false);
  assert.equal(isOn(counter,wed),true);
  assert.equal(isOn(counter,new Date(2024,11,27)),false);
  assert.equal(isOn(read,tuesday),true);
  assert.equal(isOn(withSchedule(read,1,wed),tuesday),true);
  const updated=withSchedule(counter,2,wed);
  assert.equal(isOn(updated,monday),true);
  assert.equal(isOn(updated,wed),false);
  const restored=restoreHabit({...counter,to:keyOf(monday)},new Date(2025,0,3));
  assert.equal(isOn(restored,wed),false);
  assert.equal(isOn(restored,new Date(2025,0,3)),true);
  assert.equal(parseOpts("10, 20, 20, 50",100,1000).join(","),"10,20,50");
  assert.equal(parseOpts("1,-3",100,1000),null);
  assert.equal(parseOpts("0",100,1000),null);
  saveHabits([counter]);
  watchToggle(counter);assert.equal(watch,null);
  const card=habitEl(counter,monday,true);
  card.querySelector(".hextra").children[0].onclick();
  assert.equal(dayData(monday).pushCount,10);
  assert.equal(dayData(monday).pushTotalSec,undefined);
  assert.equal(habitSub(counter,dayData(monday)),"10 / 100 powt.");
  editValue(counter,monday,90,true);
  assert.equal(isDone(monday,"push"),true);
  $("#toast").children.at(-1).onclick();
  assert.equal(dayData(monday).pushCount,10);
  editValue(counter,monday,120,false);
  editValue(counter,wed,100,false);
  const points=[monday,tuesday,wed].map(summaryPoint);
  assert.equal(points[0].parts[0].value,"120 powt.");
  assert.equal(points[1].planned,0);
  assert.deepEqual(periodStats(points),{pct:100,done:2,days:2,best:2});
  assert.equal(sumTotals([monday,tuesday,wed],[counter]).push,220);
  saveHabits([counter,read]);
  assert.equal(summaryPoint(monday).ratio,0.5);
  assert.match(stackMarkup(summaryPoint(monday)),/height:50%/);
  assert.equal(habitDots(summaryPoint(monday).parts),daySummary(monday).dots);
  assert.equal((daySummary(monday).dots.match(/background/g)||[]).length,1);
  moveHabit("push","read");
  assert.equal(habitsAll()[0].k,"read");
  assert.equal(get("habits")[1].unit,"powt.");
  assert.match(deltaLabel(read,35),/dl up">\+35 min/);
  assert.match(deltaLabel(read,-15),/dl down">−15 min/);
  assert.match(deltaLabel(read,0),/dl">0 min/);
  assert.match(deltaLabel(counter,-10),/−10 powt\./);
  sumRef=monday;sumMode="year";renderSummary();
  assert.equal(($("#sumChart").innerHTML.match(/data-day=/g)||[]).length,366);
  assert.match($("#sumChart").innerHTML,/30 grudnia · 50%.*Pompki 120 powt\./);
  assert.match($("#sumFull").innerHTML,/0\/366/);
  assert.equal(keyOf(sumShift("year",monday,1)),"2025-01-01");
  sumMode="month";renderSummary();
  assert.equal(($("#sumChart").innerHTML.match(/data-day=/g)||[]).length,31);
  sumMode="week";renderSummary();
  assert.match($("#sumBars").innerHTML,/220 powt\./);
  assert.doesNotMatch($("#sumBars").innerHTML,/względem/);
  assert.match($("#sumBars").innerHTML,/Czytanie/);
  assert.equal(($("#sumChart").innerHTML.match(/data-day=/g)||[]).length,7);
  // Only completed goals light up a dot. The chart also shows partial progress.
  S.kv={};saveHabits(BASE_HABITS);
  const [book,mind,language]=BASE_HABITS;
  editValue(language,monday,1500,false);
  const onlyLang=summaryPoint(monday);
  assert.equal(onlyLang.ratio,1/3);
  assert.match(stackMarkup(onlyLang),/var\(--lang\);height:33\.33/);
  assert.doesNotMatch(stackMarkup(onlyLang),/--read|--med/);
  assert.equal(onlyLang.parts[2].value,"25 min");
  editValue(book,monday,600,false);
  editValue(mind,monday,600,false);
  const partialDay=summaryPoint(monday);
  assert.equal(partialDay.ratio,2.5/3);
  assert.doesNotMatch(habitDots(partialDay.parts),/--read/);
  assert.match(habitDots(partialDay.parts),/--med.*--lang/);
  assert.match(stackMarkup(partialDay),/var\(--read\);height:16\.66/);
  assert.match(stackMarkup(partialDay),/var\(--med\);height:33\.33/);
  assert.equal((stackMarkup(partialDay).match(/<i /g)||[]).length,3);
  assert.equal(stackMarkup(summaryPoint(tuesday)).includes("<i "),false);
  editValue(book,monday,600,true);
  assert.equal(summaryPoint(monday).ratio,1);
  assert.equal(summaryPoint(monday).full,true);
  assert.match(pointLabel(summaryPoint(monday),false),/Czytanie 20 min, Medytacja 10 min, Język 25 min/);
  assert.ok(!pointLabel(summaryPoint(monday),true).includes("Czytanie"));
  view=new Date(2024,11,1);sel=monday;saveSentence(monday,"Zdanie");
  renderMonth();
  const picked=$("#grid").children.find(b=>b.className?.split(" ").includes("sel")&&b.className.includes("hasnote"));
  assert.ok(picked);
  assert.match(picked.className,/full/);
  assert.equal(picked.getAttribute("aria-pressed"),"true");
  assert.match(picked.innerHTML,/class="dots".*--read.*--med.*--lang/);
  assert.match($("#legend").innerHTML,/1\/31/);
  assert.equal($("#legend").innerHTML.includes("wpis w dzienniku"),true);
  // A day off neither consumes a shield nor breaks an individual or full-day streak.
  const last=new Date(d);last.setDate(last.getDate()-7);
  const weeklyHabit=withSchedule({...counter,from:keyOf(last)},1<<weekday(d),last);
  S.kv={};saveHabits([weeklyHabit]);
  editValue(weeklyHabit,last,100,false);editValue(weeklyHabit,d,100,false);
  assert.equal(habitStreak(weeklyHabit),2);
  assert.equal(streakInfo().cur,2);
  assert.equal(streakInfo().shields.size,0);
  current="start";renderStart();
  assert.match($("#sYear").innerHTML,/powt\./);
  assert.doesNotMatch($("#sYear").innerHTML,/ min/);
  current="test";
  saveHabits([changeGoal(weeklyHabit,150)]);
  assert.equal(isDone(d,"push"),false);
  assert.equal(isDone(last,"push"),true);
  assert.equal(dayData(d).pushCount,100);
  assert.equal(dayData(d).pushTotalSec,undefined);
  const overnight=withSchedule(read,1,monday);
  saveHabits([overnight]);
  const w=pausedWatch({k:"read",start:+tuesday-5000,parts:{}},+tuesday+20000);
  assert.equal(watchSeconds(w),5);
  assert.equal(w.parts[keyOf(tuesday)],undefined);

  // Submit the same form used for adding and updating a habit.
  current="test";S.kv={};
  const choices=(n,on)=>Array.from({length:n},(_,i)=>{
    const button=document.createElement("button");
    button.setAttribute("aria-pressed",String(on.includes(i)));return button;
  });
  openEditor(null);
  $("#editType").value="count";syncType();
  $("#editName").value="Pompki";$("#editGoal").valueAsNumber=100;
  $("#editUnit").value="powt.";$("#editSteps").value="10, 20, 50";
  $("#editDays").children=choices(7,[]);
  $("#editColors").children=choices(6,[3]);
  const submit=()=>form.onsubmit({preventDefault(){}});
  submit();assert.equal(editor.open,true);
  assert.equal(habitsAll().length,3);
  $("#editDays").children=choices(7,[0,2,4]);
  submit();assert.equal(editor.open,false);
  const added=habitsAll().at(-1);
  assert.equal(added.kind,"count");assert.equal(added.c,3);
  assert.equal(added.opts.join(","),"10,20,50");
  assert.equal(scheduleOn(added,d),21);
  assert.equal(added.unit,"powt.");
  assert.equal(isOn(added,y),false);
  assert.equal(JSON.parse(localStorage.getItem(LSK)).kv.habits.v.at(-1).k,added.k);
  openEditor(added);
  assert.equal($("#editType").disabled,true);
  $("#editGoal").valueAsNumber=200;
  submit();
  assert.equal(habitsAll().at(-1).base,200);
  assert.equal(habitsAll().length,4);

  // Switching schedules only changes the current and subsequent dates.
  openEditor(habitsAll().at(-1));
  $("#editSchedule").value="weekly";$("#editSchedule").onchange();
  assert.equal($("#daysGroup").hidden,true);
  assert.equal($("#editWeekly").disabled,false);
  $("#editWeekly").value="8";submit();assert.equal(editor.open,true);
  $("#editWeekly").value="3";submit();assert.equal(editor.open,false);
  const saved=habitsAll().at(-1);
  assert.equal(maskLabel(scheduleOn(saved,d)),"3× w tygodniu");
  openEditor(saved);
  assert.equal($("#editWeekly").value,"3");
  assert.equal($("#editSchedule").value,"weekly");
  $("#editSchedule").value="days";syncSchedule();
  assert.equal($("#daysGroup").hidden,false);
  assert.equal($("#editWeekly").disabled,true);
  editor.close();

  const flex=withSchedule(counter,weeklyMask(3),monday);
  const dates=eachDay(...sumRange("week",monday));
  const [,,,thu,fri,sat,sun]=dates;
  const nextMonday=sumShift("week",monday,1);
  const stats=()=>periodStats(dates.map(summaryPoint));
  S.kv={};saveHabits([flex]);
  assert.ok(dates.every(date=>isOn(flex,date)));
  assert.equal(daySummary(tuesday).available.length,1);
  assert.equal(daySummary(tuesday).hs.length,0);
  assert.equal(daySummary(tuesday).full,false);
  assert.deepEqual(stats(),{pct:0,days:3,done:0,best:0});
  assert.equal(weeklyProgress(flex,thu).due,false);
  assert.equal(weeklyProgress(flex,fri).due,true);
  saveSentence(monday,"Moja notatka");
  editValue(flex,monday,100,false);editValue(flex,monday,150,true);
  assert.equal(weeklyProgress(flex,sun).done,1);
  sumRef=monday;sumMode="week";renderSummary();
  assert.match($("#sumBars").innerHTML,/250 powt.*width:33%/);
  assert.equal(weeklyProgress(flex,fri).due,false);
  assert.equal(weeklyProgress(flex,sat).due,true);
  assert.match(habitEl(flex,monday,true).innerHTML,/1\/3<small>tydzień/);
  editValue(flex,wed,100,false);
  assert.equal(weeklyProgress(flex,monday).done,2);
  assert.equal(weeklyProgress(flex,nextMonday).done,0);
  assert.deepEqual(stats(),{pct:67,days:3,done:2,best:2});
  editValue(flex,sat,100,false);
  assert.deepEqual(stats(),{pct:100,days:3,done:3,best:3});
  assert.equal(daySummary(sun).hs.length,0);
  assert.equal(daySummary(monday).full,true);
  assert.equal(dayData(monday).note,"Moja notatka");
  editValue(flex,sun,100,false);
  assert.equal(summaryPoint(sun).parts[0].extra,true);
  assert.equal(sumTotals(dates,[flex]).push,550);
  sumRef=monday;sumMode="week";renderSummary();
  assert.match($("#sumBars").innerHTML,/Cel · 3 dni.*width:100%/);
  editValue(flex,wed,0,false);
  assert.equal(summaryPoint(sun).parts[0].extra,false);
  assert.equal(weeklyProgress(flex,wed).done,3);
  saveHabits([read,flex]);editValue(read,tuesday,1200,false);
  assert.equal(daySummary(tuesday).score,"1 z 1");
  assert.equal(summaryPoint(tuesday).full,true);
  const timed=withSchedule(read,weeklyMask(2),wed);
  assert.equal(scheduleOn(timed,tuesday),EVERY_DAY);
  assert.equal(weeklyProgress(timed,wed).done,0);
  saveHabits([timed]);editValue(timed,wed,1199,false);
  assert.equal(weeklyProgress(timed,wed).done,0);
  editValue(timed,wed,1,true);
  assert.equal(weeklyProgress(timed,sun).done,1);
  const late=withSchedule({...read,from:keyOf(sat)},weeklyMask(5),sat);
  assert.equal(weeklyProgress(late,sat).target,2);
  assert.equal(weeklyProgress(late,nextMonday).target,5);
  assert.equal(weeklyProgress(withSchedule(flex,21,nextMonday),nextMonday),null);
  assert.equal(weeklyProgress(withSchedule(flex,21,wed),monday).target,3);
  // Every combination of completed weekdays, including overachievement.
  for(let quota=1;quota<=7;quota++){
    const h=withSchedule(counter,weeklyMask(quota),monday);
    for(let bits=0;bits<128;bits++){
      S.kv={habits:{v:[h]}};
      const completed=dates.filter((_,i)=>bits&(1<<i));
      for(const date of completed)S.kv["h:"+keyOf(date)]={v:{pushCount:100}};
      const parts=dates.flatMap(date=>dayPlan(date).parts);
      assert.equal(parts.filter(p=>!p.extra).length,quota);
      assert.equal(parts.filter(p=>p.done).length,completed.length);
      assert.equal(parts.filter(p=>!p.done).length,Math.max(0,quota-completed.length));
    }
  }
  // Flexible days with no obligation do not cost a shield.
  const start=sumRange("week",d)[0],prev=sumShift("week",start,-1);
  const once=withSchedule({...counter,from:keyOf(prev)},weeklyMask(1),prev);
  S.kv={};saveHabits([once]);editValue(once,prev,100,false);editValue(once,d,100,false);
  assert.equal(streakInfo().cur,2);
  assert.equal(streakInfo().shields.size,0);
};
await runInNewContext(source.split("/* ================= boot")[0]+"\n("+checks.toString()+")()",app);
console.log("HUB OK");
