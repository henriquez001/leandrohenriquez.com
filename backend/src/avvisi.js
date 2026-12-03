// Centro avvisi del pannello (variante C2 scelta da Leandro il 3/12/2026).
// Legge dalle GitHub Actions del sito gli ultimi giri e li racconta in italiano: cosa è successo, perché, cosa fare.
// Al token del pannello serve "Actions: Read" (per «Riprova»: "Read and write") e "Pull requests: Read".
import {Errore} from './github.js';

const API='https://api.github.com';
const intest=env=>({authorization:`Bearer ${env.GITHUB_TOKEN}`,accept:'application/vnd.github+json','user-agent':'hl-pannello','x-github-api-version':'2022-11-28'});
const SENZA_PERMESSO='Al token GitHub del pannello manca il permesso «Actions: Read». Si aggiunge da GitHub: Settings, Developer settings, Fine-grained tokens, token del pannello, Repository permissions.';

// I controlli del sito (Controlli del sito): uno per job. Gli altri workflow sono pubblicazioni.
const CONTROLLI={'Sito raggiungibile':'raggiungibile','Link rotti':'link','Velocità':'velocita'};
const PUBBLICAZIONI={
  'Stile del sito':{ok:'Pagine del sito pubblicate',no:'Pagine del sito non pubblicate'},
  'Pannello':{ok:'Pannello aggiornato',no:'Pannello non aggiornato'},
  'Portfolio PDF':{ok:'Portfolio PDF pronto',no:'Portfolio PDF non aggiornato'},
  'pages build and deployment':{ok:null,no:'GitHub Pages non ha pubblicato il sito'},
};
const ORIGINE={schedule:'controllo automatico',push:'dopo una modifica',workflow_dispatch:'avviato a mano',workflow_run:'dopo il pannello',dynamic:'pubblicazione di GitHub'};

