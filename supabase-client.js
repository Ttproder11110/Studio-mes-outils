/* Connexion Supabase + synchronisation des sauvegardes personnelles. */
(() => {
  const KEYS = ["studio-wheel-options-v2", "studio-countdown-v2", "studio-notes-v1"];
  const status = () => document.getElementById("cloudStatus");
  const say = (message) => { const el=status(); if(el) el.textContent=message; };
  const configured = () => window.STUDIO_SUPABASE_URL && window.STUDIO_SUPABASE_ANON_KEY && !window.STUDIO_SUPABASE_URL.includes("TON-PROJET") && !window.STUDIO_SUPABASE_ANON_KEY.includes("TA_CLE");
  if (!configured() || !window.supabase) { say("Cloud non configuré"); window.StudioCloud={ready:false}; return; }
  const client = window.supabase.createClient(window.STUDIO_SUPABASE_URL, window.STUDIO_SUPABASE_ANON_KEY);
  let currentUser=null, busy=false;
  async function uploadKey(key) {
    if(!currentUser || !KEYS.includes(key)) return;
    const raw=localStorage.getItem(key); if(raw===null) return;
    let data; try { data=JSON.parse(raw); } catch { data=raw; }
    const {error}=await client.from("user_data").upsert({user_id:currentUser.id, data_key:key, data, updated_at:new Date().toISOString()},{onConflict:"user_id,data_key"});
    if(error) throw error;
  }
  async function uploadAll() { for(const key of KEYS) await uploadKey(key); }
  async function downloadAll() {
    const {data,error}=await client.from("user_data").select("data_key,data"); if(error) throw error;
    const cloudKeys = new Set((data||[]).map(row=>row.data_key));
    let changed=false;
    for(const row of data||[]) if(KEYS.includes(row.data_key)) {
      // Les notes sont stockées comme une chaîne JSONB : on restaure le texte brut.
      const value = row.data_key === "studio-notes-v1" ? String(row.data ?? "") : JSON.stringify(row.data);
      if(localStorage.getItem(row.data_key)!==value){localStorage.setItem(row.data_key,value);changed=true;}
    }
    // Pour un premier compte, conserve et envoie les données déjà présentes sur cet appareil.
    // Si une sauvegarde cloud existe, elle reste prioritaire.
    for(const key of KEYS) if(!cloudKeys.has(key)) await uploadKey(key);
    if(changed && !sessionStorage.getItem("studio-cloud-refresh")){sessionStorage.setItem("studio-cloud-refresh","1");location.reload();}
    else if(!changed) sessionStorage.removeItem("studio-cloud-refresh");
  }
  async function setSession(session) {
    currentUser=session?.user||null;
    if(currentUser){ try { await downloadAll(); say("Connecté · sauvegardes synchronisées"); } catch(e){say("Erreur de synchronisation : "+e.message);} }
    else say("Non connecté · sauvegarde sur cet appareil");
    const email=document.getElementById("signedInEmail"); if(email) email.textContent=currentUser?.email||"";
    document.querySelectorAll("[data-auth-only]").forEach(el=>el.hidden=!currentUser);
    document.querySelectorAll("[data-guest-only]").forEach(el=>el.hidden=!!currentUser);
  }
  client.auth.onAuthStateChange((_event,session)=>{ setTimeout(()=>setSession(session),0); });
  client.auth.getSession().then(({data})=>setSession(data.session));
  window.addEventListener("storage", e=>{ if(e.key && KEYS.includes(e.key) && currentUser) uploadKey(e.key).catch(err=>say("Erreur cloud : "+err.message)); });
  // Le même onglet ne déclenche pas l'événement storage : écoute les sauvegardes via un petit contrôle périodique au changement de page.
  window.addEventListener("pagehide",()=>{ if(currentUser) uploadAll().catch(()=>{}); });
  document.addEventListener("visibilitychange",()=>{ if(document.visibilityState==="hidden" && currentUser) uploadAll().catch(()=>{}); });
  async function signIn(email,password){const {error}=await client.auth.signInWithPassword({email,password});if(error)throw error;}
  async function signUp(email,password){const {data,error}=await client.auth.signUp({email,password});if(error)throw error;if(data.session){currentUser=data.user;await uploadAll();}return data;}
  async function signOut(){const {error}=await client.auth.signOut();if(error)throw error;currentUser=null;}
  window.StudioCloud={ready:true,client,signIn,signUp,signOut,uploadAll,uploadKey,refresh:()=>setSession};
  document.addEventListener("DOMContentLoaded",()=>{
    const form=document.getElementById("authForm"); if(form) form.addEventListener("submit",async e=>{e.preventDefault();const msg=document.getElementById("authMessage");const mode=document.querySelector('input[name="authMode"]:checked')?.value||"login";const email=document.getElementById("authEmail").value.trim();const password=document.getElementById("authPassword").value;msg.textContent="Connexion en cours…";try{if(mode==="signup"){await signUp(email,password);msg.textContent="Compte créé. Vérifie tes e-mails si Supabase demande une confirmation.";}else{await signIn(email,password);msg.textContent="Connexion réussie !";}}catch(err){msg.textContent=err.message;}});
    const out=document.getElementById("signOutButton"); if(out) out.addEventListener("click",async()=>{try{await signOut();say("Déconnecté");}catch(e){say(e.message);}});
  });
})();
