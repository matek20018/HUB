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
    for(const rng of [1,2,3]){
      select("lvl",{rng});
      for(const tab of tabs){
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