// Righe utili del registro: errori, avvisi e le righe «pagina → codice» del controllo raggiungibile.
export function righeUtili(log){
  const out=[];
  for(let r of String(log||'').split(/\r?\n/)){
    r=r.replace(/^\d{4}-\d\d-\d\dT[\d:.]+Z\s?/,'').replace(/\x1b\[[0-9;]*m/g,'').trimEnd();
    if(!r||/^\s*(echo|if |case |\[|for |do$|done$)/.test(r)||r.includes('::error::')&&r.includes('echo'))continue;
    if(/##\[(error|warning)\]/.test(r)||/^\s*(Error|TypeError|ReferenceError)\b/.test(r)||/^https?:\/\/\S+ → \d{3}$/.test(r)||/^http:\/\/ → /.test(r)
      ||/^\s*\[(ERROR|404|500|TIMEOUT)\]/i.test(r)||/^\s*✗/.test(r)||/^\s*\[\d{3}\] https?:/.test(r)||/^Cloudflare \d+/.test(r)||/^\|.*\|$/.test(r)){
      r=r.replace(/^##\[error\]/,'Errore: ').replace(/^##\[warning\]/,'Attenzione: ');
      if(r==='Errore: Process completed with exit code 1.')continue;
      if(!out.includes(r))out.push(r.slice(0,300));
    }
  }
  return out.slice(0,12);
}

// Spiegazione in italiano di un giro non riuscito, dai casi che conosciamo. Sempre con cosa fare.
export function spiega({workflow,job,passo,righe,manutenzione}){
  const t=righe.join('\n');
  const x=(successo,perche,fare)=>({successo,perche,fare});
  if(job==='Sito raggiungibile'){
    if(/→ 404/.test(t))return x('Le pagine principali del sito (home e Oopar) rispondono «pagina non trovata».',
      'GitHub Pages non sta pubblicando il sito. Di solito succede quando il repository diventa privato (con l\'account gratuito Pages si spegne) o quando Pages è disattivato.',
      ['Su GitHub apri il repository leandrohenriquez.com, Settings, General: deve essere «Public».','Poi Settings, Pages: «Source» deve essere «Deploy from a branch», branch main, cartella / (root).','Il controllo torna verde da solo al giro successivo, entro un\'ora.']);
    if(/certificato/.test(t))return x('Il certificato HTTPS del sito scade tra meno di 14 giorni.','GitHub lo rinnova da solo; se non lo fa, di solito il dominio non punta più bene a GitHub.',['Su GitHub: Settings, Pages, controlla che il dominio sia verificato e che «Enforce HTTPS» sia spuntato.']);
    if(/→ (000|5\d\d)/.test(t))return x('Il sito non ha risposto in tempo o ha dato un errore del server.','Spesso è un problema momentaneo di GitHub Pages.',['Niente, se al giro dopo torna verde. Se resta rosso più di un\'ora, guarda githubstatus.com.']);
    return x('Il controllo non è riuscito a raggiungere il sito come previsto.','Le righe tecniche qui sotto dicono quale pagina ha risposto male.',['Apri il sito: se lo vedi bene, prova «Riprova».']);
  }
  if(job==='Link rotti'){
    if(/segnaposto delle app non trovati/.test(t))return x('Il controllo si è fermato prima dei link: nel Laboratorio non ha trovato i riquadri delle app.',
      manutenzione?'Il sito è in manutenzione: tutte le pagine, Laboratorio compreso, sono la pagina «Presto.», che non ha i riquadri. Il sito funziona: è il controllo che non lo sapeva.':'La pagina del Laboratorio ha perso i segnaposto app:inizio e app:fine, che servono a generare i riquadri.',
      manutenzione?['Niente. Torna verde quando la correzione del controllo è online o quando spegni la manutenzione.']:['Dimmelo nel progetto: va rimesso il segnaposto nel Laboratorio.']);
    if(passo==='File generati aggiornati')return x('Alcuni file che il sito genera dai dati (elenco dei lavori, riquadri del Laboratorio) non sono aggiornati.','Di solito succede dopo una modifica fatta a mano ai dati, senza rigenerare i file.',['Niente da fare per i visitatori: il sito si vede. Dimmelo nel progetto e rigenero i file.']);
    return x('Uno o più link del sito portano a una pagina che non esiste più.','Un sito esterno ha cambiato indirizzo, oppure un\'immagine o una pagina interna è stata spostata.',['Guarda nelle righe tecniche quali link non vanno e in quale pagina sono.','Se è un link esterno che non ti serve più, toglilo dal progetto nel pannello.']);
  }
  if(job==='Velocità')return x('Il controllo settimanale della velocità ha dato un punteggio basso.','Prestazioni sotto 50 o accessibilità sotto 80 su home o Oopar: di solito immagini troppo pesanti.',['Guarda i punteggi nelle righe tecniche. Niente di urgente: il sito funziona.']);
  if(workflow==='Pannello'){
    if(passo==='Prove')return x('Il pannello non è stato aggiornato: una delle prove automatiche non è passata.','Le prove controllano salvataggi, accessi e notifiche prima di mettere online. Il pannello di prima resta online e funziona.',['Niente: dimmelo nel progetto e sistemo la prova.']);
    if(/mancano i segreti|CLOUDFLARE/.test(t))return x('Il pannello non è stato aggiornato: manca o non va un segreto di Cloudflare.','Il token Cloudflare potrebbe essere scaduto o essere stato rigenerato.',['Su GitHub: Settings, Secrets and variables, Actions: controlla CLOUDFLARE_API_TOKEN e CLOUDFLARE_ACCOUNT_ID.']);
    return x('Il pannello non è stato aggiornato.','La versione di prima resta online e funziona.',['Prova «Riprova». Se si ferma ancora, dimmelo nel progetto.']);
  }
  if(workflow==='Portfolio PDF'){
    if(/Genera il PDF/.test(passo||''))return x('Il portfolio PDF non è stato rigenerato: un testo o un\'immagine esce dai margini.','Lo script si ferma apposta invece di fare un PDF con pezzi sovrapposti, di solito dopo una descrizione troppo lunga.',['Accorcia la descrizione dell\'ultimo progetto modificato (al massimo 420 caratteri) e salva di nuovo.']);
    return x('Il portfolio PDF è pronto ma non è arrivato nel pannello.','Il pannello era in aggiornamento o non rispondeva in quel momento.',['Prova «Riprova»: rifà il PDF e lo carica.']);
  }
  if(workflow==='Stile del sito')return x('Le pagine del sito non sono state rigenerate dopo l\'ultima modifica.','Lo script che costruisce le pagine si è fermato: di solito un dato non valido in un progetto.',['Il sito resta com\'era prima. Prova «Riprova»; se si ferma ancora, dimmelo nel progetto.']);
  if(workflow==='pages build and deployment')return x('GitHub Pages non è riuscito a pubblicare l\'ultima versione del sito.','Spesso è un problema momentaneo di GitHub; il sito resta quello di prima.',['Prova «Riprova». Se resta rosso, guarda githubstatus.com.']);
  return x(`«${job||workflow}» non è andato a buon fine.`,'È un caso che il pannello non conosce ancora.',['Guarda le righe tecniche e dimmelo nel progetto: aggiungo la spiegazione.']);
}

async function gh(env,f,p){
  const r=await f(`${API}/repos/${env.GITHUB_REPO}/${p}`,{headers:intest(env)});
  if(r.status===403||r.status===404)return {vietato:true};
  if(!r.ok)throw new Errore(502,`GitHub ha risposto ${r.status}`);
  return r.json();
}

// Dettagli di un giro non riuscito: job e passo fermi, righe del registro, spiegazione. Un giro finito non cambia più: si tiene in KV.
async function dettagli(env,f,run,manutenzione){
  const chiave='avviso-giro-'+run.id;const c=await env.ACCESSI.get(chiave);if(c)return JSON.parse(c);
  const j=await gh(env,f,`actions/runs/${run.id}/jobs?per_page=30`);if(j.vietato)return {jobs:[]};
  const jobs=[];
  for(const x of j.jobs||[]){
    const passo=(x.steps||[]).find(s=>s.conclusion==='failure');
    const d={nome:x.name,esito:x.conclusion,passo:passo?passo.name:null,righe:[]};
    if(x.conclusion==='failure'){
      const r=await f(`${API}/repos/${env.GITHUB_REPO}/actions/jobs/${x.id}/logs`,{headers:intest(env)}).catch(()=>null);
      if(r&&r.ok)d.righe=righeUtili(await r.text());
      d.spiegazione=spiega({workflow:run.name,job:x.name,passo:d.passo,righe:d.righe,manutenzione});
    }
    jobs.push(d);
  }
  const out={jobs};if(run.status==='completed')await env.ACCESSI.put(chiave,JSON.stringify(out),{expirationTtl:60*60*24*30});
  return out;
}

// Elenco degli avvisi, il più recente in alto. Per i controlli compare un avviso solo quando lo stato cambia.
export async function elencoAvvisi(env,f,{manutenzione=false}={}){
  const d=await gh(env,f,'actions/runs?per_page=60&exclude_pull_requests=true');
  if(d.vietato)return {permesso:false,messaggio:SENZA_PERMESSO,avvisi:[],problemi:0};
  const runs=(d.workflow_runs||[]).filter(r=>r.event!=='pull_request'&&r.conclusion!=='cancelled'&&r.conclusion!=='skipped').reverse(); // dal più vecchio
  const avvisi=[],ultimo={},ultimoPub={};
  for(const r of runs){
    const quando=r.updated_at||r.created_at,origine=ORIGINE[r.event]||r.event;
    if(r.name==='Controlli del sito'){
      if(r.status!=='completed')continue;
      const det=await (r.conclusion==='failure'?dettagli(env,f,r,manutenzione):Promise.resolve(null));
      // senza dettagli (giro riuscito) tutti i controlli che hanno girato sono a posto: li ricavo dai job solo se serve
      let jobs=det?det.jobs:null;
      if(!jobs){const prima=Object.keys(CONTROLLI).filter(n=>ultimo[n]==='no');if(!prima.length)continue;
        const j=await gh(env,f,`actions/runs/${r.id}/jobs?per_page=30`);jobs=(j.jobs||[]).map(x=>({nome:x.name,esito:x.conclusion}));}
      for(const x of jobs){
        if(!CONTROLLI[x.nome]||!['success','failure'].includes(x.esito))continue;
        const s=x.esito==='success'?'ok':'no',prima=ultimo[x.nome];ultimo[x.nome]=s;
        if(s===prima||(s==='ok'&&!prima))continue;
        avvisi.push({id:`${r.id}-${CONTROLLI[x.nome]}`,giro:r.id,controllo:x.nome,quando,origine,stato:s,
          titolo:s==='no'?`${x.nome}: non passa`:`${x.nome}: di nuovo a posto`,
          ...(s==='no'?{spiegazione:x.spiegazione,tecnico:{passo:x.passo,righe:x.righe},riprova:true}:{testo:'Il controllo è tornato verde.'})});
      }
      continue;
    }
    const p=PUBBLICAZIONI[r.name];if(!p)continue;
    if(r.status!=='completed'){avvisi.push({id:String(r.id),giro:r.id,quando,origine,stato:'corso',titolo:`${r.name}: in corso`});continue;}
    if(r.conclusion==='success'){ultimoPub[r.name]='ok';if(p.ok)avvisi.push({id:String(r.id),giro:r.id,quando,origine,stato:'ok',titolo:p.ok,testo:(r.display_title||'').slice(0,120)});continue;}
    ultimoPub[r.name]='no';const det=await dettagli(env,f,r,manutenzione),j=det.jobs.find(x=>x.esito==='failure')||{};
    avvisi.push({id:String(r.id),giro:r.id,quando,origine,stato:'no',titolo:p.no,testo:(r.display_title||'').slice(0,120),
      spiegazione:j.spiegazione||spiega({workflow:r.name,job:j.nome,passo:j.passo,righe:[]}),tecnico:{passo:j.passo||null,righe:j.righe||[]},riprova:true});
  }
  // modifiche che aspettano il via (pull request aperte)
  const pr=await gh(env,f,'pulls?state=open&per_page=20');
  if(Array.isArray(pr))for(const x of pr)avvisi.push({id:'pr-'+x.number,quando:x.updated_at,stato:'attesa',origine:'modifica proposta',
    titolo:`In attesa del tuo via: ${x.title}`.slice(0,140),testo:x.draft?'Bozza: unendola va online.':'Unendola va online.'});
  avvisi.sort((a,b)=>String(b.quando).localeCompare(String(a.quando)));
  const problemi=[...Object.values(ultimo),...Object.values(ultimoPub)].filter(s=>s==='no').length;
  return {permesso:true,pr:Array.isArray(pr),avvisi:avvisi.slice(0,40),problemi};
}

export async function riprova(env,f,giro){
  if(!/^\d{1,20}$/.test(String(giro)))throw new Errore(400,'Giro non valido');
  const r=await f(`${API}/repos/${env.GITHUB_REPO}/actions/runs/${giro}/rerun-failed-jobs`,{method:'POST',headers:intest(env)});
  if(r.ok)return;
  if(r.status===403||r.status===404)throw new Errore(403,'Il token GitHub del pannello non può far ripartire le Actions: serve il permesso «Actions: Read and write».');
  throw new Errore(502,`GitHub ha risposto ${r.status}`);
}
