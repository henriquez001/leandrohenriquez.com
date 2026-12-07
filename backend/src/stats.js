// Statistiche: il server chiede i dati a GoatCounter con la chiave segreta, il browser non la vede mai.
import {Errore} from './github.js';
export async function statistiche(env,giorni,f=fetch,ora=new Date(),attesa=ms=>new Promise(r=>setTimeout(r,ms))){
  if(!env.GOATCOUNTER_CODE||!env.GOATCOUNTER_TOKEN)throw new Errore(503,'GoatCounter non è ancora collegato');
  giorni=Math.min(365,Math.max(1,parseInt(giorni)||30));
  const fine=new Date(ora),inizio=new Date(ora.getTime()-giorni*864e5);
  const q=`start=${inizio.toISOString().slice(0,10)}&end=${fine.toISOString().slice(0,10)}`;
  const base=`https://${env.GOATCOUNTER_CODE}.goatcounter.com/api/v0`;
  // GoatCounter accetta al massimo 4 richieste al secondo: le quattro richieste partono una dopo l'altra, e una risposta
  // 429 o 5xx (o una rete che cade) si riprova fino a 3 volte, aspettando quanto dice GoatCounter (al massimo 2 s).
  // Prima partivano tutte insieme e senza secondo tentativo: al primo caricamento la pagina mostrava spesso un errore.
  const get=async p=>{
    for(let tentativo=1;;tentativo++){
      let r=null;
      try{r=await f(`${base}/${p}`,{headers:{authorization:`Bearer ${env.GOATCOUNTER_TOKEN}`,'content-type':'application/json'}});}catch{}
      if(r&&r.ok)return r.json();
      const riprova=!r||r.status===429||r.status>=500;
      if(!riprova||tentativo>=3){
        if(r)throw new Errore(502,`GoatCounter ha risposto ${r.status}`);
        throw new Errore(502,'GoatCounter non risponde');
      }
      const sec=r?parseFloat(r.headers.get('retry-after')||r.headers.get('x-rate-limit-reset')):NaN;
      await attesa(Number.isFinite(sec)&&sec>0?Math.min(2000,sec*1000):400*tentativo);
    }
  };
  const totale=await get(`stats/total?${q}`),pagine=await get(`stats/hits?${q}&limit=20`),fonti=await get(`stats/toprefs?${q}&limit=10`),dispositivi=await get(`stats/sizes?${q}`);
  // eventi del sito (es. "apri-oopar", "email-copiata") arrivano come percorsi con event:true
  const righe=(pagine.hits||[]).map(h=>({percorso:h.path,titolo:h.title||'',evento:!!h.event,visite:h.count,giorni:(h.stats||[]).map(s=>({giorno:s.day,visite:s.daily}))}));
  return {
    periodo:{da:inizio.toISOString().slice(0,10),a:fine.toISOString().slice(0,10),giorni},
    totale:totale.total??0,unici:totale.total_unique??totale.total??0,
    perGiorno:(totale.stats||[]).map(s=>({giorno:s.day,visite:s.daily})),
    pagine:righe.filter(r=>!r.evento),eventi:righe.filter(r=>r.evento),
    provenienza:(fonti.stats||[]).map(s=>({nome:s.name||'diretto',visite:s.count})),
    dispositivi:(dispositivi.stats||[]).map(s=>({nome:s.name,visite:s.count}))
  };
}
