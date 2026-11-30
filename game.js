/* Krónikák útja — statikus, helyben futó játék. Nincs hálózati kérés. */
(() => {
  'use strict';
  const DATA = window.KRONIKA_DATA;
  if (!DATA || !Array.isArray(DATA.questions)) throw new Error('A történelmi kérdések nem töltődtek be.');
  const KEY = 'kronikak-utja-v1';
  const WORLD_W = 2075;
  const WORLD_H = 730;
  const SPEED = 400;
  const ids = id => document.getElementById(id);
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const byId = id => DATA.questions.find(q => q.id === id);
  const questionsPerPage = page => DATA.questions.filter(q => q.page === page).length;
  const chapterTitles = ['I. LAP · TÖRVÉNYEK ÉS REND', 'II. LAP · KORONA ÉS EGYHÁZ', 'III. LAP · HŐSÖK ÉS EMLÉKEK'];
  const sealSpots = [{page:1,x:620,y:622},{page:2,x:1309,y:622},{page:3,x:1995,y:622}];
  const state = { started: false, mode: 'practice', level: 'normal', code: '', answers: {}, seals: [], x: 125, y: 534, activeId: null, auto: null, muted: true, completed: false };
  const held = new Set();
  const stage = ids('viewport');
  const world = ids('world');
  const hero = ids('hero');
  const stationContainer = ids('stations');
  const questionDialog = ids('questionDialog');
  const startDialog = ids('startDialog');
  const resultDialog = ids('resultDialog');
  const helpDialog = ids('helpDialog');
  let zoom = 1;
  let lastFrame = 0;
  let audioContext = null;
  let toastTimer = 0;
  let loadedSave = null;

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ version: 1, mode: state.mode, level: state.level,
        code: state.code, answers: state.answers, seals: state.seals, x: state.x, y: state.y, completed: state.completed }));
    } catch (_) { /* Tiltott/teli helyi tár esetén a játék ettől még működik. */ }
  }
  function getSave() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (data.version !== 1 || !['practice','exam'].includes(data.mode) ||
          !['easy','normal','hard'].includes(data.level) || !data.answers ||
          typeof data.answers !== 'object' || Array.isArray(data.answers)) return null;
      const answers = {};
      for (const q of DATA.questions) {
        const a = data.answers[q.id];
        if (a && Number.isInteger(a.selected) && a.selected >= 0 && a.selected < 3) {
          answers[q.id] = { selected: a.selected };
        }
      }
      const seals = Array.isArray(data.seals) ? [...new Set(data.seals)].filter(p => [1,2,3].includes(p) && DATA.questions.filter(q=>q.page===p).every(q=>answers[q.id])) : [];
      return { mode:data.mode, level:data.level, code: sanitizeCode(data.code || ''),
        answers, seals, x:clamp(Number(data.x) || 125,60,WORLD_W-65),
        y:clamp(Number(data.y) || 534,140,WORLD_H-75),
        completed: Object.keys(answers).length === DATA.questions.length && seals.length === 3 };
    } catch (_) { return null; }
  }
  function sanitizeCode(text) { return String(text).replace(/[^A-Za-z0-9-]/g,'').slice(0,12); }
  function countAnswered() { return Object.keys(state.answers).length; }
  function isDone(q) { return Object.prototype.hasOwnProperty.call(state.answers,q.id); }
  function answeredForPage(page) { return DATA.questions.filter(q => q.page === page && isDone(q)).length; }
  function correctCount() { return DATA.questions.filter(q => isDone(q) && state.answers[q.id].selected === q.king).length; }
  function currentPage() { return state.x < 695 ? 1 : state.x < 1385 ? 2 : 3; }
  function allAnswered() { return countAnswered() === DATA.questions.length; }
  function allSeals() { return state.seals.length === 3; }
  function isModalOpen() { return [startDialog,questionDialog,resultDialog,helpDialog].some(d => d.open); }

  function showToast(message) {
    const note = ids('movementNote');
    note.textContent = message;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { note.textContent = 'Keresd a fénylő, számozott töredékeket!'; }, 3000);
  }
  function sound(frequency = 440, duration = .16) {
    if (state.muted) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      audioContext ||= new Ctx();
      if (audioContext.state === 'suspended') audioContext.resume();
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = 'sine'; oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(.0001,audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(.075,audioContext.currentTime+.02);
      gain.gain.exponentialRampToValueAtTime(.0001,audioContext.currentTime+duration);
      oscillator.connect(gain).connect(audioContext.destination);
      oscillator.start(); oscillator.stop(audioContext.currentTime+duration+.02);
    } catch (_) { /* Opcionális hang. */ }
  }

  function createStations() {
    stationContainer.replaceChildren();
    DATA.questions.forEach((q,index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'station';
      button.style.left = `${q.x}px`;
      button.style.top = `${q.y}px`;
      button.dataset.qid = q.id;
      button.setAttribute('aria-label', `${index+1}. krónikatöredék: ${q.title}. Kattints, hogy odasétálj.`);
      const glow = document.createElement('span'); glow.className = 'station-glow';
      const disc = document.createElement('span'); disc.className = 'station-disc'; disc.textContent = '✦';
      const name = document.createElement('span'); name.className = 'station-title'; name.textContent = `${index+1}. ${q.title}`;
      button.append(glow,disc,name);
      button.addEventListener('click', () => goToStation(q.id));
      stationContainer.append(button);
    });
    sealSpots.forEach(item => {
      const button=document.createElement('button');button.type='button';button.className='seal-station';
      button.style.left=`${item.x}px`;button.style.top=`${item.y}px`;button.dataset.seal=String(item.page);
      button.setAttribute('aria-label',`${item.page}. királyi pecsét összegyűjtése`);
      button.innerHTML='<span class="seal-station-disc">✠</span><span class="seal-station-label">KIRÁLYI PECSÉT</span>';
      button.addEventListener('click',()=>goToSeal(item.page));
      stationContainer.append(button);
    });
  }
  function renderState() {
    const answered = countAnswered();
    ids('progressText').textContent = `${answered} / ${DATA.questions.length} töredék`;
    ids('progressFill').style.width = `${answered / DATA.questions.length * 100}%`;
    ids('progressBar').setAttribute('aria-valuenow',String(answered));
    ids('progressBar').setAttribute('aria-valuemax',String(DATA.questions.length));
    const modeName = state.mode === 'exam' ? '⚔ Krónikáspróba' : '✦ Felfedező mód';
    const lvl = { easy:'Kezdő',normal:'Haladó',hard:'Mester' }[state.level];
    ids('modeLabel').textContent = state.started ? `${modeName} · ${lvl}` : 'A krónika még zárva';
    ids('missionText').textContent = allAnswered() ? (allSeals()?'A három királyi pecsét is a helyén van!':'Mind a 18 töredék a helyén van. Gyűjtsd össze a pecséteket!') : 'Állítsd helyre a három király krónikáját!';
    DATA.questions.forEach(q => {
      const node = $(`.station[data-qid="${q.id}"]`);
      node.classList.toggle('done',isDone(q));
      $('.station-disc',node).textContent = isDone(q) ? '✓' : '✦';
      const i = DATA.questions.indexOf(q)+1;
      node.setAttribute('aria-label', `${i}. krónikatöredék: ${q.title}. ${isDone(q)?'Elkészült.':'Még nincs megoldva.'}`);
    });
    [1,2,3].forEach(page => {
      const s = ids(`seal-${page}`);
      const collected = state.seals.includes(page);
      const spot = $(`.seal-station[data-seal="${page}"]`);
      if(spot) spot.hidden = collected || answeredForPage(page)!==questionsPerPage(page);
      s.classList.toggle('acquired',collected);
      s.setAttribute('aria-label',`${page}. pecsét: ${collected?'megszerezve':'még nincs meg'}`);
    });
    updateLocation();
  }
  function updateLocation() {
    const page = currentPage();
    ids('locationName').textContent = chapterTitles[page-1];
    $$('[data-page]').forEach(button => button.classList.toggle('active',Number(button.dataset.page) === page));
  }
  function moveHero() {
    hero.style.left = `${state.x}px`;
    hero.style.top = `${state.y}px`;
    const sw = stage.clientWidth, sh = stage.clientHeight;
    zoom = Math.min(1,sh/WORLD_H);
    const mapWidth = WORLD_W*zoom, mapHeight = WORLD_H*zoom;
    const camX = clamp(state.x*zoom - sw*.44,0,Math.max(0,mapWidth-sw));
    const camY = (sh - mapHeight) / 2;
    world.style.transform = `translate(${-camX}px,${camY}px) scale(${zoom})`;
    updateLocation();
  }
  function nextUnanswered() {
    const unanswered = DATA.questions.filter(q => !isDone(q));
    if (!unanswered.length) return null;
    return unanswered.sort((a,b) => Math.hypot(a.x-state.x,a.y-state.y)-Math.hypot(b.x-state.x,b.y-state.y))[0];
  }
  function goToStation(id) {
    if (!state.started || isModalOpen()) return;
    const q = byId(id);
    if (!q) return;
    if (isDone(q)) { showToast('Ezt a töredéket már helyreállítottad.'); return; }
    const near = Math.hypot(q.x-state.x,q.y-state.y) < 105;
    if (near) { openQuestion(q); return; }
    state.auto = { x:clamp(q.x+70,60,WORLD_W-60), y:clamp(q.y+64,145,WORLD_H-80), id:q.id };
    showToast('A krónikás útnak indult a kiválasztott töredékhez…');
  }
  function goToSeal(page) {
    if(!state.started || isModalOpen() || state.seals.includes(page)) return;
    if(answeredForPage(page)!==questionsPerPage(page)){showToast('A pecsét akkor jelenik meg, ha a lap összes töredékét megoldottad.');return;}
    const spot=sealSpots[page-1];
    if(Math.hypot(state.x-spot.x,state.y-spot.y)<110){collectSeal(page);return;}
    state.auto={x:clamp(spot.x+64,60,WORLD_W-60),y:clamp(spot.y+50,150,WORLD_H-75),sealPage:page};
    showToast('A krónikás a királyi pecsét felé siet…');
  }
  function collectSeal(page) {
    if(state.seals.includes(page) || answeredForPage(page)!==questionsPerPage(page))return;
    state.seals.push(page);state.seals.sort();save();renderState();sound(790,.28);
    showToast(`✠ Megszerezted a(z) ${page}. királyi pecsétet!`);
    if(allAnswered() && allSeals())finishGame();
  }
  function moveToPage(page) {
    if (!state.started || isModalOpen()) return;
    state.auto = { x:[330,1016,1708][page-1], y:500, id:null };
    showToast(`Úton a(z) ${page}. krónikalaphoz…`);
  }
  function nearQuestion() {
    return DATA.questions.filter(q => !isDone(q)).map(q => ({ q, d:Math.hypot(q.x-state.x,q.y-state.y) }))
      .sort((a,b) => a.d-b.d)[0];
  }
  function frame(timestamp) {
    const dt = Math.min(.04,(timestamp-lastFrame)/1000 || 0); lastFrame = timestamp;
    let moving = false;
    if (state.started && !isModalOpen() && !state.completed) {
      const axis = {x:0,y:0};
      if (held.has('arrowleft') || held.has('a') || held.has('left')) axis.x--;
      if (held.has('arrowright') || held.has('d') || held.has('right')) axis.x++;
      if (held.has('arrowup') || held.has('w') || held.has('up')) axis.y--;
      if (held.has('arrowdown') || held.has('s') || held.has('down')) axis.y++;
      if (axis.x || axis.y) {
        state.auto = null;
        const len = Math.hypot(axis.x,axis.y);
        state.x += axis.x/len*SPEED*dt; state.y += axis.y/len*SPEED*dt;
        moving = true;
      } else if (state.auto) {
        const dx = state.auto.x-state.x,dy = state.auto.y-state.y;
        const d = Math.hypot(dx,dy);
        const step = SPEED*dt;
        if (d <= Math.max(step,2)) {
          state.x = state.auto.x; state.y = state.auto.y;
          const endId = state.auto.id;
          const endSeal = state.auto.sealPage;
          state.auto = null;
          if (endId) openQuestion(byId(endId));
          if (endSeal) collectSeal(endSeal);
          save();
        } else { state.x += dx/d*step;state.y += dy/d*step;moving = true; }
      }
      state.x = clamp(state.x,60,WORLD_W-60);
      state.y = clamp(state.y,150,WORLD_H-75);
    }
    hero.classList.toggle('moving',moving);
    moveHero();
    requestAnimationFrame(frame);
  }

  // A válaszok rögzített sorrendben állnak; a kezdő szinten a helyes mellé egy téves kerül.
  function optionsFor(q,level) {
    if (level !== 'easy') return [0,1,2];
    const distractor = (q.king+(DATA.questions.indexOf(q)%2 ? 2 : 1))%3;
    return DATA.kings.map((_,i) => i).filter(i => i === q.king || i === distractor);
  }
  function openQuestion(q) {
    if (!q || isDone(q) || isModalOpen() || !state.started) return;
    state.auto = null; held.clear(); state.activeId = q.id;
    ids('questionCount').textContent = `${String(DATA.questions.indexOf(q)+1).padStart(2,'0')} / ${DATA.questions.length}`;
    ids('questionFolio').textContent = `${q.page}. KRÓNIKALAP · ELVESZETT TÖREDÉK`;
    ids('questionTitle').textContent = q.title;
    ids('questionPrompt').textContent = q[state.level];
    ids('feedback').hidden = true;
    ids('feedback').className = 'feedback';
    ids('feedback').textContent = '';
    ids('closeQuestion').hidden = false;
    ids('continueQuestion').hidden = true;
    const answers = ids('answerChoices'); answers.replaceChildren();
    optionsFor(q,state.level).forEach((king,index) => {
      const button = document.createElement('button'); button.type = 'button';button.className = 'answer-btn';
      const letter = document.createElement('span'); letter.className='answer-letter'; letter.textContent=String.fromCharCode(65+index);
      const text = document.createElement('span'); text.textContent=DATA.kings[king];
      button.append(letter,text);
      button.dataset.king = String(king);
      button.addEventListener('click',() => recordAnswer(q,king));
      answers.append(button);
    });
    questionDialog.showModal();
    $('.answer-btn',answers)?.focus();
    sound(520,.12);
  }
  function recordAnswer(q,chosen) {
    if (!state.activeId || state.activeId !== q.id || isDone(q)) return;
    state.answers[q.id] = { selected:chosen };
    save();renderState();
    const success = chosen === q.king;
    $$('.answer-btn',ids('answerChoices')).forEach(button => {
      button.disabled = true;
      if (state.mode === 'practice') {
        if (Number(button.dataset.king) === q.king) button.classList.add('correct');
        else if (Number(button.dataset.king) === chosen) button.classList.add('wrong');
      }
    });
    const feedback = ids('feedback'); feedback.hidden = false;
    if (state.mode === 'practice') {
      feedback.classList.add(success?'good':'bad');
      const heading = document.createElement('strong');
      heading.textContent = success ? '✓ Nagyszerű, jól párosítottad!' : `✦ A helyes válasz: ${DATA.kings[q.king]}`;
      const text = document.createElement('span');text.textContent = q.fact;
      feedback.append(heading,text);
    } else {
      feedback.textContent = '✓ Válasz rögzítve. A megoldást a krónika végén láthatod.';
    }
    ids('closeQuestion').hidden = true;
    ids('continueQuestion').hidden = false;
    ids('continueQuestion').textContent = allAnswered() ? 'A krónika lezárása →' : 'Vissza a krónikához →';
    ids('continueQuestion').focus();
    sound(success && state.mode === 'practice' ? 660 : 460,.15);
  }
  function leaveQuestion() {
    try { window.speechSynthesis?.cancel(); } catch (_) { /* Nem támogatott. */ }
    if (questionDialog.open) questionDialog.close();
    const done = allAnswered();
    state.activeId = null;
    if (done && allSeals()) finishGame();
    else { stage.focus({preventScroll:true}); showToast(done?'A töredékek készen vannak! Vedd fel a fénylő királyi pecséteket.':'Keress egy következő krónikatöredéket!'); }
  }
  function finishGame() {
    if (!allAnswered() || !allSeals()) return;
    state.completed = true; save();renderState();showResult();
  }
  function resultRows() {
    return DATA.questions.map((q,i) => ({ no:i+1, title:q.title, given:DATA.kings[state.answers[q.id]?.selected] || 'Nincs válasz',
      correct:DATA.kings[q.king], ok:state.answers[q.id]?.selected === q.king, page:q.page }));
  }
  function showResult() {
    if (!allAnswered()) return;
    const n = correctCount(), total = DATA.questions.length;
    const percent = Math.round(n/total*100);
    ids('scoreNumber').textContent = `${n} / ${total}`;
    ids('scorePercent').textContent = `${percent}%`;
    ids('resultSummary').textContent = state.mode === 'exam'
      ? 'A krónikáspróba véget ért. Most megnézheted, melyik válasz volt helyes.'
      : 'Helyreállítottad a három lapot. Nézd meg, hány királyi történetet ismertél fel elsőre!';
    const stats = ids('resultStats');stats.replaceChildren();
    const entries = [
      state.code ? `Játékoskód: ${state.code}` : 'Játékoskód: nincs megadva',
      `Mód: ${state.mode === 'exam' ? 'Krónikáspróba' : 'Felfedező'}`,
      `Szint: ${{easy:'Kezdő',normal:'Haladó',hard:'Mester'}[state.level]}`,
      `Pecsétek: ${state.seals.length}/3`
    ];
    entries.forEach(entry => { const el=document.createElement('span');el.textContent=entry;stats.append(el); });
    const table = document.createElement('table');
    const thead = document.createElement('thead');
    const hr = document.createElement('tr');
    ['#','Krónikatöredék','Válaszod','Helyes uralkodó','Eredmény'].forEach(text => {
      const th = document.createElement('th');th.textContent=text;th.setAttribute('scope','col');hr.append(th);
    });thead.append(hr);table.append(thead);
    const tbody=document.createElement('tbody');
    resultRows().forEach(row => {
      const tr=document.createElement('tr');tr.className=row.ok?'good-row':'bad-row';
      [row.no,row.title,row.given,row.correct,row.ok?'✓ Helyes':'× Téves'].forEach(value => {
        const td=document.createElement('td');td.textContent=String(value);tr.append(td);
      });tbody.append(tr);
    });table.append(tbody);ids('resultTable').replaceChildren(table);
    if (!resultDialog.open) resultDialog.showModal();
    sound(784,.3);
  }
  function csvCell(value) {
    let v = String(value ?? '');
    if (/^[=+\-@]/.test(v)) v = "'"+v; // Táblázatkezelő-képletinjekció megelőzése.
    return '"'+v.replace(/"/g,'""')+'"';
  }
  function downloadCsv() {
    if (!allAnswered()) return;
    const lines = [
      ['Krónikák útja – A három király'],
      ['Játékoskód',state.code || 'nincs megadva'],
      ['Időpont',new Date().toLocaleString('hu-HU')],
      ['Játékmód',state.mode === 'exam'?'Krónikáspróba':'Felfedező'],
      ['Nehézség',{easy:'Kezdő',normal:'Haladó',hard:'Mester'}[state.level]],
      ['Helyes válaszok',correctCount(),DATA.questions.length],
      ['Százalék',`${Math.round(correctCount()/DATA.questions.length*100)}%`],
      [],
      ['Sorszám','Krónikatöredék','Tanuló válasza','Helyes válasz','Pont'],
      ...resultRows().map(r => [r.no,r.title,r.given,r.correct,r.ok?1:0])
    ];
    const content = '\ufeff'+lines.map(row=>row.map(csvCell).join(';')).join('\r\n');
    const blob = new Blob([content],{type:'text/csv;charset=utf-8'});
    const url=URL.createObjectURL(blob);
    const link=document.createElement('a');link.href=url;
    link.download=`kronikak-utja-${state.code||'jatekos'}-eredmeny.csv`;
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  function clearAndReopen() {
    if (state.started && !window.confirm('Új krónikát kezdesz? A mostani eredmények és az előrehaladás törlődnek ezen az eszközön.')) return;
    try { localStorage.removeItem(KEY); } catch (_) { /* Nincs helyi tár. */ }
    Object.assign(state,{started:false,mode:'practice',level:'normal',code:'',answers:{},seals:[],x:125,y:534,activeId:null,auto:null,completed:false});
    loadedSave = null;
    [resultDialog,questionDialog,helpDialog].forEach(d=>{if(d.open)d.close();});
    ids('resumeBox').hidden = true;
    ids('studentCode').value='';
    $('input[name="mode"][value="practice"]').checked=true;
    $('input[name="level"][value="normal"]').checked=true;
    renderState(); moveHero();
    startDialog.showModal();
  }
  function begin(saved=false) {
    if (saved && loadedSave) {
      Object.assign(state,loadedSave,{started:true,activeId:null,auto:null});
    } else {
      const mode = $('input[name="mode"]:checked')?.value;
      const level = $('input[name="level"]:checked')?.value;
      if (!['practice','exam'].includes(mode) || !['easy','normal','hard'].includes(level)) return;
      Object.assign(state,{started:true,mode,level,code:sanitizeCode(ids('studentCode').value),answers:{},seals:[],x:125,y:534,
        activeId:null,auto:null,completed:false});
    }
    if (startDialog.open) startDialog.close();
    renderState();moveHero();save();
    if (state.completed) showResult();
    else { stage.focus({preventScroll:true});showToast('A kaland elkezdődött! Keress egy krónikatöredéket.'); }
  }
  function installEvents() {
    ids('startBtn').addEventListener('click',()=>begin(false));
    ids('resumeBtn').addEventListener('click',()=>begin(true));
    ids('nextTask').addEventListener('click',()=>{ if (!state.started) return;const q=nextUnanswered();
      if(q)goToStation(q.id);else {const p=[1,2,3].find(p=>!state.seals.includes(p));if(p)goToSeal(p);else showResult();} });
    ids('newGame').addEventListener('click',clearAndReopen);
    ids('againBtn').addEventListener('click',clearAndReopen);
    ids('closeQuestion').addEventListener('click',leaveQuestion);
    ids('continueQuestion').addEventListener('click',leaveQuestion);
    ids('saveCsv').addEventListener('click',downloadCsv);
    ids('printResult').addEventListener('click',()=>window.print());
    ids('helpButton').addEventListener('click',()=>{if(isModalOpen())return;helpDialog.showModal();});
    ids('closeHelp').addEventListener('click',()=>helpDialog.close());
    ids('soundButton').addEventListener('click',()=>{
      state.muted = !state.muted;
      ids('soundButton').setAttribute('aria-pressed',String(!state.muted));
      ids('soundButton').setAttribute('aria-label',state.muted?'Hangeffektek bekapcsolása':'Hangeffektek kikapcsolása');
      if (!state.muted) sound(550,.12);
    });
    ids('readQuestion').addEventListener('click',()=>{
      if (!('speechSynthesis' in window)) { showToast('Ebben a böngészőben nincs felolvasási lehetőség.');return; }
      try { window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(`${ids('questionTitle').textContent}. ${ids('questionPrompt').textContent}. Válaszlehetőségek: ${$$('.answer-btn',ids('answerChoices')).map(b=>b.innerText).join('. ')}`);
        utterance.lang='hu-HU';utterance.rate=.87;window.speechSynthesis.speak(utterance);
      } catch (_) { showToast('A felolvasás most nem érhető el.'); }
    });
    $$('[data-page]').forEach(button=>button.addEventListener('click',()=>moveToPage(Number(button.dataset.page))));
    window.addEventListener('keydown',event=>{
      if (isModalOpen() || event.ctrlKey || event.metaKey || event.altKey) return;
      if (['INPUT','TEXTAREA'].includes(document.activeElement?.tagName)) return;
      const k=event.key.toLowerCase();
      if (['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d'].includes(k)) {
        // A fókuszált gombok szóköz/Enter viselkedését nem módosítjuk.
        held.add(k);event.preventDefault();
      } else if (k==='e') {
        const near=nearQuestion();
        if (near?.d <= 105) openQuestion(near.q);
        else showToast('Lépj közelebb egy világító töredékhez!');
      }
    });
    window.addEventListener('keyup',event=>held.delete(event.key.toLowerCase()));
    window.addEventListener('blur',()=>held.clear());
    $$('.dpad button').forEach(button=>{
      const direction=button.dataset.move;
      const release=()=>held.delete(direction);
      button.addEventListener('pointerdown',event=>{if(!isModalOpen()){event.preventDefault();state.auto=null;held.add(direction);button.setPointerCapture(event.pointerId);}});
      button.addEventListener('pointerup',release);
      button.addEventListener('pointercancel',release);
      button.addEventListener('lostpointercapture',release);
    });
    questionDialog.addEventListener('cancel',e=>{ e.preventDefault(); });
    resultDialog.addEventListener('cancel',e=>{e.preventDefault();});
    startDialog.addEventListener('cancel',e=>{e.preventDefault();});
    window.addEventListener('resize',moveHero);
    document.addEventListener('visibilitychange',()=>{if(document.hidden){held.clear();save();}});
    stage.addEventListener('pointerdown',event=>{if(event.target===stage)stage.focus({preventScroll:true});});
  }
  createStations();installEvents();renderState();moveHero();
  loadedSave=getSave();
  if (loadedSave) {
    ids('resumeBox').hidden=false;
    ids('resumeBtn').textContent=loadedSave.completed?'▶ Korábbi eredmény megnyitása':'▶ Korábbi játék folytatása';
  }
  startDialog.showModal();
  requestAnimationFrame(frame);
  // Korlátozott, csak tesztelésre szolgáló API (a játék eredményét nem módosítja).
  window.__kronikaTest = Object.freeze({ optionsFor, countAnswered, currentPage, sanitizeCode });
})();
