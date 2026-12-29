// Run with node tests/lango.mjs. Render every active exercise with in-memory storage.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import assert from "node:assert/strict";

const source=readFileSync("lango.html","utf8").split("<script>")[1].split("</script>")[0];
const elements=new Map(),storage=new Map();
const noop=()=>{};
function element(){
  return {style:{setProperty:noop},classList:{toggle:noop},focus:noop,querySelectorAll:()=>[],
    addEventListener(type,fn){this[type]=fn}};
}
const document={...element(),documentElement:element(),querySelectorAll:()=>[],
  getElementById(id){
    if(!elements.has(id))elements.set(id,element());
    return elements.get(id);
  }};
const checks=()=>{
  const main=document.getElementById("main");
  const select=(id,data)=>document.getElementById(id).click({target:{closest:()=>({dataset:data})}});
  const tabs=SECTIONS.flatMap(s=>s.tabs);
  assert.deepEqual([...tabs].sort(),TABS.map(t=>t.id).sort());
  for(const l of ["ru","es"]){
    select("langToggle",{l});
    for(const rng of l==='ru'?[1,2,3,4,5,6,7,8,9,10]:[1,2,3]){
      select("lvl",{rng});
      for(const tab of sections().flatMap(s=>s.tabs)){
        select("tabs",{tab});
        assert.equal(state.tab,tab);
        assert.match(main.innerHTML,/<h1>/,l+" "+rng+" "+tab);
        assert.ok(!main.innerHTML.includes("undefined"),l+" "+rng+" "+tab);
      }
      assert.equal(dlgPool().length,DLG[l].filter(d=>d.lvl<=rng).length);
    }
    select("sections",{sec:"practice"});
    assert.equal(state.tab,"cards");
    state.fcFlip=true;
    state.spellChecked=true;
    select("lvl",{rng:1});
    assert.equal(state.fcFlip,false);
    assert.equal(state.spellChecked,false);
    select("bottomnav",{sec:"play"});
    startRace();render();
    assert.equal(state.race.phase,"play");
    select("lvl",{rng:2});
    assert.equal(state.race.phase,"start");
    assert.equal(raceTimer,null);
  }
  // Każdy etap i tryb korzysta z materiału dostępnego w Nauce.
  select("langToggle",{l:"ru"});
  const order=sections().find(s=>s.id==="practice").tabs;
  assert.deepEqual(order.slice(0,2),["cards","gen"]);
  assert.deepEqual(ruTasks.slice(0,2).map(t=>t.tab),["cards","gen"]);
  assert.deepEqual(ruTasks.map(t=>t.slot).sort(),[0,1,2,3,4]);
  select('bottomnav',{sec:'practice'});
  assert.equal(state.tab,'cards');
  assert.match(main.innerHTML,/fc-back.*ru-phon/);
  assert.match(ruPhonetic("Ты идёшь домой"),/ty idi<b>o<\/b>sz dam<b>o<\/b>j/);
  assert.equal(ruPronounce('Что это? Этот дом.'),'szto Eta? Etat dom.');
  assert.equal(ruPronounce("Я буду читать").toLowerCase(),"ja budu czytat’");
  const checkPronunciation=s=>{
    const result=ruPronounce(s);
    assert.doesNotMatch(result,/[а-яё]|undefined/i,s);
    assert.match(result,/[a-ząćęłńóśźż]/i);
  };
  for(const [w,f] of ruSounds){
    assert.match(w,/^[а-яё]+$/);
    assert.match(f,/^[a-ząćęłńóśźż’]+$/i,w);
    if(w.match(/[аеёиоуыэюя]/g)?.length>1)assert.equal(f.match(/[AEIOUY]/g)?.length,1,w);
  }
  for(const t of [0,1,2])for(const q of ruVerbPool(t,ruVerbs,true))checkPronunciation(q.s);
  for(const v of ruVerbs)checkPronunciation(v.inf);
  for(const q of ruExamples.flat())checkPronunciation(q.s);
  for(const {row} of [...ruLibrary.values()].flat())checkPronunciation(row[0]);
  for(let n=0;n<=1000;n++)checkPronunciation(ruNumber(n));
  ruChangeStage(10);
  for(const item of fullDeck('ru'))checkPronunciation(item.t);
  openTab("gen");ruAction('mode:listen');
  assert.doesNotMatch(main.innerHTML,/ru-phon/);
  ruAction('show');assert.match(main.innerHTML,/ru-phon/);
  ruAction('answer:'+ruUI.q.opts.indexOf(ruUI.q.answer));
  assert.match(main.innerHTML,/ru-phon/);
  ruAction('mode:say');assert.doesNotMatch(main.innerHTML,/ru-phon/);
  ruAction('reveal');assert.match(main.innerHTML,/ru-phon/);
  assert.equal(ruByInf.size,100);
  assert.equal(ruNumber(21),"двадцать один");
  assert.equal(ruNumber(537),"пятьсот тридцать семь");
  assert.equal(ruNumber(1000),"тысяча");
  assert.equal(new Set(Array.from({length:1001},(_,n)=>ruNumber(n))).size,1001);
  assert(!ruLibrary.has("Liczby 30–100"));
  assert(ruExamples[3].some(q=>q.s.startsWith("Этот")));
  assert(ruExamples[1].some(q=>q.s==="Что это?"));
  const go=ruByInf.get("идти");
  assert.equal(verbExample(go,0,1).s,"ты идёшь домой");
  assert.equal(verbExample(go,1,7).p,"ja szłam do domu");
  assert.equal(verbExample(go,1,3).s,"мы шли домой");
  assert.equal(verbExample(ruByInf.get('работать'),2,4).s,'вы будете работать дома');
  assert.equal(ruEnding("ходишь"),"ишь");
  assert.equal(ruEnding("хожу"),"у");
  for(const v of ruVerbs){
    assert.equal(v.now.length,6);
    assert.equal(v.polish.length,6);
    for(const tense of [0,1,2]){
      const html=ruTable(v,tense);
      for(const q of ruVerbPool(tense,[v])){
        assert.equal(ruFromKey(q.key).s,q.s);
        assert.doesNotMatch(q.s+q.p,/undefined|_|NaN/);
        assert.match(q.s,/^[а-яё -]+$/i);
        assert(html.replace(/<[^>]*>/g,"").includes(q.ru));
      }
    }
  }
  const contexts=ruVerbPool(0,[go],true);
  assert(contexts.length>7);
  for(const q of contexts)assert.equal(ruFromKey(q.key).s,q.s);
  const sample=ruVerbQuestion(go,0,1);
  sample.words=sample.s.split(" ");
  assert(ruValid(sample,["домой","ты","идёшь"]));
  assert(!ruValid(sample,["ты","иду","домой"]));
  for(const [k,qs] of ruExamples.entries()){
    for(const q of qs)assert.equal(ruFromKey(q.key).p,q.p);
    ruUI.lesson=k;openTab('course');
    assert(main.innerHTML.includes(ruLessons[k][1]));
    ruAction('practice');
    assert.equal(ruUI.q.lesson,k);
  }
  for(let n=1;n<=10;n++){
    ruChangeStage(n);openTab("gen");
    for(const m of Object.keys(ruModes)){
      ruAction("mode:"+m);
      const q=ruUI.q;
      assert.equal(q.mode,m);
      if(m!=="change")assert.equal(q.lesson,n-1);
      if(q.opts){
        assert(q.opts.includes(q.answer));
        assert.equal(q.opts.length,4);
        assert.equal(new Set(q.opts).size,4);
      }
      if(q.words)assert(ruValid(q,q.words));
      ruAction("help");assert(["course","verbs"].includes(state.tab));
      ruAction("back");assert.equal(ruUI.q,q);
      assert(!main.innerHTML.includes("<input"));
    }
  }
  assert(!fullDeck("ru").some(x=>["брат","мама","сын"].includes(x.t)));
  assert(fullDeck("ru").some(x=>x.t==="тридцать"));
  assert.equal(new Set(fullDeck('ru').map(it=>it.t)).size,fullDeck('ru').length);
  ruChangeStage(3);openTab('drill');ruUI.focus="идти";ruAction("kind:end");
  let q=ruUI.q;
  assert(q.gap.includes("ид___"));
  assert(q.opts.includes("ёшь")&&q.opts.includes("у"));
  ruAction("answer:"+q.opts.findIndex(w=>w!==q.answer));
  const wrong=q.key;
  assert(ruErrors().includes(wrong));assert.equal(loadStore().stats.ru.end.n,1);
  ruAction("answer:0");assert.equal(loadStore().stats.ru.end.n,1);
  openTab('errors');
  for(let n=0;n<2;n++){
    q=ruUI.q;assert.equal(q.key,wrong);
    ruAction("answer:"+q.opts.indexOf(q.answer));ruAction("next");
  }
  assert.equal(ruErrors().length,0);
  openTab("gen");ruAction('mode:tiles');
  q=ruUI.q;
  for(const w of q.words)ruAction('tile:'+q.bank.findIndex((x,i)=>x===w&&!q.chosen.includes(i)));
  ruAction('check');assert(q.ok);assert.equal(loadStore().stats.ru.tiles.n,1);
  ruAction('mode:say');ruAction('reveal');ruAction('yes');
  assert.equal(ruStageStats().n,2);
  openTab('guide');ruAction('test');
  for(let i=0;i<10;i++){
    const t=ruUI.test;
    ruAction("testAnswer:"+t.opts.findIndex(p=>(p===t.q.p)===(i!==4)));
  }
  assert.equal(ruUI.test.result,5);
  ruAction("stage:6");
  for(let i=0;i<40;i++){
    ruRecord(ruUI.q,i>=6);ruAction("next");
  }
  assert(ruReady(ruStageStats()));assert.equal(lvlOf(),6);
  ruRecord(ruUI.q,true);ruAction("next");assert.equal(lvlOf(),6);
  ruSession.clear(); // ponowne otwarcie aplikacji
  ruRecord(ruUI.q,true);
  assert.equal(loadStore().level.ru,7);
  ruAction("next");assert.equal(ruUI.q.tense,2);
  assert.equal(ruUI.q.lesson,6);
  assert.equal(ruReady({recent:[...Array(33).fill(true),...Array(7).fill(false)]}),false);
  select("langToggle",{l:"zh"});
  assert.match(main.innerHTML,/Chiński/);
  state.zhMode="cards";render();
  assert.equal(state.zhDeck.length,CHINA.length);
};
runInNewContext(source+"\n("+checks.toString()+")()",{
  document,window:{scrollTo:noop},assert,requestAnimationFrame:fn=>fn(),
  localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},
  setInterval:()=>1,clearInterval:noop,setTimeout:noop,
});
console.log("Lango OK");
