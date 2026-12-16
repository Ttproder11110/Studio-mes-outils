/* Studio — fonctionnalités du décompte et de la roue */
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const DEFAULT_OPTIONS = [
    { name: "Rouge", color: "#f06b78", weight: 50 },
    { name: "Bleu", color: "#6488f5", weight: 30 },
    { name: "Vert", color: "#55c99a", weight: 20 }
  ];
  const STORAGE_KEY = "studio-wheel-options-v2";
  let countdownTimer = null;
  let countdownTarget = null;
  let countdownStarted = null;
  let wheelOptions = loadOptions();
  let editingOptionIndex = null;
  let spinning = false;
  let wheelRotation = 0;

  function loadOptions() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (Array.isArray(saved) && saved.length >= 2) return saved;
    } catch (_) {}
    return DEFAULT_OPTIONS.map(item => ({ ...item }));
  }
  function saveOptions() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(wheelOptions)); if(window.StudioCloud?.ready) window.StudioCloud.uploadKey(STORAGE_KEY).catch(()=>{}); } catch (_) {}
  }

  /* Décompte */
  function initCountdown() {
    if (!$("startCountdown")) return;
    const dateInput = $("dateInput");
    const nameInput = $("eventName");
    const saved = (() => { try { return JSON.parse(localStorage.getItem("studio-countdown-v2")); } catch (_) { return null; } })();
    if (saved && saved.target) {
      dateInput.value = saved.target;
      nameInput.value = saved.name || "";
      beginCountdown(false);
    }
    $("startCountdown").addEventListener("click", () => beginCountdown(true));
    $("clearCountdown").addEventListener("click", clearCountdown);
  }
  function beginCountdown(announce) {
    const value = $("dateInput").value;
    if (!value) {
      $("countdownMessage").textContent = "Choisis une date et une heure avant de lancer le décompte.";
      $("dateInput").focus();
      return;
    }
    const target = new Date(value).getTime();
    if (!Number.isFinite(target)) {
      $("countdownMessage").textContent = "Cette date n'est pas valide.";
      return;
    }
    if (target <= Date.now()) {
      $("countdownMessage").textContent = "Choisis une date située dans le futur.";
      return;
    }
    countdownTarget = target;
    countdownStarted = Date.now();
    try { localStorage.setItem("studio-countdown-v2", JSON.stringify({ target: value, name: $("eventName").value.trim() })); if(window.StudioCloud?.ready) window.StudioCloud.uploadKey("studio-countdown-v2").catch(()=>{}); } catch (_) {}
    $("countdownTitle").textContent = $("eventName").value.trim() || "Ton événement approche";
    $("countdownMessage").textContent = "Décompte en cours — cette page peut rester ouverte.";
    if (countdownTimer) clearInterval(countdownTimer);
    updateCountdown();
    countdownTimer = setInterval(updateCountdown, 250);
  }
  function updateCountdown() {
    if (!countdownTarget) return;
    const diff = countdownTarget - Date.now();
    if (diff <= 0) {
      ["days","hours","minutes","seconds"].forEach(id => $(id).textContent = "00");
      $("countdownMessage").textContent = "Le moment est arrivé ! 🎉";
      if (countdownTimer) clearInterval(countdownTimer);
      countdownTimer = null;
      return;
    }
    const seconds = Math.floor(diff / 1000);
    $("days").textContent = String(Math.floor(seconds / 86400)).padStart(2,"0");
    $("hours").textContent = String(Math.floor(seconds % 86400 / 3600)).padStart(2,"0");
    $("minutes").textContent = String(Math.floor(seconds % 3600 / 60)).padStart(2,"0");
    $("seconds").textContent = String(seconds % 60).padStart(2,"0");
  }
  function clearCountdown() {
    if (countdownTimer) clearInterval(countdownTimer);
    countdownTimer = null; countdownTarget = null; countdownStarted = null;
    try { localStorage.removeItem("studio-countdown-v2"); } catch (_) {}
    $("dateInput").value = ""; $("eventName").value = "";
    $("countdownTitle").textContent = "En attente de ta date";
    $("countdownMessage").textContent = "Choisis une date future pour commencer.";
    ["days","hours","minutes","seconds"].forEach(id => $(id).textContent = "—");
  }

  /* Roue */
  function initWheel() {
    const canvas = $("wheel");
    if (!canvas) return;
    $("optionForm").addEventListener("submit", addOption);
    $("resetOptions").addEventListener("click", resetOptions);
    $("spinButton").addEventListener("click", spinWheel);
    $("cancelOptionEdit").addEventListener("click", cancelOptionEdit);
    $("optionList").addEventListener("click", (event) => {
      const edit = event.target.closest("[data-edit]");
      const remove = event.target.closest("[data-remove]");
      if (spinning) return;
      if (edit) { startOptionEdit(Number(edit.dataset.edit)); return; }
      if (!remove) return;
      const index = Number(remove.dataset.remove);
      if (wheelOptions.length <= 2) { $("winner").textContent = "Garde au moins 2 options."; return; }
      if (editingOptionIndex === index) cancelOptionEdit();
      wheelOptions.splice(index, 1);
      if (editingOptionIndex !== null && editingOptionIndex > index) editingOptionIndex--;
      saveOptions(); renderWheel();
    });
    renderWheel();
    window.addEventListener("resize", drawWheel);
  }
  function addOption(event) {
    event.preventDefault();
    if (spinning) return;
    const name = $("optionName").value.trim();
    const color = $("optionColor").value;
    const weight = Number($("optionWeight").value);
    if (!name) { $("optionName").focus(); return; }
    if (!Number.isInteger(weight) || weight < 1 || weight > 1000) {
      $("winner").textContent = "Le poids doit être un nombre entre 1 et 1 000.";
      return;
    }
    if (wheelOptions.length >= 20) {
      $("winner").textContent = "Maximum : 20 options.";
      return;
    }
    const info = $("optionInfo").value.trim();
    if (editingOptionIndex !== null) {
      wheelOptions[editingOptionIndex] = { ...wheelOptions[editingOptionIndex], name, info, color, weight };
      cancelOptionEdit();
      $("optionEditStatus").textContent = "Option modifiée et enregistrée.";
    } else {
      wheelOptions.push({ name, info, color, weight });
      $("optionName").value = ""; $("optionInfo").value = ""; $("optionWeight").value = "1";
    }
    saveOptions(); renderWheel(); $("optionName").focus();
  }
  function startOptionEdit(index) {
    const item = wheelOptions[index]; if (!item) return;
    editingOptionIndex = index;
    $("optionName").value = item.name || "";
    $("optionInfo").value = item.info || "";
    $("optionColor").value = item.color || "#8067f2";
    $("optionWeight").value = item.weight || 1;
    $("saveOptionButton").textContent = "Enregistrer les modifications";
    $("cancelOptionEdit").hidden = false;
    $("optionEditStatus").textContent = `Modification de « ${item.name} ».`;
    $("optionName").focus();
    $("optionForm").scrollIntoView({ behavior: "smooth", block: "center" });
  }
  function cancelOptionEdit() {
    editingOptionIndex = null;
    $("optionForm").reset();
    $("optionColor").value = "#8067f2"; $("optionWeight").value = "1";
    $("saveOptionButton").textContent = "＋ Ajouter une option";
    $("cancelOptionEdit").hidden = true;
    $("optionEditStatus").textContent = "Tu peux modifier une option déjà ajoutée avec le bouton ✎.";
  }
  function resetOptions() {
    if (spinning) return;
    wheelOptions = DEFAULT_OPTIONS.map(item => ({ ...item }));
    cancelOptionEdit(); saveOptions(); renderWheel();
    $("winner").textContent = "Options restaurées.";
  }
  function renderWheel() {
    $("optionCount").textContent = `${wheelOptions.length} choix`;
    $("optionList").innerHTML = wheelOptions.map((item, index) => `
      <li class="option-item">
        <span class="swatch" style="background:${escapeAttribute(item.color)}"></span>
        <span class="option-copy"><span class="option-name" title="${escapeAttribute(item.name)}">${escapeHTML(item.name)}</span>${item.info ? `<small class="option-info">${escapeHTML(item.info)}</small>` : ""}</span>
        <span class="option-weight">× ${item.weight}</span>
        <button class="edit-option" type="button" data-edit="${index}" aria-label="Modifier ${escapeAttribute(item.name)}" title="Modifier">✎</button>
        <button class="delete-option" type="button" data-remove="${index}" aria-label="Supprimer ${escapeAttribute(item.name)}" title="Supprimer">×</button>
      </li>`).join("");
    drawWheel();
  }
  function drawWheel() {
    const canvas = $("wheel");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const size = canvas.width, center = size / 2, radius = size / 2 - 8;
    ctx.clearRect(0, 0, size, size);
    const total = wheelOptions.reduce((sum, item) => sum + item.weight, 0);
    let angle = -Math.PI / 2;
    wheelOptions.forEach((item, index) => {
      const slice = item.weight / total * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(center, center);
      ctx.arc(center, center, radius, angle, angle + slice);
      ctx.closePath(); ctx.fillStyle = item.color; ctx.fill();
      ctx.lineWidth = 5; ctx.strokeStyle = "#171b32"; ctx.stroke();
      ctx.save(); ctx.translate(center, center); ctx.rotate(angle + slice / 2);
      ctx.textAlign = "right"; ctx.textBaseline = "middle";
      const fontSize = Math.max(15, Math.min(23, 340 / Math.max(8, wheelOptions.length * 1.5)));
      ctx.font = `700 ${fontSize}px DM Sans, Arial`;
      ctx.fillStyle = "#ffffff";
      ctx.shadowColor = "#0008"; ctx.shadowBlur = 4;
      const label = item.name.length > 17 ? item.name.slice(0,16) + "…" : item.name;
      ctx.fillText(label, radius - 28, 0, radius * .48);
      ctx.restore();
      angle += slice;
    });
    ctx.beginPath(); ctx.arc(center, center, radius, 0, Math.PI * 2);
    ctx.lineWidth = 8; ctx.strokeStyle = "#f0edff"; ctx.stroke();
  }
  function spinWheel() {
    if (spinning || wheelOptions.length < 2) return;
    const total = wheelOptions.reduce((sum, item) => sum + item.weight, 0);
    let roll = Math.random() * total, winnerIndex = wheelOptions.length - 1;
    let accumulated = 0;
    for (let i = 0; i < wheelOptions.length; i++) {
      accumulated += wheelOptions[i].weight;
      if (roll < accumulated) { winnerIndex = i; break; }
    }
    const before = wheelOptions.slice(0, winnerIndex).reduce((sum, item) => sum + item.weight, 0);
    const segment = wheelOptions[winnerIndex].weight / total * Math.PI * 2;
    const centerAngle = -Math.PI / 2 + before / total * Math.PI * 2 + segment / 2;
    const targetMod = ((-Math.PI / 2 - centerAngle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    const currentMod = ((wheelRotation % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const extra = (targetMod - currentMod + Math.PI * 2) % (Math.PI * 2);
    wheelRotation += Math.PI * 2 * 7 + extra;
    spinning = true;
    $("spinButton").disabled = true;
    $("spinButton").innerHTML = "La roue tourne…";
    $("winner").textContent = "Suspense…";
    const canvas = $("wheel");
    canvas.style.transition = "transform 5.5s cubic-bezier(.12,.78,.12,1)";
    canvas.style.transform = `rotate(${wheelRotation}rad)`;
    window.setTimeout(() => {
      const winner = wheelOptions[winnerIndex];
      $("winner").textContent = `✦ ${winner.name}`;
      $("spinButton").disabled = false;
      $("spinButton").innerHTML = 'Relancer la roue <span>✦</span>';
      spinning = false;
    }, 5700);
  }
  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[char]));
  }
  function escapeAttribute(value) { return escapeHTML(value); }

  document.addEventListener("DOMContentLoaded", () => {
    initCountdown();
    initWheel();
  });
})();
/* Boîte à outils */
function initTools() {
  const $ = id => document.getElementById(id);
  if (!$('toolsHome')) return;
  const launchCards = [...document.querySelectorAll('.tool-launch-card')];
  const panels = [...document.querySelectorAll('.tool-panel')];
  const home = $('toolsHome'), detailTop = $('toolDetailTop');
  function showTool(id) {
    if (!$(id) || !$(id).classList.contains('tool-panel')) { home.hidden=false; detailTop.hidden=true; panels.forEach(p=>p.classList.remove('active')); history.replaceState(null,'',location.pathname); return; }
    home.hidden=true; detailTop.hidden=false;
    panels.forEach(p => p.classList.toggle('active', p.id === id));
    history.replaceState(null, '', `#${id}`);
    $(id).scrollIntoView({behavior:'smooth',block:'start'});
  }
  launchCards.forEach(card => card.addEventListener('click', () => showTool(card.dataset.target)));
  $('backToTools').addEventListener('click', () => showTool(''));
  const initialTool=location.hash.slice(1); if(initialTool) showTool(initialTool);

  // Calculatrice : analyseur arithmétique simple, sans exécuter de code arbitraire.
  const display = $('calcDisplay');
  function calculate(expression) {
    const tokens = expression.replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-').match(/\d*\.?\d+|[()+\-*/]/g);
    if (!tokens || tokens.join('') !== expression.replace(/\s/g,'')) throw Error('Expression invalide');
    let i=0;
    function atom(){const t=tokens[i++];if(t==='+'||t==='-'){const v=atom();return t==='-'?-v:v;}if(t==='('){const v=sum();if(tokens[i++]!==')')throw Error('Parenthèse manquante');return v;}if(t===undefined||!/^\d*\.?\d+$/.test(t))throw Error('Nombre attendu');return Number(t);}
    function product(){let v=atom();while(tokens[i]==='*'||tokens[i]==='/'){const op=tokens[i++],b=atom();v=op==='*'?v*b:v/b;}return v;}
    function sum(){let v=product();while(tokens[i]==='+'||tokens[i]==='-'){const op=tokens[i++],b=product();v=op==='+'?v+b:v-b;}return v;}
    const result=sum();if(i!==tokens.length||!Number.isFinite(result))throw Error('Calcul impossible');return result;
  }
  $('calcKeys').addEventListener('click', e=>{const b=e.target.closest('button[data-key]');if(!b)return;const k=b.dataset.key;if(k==='C')display.value='';else if(k==='⌫')display.value=display.value.slice(0,-1);else if(k==='='){try{display.value=String(Number(calculate(display.value).toPrecision(12)));}catch(_){display.value='Erreur';}}else display.value+=k;});
  display.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();try{display.value=String(Number(calculate(display.value).toPrecision(12)));}catch(_){display.value='Erreur';}}});

  // Chronomètre
  let swRunning=false,swStart=0,swElapsed=0,swFrame=null;
  const swDisplay=$('stopwatchDisplay');
  function swRender(){const ms=swElapsed+(swRunning?performance.now()-swStart:0);const tenths=Math.floor(ms/100);swDisplay.textContent=`${String(Math.floor(tenths/600)).padStart(2,'0')}:${String(Math.floor(tenths/10)%60).padStart(2,'0')}.${tenths%10}`;if(swRunning)swFrame=requestAnimationFrame(swRender);}
  $('swStart').addEventListener('click',()=>{if(swRunning){swElapsed+=performance.now()-swStart;swRunning=false;cancelAnimationFrame(swFrame);$('swStart').textContent='Reprendre';swRender();}else{swStart=performance.now();swRunning=true;$('swStart').textContent='Pause';swRender();}});
  $('swReset').addEventListener('click',()=>{swRunning=false;swElapsed=0;cancelAnimationFrame(swFrame);$('swStart').textContent='Démarrer';swRender();});
  let timerInterval=null,timerRemaining=0;
  function timerRender(){const m=Math.floor(timerRemaining/60),s=timerRemaining%60;$('timerDisplay').textContent=`${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;}
  $('timerStart').addEventListener('click',()=>{if(timerInterval){clearInterval(timerInterval);timerInterval=null;$('timerStart').textContent='Reprendre';return;}if(timerRemaining<=0)timerRemaining=Math.max(0,Number($('timerMinutes').value||0)*60+Number($('timerSeconds').value||0));if(!timerRemaining){$('timerMessage').textContent='Choisis une durée supérieure à zéro.';return;}$('timerMessage').textContent='Minuteur en cours.';$('timerStart').textContent='Pause';timerRender();timerInterval=setInterval(()=>{timerRemaining--;timerRender();if(timerRemaining<=0){clearInterval(timerInterval);timerInterval=null;$('timerStart').textContent='Redémarrer';$('timerMessage').textContent='Temps écoulé !';try{if('vibrate' in navigator)navigator.vibrate([200,100,200]);}catch(_){}}},1000);});
  $('timerReset').addEventListener('click',()=>{clearInterval(timerInterval);timerInterval=null;timerRemaining=0;$('timerMinutes').value=1;$('timerSeconds').value=0;$('timerStart').textContent='Démarrer';$('timerMessage').textContent='Prêt quand tu l\'es.';timerRender();});

  // Tirages aléatoires
  $('pickRandom').addEventListener('click',()=>{const items=$('randomItems').value.split(/\n/).map(x=>x.trim()).filter(Boolean);$('randomResult').textContent=items.length?items[Math.floor(Math.random()*items.length)]:'Ajoute au moins un choix.';});
  $('pickNumber').addEventListener('click',()=>{const max=Math.floor(Number($('randomMax').value));$('numberResult').textContent=Number.isFinite(max)&&max>=1?String(Math.floor(Math.random()*max)+1):'Entre un nombre valide.';});

  // Notes locales
  const notes=$('notesText');try{notes.value=localStorage.getItem('studio-notes-v1')||'';}catch(_){}
  let noteSave;notes.addEventListener('input',()=>{clearTimeout(noteSave);$('notesStatus').textContent='Enregistrement…';noteSave=setTimeout(()=>{try{localStorage.setItem('studio-notes-v1',notes.value);if(window.StudioCloud?.ready)window.StudioCloud.uploadKey('studio-notes-v1').then(()=>$('notesStatus').textContent='Enregistré et synchronisé.').catch(()=>$('notesStatus').textContent='Enregistré sur cet appareil (cloud indisponible).');else $('notesStatus').textContent='Enregistré sur cet appareil.';}catch(_){$('notesStatus').textContent='Stockage indisponible.';}},250);});
  $('clearNotes').addEventListener('click',()=>{if(confirm('Effacer toutes les notes ?')){notes.value='';try{localStorage.removeItem('studio-notes-v1');}catch(_){}$('notesStatus').textContent='Notes effacées.';}});

  // Convertisseur
  const conversions={'km-mi':[.621371,'mi'],'mi-km':[1.609344,'km'],'m-cm':[100,'cm'],'cm-m':[.01,'m'],'kg-g':[1000,'g'],'g-kg':[.001,'kg'],'l-ml':[1000,'ml'],'ml-l':[.001,'l']};
  function convert(){const v=Number($('convertValue').value),type=$('convertType').value;let result,unit;if(type==='c-f'){result=v*9/5+32;unit='°F';}else if(type==='f-c'){result=(v-32)*5/9;unit='°C';}else{[result,unit]=[v*conversions[type][0],conversions[type][1]];}$('convertResult').textContent=Number.isFinite(result)?`${v} → ${Number(result.toFixed(6)).toLocaleString('fr-FR')} ${unit}`:'Entre une valeur valide.';}
  $('convertValue').addEventListener('input',convert);$('convertType').addEventListener('change',convert);convert();

  // Palette
  function randomHex(){return '#'+Math.floor(Math.random()*0x1000000).toString(16).padStart(6,'0');}
  function makePalette(){const palette=$('palette');palette.innerHTML='';for(let i=0;i<5;i++){const color=randomHex(),button=document.createElement('button');button.className='color-chip';button.type='button';button.innerHTML=`<span class="color-swatch" style="background:${color}"></span><span class="color-code">${color}</span>`;button.addEventListener('click',()=>copyText(color,button));palette.appendChild(button);}}
  $('newPalette').addEventListener('click',makePalette);makePalette();

  // Mots de passe avec générateur cryptographique du navigateur
  $('passLength').addEventListener('input',()=> $('passLengthLabel').textContent=$('passLength').value);
  $('makePass').addEventListener('click',()=>{let chars='abcdefghijkmnopqrstuvwxyz';if($('passUpper').checked)chars+='ABCDEFGHJKLMNPQRSTUVWXYZ';if($('passNumbers').checked)chars+='23456789';if($('passSymbols').checked)chars+='!@#$%&*+-_?';if(chars.length===0){$('passResult').value='Choisis au moins une option';return;}const bytes=new Uint32Array(Number($('passLength').value));if(crypto.getRandomValues)crypto.getRandomValues(bytes);else for(let i=0;i<bytes.length;i++)bytes[i]=Math.random()*0xffffffff;$('passResult').value=Array.from(bytes,n=>chars[n%chars.length]).join('');});
  $('copyPass').addEventListener('click',()=>copyText($('passResult').value,$('copyPass')));

  // QR code généré par un service externe (connexion Internet requise)
  $('makeQR').addEventListener('click',()=>{const value=$('qrText').value.trim(),out=$('qrOutput');if(!value){out.textContent='Saisis un texte ou un lien.';return;}const img=document.createElement('img');img.alt='QR code';img.width=200;img.height=200;img.src='https://api.qrserver.com/v1/create-qr-code/?size=200x200&data='+encodeURIComponent(value);img.onerror=()=>{out.textContent='Impossible de créer le QR code. Vérifie ta connexion Internet.';};out.replaceChildren(img);});

  // Liste de tâches locale
  const TASK_KEY='studio-tasks-local-v1'; let tasks=[];
  try{tasks=JSON.parse(localStorage.getItem(TASK_KEY)||'[]');if(!Array.isArray(tasks))tasks=[];}catch(_){tasks=[];}
  function renderTasks(){const list=$('taskList');list.innerHTML='';tasks.forEach((task,index)=>{const li=document.createElement('li');li.className='saved-list-item'+(task.done?' is-done':'');const label=document.createElement('label');const cb=document.createElement('input');cb.type='checkbox';cb.checked=!!task.done;cb.addEventListener('change',()=>{tasks[index].done=cb.checked;saveTasks();renderTasks();});const span=document.createElement('span');span.textContent=task.text;label.append(cb,span);const del=document.createElement('button');del.type='button';del.className='delete-option';del.textContent='×';del.setAttribute('aria-label','Supprimer la tâche');del.addEventListener('click',()=>{tasks.splice(index,1);saveTasks();renderTasks();});li.append(label,del);list.append(li);});$('taskCount').textContent=`${tasks.length} tâche${tasks.length>1?'s':''}`;}
  function saveTasks(){localStorage.setItem(TASK_KEY,JSON.stringify(tasks));}
  $('taskForm').addEventListener('submit',e=>{e.preventDefault();const text=$('taskInput').value.trim();if(!text)return;tasks.push({text,done:false});saveTasks();$('taskInput').value='';renderTasks();});renderTasks();

  // Agenda local
  const AGENDA_KEY='studio-agenda-local-v1';let events=[];
  try{events=JSON.parse(localStorage.getItem(AGENDA_KEY)||'[]');if(!Array.isArray(events))events=[];}catch(_){events=[];}
  function renderAgenda(){const list=$('agendaList');list.innerHTML='';events.sort((a,b)=>a.date.localeCompare(b.date)).forEach((ev,index)=>{const li=document.createElement('li');li.className='saved-list-item';const copy=document.createElement('span');const strong=document.createElement('strong');strong.textContent=ev.title;const small=document.createElement('small');small.textContent=new Date(ev.date).toLocaleString('fr-FR');copy.append(strong,small);const del=document.createElement('button');del.type='button';del.className='delete-option';del.textContent='×';del.setAttribute('aria-label','Supprimer le rendez-vous');del.addEventListener('click',()=>{events=events.filter(x=>x!==ev);saveAgenda();renderAgenda();});li.append(copy,del);list.append(li);});}
  function saveAgenda(){localStorage.setItem(AGENDA_KEY,JSON.stringify(events));}
  $('agendaForm').addEventListener('submit',e=>{e.preventDefault();const title=$('agendaTitle').value.trim(),date=$('agendaDate').value;if(!title||!date)return;events.push({title,date});saveAgenda();$('agendaForm').reset();renderAgenda();});renderAgenda();

  // Compteur de texte
  $('textCounterInput').addEventListener('input',()=>{const text=$('textCounterInput').value;$('textChars').textContent=text.length;$('textNoSpaces').textContent=text.replace(/\s/g,'').length;$('textWords').textContent=(text.trim().match(/\S+/g)||[]).length;$('textLines').textContent=text?text.split(/\r?\n/).length:0;});

  // Dés virtuels
  $('rollDice').addEventListener('click',()=>{const count=Number($('diceCount').value),values=Array.from({length:count},()=>Math.floor(Math.random()*6)+1);$('diceResults').textContent=values.map(v=>['','⚀','⚁','⚂','⚃','⚄','⚅'][v]).join('  ');$('diceTotal').textContent=`Total : ${values.reduce((a,b)=>a+b,0)}`;});
  async function copyText(value,button){if(!value)return;try{await navigator.clipboard.writeText(value);const old=button.textContent;button.textContent='Copié !';setTimeout(()=>button.textContent=old,1200);}catch(_){const temp=document.createElement('textarea');temp.value=value;document.body.appendChild(temp);temp.select();try{document.execCommand('copy');}catch(__){}temp.remove();}}
}

document.addEventListener('DOMContentLoaded', initTools);
