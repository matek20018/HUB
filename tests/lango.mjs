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
  assert.equal(state.tab,"daily");
  assert.match(main.innerHTML,/Sesja dnia/);
  // Zegar nie startuje po samym wejściu do aplikacji. HUB otrzymuje ten sam czas.
  const now=Date.now;
  let ms=now(),credited=0,offscreen=false;
  Date.now=()=>ms;
  window.frameElement={id:'langoFrame',closest:()=>offscreen};
  window.parent={recordLangoSeconds:n=>credited+=n};
  const touch=()=>document.pointerdown({isTrusted:true});
  ms+=70000;timerTick();assert.equal(credited,0);
  document.click({isTrusted:false});assert.equal(timer.id,null);
  touch();ms+=2345;timerTick();assert.equal(credited,2);
  ms+=655;touch();ms+=80000;timerTick();
  assert.equal(timer.id,null);assert.equal(credited,63);
  assert.equal(document.getElementById('timer').textContent,'01:03');
  touch();ms+=2100;document.hidden=true;document.visibilitychange();
  ms+=100000;touch();timerTick();assert.equal(credited,65);
  document.hidden=false;document.visibilitychange();
  offscreen=true;touch();ms+=5000;timerTick();assert.equal(credited,65);
  offscreen=false;touch();ms+=2900;window.blur();ms+=60000;timerTick();
  assert.equal(credited,68);assert.equal(timer.ms,68000);
  Date.now=now;
  const [miss,correct]=ruCompare('я читать книгу','Я читаю книгу');
  assert.equal(miss,'Я <u>читать</u> книгу.');
  assert.equal(correct,'Я <u>читаю</u> книгу.');
  assert.deepEqual(ruCompare('я книгу','Я читаю книгу'),['Я книгу.','Я <u>читаю</u> книгу.']);
  assert.equal(ruCompare('я я читаю книгу','Я читаю книгу')[0],'Я <u>я</u> читаю книгу.');
  const date=todayStr(),activity=()=>loadStore().ruActivity?.[date]||0;
  const ago=n=>{const d=new Date();d.setDate(d.getDate()-n);return todayStr(d)};
  const legacy={daily:{ru:{date:ago(1),counts:{cards:10,build:2}}}};
  assert.deepEqual(ruHistory(legacy),{[ago(1)]:12});
  assert.deepEqual(ruHistory({...legacy,ruActivity:{[ago(30)]:5,[ago(29)]:3,[ago(1)]:17}}),{[ago(29)]:3,[ago(1)]:17});
  openTab('stats');
  assert.equal(activity(),0);
  assert.match(main.innerHTML,/Brak ocen/);
  assert.match(main.innerHTML,/Dziś · Brak zapisów/);
  assert.equal(main.innerHTML.match(/class="ru-ring"/g).length,3);
  assert.equal(main.innerHTML.match(/class="ru-bar"/g).length,ruLibrary.size+Object.keys(ruLabels).length);
  assert.equal(main.innerHTML.match(/<button data-heat/g).length,30);
  assert.doesNotMatch(main.innerHTML,/NaN|Infinity|undefined/);
  assert.equal(ruPct(4,5),'80%');assert.equal(ruPct(0,0),'—');
  const ruTabs=sections().flatMap(s=>s.tabs);
  for(const id of ["guide","missing","errors","review"])assert(!ruTabs.includes(id));
  const select=(id,data)=>document.getElementById(id).click({target:{closest:()=>({dataset:data})}});
  const tabs=SECTIONS.flatMap(s=>s.tabs);
  assert.deepEqual([...tabs].sort(),TABS.map(t=>t.id).sort());
  for(const l of ["es","ru"]){
    select("langToggle",{l});
    for(const rng of l==='ru'?[1]:[1,2,3]){
      select("lvl",{rng});
      for(const tab of sections().flatMap(s=>s.tabs)){
        select("tabs",{tab});
        assert.equal(state.tab,tab);
        assert.match(main.innerHTML,/<h1>/,l+" "+rng+" "+tab);
        assert.ok(!main.innerHTML.includes("undefined"),l+" "+rng+" "+tab);
      }
      if(l==="es")assert.equal(dlgPool().length,DLG[l].filter(d=>d.lvl<=rng).length);
    }
    select("sections",{sec:"practice"});
    assert.equal(state.tab,"cards");
    if(l==="ru")break;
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
  const order=sections().find(s=>s.id==="practice").tabs;
  assert.deepEqual(order.slice(0,3),["cards","srs","gen"]);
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
  for(const [s] of ruPhrases)checkPronunciation(s);
  for(const t of [0,1,2])for(const q of ruVerbPool(t,ruVerbs,true))checkPronunciation(q.s);
  for(const v of ruVerbs)checkPronunciation(v.inf);
  for(const q of ruExamples.flat())checkPronunciation(q.s);
  for(const {t} of ruWords.values())checkPronunciation(t);
  for(let n=0;n<=1000;n++)checkPronunciation(ruNumber(n));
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
        assert.doesNotMatch(q.s+q.p,/undefined|_|NaN/);
        assert.match(q.s,/^[а-яё -]+$/i);
        assert(html.replace(/<[^>]*>/g,"").includes(q.ru));
      }
    }
  }
  const contexts=ruVerbPool(0,[go],true);
  assert(contexts.length>7);
  const sample=ruVerbQuestion(go,0,1);
  sample.words=sample.s.split(" ");
  assert(ruValid(sample,["домой","ты","идёшь"]));
  assert(!ruValid(sample,["ты","иду","домой"]));
  for(const [k,qs] of ruExamples.entries()){
    ruUI.lesson=k;openTab('course');
    assert(main.innerHTML.includes(ruLessons[k][1]));
    ruAction('practice');
    assert.equal(ruUI.q.lesson,k);
  }
  for(let d=1;d<=3;d++){
    openTab('dialogs');ruAction('difficulty:'+d);
    assert(dlgPool().length&&dlgPool().every(i=>DLG.ru[i].lvl===d));
    openTab('gen');ruUI.topic='';
    for(const m of Object.keys(ruModes)){
      ruAction("mode:"+m);ruAction('difficulty:'+d);
      assert.equal(loadStore().ruPrefs[m],d);
      for(const topic of ['',...ruTopics.map((_,i)=>String(i))]){
        ruUI.topic=topic;ruAction('next');
        const q=ruUI.q;
        assert.equal(q.mode,m);
        if(q.opts){
          assert(q.opts.includes(q.answer));
          assert.equal(new Set(q.opts).size,q.opts.length);
          if(m==='missing')assert.equal(q.opts.length,[0,3,4,6][d]);
        }
        if(q.words)assert(ruValid(q,q.words));
        assert.doesNotMatch(main.innerHTML,/undefined|<input|Powiedz/);
      }
      ruAction("help");assert(["course","verbs"].includes(state.tab));
      const before=ruUI.q;
      ruAction("back");assert.equal(ruUI.q,before);
    }
    openTab('drill');ruAction('difficulty:'+d);
    for(const t of [0,1,2]){
      ruAction('tense:'+t);
      assert(ruUI.q.opts.includes(ruUI.q.answer));
      assert.equal(ruUI.q.mode,t===0&&d===1?'end':'form');
    }
  }
  openTab("gen");ruAction('mode:listen');ruAction('difficulty:1');
  assert.doesNotMatch(main.innerHTML,/ru-phon/);
  ruAction('show');assert.match(main.innerHTML,/ru-phon/);
  ruAction('answer:'+ruUI.q.opts.indexOf(ruUI.q.answer));
  ruAction('mode:tiles');assert.equal(ruDifficulty(),3);
  ruAction('mode:listen');assert.equal(ruDifficulty(),1);
  assert(!('say' in ruModes));
  assert(!['брат','мама','сын'].some(t=>ruWords.has(t)));
  assert(ruWords.has('тридцать'));
  openTab("drill");openTab("verbs");ruAction("tense:2");ruAction("train");
  assert.equal(ruUI.q.tense,2);
  ruUI.focus="идти";ruAction("difficulty:1");
  let q=ruUI.q;
  assert(q.gap.includes("ид___"));
  assert(q.opts.includes("ёшь")&&q.opts.includes("у"));
  ruAction("answer:"+q.opts.findIndex(w=>w!==q.answer));
  const afterAnswer=activity();
  assert.equal(state.srs.ru[sentence(q.s)],undefined);
  assert.equal(ruDue().length,0);
  const t=[...ruWords.keys()][2];
  srsMiss(t); // tylko karta słownictwa może utworzyć powtórkę
  assert.equal(loadStore().stats.ru.forms.n,1);
  ruAction("answer:0");assert.equal(loadStore().stats.ru.forms.n,1);
  openTab("cards");
  assert.notEqual(ruUI.card.t,t);
  assert.match(document.getElementById('tabs').innerHTML,/Powtórki SRS · 1/);
  assert.equal(ruNext()[0],'srs');
  openTab('srs');
  ruAction('skip');assert.equal(state.tab,'daily');
  assert.equal(ruDue().length,1);assert.equal(activity(),afterAnswer);
  openTab('cards');
  const original=ruUI.card,base=ruMastered(ruWords);
  ruAction('skip');assert.notEqual(ruUI.card.t,original.t);
  ruAction('prev');assert.equal(ruUI.card.t,original.t);
  const direction=value=>main.onchange({target:{dataset:{ruSelect:'direction'},value}});
  direction('ru');assert.equal(loadStore().ruPrefs.direction,'ru');
  assert(main.innerHTML.split('fc-face fc-back')[0].includes('lang="ru">'+esc(original.t)+'</div>'));
  direction('mix');const coin=ruReverse(ruUI.card);
  ruAction('flip');assert.equal(ruReverse(ruUI.card),coin);
  direction('pl');assert.equal(state.fcFlip,false);
  assert.equal(activity(),afterAnswer);
  ruAction('flip');ruAction('remember');
  assert.equal(ruMastered(ruWords),base+1);assert.equal(ruCount('fresh'),1);
  ruAction('prev');assert.equal(ruUI.card.t,original.t);
  ruAction('flip');ruAction('remember');assert.equal(activity(),afterAnswer+1);
  ruAction('undo');
  assert.equal(ruUI.card.t,original.t);assert(state.fcFlip);
  assert.equal(loadStore().srs.ru[original.t],undefined);
  assert.equal(ruMastered(ruWords),base);assert.equal(ruCount('fresh'),0);
  assert.equal(activity(),afterAnswer);
  const words=[...ruWords.keys()].slice(0,2);
  state.srs.ru[t].due=todayDay()-1; // starsza powtórka ma pierwszeństwo
  for(const w of words)srsMiss(w);
  openTab("srs");
  assert.equal(ruUI.card.t,t);
  assert.equal(ruUI.card.p,ruWords.get(t).p);
  assert.match(main.innerHTML,/1 \/ 3/);
  ruAction("remember");assert.equal(ruCount('srs'),0);
  assert.equal(activity(),afterAnswer);
  ruAction('skip');ruAction('prev');assert.equal(ruUI.card.t,t);
  assert.equal(activity(),afterAnswer);
  ruAction("flip");ruAction("again");assert.equal(ruCount('srs'),0);
  assert.equal(activity(),afterAnswer+1);
  for(let j=0;j<2;j++){
    assert.notEqual(ruUI.card.t,t);
    ruAction("flip");ruAction("remember");
  }
  assert.equal(ruUI.card.t,t);
  const manual=ruMastered(ruWords);
  ruAction("flip");assert.match(main.innerHTML,/Umiem to · jutro/);ruAction("remember");
  assert.equal(loadStore().srs.ru[t].due,todayDay()+1);
  assert.equal(ruMastered(ruWords),manual+1);
  assert.equal(ruDue().length,0);
  assert.equal(ruCount('fresh'),0);assert.equal(ruCount('srs'),3);
  assert.match(main.innerHTML,/Brak zaległych/);assert(!ruUI.card);
  ruAction('undo');assert.equal(ruDue().length,1);assert.equal(ruCount('srs'),2);
  assert.equal(ruUI.card.t,t);ruAction('remember');
  for(const interval of [3,7,14,30]){
    state.srs.ru[t].due=todayDay();openTab("srs");assert.equal(ruUI.card.t,t);
    const before={...state.srs.ru[t]};
    ruAction('flip');assert(main.innerHTML.includes('za '+interval+' dni'));
    ruAction('again');ruAction('undo');assert.deepEqual(loadStore().srs.ru[t],before);
    ruAction("remember");
    assert.equal(state.srs.ru[t].due,todayDay()+interval);
  }
  const past=ruVerbQuestion(go,1,6),before=sentence(past.s);
  state.stats.ru['weak.'+past.key]={n:2,ok:0,left:2};
  ruMigrateErrors();assert.equal(state.srs.ru[before],undefined);
  state.srs.ru[before]={source:past.key,box:0,hits:0,misses:2,due:todayDay()};
  ruMigrateErrors();assert.equal(state.srs.ru[before].archived,true);
  assert.equal(ruDue().length,0);
  openTab("gen");ruAction('mode:tiles');
  q=ruUI.q;
  for(const w of q.words)ruAction('tile:'+q.bank.findIndex((x,i)=>x===w&&!q.chosen.includes(i)));
  ruAction('check');assert(q.ok);assert.equal(loadStore().stats.ru.tiles.n,1);
  ruAction('mode:read');
  for(let i=0;i<55;i++)ruScore('read',i>=5);
  assert.equal(loadStore().stats.ru.read.recent.length,50);
  assert(loadStore().stats.ru.read.recent.every(Boolean));
  openTab('dialogs');
  for(const [level,size] of [[1,8],[2,11],[3,8]]){
    openTab('dialogs');ruAction('difficulty:'+level);
    const options=dlgPool();
    assert.equal(options.length,size);
    for(const id of options){
      main.onchange({target:{dataset:{ruSelect:'dialog'},value:String(id)}});
      assert.equal(state.dlg.di,id);
      assert.equal(state.dlg.node,1);
      assert(main.innerHTML.includes(DLG.ru[id].title));
      const rows=DLG.ru[id].n;
      const walk=(i,path=[])=>{
        if(i===-1)return;
        assert(rows[i]&&!path.includes(i),'Błąd w dialogu '+id+' przy '+i);
        const r=rows[i],choices=r[0]==='y'?r[1]:[r.slice(1)];
        if(r[0]==='y'){
          assert(choices.some(x=>x[3]==='x'));
        }
        for(const [s,f,p,next] of choices){
          assert(s&&f&&p);
          assert.doesNotMatch(f,/[а-яё]/i);
          if(next!=='x')walk(next,[...path,i]);
        }
      };
      walk(0);
    }
    const prev=state.dlg.di;
    main.onchange({target:{dataset:{ruSelect:'dialog'},value:''}});
    assert.notEqual(state.dlg.di,prev);assert(options.includes(state.dlg.di));
  }
  const dialog=state.dlg,opts=DLG.ru[dialog.di].n[dialog.node][1];
  const beforeDialog=JSON.stringify(state.srs.ru);
  assert(!dlgChoose(opts.findIndex(o=>o[3]==='x')));
  assert.equal(JSON.stringify(state.srs.ru),beforeDialog);
  assert(dlgChoose(opts.findIndex(o=>o[3]!=='x')));
  assert.deepEqual(state.stats.ru.dialogs.recent,[false]);
  state.srs.ru={'брат':{box:4,hits:4,due:todayDay()}};state.known.ru.clear();
  ruMigrateErrors();
  assert.equal(state.srs.ru['брат'].archived,true);
  const [a,b]=ruLibrary.get('Spójniki');
  for(const [c,hits] of [[a,1],[b,4]]){
    state.srs.ru[c.t]={box:5,hits,due:todayDay()+10};
    state.known.ru.add(c.t);
  }
  ruMigrateErrors();
  assert.equal(ruTotal().split(' ')[0],'1');
  state.vocabCat='Spójniki';openTab('vocab');ruAction('categoryCards');
  assert.equal(ruUI.card.t,b.t);
  assert.match(main.innerHTML,/Do potwierdzenia/);
  assert.match(main.innerHTML,/Opanowane<\/span><small>1 \/ 10<\/small><strong>10%/);
  ruAction('flip');ruAction('remember');
  assert.equal(ruTotal().split(' ')[0],'2');
  assert.match(main.innerHTML,/Opanowane<\/span><small>2 \/ 10<\/small><strong>20%/);
  ruAction('undo');assert.match(main.innerHTML,/Opanowane<\/span><small>1 \/ 10/);
  ruAction('remember');
  assert.equal(state.srs.ru[b.t].due,todayDay()+10);
  for(let i=0;i<3;i++){
    assert(ruDeck().some(c=>c.t===ruUI.card.t));
    ruAction('flip');ruAction('again');
  }
  assert.equal(ruTotal().split(' ')[0],'2');
  assert(ruDue().length);
  // Cała sesja, łącznie z przerwą w połowie i kolejnym dniem.
  state.daily.ru=null;
  openTab('daily');
  assert.deepEqual(ruTasks.map(t=>t[0]),['srs','fresh','build','forms','listen']);
  assert.equal(ruNext()[0],'srs');
  const initialDue=ruDue().length;assert.equal(initialDue,3); // tylko trzy fiszki
  ruAction('step:srs');
  for(let j=0;j<initialDue;j++){ruAction('flip');ruAction('remember');}
  assert.equal(ruNext()[0],'fresh');
  assert.equal(ruCount('fresh'),0);
  assert.equal(ruDue().length,0);
  const beforeSession=activity();
  ruAction("step:fresh");
  assert.equal(ruUI.pile.length,10);
  const topic=state.daily.ru.freshTopics[0];
  assert.equal(state.daily.ru.freshTopics.length,1);
  assert(main.innerHTML.includes('Temat dnia'));
  assert(ruUI.pile.every(c=>ruLibrary.get(topic).some(w=>w.t===c.t)));
  for(let j=0;j<10;j++){
    if(j===4){initDaily();openTab("daily");ruAction("step:fresh");assert.equal(ruUI.pile.length,6);}
    assert.equal(state.daily.ru.freshTopics[0],topic);
    assert(ruLibrary.get(topic).some(w=>w.t===ruUI.card.t));
    assert(!state.srs.ru[ruUI.card.t]);
    ruAction('flip');ruAction('remember');
  }
  assert.equal(ruCount('fresh'),10);
  ruAction('undo');assert.equal(ruCount('fresh'),9);
  assert.equal(activity(),beforeSession+9);
  ruAction('remember');
  assert(ruUI.finished);
  assert.equal(ruNext()[0],'build');
  ruAction("step:build");
  for(let j=0;j<10;j++){
    if(j===2){initDaily();openTab("daily");ruAction("step:build");}
    const question=ruUI.q;
    assert.equal(question.mode,j%3===2?'missing':'tiles');
    if(question.mode==='missing'){
      assert.match(question.gap,/___/);
      ruAction('answer:'+question.opts.findIndex(x=>x!==question.answer));
      assert(!ruDue().some(c=>c.t===sentence(question.s)));
    }else ruRecord(question,true);
    if(j<9)ruAction("next");
  }
  const errors=ruDue().length;assert.equal(errors,0);
  assert.equal(ruNext()[0],'forms');
  for(const [id,,goal] of ruTasks.slice(3)){
    assert.equal(ruNext()[0],id);
    ruAction('step:'+id);
    for(let n=0;n<goal;n++){
      const current=ruUI.q;
      ruAction('answer:'+current.opts.indexOf(current.answer));
      assert.equal(ruCount(id),n+1);
      if(n<goal-1)ruAction("next");
    }
  }
  assert.equal(ruNext(),undefined);
  assert.equal(activity(),beforeSession+30+errors);
  openTab('stats');
  assert.match(main.innerHTML,/data-heat="4" aria-pressed="true"/);
  assert(main.innerHTML.includes('Dziś · '+activity()+' '));
  assert(main.innerHTML.includes('Spójniki</span><small>'));
  assert.equal(ruHistory(loadStore())[date],beforeSession+30+errors);
  const saved=state.stats.ru;
  state.stats.ru={read:{recent:[true,true,true,true,false]},listen:{recent:[false,false,true]},tiles:{recent:[true,true,false]}};
  const chart=ruStats();
  assert.match(chart,/--tone:var\(--ok\);--pct:80%/);
  assert.match(chart,/--tone:var\(--warn\);--pct:33/);
  assert.match(chart,/--tone:var\(--gold\);--pct:66/);
  assert.match(chart,/7 \/ 11 odp/);
  state.stats.ru=saved;
  assert.deepEqual(loadStore().daily.ru.counts,{srs:initialDue+errors,fresh:10,build:10,forms:5,listen:5});
  openTab("daily");assert.match(main.innerHTML,/Sesja ukończona/);
  state.daily.ru.date="2001-01-01";
  document.visibilitychange();
  assert.match(main.innerHTML,/0 z 30/);
  assert.equal(ruNext()[0],"fresh");assert.equal(ruCount("fresh"),0);
  assert.equal(state.daily.ru.freshTopics,undefined);
  // Jeżeli w zapamiętanym temacie zostały dwie karty, reszta pochodzi z kolejnego.
  const depleted=[...ruLibrary.keys()].find(t=>ruLibrary.get(t).filter(c=>!state.srs.ru[c.t]).length>2);
  const remaining=ruLibrary.get(depleted).filter(c=>!state.srs.ru[c.t]);
  assert(remaining.length>2);
  for(const c of remaining.slice(2))state.srs.ru[c.t]={box:5,due:todayDay()+30};
  state.daily.ru.freshTopics=[depleted];saveDaily();
  ruUI.category='Spójniki';ruStart('fresh');
  assert.equal(ruUI.pile.length,10);
  assert(ruUI.pile.slice(0,2).every(c=>c.dailyTopic===depleted));
  assert.equal(state.daily.ru.freshTopics.length,2);
  assert(ruUI.pile.slice(2).every(c=>c.dailyTopic===state.daily.ru.freshTopics[1]));
  assert.equal(new Set(ruUI.pile.map(c=>c.t)).size,10);
  for(const {t} of ruWords.values())state.srs.ru[t]={box:5,hits:5,due:todayDay()+30,manual:false};
  assert.equal(ruNext()[0],"build");
  openTab("srs");assert(!ruUI.card);assert.doesNotMatch(main.innerHTML,/Ćwicz dalej/);
  openTab("cards");assert.match(main.innerHTML,/Ćwicz dalej/);
  ruAction("extra");const bonus=ruUI.card.t;
  ruAction("flip");ruAction("remember");
  assert.equal(state.srs.ru[bonus].due,todayDay()+30);
  select("langToggle",{l:"zh"});
  assert.match(main.innerHTML,/Chiński/);
  state.zhMode="cards";render();
  assert.equal(state.zhDeck.length,CHINA.length);
  select('langToggle',{l:'ru'});
  openTab('gen');main.offsetTop=80;
  for(const mode of Object.keys(ruModes)){
    const start=spoken.length;
    ruAction('mode:'+mode);
    const q=ruUI.q;
    if(mode==='listen'){
      assert.equal(spoken.length,start+1);
      assert.equal(spoken.at(-1).text,sentence(q.s));
      ruAction('show');render();assert.equal(spoken.length,start+1);
      ruAction('play');assert.equal(spoken.length,start+2);
    }
    window.scrollY=145;
    if(q.words){
      const wrong=q.bank.findIndex(w=>!q.words.includes(w));
      assert(wrong>=0);
      ruAction('tile:'+wrong);ruAction('check');
      assert(main.innerHTML.includes(esc(sentence(q.bank[wrong]))));
    }else ruAction('answer:'+q.opts.findIndex(x=>x!==q.answer));
    assert(q.done&&!q.ok);
    assert.match(main.innerHTML,/Twoja odpowiedź.*Poprawna odpowiedź/s);
    assert.match(main.innerHTML,/<u>/);
    assert.equal(window.scrollY,145);
    assert.equal(main.style.minHeight,'775px');
    assert(!ruDue().some(c=>c.t===sentence(q.s)));
    const n=spoken.length;
    ruAction('next');
    assert.equal(spoken.length,n+Number(mode==='listen'));
    if(mode==='listen')assert.equal(spoken.at(-1).text,sentence(ruUI.q.s));
  }
  // Angielski korzysta ze wspólnego magazynu, ale ocenia wyłącznie zdania.
  const beforeRu=JSON.stringify(state.srs.ru),beforeEs=JSON.stringify(state.srs.es);
  select('langToggle',{l:'en'});
  assert.equal(state.tab,'notes');
  assert.deepEqual(sections().map(x=>x.id),['notes','practice','repeat']);
  assert.equal(enAll.length,54);
  assert.equal(new Set(enAll.map(q=>q.id)).size,enAll.length);
  const clickEn=action=>main.onclick({target:{closest:()=>({dataset:{en:String(action)}})}});
  const answerEn=correct=>clickEn(en.q.options.findIndex(v=>(v===en.q.answer)===correct));
  for(const [i,t] of enTopics.entries()){
    select('sections',{sec:'notes'});
    main.onchange({target:{dataset:{ruSelect:'notes'},value:String(i)}});
    assert.match(main.innerHTML,/<table /);
    assert.match(main.innerHTML,/<details>/);
    assert.doesNotMatch(main.innerHTML,/undefined|NaN/);
    assert.equal(enNoteTones[i].length,t.items.length);
    for(const [j,q] of t.items.entries())
      assert(main.innerHTML.includes('<article data-tone="'+enNoteTones[i][j]+'"><strong>'+q.label+'</strong>'));
    if(i===0){
      assert.doesNotMatch(main.innerHTML,/pionowa kreska/);
      assert.match(main.innerHTML,/will \+ I forma/);
      assert.match(main.innerHTML,/have\/has \+ III forma/);
      assert.equal(main.innerHTML.match(/data-time="/g).length,12);
      for(const [time,q] of t.items.entries()){
        main.onclick({target:{closest:()=>({dataset:{time:String(time)}})}});
        assert(main.innerHTML.includes('data-tone="'+(time%4)+'"><h2>'+q.label+'</h2>'));
        assert.equal(main.innerHTML.match(/aria-pressed="true"/g).length,1);
        assert(main.innerHTML.includes('class="en-axis"'));
      }
    }
    if(i===2)assert.match(main.innerHTML,/en-pyramid.*>AT<.*>ON<.*>IN<.*Transport.*>BY</s);
    for(const q of t.items){
      assert(q.label&&q.rule&&q.options.every(Boolean));
      assert.equal(q.prompt.split('_').length,2);
      assert.equal(new Set(q.options).size,3);
      assert(main.innerHTML.includes(enExample(q)));
    }
    clickEn('train');
    assert.equal(en.queue.length,10);
    assert(en.queue.every(q=>t.items.includes(q)));
    assert.equal(new Set(en.queue).size,10);
    while(en.q){
      const q=en.q;
      answerEn(true);assert(main.innerHTML.includes(q.rule));clickEn('next');
    }
    assert.match(main.innerHTML,/Seria ukończona/);
  }
  assert.equal(enDue().length,0);
  main.onchange({target:{dataset:{ruSelect:'practice'},value:''}});
  const failed=en.q.id;
  answerEn(false);answerEn(false);
  assert.equal(loadStore().srs.en[failed].misses,1);
  select('langToggle',{l:'es'});saveSrs();
  assert.equal(loadStore().srs.en[failed].due,todayDay());
  select('langToggle',{l:'en'});
  select('bottomnav',{sec:'repeat'});
  assert.equal(en.q.id,failed);
  answerEn(false);clickEn('next');assert.equal(en.q.pick,undefined);
  for(const [i,days] of [1,3,7,14,30].entries()){
    if(i){state.srs.en[failed].due=todayDay();openTab('repeat');}
    answerEn(true);clickEn('next');
    assert.equal(loadStore().srs.en[failed].due,todayDay()+days);
    assert.match(main.innerHTML,/Brak powtórek/);
  }
  assert.equal(JSON.stringify(state.srs.ru),beforeRu);
  assert.equal(JSON.stringify(state.srs.es),beforeEs);
  select('langToggle',{l:'ru'});
  assert.equal(state.tab,'daily');

};
const appSpoken=[];
runInNewContext(source+"\n("+checks.toString()+")()",{
  document,window:{...element(),scrollY:0,innerHeight:710,scrollTo(pos,y){this.scrollY=y??pos.top}},assert,requestAnimationFrame:fn=>fn(),
  localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},
  spoken:appSpoken,SpeechSynthesisUtterance:class{constructor(text){this.text=text}},
  speechSynthesis:{cancel:noop,speak(u){this.last=u;appSpoken.push(u)}},appSpoken,
  setInterval:()=>1,clearInterval:noop,setTimeout:noop,
});
console.log("Lango OK");
