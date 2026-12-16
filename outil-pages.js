/* Studio Mes Outils — fonctionnalités des pages individuelles */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);

  function calculate(expression) {
    const compact = expression.replace(/\s/g, '');
    const tokens = expression.replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-').match(/\d*\.?\d+|[()+\-*/]/g);
    if (!tokens || tokens.join('') !== compact.replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-')) throw Error('Expression invalide');
    let i = 0;
    function atom() {
      const t = tokens[i++];
      if (t === '+' || t === '-') { const v = atom(); return t === '-' ? -v : v; }
      if (t === '(') { const v = sum(); if (tokens[i++] !== ')') throw Error('Parenthèse manquante'); return v; }
      if (t === undefined || !/^\d*\.?\d+$/.test(t)) throw Error('Nombre attendu');
      return Number(t);
    }
    function product() { let v = atom(); while (tokens[i] === '*' || tokens[i] === '/') { const op=tokens[i++], b=atom(); v=op==='*'?v*b:v/b; } return v; }
    function sum() { let v=product(); while(tokens[i]==='+'||tokens[i]==='-'){const op=tokens[i++],b=product();v=op==='+'?v+b:v-b;} return v; }
    const result = sum();
    if (i !== tokens.length || !Number.isFinite(result)) throw Error('Calcul impossible');
    return result;
  }

  // Calculatrice
  if ($('calcKeys') && $('calcDisplay')) {
    const display = $('calcDisplay');
    const run = () => { try { display.value = String(Number(calculate(display.value).toPrecision(12))); } catch (_) { display.value = 'Erreur'; } };
    $('calcKeys').addEventListener('click', e => {
      const button = e.target.closest('button[data-key]'); if (!button) return;
      const key = button.dataset.key;
      if (key === 'C') display.value = '';
      else if (key === '⌫') display.value = display.value.slice(0, -1);
      else if (key === '=') run();
      else display.value += key;
    });
    display.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); run(); } });
  }

  // Chronomètre et minuteur
  if ($('stopwatchDisplay') && $('swStart')) {
    let running = false, startedAt = 0, elapsed = 0, frame = null;
    const render = () => {
      const ms = elapsed + (running ? performance.now() - startedAt : 0);
      const tenths = Math.floor(ms / 100);
      $('stopwatchDisplay').textContent = `${String(Math.floor(tenths/600)).padStart(2,'0')}:${String(Math.floor(tenths/10)%60).padStart(2,'0')}.${tenths%10}`;
      if (running) frame = requestAnimationFrame(render);
    };
    $('swStart').addEventListener('click', () => {
      if (running) { elapsed += performance.now() - startedAt; running = false; cancelAnimationFrame(frame); $('swStart').textContent = 'Reprendre'; render(); }
      else { startedAt = performance.now(); running = true; $('swStart').textContent = 'Pause'; render(); }
    });
    $('swReset').addEventListener('click', () => { running=false; elapsed=0; cancelAnimationFrame(frame); $('swStart').textContent='Démarrer'; render(); });
  }
  if ($('timerDisplay') && $('timerStart')) {
    let interval = null, remaining = 0;
    const render = () => { $('timerDisplay').textContent = `${String(Math.floor(remaining/60)).padStart(2,'0')}:${String(remaining%60).padStart(2,'0')}`; };
    $('timerStart').addEventListener('click', () => {
      if (interval) { clearInterval(interval); interval=null; $('timerStart').textContent='Reprendre'; return; }
      if (remaining <= 0) remaining = Math.max(0, Math.floor(Number($('timerMinutes').value||0))*60 + Math.floor(Number($('timerSeconds').value||0)));
      if (!remaining) { $('timerMessage').textContent='Choisis une durée supérieure à zéro.'; return; }
      $('timerMessage').textContent='Minuteur en cours.'; $('timerStart').textContent='Pause'; render();
      interval = setInterval(() => { remaining--; render(); if (remaining<=0) { clearInterval(interval); interval=null; $('timerStart').textContent='Redémarrer'; $('timerMessage').textContent='Temps écoulé !'; try { if ('vibrate' in navigator) navigator.vibrate([200,100,200]); } catch (_) {} } }, 1000);
    });
    $('timerReset').addEventListener('click', () => { clearInterval(interval); interval=null; remaining=0; $('timerMinutes').value=1; $('timerSeconds').value=0; $('timerStart').textContent='Démarrer'; $('timerMessage').textContent='Prêt quand tu l\'es.'; render(); });
  }

  // Générateur aléatoire
  if ($('pickRandom')) $('pickRandom').addEventListener('click', () => {
    const items = $('randomItems').value.split(/\n/).map(x=>x.trim()).filter(Boolean);
    $('randomResult').textContent = items.length ? items[Math.floor(Math.random()*items.length)] : 'Ajoute au moins un choix.';
  });
  if ($('pickNumber')) $('pickNumber').addEventListener('click', () => {
    const max = Math.floor(Number($('randomMax').value));
    $('numberResult').textContent = Number.isFinite(max)&&max>=1&&max<=1000000 ? String(Math.floor(Math.random()*max)+1) : 'Entre un nombre valide (de 1 à 1 000 000).';
  });

  async function copyText(value, button) {
    if (!value) return;
    const old = button.textContent;
    try { await navigator.clipboard.writeText(value); }
    catch (_) {
      const temp=document.createElement('textarea'); temp.value=value; temp.style.position='fixed'; temp.style.opacity='0'; document.body.appendChild(temp); temp.select();
      try { document.execCommand('copy'); } catch (__) {} temp.remove();
    }
    button.textContent='Copié !'; setTimeout(()=>button.textContent=old,1200);
  }

  // Bloc-notes : sauvegarde locale et synchronisation facultative
  if ($('notesText')) {
    const notes=$('notesText');
    try { notes.value=localStorage.getItem('studio-notes-v1')||''; } catch (_) {}
    let saveTimer;
    notes.addEventListener('input', () => {
      clearTimeout(saveTimer); $('notesStatus').textContent='Enregistrement…';
      saveTimer=setTimeout(() => {
        try {
          localStorage.setItem('studio-notes-v1', notes.value);
          if (window.StudioCloud?.ready) window.StudioCloud.uploadKey('studio-notes-v1').then(()=>$('notesStatus').textContent='Enregistré et synchronisé.').catch(()=>$('notesStatus').textContent='Enregistré sur cet appareil (cloud indisponible).');
          else $('notesStatus').textContent='Enregistré sur cet appareil.';
        } catch (_) { $('notesStatus').textContent='Stockage indisponible.'; }
      }, 250);
    });
    $('clearNotes').addEventListener('click', () => { if (confirm('Effacer toutes les notes ?')) { notes.value=''; try { localStorage.removeItem('studio-notes-v1'); } catch (_) {} $('notesStatus').textContent='Notes effacées.'; } });
  }

  // Convertisseur
  if ($('convertValue') && $('convertType')) {
    const conversions={'km-mi':[.621371,'mi'],'mi-km':[1.609344,'km'],'m-cm':[100,'cm'],'cm-m':[.01,'m'],'kg-g':[1000,'g'],'g-kg':[.001,'kg'],'l-ml':[1000,'ml'],'ml-l':[.001,'l']};
    const convert=()=>{
      const value=Number($('convertValue').value), type=$('convertType').value; let result,unit;
      if(type==='c-f'){result=value*9/5+32;unit='°F';}
      else if(type==='f-c'){result=(value-32)*5/9;unit='°C';}
      else { [result,unit]=[value*conversions[type][0],conversions[type][1]]; }
      $('convertResult').textContent=Number.isFinite(result)?`${value} → ${Number(result.toFixed(6)).toLocaleString('fr-FR')} ${unit}`:'Entre une valeur valide.';
    };
    $('convertValue').addEventListener('input',convert); $('convertType').addEventListener('change',convert); convert();
  }

  // Générateur de couleurs
  if ($('newPalette') && $('palette')) {
    const randomHex=()=> '#'+Math.floor(Math.random()*0x1000000).toString(16).padStart(6,'0');
    const makePalette=()=>{
      const palette=$('palette'); palette.innerHTML='';
      for(let i=0;i<5;i++){
        const color=randomHex(), button=document.createElement('button'); button.className='color-chip'; button.type='button';
        const swatch=document.createElement('span'); swatch.className='color-swatch'; swatch.style.background=color;
        const code=document.createElement('span'); code.className='color-code'; code.textContent=color;
        button.append(swatch,code); button.addEventListener('click',()=>copyText(color,button)); palette.appendChild(button);
      }
    };
    $('newPalette').addEventListener('click',makePalette); makePalette();
  }

  // Générateur de mots de passe
  if ($('passLength') && $('makePass')) {
    $('passLength').addEventListener('input', () => $('passLengthLabel').textContent=$('passLength').value);
    $('makePass').addEventListener('click', () => {
      let chars='abcdefghijkmnopqrstuvwxyz';
      if($('passUpper').checked) chars+='ABCDEFGHJKLMNPQRSTUVWXYZ';
      if($('passNumbers').checked) chars+='23456789';
      if($('passSymbols').checked) chars+='!@#$%&*+-_?';
      if(!chars.length){$('passResult').value='Choisis au moins une option';return;}
      const bytes=new Uint32Array(Number($('passLength').value));
      if(window.crypto?.getRandomValues) crypto.getRandomValues(bytes); else for(let i=0;i<bytes.length;i++) bytes[i]=Math.floor(Math.random()*0xffffffff);
      $('passResult').value=Array.from(bytes,n=>chars[n%chars.length]).join('');
    });
    $('copyPass').addEventListener('click', () => copyText($('passResult').value,$('copyPass')));
  }

  // Générateur de QR code (connexion Internet nécessaire)
  if ($('makeQR') && $('qrOutput')) $('makeQR').addEventListener('click', () => {
    const value=$('qrText').value.trim(), out=$('qrOutput');
    if(!value){out.textContent='Saisis un texte ou un lien.';return;}
    const img=document.createElement('img'); img.alt='QR code'; img.width=200; img.height=200;
    img.src='https://api.qrserver.com/v1/create-qr-code/?size=200x200&data='+encodeURIComponent(value);
    img.onerror=()=>{out.textContent='Impossible de créer le QR code. Vérifie ta connexion Internet.';}; out.replaceChildren(img);
  });

  // Liste de tâches
  if ($('taskForm') && $('taskList')) {
    const key='studio-tasks-local-v1'; let tasks=[];
    try { tasks=JSON.parse(localStorage.getItem(key)||'[]'); if(!Array.isArray(tasks)) tasks=[]; } catch (_) { tasks=[]; }
    const save=()=>localStorage.setItem(key,JSON.stringify(tasks));
    const render=()=>{
      const list=$('taskList'); list.innerHTML='';
      tasks.forEach((task,index)=>{
        const li=document.createElement('li'); li.className='saved-list-item'+(task.done?' is-done':'');
        const label=document.createElement('label'), cb=document.createElement('input'); cb.type='checkbox'; cb.checked=!!task.done;
        cb.addEventListener('change',()=>{tasks[index].done=cb.checked;save();render();});
        const span=document.createElement('span'); span.textContent=task.text; label.append(cb,span);
        const del=document.createElement('button'); del.type='button'; del.className='delete-option'; del.textContent='×'; del.setAttribute('aria-label','Supprimer la tâche');
        del.addEventListener('click',()=>{tasks.splice(index,1);save();render();}); li.append(label,del); list.append(li);
      });
      $('taskCount').textContent=`${tasks.length} tâche${tasks.length>1?'s':''}`;
    };
    $('taskForm').addEventListener('submit',e=>{e.preventDefault();const text=$('taskInput').value.trim();if(!text)return;tasks.push({text,done:false});save();$('taskInput').value='';render();}); render();
  }

  // Agenda
  if ($('agendaForm') && $('agendaList')) {
    const key='studio-agenda-local-v1'; let events=[];
    try { events=JSON.parse(localStorage.getItem(key)||'[]'); if(!Array.isArray(events)) events=[]; } catch (_) { events=[]; }
    const save=()=>localStorage.setItem(key,JSON.stringify(events));
    const render=()=>{
      const list=$('agendaList'); list.innerHTML='';
      events.sort((a,b)=>a.date.localeCompare(b.date)).forEach(ev=>{
        const li=document.createElement('li'); li.className='saved-list-item'; const copy=document.createElement('span');
        const strong=document.createElement('strong'); strong.textContent=ev.title; const small=document.createElement('small'); small.textContent=new Date(ev.date).toLocaleString('fr-FR'); copy.append(strong,small);
        const del=document.createElement('button'); del.type='button'; del.className='delete-option'; del.textContent='×'; del.setAttribute('aria-label','Supprimer le rendez-vous');
        del.addEventListener('click',()=>{events=events.filter(x=>x!==ev);save();render();}); li.append(copy,del); list.append(li);
      });
    };
    $('agendaForm').addEventListener('submit',e=>{e.preventDefault();const title=$('agendaTitle').value.trim(),date=$('agendaDate').value;if(!title||!date)return;events.push({title,date});save();$('agendaForm').reset();render();}); render();
  }

  // Compteur de texte
  if ($('textCounterInput')) $('textCounterInput').addEventListener('input',()=>{
    const text=$('textCounterInput').value;
    $('textChars').textContent=text.length;
    $('textNoSpaces').textContent=text.replace(/\s/g,'').length;
    $('textWords').textContent=(text.trim().match(/\S+/g)||[]).length;
    $('textLines').textContent=text?text.split(/\r?\n/).length:0;
  });

  // Dés virtuels
  if ($('rollDice')) $('rollDice').addEventListener('click',()=>{
    const count=Number($('diceCount').value), values=Array.from({length:count},()=>Math.floor(Math.random()*6)+1);
    $('diceResults').textContent=values.map(v=>['','⚀','⚁','⚂','⚃','⚄','⚅'][v]).join('  ');
    $('diceTotal').textContent=`Total : ${values.reduce((a,b)=>a+b,0)}`;
  });
})();
