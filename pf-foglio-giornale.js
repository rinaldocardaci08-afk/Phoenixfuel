// ═══════════════════════════════════════════════════════════════════════════
// v20261230a — INCASSO FATTURE FOTOVOLTAICO: in "+ Entrata" la ricerca cliente trova anche i
//   contratti fotovoltaico (☀️); si spuntano le fatture del contratto e l'incasso nasce gia'
//   collegato a contratto e fattura, una riga per fattura. Corretto anche il filtro delle
//   causali per verso: si leggevano solo id e nome, quindi in Entrata il riquadro del ramo
//   fotovoltaico non compariva mai e in Uscita comparivano anche le causali di incasso.
// v20261009b — ✏️ MODIFICA di un movimento del ramo fotovoltaico: compare anche l'IVA %
//   e al salvataggio l'IMPONIBILE si ricalcola dal nuovo importo. Prima cambiando l'importo
//   l'imponibile restava quello vecchio e la pagina Investimenti mostrava il valore sbagliato.
// v20261009a — VOCE DI SPESA a testo libero nel blocco del ramo fotovoltaico: scelta la
//   causale compare la casella "📝 Voce di spesa / nota per l'imputazione" (es. "Ormus Plant –
//   rata alla firma 30%"). Si salva in nota_imputazione e diventa anche la descrizione del
//   movimento; in Fotovoltaico → Investimenti guida l'imputazione ed e' la voce nell'elenco
//   spese dell'impianto. Prima la descrizione era sempre il nome della causale.
// v20261005d — causali divise per verso: in USCITA solo quelle di SPESA (pagamenti
//   investimenti, acquisto impianti per rivendita), in ENTRATA solo quelle di INCASSO
//   (vendita impianti, contributi). Prima comparivano tutte, anche quelle sbagliate.
// v20261005c — SPESA DI UN RAMO INVESTIMENTI: scelta la causale, il blocco
//   "A pagamento di…" sparisce e il movimento si salva con la sola causale, l'IVA e
//   l'imponibile. Niente fatture o fornitori dei carburanti: l'imputazione all'impianto
//   si fa nella sezione Fotovoltaico. Togliendo la causale torna tutto come prima.
// v20261005b — USCITE SU INVESTIMENTI: nel modale Uscita si sceglie solo la CAUSALE
//   (il ramo) e l'aliquota IVA; il programma scorpora e salva l'imponibile. L'impianto
//   a cui imputare la spesa si assegna DOPO, dalla pagina Investimenti: finche' non lo
//   si fa, la spesa resta nel totale del ramo come spesa generale non imputata.

// PhoenixFuel — Foglio Giornale Aziendale (movimenti monetari)
// v20260916d — il modale Entrata/Uscita NON si chiude piu' cliccando fuori (o trascinando il cursore
//              fuori da una casella mentre si scrive): si chiude solo con × o Annulla.
// v20260916c — casella di spunta accanto a ogni fattura fornitore (modo A): con Importo vuoto la spunta
//              porta il saldo in "Imputa" E nell'Importo in alto (somma delle fatture spuntate); con
//              Importo gia' scritto la spunta imputa quel che resta da assegnare; l'inserimento a mano
//              in "Imputa" resta possibile come prima.
// v20260916b — nel modale Uscita le fatture fornitore (modo A) sono in ordine di SCADENZA, dalla piu'
//              vicina alla piu' lontana, con la colonna Scadenza (rossa se gia' passata); gli ordini
//              del modo D dal piu' vecchio al piu' recente. Prima erano dal piu' recente al piu' vecchio.
// v20260916a — ✏️ e 🗑️ su OGNI riga di entrata/uscita anche nella vista normale del giorno (prima solo
//              in "Espandi"). Modifica: si puo' cambiare anche la DATA; importo/data/metodo vengono
//              propagati al pagamento fornitore collegato (pagamenti_fornitori.movimento_foglio_id).
//              Elimina: toglie anche i pagamenti fornitore collegati e rimette "da pagare" fatture e
//              ordini che il movimento aveva saldato (prima restavano pagati → doppio pagamento a Eni).
// v20260821d — il pagamento va nel giorno in cui esce il denaro, non in quello
//              della scadenza: data proposta a oggi e modificabile, e nelle
//              note resta scritto "scadeva il 27, pagata 6 giorni prima"
// v20260821c — correzione: il ramo delle scadenze usciva con un return e il
//              modale non veniva mai inserito nella pagina
// v20260821b — il Paga apre il modale GIA COMPILATO: fornitore, fatture e
//              importo dentro, niente scelta del modo, restano conto e metodo
// v20260821a — scadenze fornitori nelle caselle dei giorni: etichetta colorata
//              col totale per fornitore, fatture del giorno selezionato sotto,
//              selezione multipla di un solo fornitore e pulsante Paga che
//              apre il modale uscite gia compilato
// v20260819b — 🏦 accanto al numero delle fatture anticipate, con la banca
//   sotto; contatore "da assegnare" popolato subito alla scelta del cliente
// v20260819a — INCASSO CLIENTE CON FLAG E STORNO ANTICIPO
//   · elenco fatture del cliente con spunta per assegnare l'intera fattura,
//     contatore "da assegnare" che scala a ogni riga, e avviso di acconto
//     quando il residuo non basta a coprire la fattura
//   · le fatture anticipate portano il nome della banca accanto al numero
//   · alla conferma, per ogni fattura anticipata incassata, chiede se il
//     pagamento e' stato comunicato alla banca: se si', chiede la data e
//     storna l'anticipo chiamando antEstinguiAnticipo (pf-anticipi.js);
//     se no, l'anticipo non si tocca
// Patch v20260502b — STEP 2 SKELETON
// ═══════════════════════════════════════════════════════════════════════════
// Modulo nuovo per la sub-tab "📓 Foglio giornale" dentro la sezione Finanze.
// Vista calendario settimanale (default) + dettaglio giorno in formato
// partita doppia (entrate sx / uscite dx).
//
// QUESTO STEP È READ-ONLY: i bottoni "+ Entrata / + Uscita" sono placeholder
// che mostrano alert "Disponibile dal prossimo step". L'inserimento vero
// (modali con i 3 modi) arriva nel STEP 4.
//
// File invariati: pf-finanze.js (calendario mensile esistente) resta intatto.
// ═══════════════════════════════════════════════════════════════════════════


// ────────────────────────────────────────────────────────────────────────
// Stato globale (vivo solo per la sessione corrente)
// ────────────────────────────────────────────────────────────────────────
var _fgStato = {
  modo: 'settimana',  // 'settimana' | 'mese' | 'anno'
  dataAncora: null,   // ISO della data attorno a cui ruota il calendario
  giornoSelezionato: null  // ISO del giorno selezionato per il dettaglio
};


// ────────────────────────────────────────────────────────────────────────
// Helper formattazione date
// ────────────────────────────────────────────────────────────────────────
function _fgIsoToDate(iso) {
  if (!iso) return null;
  return new Date(iso + 'T12:00:00');
}

function _fgDateToIso(d) {
  return d.toISOString().split('T')[0];
}

function _fgFmtData(iso) {
  if (!iso) return '—';
  var p = String(iso).substring(0, 10).split('-');
  if (p.length !== 3) return iso;
  return p[2] + '/' + p[1] + '/' + p[0];
}

function _fgFmtImporto(n) {
  return Number(n || 0).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

var _FG_GIORNI = ['Dom','Lun','Mar','Mer','Gio','Ven','Sab'];
var _FG_GIORNI_FULL = ['Domenica','Lunedì','Martedì','Mercoledì','Giovedì','Venerdì','Sabato'];
var _FG_MESI = ['Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno','Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'];


// ────────────────────────────────────────────────────────────────────────
// Calcolo periodo corrente in base a stato
// ────────────────────────────────────────────────────────────────────────
function _fgCalcolaPeriodo() {
  if (!_fgStato.dataAncora) {
    _fgStato.dataAncora = _fgDateToIso(new Date());
  }
  if (!_fgStato.giornoSelezionato) {
    _fgStato.giornoSelezionato = _fgDateToIso(new Date());
  }

  var ancora = _fgIsoToDate(_fgStato.dataAncora);
  var daISO, aISO, label;

  if (_fgStato.modo === 'settimana') {
    // Settimana lun-dom contenente la data ancora
    var dow = ancora.getDay();
    var diffLun = dow === 0 ? -6 : 1 - dow;
    var lunedi = new Date(ancora);
    lunedi.setDate(ancora.getDate() + diffLun);
    var domenica = new Date(lunedi);
    domenica.setDate(lunedi.getDate() + 6);
    daISO = _fgDateToIso(lunedi);
    aISO = _fgDateToIso(domenica);
    label = 'Settimana ' + _fgFmtData(daISO).substring(0, 5) + ' - ' + _fgFmtData(aISO);
  } else if (_fgStato.modo === 'mese') {
    var primo = new Date(ancora.getFullYear(), ancora.getMonth(), 1);
    var ultimo = new Date(ancora.getFullYear(), ancora.getMonth() + 1, 0);
    daISO = _fgDateToIso(primo);
    aISO = _fgDateToIso(ultimo);
    label = _FG_MESI[ancora.getMonth()] + ' ' + ancora.getFullYear();
  } else { // anno
    daISO = ancora.getFullYear() + '-01-01';
    aISO = ancora.getFullYear() + '-12-31';
    label = 'Anno ' + ancora.getFullYear();
  }

  return { daISO: daISO, aISO: aISO, label: label };
}


// ────────────────────────────────────────────────────────────────────────
// Navigazione frecce
// ────────────────────────────────────────────────────────────────────────
function fgNavigaPeriodo(direzione) {
  var ancora = _fgIsoToDate(_fgStato.dataAncora);
  if (_fgStato.modo === 'settimana') {
    ancora.setDate(ancora.getDate() + (7 * direzione));
  } else if (_fgStato.modo === 'mese') {
    ancora.setMonth(ancora.getMonth() + direzione);
  } else {
    ancora.setFullYear(ancora.getFullYear() + direzione);
  }
  _fgStato.dataAncora = _fgDateToIso(ancora);

  // Patch v20260503c: sposta anche giorno selezionato al primo giorno del nuovo periodo
  // (altrimenti il dettaglio sotto resta su un giorno fuori dal periodo visualizzato)
  var nuovoSelezionato;
  if (_fgStato.modo === 'settimana') {
    var dow = ancora.getDay();
    var diffLun = dow === 0 ? -6 : 1 - dow;
    var lun = new Date(ancora);
    lun.setDate(ancora.getDate() + diffLun);
    nuovoSelezionato = _fgDateToIso(lun);
  } else if (_fgStato.modo === 'mese') {
    nuovoSelezionato = _fgDateToIso(new Date(ancora.getFullYear(), ancora.getMonth(), 1));
  } else {
    nuovoSelezionato = ancora.getFullYear() + '-01-01';
  }
  _fgStato.giornoSelezionato = nuovoSelezionato;

  caricaFoglioGiornale();
}

function fgCambiaModo(modo) {
  _fgStato.modo = modo;
  caricaFoglioGiornale();
}

function fgSelezionaGiorno(iso) {
  _fgStato.giornoSelezionato = iso;
  caricaFoglioGiornale();
}


// ────────────────────────────────────────────────────────────────────────
// Caricamento dati: movimenti del periodo + saldi
// ────────────────────────────────────────────────────────────────────────
async function _fgCaricaMovimenti(daISO, aISO) {
  var res = await sb.from('foglio_giornale_movimenti')
    .select('*')
    .gte('data', daISO).lte('data', aISO)
    .order('data', { ascending: true })
    .order('created_at', { ascending: true });
  if (res.error) {
    console.error('[_fgCaricaMovimenti]', res.error);
    return [];
  }
  return res.data || [];
}


// ────────────────────────────────────────────────────────────────────────
// Caricamento e render principale
// ────────────────────────────────────────────────────────────────────────
async function caricaFoglioGiornale() {
  var el = document.getElementById('fg-content');
  if (!el) return;

  var p = _fgCalcolaPeriodo();
  var movimenti = await _fgCaricaMovimenti(p.daISO, p.aISO);
  await _fgCaricaScadenze(p.daISO, p.aISO);   // v20260821a

  // Aggrega per giorno
  var perGiorno = {};
  movimenti.forEach(function(m) {
    if (!perGiorno[m.data]) perGiorno[m.data] = { entrate: [], uscite: [], totEnt: 0, totUsc: 0 };
    if (m.tipo === 'entrata') {
      perGiorno[m.data].entrate.push(m);
      perGiorno[m.data].totEnt += Number(m.importo || 0);
    } else {
      perGiorno[m.data].uscite.push(m);
      perGiorno[m.data].totUsc += Number(m.importo || 0);
    }
  });

  var html = '';

  // Header con navigazione e toggle modo
  html += _fgRenderHeader(p);

  // Patch v20260502i: blocco riepilogo (KPI 2x2 + barre giornaliere)
  html += _fgRenderRiepilogo(p, perGiorno);

  // Calendario in alto
  if (_fgStato.modo === 'settimana') {
    html += _fgRenderCalendarioSettimana(p, perGiorno);
  } else if (_fgStato.modo === 'mese') {
    html += _fgRenderCalendarioMese(p, perGiorno);
  } else {
    html += _fgRenderCalendarioAnno(p, perGiorno);
  }

  // Dettaglio giorno selezionato
  // v20260821a — scadenze del giorno scelto, sopra al dettaglio movimenti
  html += _fgRenderScadenzeGiorno(_fgStato.giornoSelezionato);
  html += _fgRenderDettaglioGiorno(perGiorno);

  el.innerHTML = html;
  var barra = document.getElementById('fg-scad-barra');   // v20260821a
  if (barra) barra.innerHTML = _fgScadBarra();

}


// ────────────────────────────────────────────────────────────────────────
// Render header (navigazione + toggle)
// ────────────────────────────────────────────────────────────────────────
function _fgRenderHeader(p) {
  function btn(modo, label) {
    var attivo = _fgStato.modo === modo;
    return '<button onclick="fgCambiaModo(\'' + modo + '\')" style="font-size:12px;padding:6px 12px;background:' +
      (attivo ? '#185FA5' : 'var(--bg)') + ';color:' + (attivo ? 'white' : 'var(--text)') +
      ';border:0.5px solid ' + (attivo ? '#185FA5' : 'var(--border)') + ';border-radius:4px;cursor:pointer;font-weight:' +
      (attivo ? '500' : '400') + '">' + label + '</button>';
  }

  var html = '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:14px">';
  html += '<div><div style="font-size:15px;font-weight:500;color:var(--text)">' + esc(p.label) + '</div>';
  html += '<div style="font-size:11px;color:var(--text-muted);margin-top:2px">Foglio giornale aziendale — movimenti monetari</div></div>';
  html += '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">';
  html += '<button onclick="fgNavigaPeriodo(-1)" style="font-size:14px;padding:4px 10px;background:var(--bg);border:0.5px solid var(--border);border-radius:4px;cursor:pointer">◀</button>';
  html += btn('settimana', 'Settimana');
  html += btn('mese', 'Mese');
  html += btn('anno', 'Anno');
  html += '<button onclick="fgNavigaPeriodo(1)" style="font-size:14px;padding:4px 10px;background:var(--bg);border:0.5px solid var(--border);border-radius:4px;cursor:pointer">▶</button>';
  // Patch v20260502g: bottone stampa con dropdown 3 modalità
  html += '<div style="position:relative;margin-left:6px">';
  html += '<button onclick="_fgToggleMenuStampa(event)" style="font-size:12px;padding:6px 12px;background:#6B5FCC;color:white;border:none;border-radius:4px;cursor:pointer;font-weight:500">🖨️ Stampa ▾</button>';
  html += '<div id="fg-menu-stampa" style="display:none;position:absolute;top:100%;right:0;margin-top:4px;background:white;border:0.5px solid var(--border);border-radius:6px;box-shadow:0 4px 12px rgba(0,0,0,0.15);z-index:100;min-width:200px;overflow:hidden">';
  html += '<button onclick="_fgChiudiMenuStampa();fgStampaGiorno()" style="display:block;width:100%;padding:10px 14px;background:white;border:none;border-bottom:0.5px solid var(--border);text-align:left;font-size:12px;cursor:pointer" onmouseover="this.style.background=\'#f5f5f5\'" onmouseout="this.style.background=\'white\'">📄 Stampa giorno selezionato</button>';
  html += '<button onclick="_fgChiudiMenuStampa();fgStampaSettimana()" style="display:block;width:100%;padding:10px 14px;background:white;border:none;border-bottom:0.5px solid var(--border);text-align:left;font-size:12px;cursor:pointer" onmouseover="this.style.background=\'#f5f5f5\'" onmouseout="this.style.background=\'white\'">📅 Stampa settimana</button>';
  html += '<button onclick="_fgChiudiMenuStampa();fgStampaMese()" style="display:block;width:100%;padding:10px 14px;background:white;border:none;text-align:left;font-size:12px;cursor:pointer" onmouseover="this.style.background=\'#f5f5f5\'" onmouseout="this.style.background=\'white\'">🗓️ Stampa mese</button>';
  html += '</div>';
  html += '</div>';
  html += '</div></div>';
  return html;
}


// ────────────────────────────────────────────────────────────────────────
// Render calendario SETTIMANA (7 giorni in fila)
// ────────────────────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════
// v20260821a · SCADENZE FORNITORI DENTRO IL FOGLIO GIORNALE
// ══════════════════════════════════════════════════════════════════════════
// Le fatture da pagare si vedevano solo in Finanze: per pagarle bisognava
// uscire, cercare il fornitore e ritrovare la fattura a mano. Ora stanno
// nelle caselle dei giorni, e il pagamento parte da qui.
//
// COSA C'E' NELLA CASELLA — solo l'etichetta colorata del fornitore col
// totale che scade quel giorno. Le fatture NON si vedono li': la casella
// deve restare compatta come adesso.
// COSA C'E' SOTTO — selezionando un giorno, le sue fatture raggruppate per
// fornitore, con la spunta.
//
// UN FORNITORE PER VOLTA: un bonifico va a un fornitore solo. Appena si
// spunta una fattura Eni, i gruppi degli altri si bloccano. Meglio
// impedirlo prima che dare un errore dopo.
//
// I dati vengono da v_fatture_ricevute_saldi, la stessa vista che il modale
// delle uscite usa gia' in modo A: nessuna fonte nuova.
// I colori da _finColoreFornitore (pf-finanze.js), cosi un fornitore ha lo
// stesso colore qui e nel calendario delle finanze.
var _fgScadenze = {};          // { 'YYYY-MM-DD': [righe] }
var _fgScadSel = {};           // { idFattura: true }
var _fgScadFornitore = null;   // fornitore attualmente selezionato

function _fgColoreForn(nome, i) {
  if (typeof _finColoreFornitore === 'function') {
    var c = _finColoreFornitore(nome, null, i);
    if (c && c.bar) return c.bar;
  }
  var tav = ['#A32D2D', '#185FA5', '#639922', '#BA7517', '#26215C', '#7B4397'];
  var s = 0;
  String(nome || '').split('').forEach(function (ch) { s += ch.charCodeAt(0); });
  return tav[s % tav.length];
}

async function _fgCaricaScadenze(daISO, aISO) {
  _fgScadenze = {};
  try {
    var r = await sb.from('v_fatture_ricevute_saldi')
      .select('id,fornitore_id,fornitore_nome,numero_fattura,data_fattura,data_scadenza,saldo_residuo,stato_pagamento')
      .gt('saldo_residuo', 0.01)
      .gte('data_scadenza', daISO).lte('data_scadenza', aISO)
      .order('data_scadenza');
    if (r.error) throw r.error;
    (r.data || []).forEach(function (f) {
      if (!f.data_scadenza) return;
      (_fgScadenze[f.data_scadenza] = _fgScadenze[f.data_scadenza] || []).push(f);
    });
  } catch (e) {
    // fallire aperto: senza scadenze il foglio giornale funziona lo stesso
    console.warn('[fg] scadenze non lette:', (e && e.message) || e);
  }
}

// Raggruppa le fatture di un giorno per fornitore, nell'ordine dell'importo.
function _fgScadPerFornitore(iso) {
  var righe = _fgScadenze[iso] || [];
  var per = {}, ordine = [];
  righe.forEach(function (f) {
    var k = f.fornitore_nome || '—';
    if (!per[k]) { per[k] = { nome: k, id: f.fornitore_id, righe: [], totale: 0 }; ordine.push(k); }
    per[k].righe.push(f);
    per[k].totale += Number(f.saldo_residuo || 0);
  });
  return ordine.map(function (k, i) {
    per[k].colore = _fgColoreForn(k, i);
    return per[k];
  }).sort(function (a, b) { return b.totale - a.totale; });
}

// Etichette nella casella del giorno: nome del fornitore e totale, nient'altro.
function _fgScadEtichette(iso, compatto) {
  var gruppi = _fgScadPerFornitore(iso);
  if (!gruppi.length) return '';
  var h = '<div style="margin-top:5px">';
  gruppi.forEach(function (g) {
    h += '<div style="display:flex;justify-content:space-between;align-items:center;gap:4px;'
       + 'background:' + _fgRgba(g.colore, 0.14) + ';border-left:3px solid ' + g.colore + ';'
       + 'border-radius:0 3px 3px 0;padding:' + (compatto ? '1px 4px' : '2px 5px') + ';margin-bottom:2px">'
       + '<span style="font-size:' + (compatto ? '9px' : '10px') + ';font-weight:700;color:' + g.colore
         + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(g.nome) + '</span>'
       + '<span style="font-size:' + (compatto ? '9px' : '10px') + ';font-weight:700;color:' + g.colore
         + ';font-family:var(--font-mono);white-space:nowrap">' + _fgFmtImporto(g.totale) + '</span></div>';
  });
  h += '</div>';
  return h;
}

function _fgRgba(hex, a) {
  var m = String(hex).replace('#', '');
  if (m.length === 3) m = m[0] + m[0] + m[1] + m[1] + m[2] + m[2];
  var n = parseInt(m, 16);
  return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
}


// ── Blocco sotto: le fatture del giorno scelto ────────────────────────────
function _fgRenderScadenzeGiorno(iso) {
  var gruppi = _fgScadPerFornitore(iso);
  if (!gruppi.length) return '';
  var d = _fgIsoToDate(iso);
  var label = _FG_GIORNI_FULL[d.getDay()] + ' ' + d.getDate() + ' ' + _FG_MESI[d.getMonth()] + ' ' + d.getFullYear();

  var h = '<div style="border-top:0.5px solid var(--border);padding-top:14px;margin-bottom:14px">';
  h += '<div style="font-size:13px;font-weight:600;margin-bottom:2px">Scadenze fornitori · ' + esc(label) + '</div>';
  h += '<div style="font-size:11px;color:var(--text-muted);margin-bottom:11px">'
     + 'Spunta le fatture da pagare. Un fornitore per volta: bonifici diversi non si uniscono.</div>';

  gruppi.forEach(function (g) {
    var bloccato = _fgScadFornitore && _fgScadFornitore !== g.nome;
    h += '<div style="border:0.5px solid ' + _fgRgba(g.colore, 0.4) + ';border-radius:7px;overflow:hidden;margin-bottom:9px'
       + (bloccato ? ';opacity:0.45' : '') + '">';
    h += '<div style="display:flex;justify-content:space-between;align-items:center;background:' + _fgRgba(g.colore, 0.14) + ';padding:6px 11px">'
       + '<span style="font-size:12.5px;font-weight:700;color:' + g.colore + '">' + esc(g.nome) + '</span>'
       + '<span style="font-size:12.5px;font-weight:700;color:' + g.colore + ';font-family:var(--font-mono)">' + _fgFmtImporto(g.totale) + ' €</span></div>';
    g.righe.forEach(function (f) {
      var sel = !!_fgScadSel[f.id];
      h += '<label style="display:flex;align-items:center;gap:9px;padding:7px 11px;border-top:0.5px solid ' + _fgRgba(g.colore, 0.22) + ';'
         + (bloccato ? 'cursor:not-allowed' : 'cursor:pointer') + '">'
         + '<input type="checkbox"' + (sel ? ' checked' : '') + (bloccato ? ' disabled' : '')
           + ' onchange="_fgScadSpunta(\'' + f.id + '\',\'' + esc(g.nome).replace(/'/g, "\\'") + '\',this.checked)" style="flex:none">'
         + '<span style="flex:1;min-width:0;font-size:12.5px">' + esc(f.numero_fattura || 'senza numero')
           + '<span style="color:var(--text-muted);font-size:11px"> · del ' + _fgFmtData(f.data_fattura)
           + (f.stato_pagamento === 'parziale' ? ' · residuo' : '') + '</span></span>'
         + '<span style="font-size:12.5px;font-family:var(--font-mono)">' + _fgFmtImporto(f.saldo_residuo) + '</span></label>';
    });
    h += '</div>';
  });

  if (_fgScadFornitore) {
    h += '<div style="font-size:11px;color:var(--text-muted);margin-top:-3px">Hai selezionato fatture '
       + esc(_fgScadFornitore) + ': gli altri fornitori restano bloccati finché non deselezioni.</div>';
  }

  h += '<div id="fg-scad-barra"></div>';
  h += '</div>';
  return h;
}

// Scarto fra scadenza e giorno di pagamento, in parole. Restituisce null
// quando coincidono: non c'e' niente da segnalare.
function _fgScadScarto() {
  var m = _fgModale;
  if (!m || !m.daScadenza || !m.scadenzeScelte || !m.scadenzeScelte.length) return null;
  var el = document.getElementById('fg-mod-data');
  var dataPag = el && el.value ? el.value : m.data;
  if (!dataPag) return null;
  // se le fatture hanno scadenze diverse si prende la piu' vicina
  var scad = null;
  m.scadenzeScelte.forEach(function (f) {
    if (f.data_scadenza && (!scad || f.data_scadenza < scad)) scad = f.data_scadenza;
  });
  if (!scad) return null;
  var gg = Math.round((new Date(dataPag + 'T12:00:00') - new Date(scad + 'T12:00:00')) / 86400000);
  if (gg === 0) return { gg: 0, scad: scad, testo: 'Pagata il giorno della scadenza.' };
  var n = Math.abs(gg), p = n === 1 ? 'giorno' : 'giorni';
  return { gg: gg, scad: scad,
    testo: 'Scadeva il ' + _fgFmtData(scad) + ', pagata ' + n + ' ' + p + (gg < 0 ? ' prima.' : ' dopo.') };
}

function _fgScadNota() {
  var el = document.getElementById('fg-scad-nota');
  if (!el) return;
  var s = _fgScadScarto();
  if (!s) { el.innerHTML = ''; return; }
  var col = s.gg > 0 ? '#854F0B' : (s.gg < 0 ? '#27500A' : 'var(--text-muted)');
  el.innerHTML = '<span style="color:' + col + '">' + esc(s.testo) + '</span>'
    + '<div style="color:var(--text-muted);margin-top:2px">Finisce nelle note del movimento.</div>';
}

function _fgScadSpunta(id, fornitore, spuntato) {
  if (spuntato) { _fgScadSel[id] = true; _fgScadFornitore = fornitore; }
  else {
    delete _fgScadSel[id];
    if (!Object.keys(_fgScadSel).length) _fgScadFornitore = null;
  }
  caricaFoglioGiornale();
}

function _fgScadAnnulla() {
  _fgScadSel = {}; _fgScadFornitore = null;
  caricaFoglioGiornale();
}

// Barra in fondo: totale delle fatture SPUNTATE, non del fornitore intero.
function _fgScadBarra() {
  var ids = Object.keys(_fgScadSel);
  if (!ids.length || !_fgScadFornitore) return '';
  var tot = 0, n = 0, scad = null;
  Object.keys(_fgScadenze).forEach(function (iso) {
    _fgScadenze[iso].forEach(function (f) {
      if (!_fgScadSel[f.id]) return;
      tot += Number(f.saldo_residuo || 0); n++;
      scad = f.data_scadenza;
    });
  });
  if (!n) return '';
  var col = _fgColoreForn(_fgScadFornitore, 0);
  var h = '<div style="margin-top:11px;background:var(--bg-card);border:1.5px solid ' + col + ';border-radius:9px;'
        + 'padding:10px 14px;display:flex;align-items:center;gap:13px;flex-wrap:wrap">';
  h += '<span style="width:11px;height:11px;border-radius:3px;background:' + col + ';flex:none"></span>';
  h += '<div style="flex:1;min-width:150px"><div style="font-size:12.5px;font-weight:600">Totale fatture ' + esc(_fgScadFornitore) + '</div>'
     + '<div style="font-size:11px;color:var(--text-muted)">' + n + (n === 1 ? ' fattura' : ' fatture')
     + (scad ? ' · scadenza ' + _fgFmtData(scad) : '') + '</div></div>';
  h += '<div style="font-size:17px;font-weight:700;font-family:var(--font-mono)">' + _fgFmtImporto(tot) + ' €</div>';
  if (_fgPuoRegistrare()) {
    h += '<button onclick="_fgScadPaga()" class="btn-primary" style="font-size:12.5px;padding:7px 20px">Paga</button>';
  }
  h += '<button onclick="_fgScadAnnulla()" style="font-size:12.5px;padding:7px 14px;background:transparent;border:0.5px solid var(--border);color:var(--text);border-radius:5px;cursor:pointer">Annulla</button>';
  h += '</div>';
  return h;
}

// Apre il modale delle uscite gia' pronto: fornitore scelto, fatture
// imputate, importo compilato. Restano modalita' e banca.
async function _fgScadPaga() {
  if (!_fgScadFornitore) return;
  var sel = [], tot = 0, imput = {};
  Object.keys(_fgScadenze).forEach(function (iso) {
    _fgScadenze[iso].forEach(function (f) {
      if (!_fgScadSel[f.id]) return;
      sel.push(f);
      var v = Math.round(Number(f.saldo_residuo) * 100) / 100;
      imput['fr:' + f.id] = v;
      tot += v;
    });
  });
  if (!sel.length) return;
  tot = Math.round(tot * 100) / 100;

  // v20260821b — tutto passa dal preset: fornitore, fatture e imputazioni
  // sono dentro _fgModale PRIMA che il modale venga disegnato. Prima li
  // scrivevo dopo, e il disegno li spazzava via lasciando il modale vuoto.
  // v20260821d — Il movimento va nel giorno in cui i soldi escono davvero,
  // non nel giorno che stai guardando. Se apri il 27 per vedere una scadenza
  // e la paghi oggi 21, l'uscita e' del 21: altrimenti il saldo del foglio
  // giornale non torna con l'estratto conto della banca.
  var iso = _fgDateToIso(new Date());
  await _fgApriModale(iso, 'uscita', {
    modo: 'A',
    daScadenza: true,
    scadenzeScelte: sel,
    contraenteSelezionato: { id: sel[0].fornitore_id || null, nome: _fgScadFornitore, tipo: 'fornitore' },
    fattureRicevuteTrovate: sel,
    imputazioni: imput
  });

  var elImp = document.getElementById('fg-mod-importo');
  if (elImp) elImp.value = tot.toFixed(2);
  // la descrizione la compone gia' _fgConfermaMovimento dalle imputazioni:
  // nel modale di inserimento un campo descrizione non esiste
  _fgAggiornaStatusModale();
  _fgScadNota();

  _fgScadSel = {}; _fgScadFornitore = null;
}



function _fgRenderCalendarioSettimana(p, perGiorno) {
  var oggiISO = _fgDateToIso(new Date());
  var lun = _fgIsoToDate(p.daISO);
  var html = '<div class="pf-scroll-x"><div style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px;margin-bottom:18px">';

  for (var i = 0; i < 7; i++) {
    var d = new Date(lun);
    d.setDate(lun.getDate() + i);
    var iso = _fgDateToIso(d);
    var dati = perGiorno[iso] || { totEnt: 0, totUsc: 0 };
    var isOggi = iso === oggiISO;
    var isSelez = iso === _fgStato.giornoSelezionato;
    var isWeekend = d.getDay() === 0 || d.getDay() === 6;

    var bg, border, color;
    if (isSelez) { bg = '#BFDFF7'; border = '2px solid #185FA5'; color = '#0C447C'; }
    else if (isOggi) { bg = '#EAF3DE'; border = '1.5px solid #639922'; color = '#173404'; }
    else if (isWeekend) { bg = '#F5F1E8'; border = '0.5px solid var(--border)'; color = 'var(--text-muted)'; }
    else { bg = 'var(--bg)'; border = '0.5px solid var(--border)'; color = 'var(--text)'; }

    html += '<div onclick="fgSelezionaGiorno(\'' + iso + '\')" style="background:' + bg + ';border:' + border + ';border-radius:6px;padding:10px 8px;cursor:pointer;min-height:80px;color:' + color + ';transition:transform 0.1s" onmouseover="this.style.transform=\'translateY(-1px)\'" onmouseout="this.style.transform=\'\'">';
    html += '<div style="font-size:11px;font-weight:500;margin-bottom:4px">' + _FG_GIORNI[d.getDay()] + ' ' + d.getDate() + '</div>';
    if (dati.totEnt > 0) {
      html += '<div style="font-size:10px;color:#173404;font-family:var(--font-mono)">+ ' + _fgFmtImporto(dati.totEnt) + '</div>';
    }
    if (dati.totUsc > 0) {
      html += '<div style="font-size:10px;color:#501313;font-family:var(--font-mono)">− ' + _fgFmtImporto(dati.totUsc) + '</div>';
    }
    if (dati.totEnt === 0 && dati.totUsc === 0) {
      html += '<div style="font-size:10px;color:var(--text-muted);font-style:italic">—</div>';
    }
    html += _fgScadEtichette(iso, false);   // v20260821a
    html += '</div>';        // chiude la cella del giorno
  }
  html += '</div></div>';   // chiude griglia + contenitore scorrevole
  return html;
}


// ────────────────────────────────────────────────────────────────────────
// Render calendario MESE (griglia 7 colonne x N righe)
// ────────────────────────────────────────────────────────────────────────
function _fgRenderCalendarioMese(p, perGiorno) {
  var oggiISO = _fgDateToIso(new Date());
  var primoMese = _fgIsoToDate(p.daISO);
  var ultimoMese = _fgIsoToDate(p.aISO);
  // Inizio griglia: lunedì <= primo del mese
  var inizio = new Date(primoMese);
  var dow = inizio.getDay();
  var diffLun = dow === 0 ? -6 : 1 - dow;
  inizio.setDate(inizio.getDate() + diffLun);

  var html = '';
  // Contenitore scorrevole, come le altre viste a sette colonne
  html += '<div class="pf-scroll-x">';
  // Header giorni della settimana
  html += '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin-bottom:6px;font-size:10px;color:var(--text-muted);text-align:center;font-weight:500">';
  html += '<div>Lun</div><div>Mar</div><div>Mer</div><div>Gio</div><div>Ven</div><div>Sab</div><div>Dom</div>';
  html += '</div>';

  html += '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin-bottom:18px">';
  var d = new Date(inizio);
  for (var i = 0; i < 42; i++) {
    var iso = _fgDateToIso(d);
    var dati = perGiorno[iso] || { totEnt: 0, totUsc: 0 };
    var isOggi = iso === oggiISO;
    var isSelez = iso === _fgStato.giornoSelezionato;
    var isFuoriMese = d.getMonth() !== primoMese.getMonth();

    var bg, border, color, opacity;
    if (isSelez) { bg = '#BFDFF7'; border = '2px solid #185FA5'; color = '#0C447C'; opacity = '1'; }
    else if (isOggi) { bg = '#EAF3DE'; border = '1.5px solid #639922'; color = '#173404'; opacity = '1'; }
    else { bg = 'var(--bg)'; border = '0.5px solid var(--border)'; color = isFuoriMese ? 'var(--text-muted)' : 'var(--text)'; opacity = isFuoriMese ? '0.4' : '1'; }

    html += '<div onclick="fgSelezionaGiorno(\'' + iso + '\')" style="background:' + bg + ';border:' + border + ';border-radius:4px;padding:6px 5px;cursor:pointer;min-height:56px;color:' + color + ';opacity:' + opacity + '">';
    html += '<div style="font-size:11px;font-weight:500">' + d.getDate() + '</div>';
    if (dati.totEnt > 0) {
      html += '<div style="font-size:9px;color:#173404;font-family:var(--font-mono)">+' + (Math.round(dati.totEnt / 1000) > 0 ? Math.round(dati.totEnt / 100) / 10 + 'k' : Math.round(dati.totEnt)) + '</div>';
    }
    if (dati.totUsc > 0) {
      html += '<div style="font-size:9px;color:#501313;font-family:var(--font-mono)">−' + (Math.round(dati.totUsc / 1000) > 0 ? Math.round(dati.totUsc / 100) / 10 + 'k' : Math.round(dati.totUsc)) + '</div>';
    }
    html += _fgScadEtichette(iso, true);   // v20260821a
    html += '</div>';
    d.setDate(d.getDate() + 1);
    // Stop dopo l'ultima domenica che contiene l'ultimo del mese
    if (d > ultimoMese && d.getDay() === 1) break;
  }
  html += '</div></div>';   // chiude griglia mese + contenitore scorrevole
  return html;
}


// ────────────────────────────────────────────────────────────────────────
// Render calendario ANNO (12 mini-mesi compatti)
// ────────────────────────────────────────────────────────────────────────
function _fgRenderCalendarioAnno(p, perGiorno) {
  // Riepilogo per mese
  var perMese = {};
  Object.keys(perGiorno).forEach(function(iso) {
    var mese = iso.substring(0, 7);
    if (!perMese[mese]) perMese[mese] = { totEnt: 0, totUsc: 0 };
    perMese[mese].totEnt += perGiorno[iso].totEnt;
    perMese[mese].totUsc += perGiorno[iso].totUsc;
  });

  var anno = _fgIsoToDate(p.daISO).getFullYear();
  var html = '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:18px">';
  for (var m = 0; m < 12; m++) {
    var meseISO = anno + '-' + String(m + 1).padStart(2, '0');
    var dati = perMese[meseISO] || { totEnt: 0, totUsc: 0 };
    var saldo = dati.totEnt - dati.totUsc;
    html += '<div onclick="(function(){_fgStato.modo=\'mese\';_fgStato.dataAncora=\'' + meseISO + '-15\';caricaFoglioGiornale();})()" style="background:var(--bg);border:0.5px solid var(--border);border-radius:6px;padding:10px 12px;cursor:pointer">';
    html += '<div style="font-size:12px;font-weight:500;color:var(--text);margin-bottom:6px">' + _FG_MESI[m] + '</div>';
    html += '<div style="font-size:10px;color:#173404;font-family:var(--font-mono)">+ ' + _fgFmtImporto(dati.totEnt) + '</div>';
    html += '<div style="font-size:10px;color:#501313;font-family:var(--font-mono)">− ' + _fgFmtImporto(dati.totUsc) + '</div>';
    html += '<div style="font-size:11px;font-family:var(--font-mono);font-weight:500;color:' + (saldo >= 0 ? '#173404' : '#501313') + ';margin-top:4px;border-top:0.5px solid var(--border);padding-top:4px">Saldo: ' + (saldo >= 0 ? '+' : '−') + ' ' + _fgFmtImporto(Math.abs(saldo)) + '</div>';
    html += '</div>';
  }
  html += '</div>';
  return html;
}


// ────────────────────────────────────────────────────────────────────────
// Render dettaglio giorno selezionato (foglio giornale partita doppia)
// ────────────────────────────────────────────────────────────────────────
function _fgRenderDettaglioGiorno(perGiorno) {
  var iso = _fgStato.giornoSelezionato;
  var dati = perGiorno[iso] || { entrate: [], uscite: [], totEnt: 0, totUsc: 0 };
  var d = _fgIsoToDate(iso);
  var labelGiorno = _FG_GIORNI_FULL[d.getDay()] + ' ' + d.getDate() + ' ' + _FG_MESI[d.getMonth()] + ' ' + d.getFullYear();
  var saldo = dati.totEnt - dati.totUsc;

  var html = '<div style="border-top:0.5px solid var(--border);padding-top:14px">';

  // Header giorno + bottoni inserimento
  html += '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px">';
  html += '<div><div style="font-size:13px;font-weight:500;color:var(--text)">' + esc(labelGiorno) + '</div>';
  html += '<div style="font-size:11px;color:var(--text-muted);margin-top:2px">' + (dati.entrate.length + dati.uscite.length) + ' movimenti</div></div>';
  html += '<div style="display:flex;gap:6px">';
  // Patch v20260503a: bottoni nascosti se utente non ha permesso registrazione movimenti
  if (_fgPuoRegistrare()) {
    html += '<button onclick="fgApriModaleEntrata(\'' + iso + '\')" style="font-size:11px;padding:6px 10px;background:transparent;border:0.5px solid #639922;color:#27500A;border-radius:4px;cursor:pointer;font-weight:500">+ Entrata</button>';
    html += '<button onclick="fgApriModaleUscita(\'' + iso + '\')" style="font-size:11px;padding:6px 10px;background:transparent;border:0.5px solid #A32D2D;color:#791F1F;border-radius:4px;cursor:pointer;font-weight:500">+ Uscita</button>';
  }
  // Patch v20260503d: bottone fullscreen per vista espansa giorno (ottimo con tanti movimenti)
  html += '<button onclick="fgApriFullscreenGiorno(\'' + iso + '\')" title="Apri vista espansa del giorno" style="font-size:11px;padding:6px 10px;background:#185FA5;color:white;border:none;border-radius:4px;cursor:pointer;font-weight:500">⛶ Espandi</button>';
  html += '</div></div>';

  // 2 colonne entrate / uscite
  html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">';

  // Colonna entrate
  html += '<div>';
  html += '<div style="font-size:10px;text-transform:uppercase;color:#27500A;font-weight:600;letter-spacing:0.4px;padding:0 4px;margin-bottom:8px">▼ Entrate</div>';
  if (dati.entrate.length === 0) {
    html += '<div style="font-size:11px;color:var(--text-muted);font-style:italic;padding:8px 12px">Nessuna entrata</div>';
  } else {
    dati.entrate.forEach(function(m) {
      html += _fgRenderRigaMovimento(m, 'entrata');
    });
  }
  html += '<div style="background:#F1EFE8;padding:6px 10px;border-radius:6px;font-size:11px;font-weight:600;display:flex;justify-content:space-between;margin-top:6px">';
  html += '<span>Totale</span><span style="font-family:var(--font-mono);color:#173404">+ ' + _fgFmtImporto(dati.totEnt) + '</span></div>';
  html += '</div>';

  // Colonna uscite
  html += '<div>';
  html += '<div style="font-size:10px;text-transform:uppercase;color:#791F1F;font-weight:600;letter-spacing:0.4px;padding:0 4px;margin-bottom:8px">▼ Uscite</div>';
  if (dati.uscite.length === 0) {
    html += '<div style="font-size:11px;color:var(--text-muted);font-style:italic;padding:8px 12px">Nessuna uscita</div>';
  } else {
    dati.uscite.forEach(function(m) {
      html += _fgRenderRigaMovimento(m, 'uscita');
    });
  }
  html += '<div style="background:#F1EFE8;padding:6px 10px;border-radius:6px;font-size:11px;font-weight:600;display:flex;justify-content:space-between;margin-top:6px">';
  html += '<span>Totale</span><span style="font-family:var(--font-mono);color:#501313">− ' + _fgFmtImporto(dati.totUsc) + '</span></div>';
  html += '</div>';

  html += '</div>';

  // Saldo netto
  html += '<div style="background:#FAEEDA;border:1px solid #BA7517;border-radius:6px;padding:12px 16px;margin-top:10px;display:flex;justify-content:space-between;align-items:center;font-size:13px">';
  html += '<span style="color:#633806;font-weight:500">Saldo netto giornata</span>';
  html += '<span style="font-family:var(--font-mono);font-size:15px;font-weight:600;color:' + (saldo >= 0 ? '#173404' : '#501313') + '">' + (saldo >= 0 ? '+ ' : '− ') + _fgFmtImporto(Math.abs(saldo)) + ' €</span>';
  html += '</div>';

  html += '</div>';
  return html;
}


function _fgRenderRigaMovimento(m, tipo) {
  var bg = tipo === 'entrata' ? '#EAF3DE' : '#FCEBEB';
  var borderL = tipo === 'entrata' ? '#639922' : '#A32D2D';
  var amountColor = tipo === 'entrata' ? '#173404' : '#501313';
  var sign = tipo === 'entrata' ? '+ ' : '− ';

  // Tag origine: distingui movimenti automatici da manuali
  var tagHtml = '';
  if (m.origine === 'auto-anticipo-erogato') {
    bg = '#E6F1FB'; borderL = '#185FA5'; amountColor = '#0C447C';
    tagHtml = ' <span style="background:#BFDFF7;color:#0C447C;font-size:9px;padding:1px 5px;border-radius:3px;font-weight:600">anticipo SBF</span>';
  } else if (m.origine === 'auto-anticipo-rientro') {
    bg = '#E6F1FB'; borderL = '#185FA5'; amountColor = '#0C447C';
    tagHtml = ' <span style="background:#BFDFF7;color:#0C447C;font-size:9px;padding:1px 5px;border-radius:3px;font-weight:600">rientro SBF</span>';
  } else if (m.origine === 'auto-anticipo-insoluto') {
    bg = '#FCEBEB'; borderL = '#A32D2D'; amountColor = '#501313';
    tagHtml = ' <span style="background:#F7C1C1;color:#791F1F;font-size:9px;padding:1px 5px;border-radius:3px;font-weight:600">insoluto SBF</span>';
  }

  var metodoTag = m.metodo ? ' <span style="background:rgba(0,0,0,0.05);color:var(--text-muted);font-size:9px;padding:1px 5px;border-radius:3px">' + esc(m.metodo) + '</span>' : '';
  var contoLabel = m.banca_id ? '→ banca' : (m.cassa_tipo ? '→ ' + (m.cassa_tipo === 'cassa_centrale' ? 'Cassa centrale' : 'Cassa stazione') : '');

  var isAuto = !!(m.origine && m.origine.indexOf('auto-') === 0);
  var btnHtml = '';
  if (!isAuto && _fgPuoRegistrare() && m.id) {
    btnHtml = '<span style="display:inline-flex;gap:3px;margin-left:8px;vertical-align:middle">'
      + '<button onclick="fgModificaMovimento(\'' + m.id + '\')" title="Modifica movimento" style="font-size:11px;padding:1px 6px;background:white;border:0.5px solid var(--border);border-radius:4px;cursor:pointer;line-height:1.4">✏️</button>'
      + '<button onclick="fgEliminaMovimento(\'' + m.id + '\')" title="Elimina movimento" style="font-size:11px;padding:1px 6px;background:white;border:0.5px solid #A32D2D;color:#A32D2D;border-radius:4px;cursor:pointer;line-height:1.4">🗑️</button>'
      + '</span>';
  }
  var html = '<div style="background:' + bg + ';border-left:3px solid ' + borderL + ';border-radius:0 6px 6px 0;padding:8px 12px;font-size:12px;margin-bottom:6px">';
  html += '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px">';
  html += '<div style="flex:1">' + esc(m.descrizione) + tagHtml + '</div>';
  html += '<div style="font-family:var(--font-mono);font-weight:500;color:' + amountColor + ';white-space:nowrap">' + sign + _fgFmtImporto(m.importo) + btnHtml + '</div>';
  html += '</div>';
  html += '<div style="font-size:10px;color:var(--text-muted);margin-top:3px">' + esc(contoLabel) + metodoTag + '</div>';
  html += '</div>';
  return html;
}


// ────────────────────────────────────────────────────────────────────────
// Switch sub-tab Calendario / Foglio
// ────────────────────────────────────────────────────────────────────────
function switchFinanzeSubTab(btn) {
  document.querySelectorAll('.fin-subtab').forEach(function(t) {
    t.style.background = 'var(--bg)'; t.style.color = 'var(--text)';
    t.style.border = '0.5px solid var(--border)'; t.classList.remove('active');
  });
  btn.style.background = ''; btn.style.color = ''; btn.style.border = '';
  btn.classList.add('active');
  document.querySelectorAll('.fin-subpanel').forEach(function(p) { p.style.display = 'none'; });
  document.getElementById(btn.dataset.tab).style.display = '';

  // Carica contenuto della tab attiva
  if (btn.dataset.tab === 'fin-tab-foglio' && typeof caricaFoglioGiornale === 'function') {
    try { caricaFoglioGiornale(); } catch (e) { console.warn('caricaFoglioGiornale errore:', e); }
  }
  // Patch v20260502h: caricamento sostenibilità all'apertura della sub-tab
  if (btn.dataset.tab === 'fin-tab-sostenibilita' && typeof caricaSostenibilita === 'function') {
    try { caricaSostenibilita(); } catch (e) { console.warn('caricaSostenibilita errore:', e); }
  }
}


// ═══════════════════════════════════════════════════════════════════════════
// STEP 3 — MODALI + ENTRATA / + USCITA (Patch v20260502c)
// ═══════════════════════════════════════════════════════════════════════════
// Tre modi alternativi per entrambe:
//   A · Cerca fattura cliente / fornitore (riconciliazione 1:1 o parziale)
//   B · Generica / extra-fattura (no riconciliazione, solo movimento)
//   C · Cumulativo (split su più fatture/ordini)
// ═══════════════════════════════════════════════════════════════════════════


var _fgModale = {
  data: null,
  tipo: null,           // 'entrata' | 'uscita'
  modo: 'A',            // 'A' | 'B' | 'C'
  contraenteRicerca: '',
  contraenteSelezionato: null,  // {id, nome, tipo: 'cliente'|'fornitore'} o null
  fattureTrovate: [],
  ordiniTrovati: [],
  imputazioni: {},      // { fatturaId/ordineId: importo_imputato }
  anticipiPerFattura: {} // v20260819a { fattura_id: riga anticipi_sbf_fatture + _banca }
};

var _fgListaBanche = null; // cache banche_istituti


// Patch v20260503a: helper permessi
function _fgIsAdmin() {
  return typeof _utenteCorrente !== 'undefined' && _utenteCorrente && _utenteCorrente.ruolo === 'admin';
}
function _fgPuoRegistrare() {
  return _fgIsAdmin() || (typeof _haPermesso === 'function' && _haPermesso('finanze.registra-movimento'));
}


async function fgApriModaleEntrata(iso) {
  if (!_fgPuoRegistrare()) { if (typeof toast === 'function') toast('Permesso negato'); return; }
  await _fgApriModale(iso, 'entrata');
}

async function fgApriModaleUscita(iso) {
  if (!_fgPuoRegistrare()) { if (typeof toast === 'function') toast('Permesso negato'); return; }
  await _fgApriModale(iso, 'uscita');
}


async function _fgApriModale(iso, tipo, preset) {
  // Reset stato
  _fgModale = {
    data: iso,
    tipo: tipo,
    modo: 'A',
    contraenteRicerca: '',
    contraenteSelezionato: null,
    fattureTrovate: [],
    ordiniTrovati: [],
    imputazioni: {},
    anticipiPerFattura: {},
    invCausale: '', invImpianto: '', invVoce: '', invIva: 22, invNota: ''
  };
  // v20260821b — arrivando da una scadenza il fornitore e le fatture sono
  // gia' scelti: si portano dentro PRIMA del disegno, altrimenti il render
  // successivo li cancellava. Era il motivo per cui il modale si apriva vuoto.
  if (preset) {
    Object.keys(preset).forEach(function (k) { _fgModale[k] = preset[k]; });
  }

  // Carica banche se non in cache
  if (!_fgListaBanche) {
    var banchRes = await sb.from('banche_istituti').select('id,nome').order('nome');
    _fgListaBanche = banchRes.data || [];
  }
  // Causali investimento + impianti + voci (solo per le uscite, lettura unica)
  if (!_fgInvCausali) {
    try {
      var rc = await sb.from('causali_investimento').select('id,nome,tipo,ambito').eq('attiva', true).order('nome');
      _fgInvCausali = rc.data || [];
      var ri = await sb.from('investimenti_impianti').select('id,nome,causale_id,stato').order('nome');
      _fgInvImpianti = ri.data || [];
      var rv = await sb.from('investimenti_voci').select('id,impianto_id,descrizione,categoria').order('ordine');
      _fgInvVoci = rv.data || [];
    } catch (e) {
      _fgInvCausali = []; _fgInvImpianti = []; _fgInvVoci = [];
      console.warn('[fg] investimenti non disponibili:', e && e.message);
    }
  }

  _fgRenderModale();
}


function _fgChiudiModale() {
  var ov = document.getElementById('fg-modale-overlay');
  if (ov) ov.remove();
}


var _fgInvCausali = null, _fgInvImpianti = null, _fgInvVoci = null;

// 05/10 — blocco "Spesa su investimento" del modale Uscita: scegliendo la
// causale si imputa la spesa a un impianto; l'IVA viene scorporata e in
// movimento resta l'imponibile, che e' il valore della pagina Investimenti.
function _fgInvBlocco() {
  var m = _fgModale;
  if (!_fgInvCausali || !_fgInvCausali.length) return '';
  // in uscita si pagano i fornitori (spesa), in entrata si incassa dai clienti
  var verso = (m.tipo === 'entrata') ? 'incasso' : 'spesa';
  var causali = _fgInvCausali.filter(function (c) { return (c.tipo || 'spesa') === verso; });
  if (!causali.length) return '';
  var selSt = 'width:100%;font-size:12px;padding:6px 10px;border:0.5px solid var(--border);border-radius:4px';
  var h = '<div style="background:#FFF7E0;border-left:4px solid #BA7517;border-radius:0 6px 6px 0;padding:10px 12px;margin-bottom:14px">';
  h += '<div style="display:grid;grid-template-columns:2fr 0.7fr;gap:10px">';
  h += '<div><label style="display:block;font-size:11px;color:#854F0B;margin-bottom:4px;font-weight:600">'
     + (verso === 'incasso' ? 'Incasso del ramo fotovoltaico' : 'Spesa su investimento') + '</label>';
  h += '<select id="fg-mod-inv-causale" onchange="_fgInvCambia()" style="' + selSt + '"><option value="">— no, '
     + (verso === 'incasso' ? 'entrata normale' : 'spesa normale') + ' —</option>'
     + causali.map(function (c) { return '<option value="' + esc(c.id) + '"' + (m.invCausale === c.id ? ' selected' : '') + '>' + esc(c.nome) + '</option>'; }).join('')
     + '</select></div>';
  h += '<div><label style="display:block;font-size:11px;color:#854F0B;margin-bottom:4px;font-weight:600">IVA %</label>';
  h += '<input type="number" step="0.1" min="0" id="fg-mod-inv-iva" value="' + (m.invIva != null ? m.invIva : 22) + '" oninput="_fgInvCambia()"' + (m.invCausale ? '' : ' disabled') + ' style="' + selSt + ';font-family:var(--font-mono);text-align:right' + (m.invCausale ? '' : ';opacity:.5') + '"></div>';
  h += '</div>';
  if (m.invCausale) {
    h += '<div style="margin-top:10px"><label style="display:block;font-size:11px;color:#854F0B;margin-bottom:4px;font-weight:600">📝 Voce di spesa / nota per l\'imputazione</label>'
      + '<input id="fg-mod-inv-nota" value="' + esc(m.invNota || '') + '" oninput="_fgModale.invNota=this.value" maxlength="200"'
      + ' placeholder="' + (verso === 'incasso' ? 'es. DS Energy – 2ª quota al montaggio' : 'es. Ormus Plant – rata alla firma 30% – Mungo Bus') + '" style="' + selSt + '">'
      + '<div style="font-size:10.5px;color:#854F0B;margin-top:3px">Scrivi fornitore – cosa – impianto: in Investimenti propone l\'impianto e diventa la voce nell\'elenco spese.</div></div>';
  }
  h += '<div id="fg-inv-calc" style="font-size:11px;color:#412402;margin-top:8px"></div>';
  h += '</div>';
  return h;
}

function _fgInvCambia() {
  var m = _fgModale;
  var wrap = document.getElementById('fg-modi-wrap');
  var nota = document.getElementById('fg-inv-nota');
  var g = function (id) { var e = document.getElementById(id); return e ? e.value : ''; };
  var nuovaCausale = g('fg-mod-inv-causale');
  var cambiata = (nuovaCausale !== m.invCausale);
  m.invCausale = nuovaCausale;
  m.invIva = parseFloat(g('fg-mod-inv-iva'));
  if (isNaN(m.invIva)) m.invIva = 22;
  if (wrap) wrap.style.display = m.invCausale ? 'none' : '';
  if (nota) nota.style.display = m.invCausale ? '' : 'none';
  if (cambiata) { _fgRenderModale(); return; }
  _fgInvAggiornaCalcolo();
}

function _fgInvAggiornaCalcolo() {
  var box = document.getElementById('fg-inv-calc');
  if (!box) return;
  var m = _fgModale;
  var el = document.getElementById('fg-mod-importo');
  var tot = el ? (parseFloat(el.value) || 0) : 0;
  if (!m.invCausale || tot <= 0) { box.innerHTML = ''; return; }
  var iva = Number(m.invIva) || 0;
  var imponibile = tot / (1 + iva / 100);
  var impIva = tot - imponibile;
  box.innerHTML = 'Imponibile <strong style="font-family:var(--font-mono)">' + _fgFmtImporto(imponibile) + '</strong>'
    + ' · IVA ' + iva + '% <span style="font-family:var(--font-mono)">' + _fgFmtImporto(impIva) + '</span>'
    + ' — conta l\'imponibile; l\'IVA è partita di giro.'
    + (m.tipo === 'entrata'
        ? ' <span style="color:#854F0B">Il contratto a cui si riferisce si collega dalla sezione Fotovoltaico.</span>'
        : ' <span style="color:#854F0B">L\'impianto si assegna dopo, dalla pagina Investimenti.</span>');
}

function _fgRenderModale() {
  // Rimuovi precedente
  _fgChiudiModale();

  var m = _fgModale;
  var labelTipo = m.tipo === 'entrata' ? 'Entrata' : 'Uscita';
  var coloreT = m.tipo === 'entrata' ? '#27500A' : '#791F1F';
  var dataLbl = _fgFmtData(m.data);

  var html = '<div id="fg-modale-overlay" style="position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.4);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px">';
  html += '<div style="background:white;border-radius:12px;padding:20px;width:640px;max-width:100%;max-height:calc(100vh - 32px);overflow-y:auto;box-shadow:0 12px 40px rgba(0,0,0,0.3)" onclick="event.stopPropagation()">';

  // Header
  html += '<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:6px">';
  html += '<div><div style="font-size:15px;font-weight:500;color:' + coloreT + '">Registra ' + labelTipo + ' — ' + esc(dataLbl) + '</div>';
  html += '<div style="font-size:11px;color:var(--text-muted);margin-top:2px">Inserisci un movimento monetario su cassa o banca</div></div>';
  html += '<button onclick="_fgChiudiModale()" style="background:transparent;border:0.5px solid var(--border);border-radius:50%;width:24px;height:24px;cursor:pointer;color:var(--text-muted)">×</button>';
  html += '</div>';

  html += '<div style="border-top:0.5px solid var(--border);margin:14px 0"></div>';

  // Sezione 1: Importo + conto + metodo
  html += '<div style="background:var(--bg);padding:12px;border-radius:6px;margin-bottom:14px">';
  html += '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px">';
  html += '<div><label style="display:block;font-size:11px;color:var(--text-muted);margin-bottom:4px;font-weight:500">Importo €</label>';
  html += '<input type="number" step="0.01" min="0.01" id="fg-mod-importo" oninput="_fgAggiornaStatusModale(); _fgInvAggiornaCalcolo();" placeholder="0,00" style="width:100%;font-family:var(--font-mono);font-weight:500;font-size:13px;padding:6px 10px;border:0.5px solid var(--border);border-radius:4px"/></div>';

  html += '<div><label style="display:block;font-size:11px;color:var(--text-muted);margin-bottom:4px;font-weight:500">' + (m.tipo === 'entrata' ? 'Conto destinazione' : 'Conto sorgente') + '</label>';
  html += '<select id="fg-mod-conto" style="width:100%;font-size:12px;padding:6px 10px;border:0.5px solid var(--border);border-radius:4px">';
  html += '<option value="">— scegli —</option>';
  // Banche
  _fgListaBanche.forEach(function(b) {
    html += '<option value="banca:' + esc(b.id) + '">' + esc(b.nome) + '</option>';
  });
  // Casse virtuali
  html += '<option value="cassa:cassa_centrale">Cassa centrale</option>';
  html += '<option value="cassa:cassa_stazione">Cassa stazione</option>';
  html += '</select></div>';

  html += '<div><label style="display:block;font-size:11px;color:var(--text-muted);margin-bottom:4px;font-weight:500">Metodo</label>';
  html += '<select id="fg-mod-metodo" style="width:100%;font-size:12px;padding:6px 10px;border:0.5px solid var(--border);border-radius:4px">';
  html += '<option value="bonifico">Bonifico</option><option value="riba">RIBA</option><option value="contanti">Contanti</option><option value="assegno">Assegno</option><option value="pos">POS</option><option value="altro">Altro</option>';
  html += '</select></div>';
  html += '</div></div>';

  // Sezione investimenti (solo uscite)
  html += _fgInvBlocco();

  // Sezione 2: Modi — nascosta quando la spesa e' di un ramo investimenti
  var invOn = !!m.invCausale;
  html += '<div id="fg-modi-wrap"' + (invOn ? ' style="display:none"' : '') + '>';
  var labelSottoTitolo = m.tipo === 'entrata' ? 'A copertura di...' : 'A pagamento di...';
  html += '<div style="font-size:11px;text-transform:uppercase;letter-spacing:0.5px;color:var(--text-muted);margin-bottom:8px;font-weight:500">' + labelSottoTitolo + '</div>';

  // v20260821b — dalle scadenze le fatture le hai gia' scelte: mostrare
  // "cerca fattura" o "cumulativo" vorrebbe dire rifare la stessa scelta.
  if (m.daScadenza) {
    html += '<div id="fg-modo-content">' + _fgRenderModoScadenza() + '</div>';
    html += _fgRenderModaleCoda();
    // _fgRenderModale NON restituisce l'html: lo inserisce. Uscendo con un
    // return il modale veniva costruito e buttato via, e non compariva nulla.
    document.body.insertAdjacentHTML('beforeend', html);
    return;
  }

  function modoTab(letterId, label) {
    var attivo = m.modo === letterId;
    return '<div onclick="_fgCambiaModo(\'' + letterId + '\')" style="padding:6px 12px;font-size:12px;border-radius:4px;cursor:pointer;background:' +
      (attivo ? '#185FA5' : 'transparent') + ';color:' + (attivo ? 'white' : 'var(--text)') +
      ';border:0.5px solid ' + (attivo ? '#185FA5' : 'var(--border)') + ';font-weight:' + (attivo ? '500' : '400') + '">' + label + '</div>';
  }
  var labelA = m.tipo === 'entrata' ? 'A · Cerca fattura cliente' : 'A · Cerca fattura fornitore';
  var labelB = m.tipo === 'entrata' ? 'B · Generica / no fattura' : 'B · Spesa generica / extra-fattura';
  var labelC = 'C · Cumulativo (split)';
  var labelD = 'D · Cerca ordine da pagare';
  html += '<div style="display:flex;gap:4px;margin-bottom:14px;padding-bottom:12px;border-bottom:0.5px solid var(--border);flex-wrap:wrap">';
  html += modoTab('A', labelA) + modoTab('B', labelB) + modoTab('C', labelC);
  if (m.tipo === 'uscita') html += modoTab('D', labelD);
  html += '</div>';

  // Contenuto modo
  html += '<div id="fg-modo-content">';
  html += _fgRenderModoContent();
  html += '</div>';
  html += '</div>';   // chiude fg-modi-wrap

  // avviso al posto della sezione modi quando la spesa e' di un ramo investimenti
  html += '<div id="fg-inv-nota" style="' + (invOn ? '' : 'display:none;')
    + 'background:#FFF7E0;border-left:4px solid #BA7517;border-radius:0 6px 6px 0;padding:11px 13px;font-size:12px;color:#412402;line-height:1.5">'
    + 'Movimento del ramo fotovoltaico: si registra con la sola causale e l\'IVA. '
    + 'Niente fatture o anagrafiche dei carburanti — l\'impianto o il contratto si collegano poi dalla sezione Fotovoltaico.</div>';

  html += _fgRenderModaleCoda();
  document.body.insertAdjacentHTML('beforeend', html);
}


// Footer del modale: usato sia dal percorso normale sia da quello che arriva
// dalle scadenze, cosi i due non possono divergere.
function _fgRenderModaleCoda() {
  var html = '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:18px;padding-top:14px;border-top:0.5px solid var(--border)">';
  html += '<div id="fg-mod-status" style="font-size:11px;color:var(--text-muted)"></div>';
  html += '<div style="display:flex;gap:8px">';
  html += '<button onclick="_fgChiudiModale()" style="font-size:12px;padding:6px 14px;background:transparent;border:0.5px solid var(--border);border-radius:4px;cursor:pointer">Annulla</button>';
  html += '<button onclick="_fgConfermaMovimento()" style="font-size:12px;padding:6px 14px;background:#185FA5;color:white;border:none;border-radius:4px;cursor:pointer;font-weight:500">Conferma e registra</button>';
  html += '</div></div>';
  html += '</div></div>';
  return html;
}


// Vista di pagamento che arriva dalle scadenze: le fatture sono gia' scelte,
// si vedono e basta. Nessuna ricerca, nessun modo da scegliere.
function _fgRenderModoScadenza() {
  var m = _fgModale;
  var righe = m.scadenzeScelte || [];
  var tot = 0;
  righe.forEach(function (f) { tot += Number(_fgModale.imputazioni['fr:' + f.id] || 0); });
  var col = _fgColoreForn(m.contraenteSelezionato ? m.contraenteSelezionato.nome : '', 0);

  var h = '<div style="border:0.5px solid ' + _fgRgba(col, 0.4) + ';border-radius:7px;overflow:hidden;margin-bottom:10px">';
  h += '<div style="display:flex;justify-content:space-between;align-items:center;background:' + _fgRgba(col, 0.14) + ';padding:7px 12px">'
     + '<span style="font-size:12.5px;font-weight:700;color:' + col + '">'
       + esc(m.contraenteSelezionato ? m.contraenteSelezionato.nome : '—') + '</span>'
     + '<span style="font-size:12.5px;font-weight:700;color:' + col + ';font-family:var(--font-mono)">' + _fgFmtImporto(tot) + ' €</span></div>';
  righe.forEach(function (f) {
    h += '<div style="display:flex;align-items:center;gap:9px;padding:7px 12px;border-top:0.5px solid ' + _fgRgba(col, 0.22) + '">'
       + '<span style="flex:1;min-width:0;font-size:12.5px">' + esc(f.numero_fattura || 'senza numero')
         + '<span style="color:var(--text-muted);font-size:11px"> · del ' + _fgFmtData(f.data_fattura)
         + ' · scade ' + _fgFmtData(f.data_scadenza) + '</span></span>'
       + '<span style="font-size:12.5px;font-family:var(--font-mono)">' + _fgFmtImporto(f.saldo_residuo) + '</span></div>';
  });
  h += '</div>';

  // Data del pagamento: proposta a oggi, modificabile. Sotto, lo scarto
  // rispetto alla scadenza, che finisce anche nelle note del movimento.
  var oggi = _fgDateToIso(new Date());
  h += '<div style="display:grid;grid-template-columns:170px 1fr;gap:11px;align-items:start;margin-bottom:10px">';
  h += '<div><label style="display:block;font-size:11px;color:var(--text-muted);margin-bottom:4px;font-weight:500">Data del pagamento *</label>'
     + '<input id="fg-mod-data" type="date" value="' + esc(m.data || oggi) + '" oninput="_fgScadNota()" '
     + 'style="width:100%;font-size:12px;padding:6px 10px;border:0.5px solid var(--border);border-radius:4px"></div>';
  h += '<div id="fg-scad-nota" style="font-size:11px;line-height:1.6;padding-top:20px"></div>';
  h += '</div>';

  h += '<div style="font-size:11px;color:var(--text-muted);line-height:1.6">'
     + righe.length + (righe.length === 1 ? ' fattura' : ' fatture') + ' scelte dalle scadenze. '
     + 'Restano da indicare <strong>conto</strong> e <strong>metodo</strong> qui sopra.</div>';
  return h;
}


function _fgCambiaModo(letterId) {
  _fgModale.modo = letterId;
  _fgModale.contraenteSelezionato = null;
  _fgModale.fvContratto = null;
  _fgModale.fvSit = null;
  _fgModale.fattureTrovate = [];
  _fgModale.ordiniTrovati = [];
  _fgModale.fattureRicevuteTrovate = [];
  _fgModale.imputazioni = {};
  _fgModale.anticipiPerFattura = {};
  document.getElementById('fg-modo-content').innerHTML = _fgRenderModoContent();
}


function _fgRenderModoContent() {
  var m = _fgModale;
  if (m.modo === 'A') return _fgRenderModoA();
  if (m.modo === 'B') return _fgRenderModoB();
  if (m.modo === 'C') return _fgRenderModoC();
  if (m.modo === 'D') return _fgRenderModoD();
  return '';
}


// ────────────────────────────────────────────────────────────────────────
// MODO A: cerca fattura/ordine specifico
// ────────────────────────────────────────────────────────────────────────
function _fgRenderModoA() {
  var m = _fgModale;
  var labelCerca = m.tipo === 'entrata' ? 'cliente' : 'fornitore';
  var html = '';

  html += '<div style="margin-bottom:10px"><label style="display:block;font-size:11px;color:var(--text-muted);margin-bottom:4px;font-weight:500">Cerca ' + labelCerca + '</label>';
  html += '<input type="text" id="fg-cerca-contraente" oninput="_fgCercaContraente()" placeholder="Nome, P.IVA o codice fiscale..." style="width:100%;font-size:12px;padding:6px 10px;border:0.5px solid var(--border);border-radius:4px"/></div>';

  html += '<div id="fg-risultati-cerca" style="max-height:300px;overflow-y:auto"></div>';
  html += '<div id="fg-fatture-trovate" style="margin-top:10px"></div>';

  return html;
}


// ────────────────────────────────────────────────────────────────────────
// MODO D: cerca ordine fornitore SENZA fattura ricevuta (pagamento anticipato)
// ────────────────────────────────────────────────────────────────────────
function _fgRenderModoD() {
  var html = '';
  html += '<div style="font-size:11px;color:#854F0B;background:#FAEEDA;border-left:3px solid #BA7517;border-radius:4px;padding:8px 10px;margin-bottom:10px">Per pagare un ordine fornitore <strong>prima</strong> che arrivi la sua fattura ricevuta. L\'ordine sarà marcato come pagato anticipato.</div>';
  html += '<div style="margin-bottom:10px"><label style="display:block;font-size:11px;color:var(--text-muted);margin-bottom:4px;font-weight:500">Cerca fornitore</label>';
  html += '<input type="text" id="fg-cerca-contraente" oninput="_fgCercaContraente()" placeholder="Nome fornitore..." style="width:100%;font-size:12px;padding:6px 10px;border:0.5px solid var(--border);border-radius:4px"/></div>';
  html += '<div id="fg-risultati-cerca" style="max-height:300px;overflow-y:auto"></div>';
  html += '<div id="fg-fatture-trovate" style="margin-top:10px"></div>';
  return html;
}


async function _fgCercaContraente() {
  var q = (document.getElementById('fg-cerca-contraente').value || '').trim();
  var elRes = document.getElementById('fg-risultati-cerca');
  if (!elRes) return;
  if (q.length < 2) {
    elRes.innerHTML = '<div style="font-size:11px;color:var(--text-muted);padding:6px;font-style:italic">Inserisci almeno 2 caratteri...</div>';
    return;
  }

  var m = _fgModale;
  var html = '';

  if (m.tipo === 'entrata') {
    // Cerco tra clienti
    // v20261230a — insieme ai clienti dei carburanti si cercano i contratti del
    // fotovoltaico: le loro fatture stanno nel contratto, non in fatture_emesse.
    var resCF = await Promise.all([
      sb.from('clienti').select('id,nome').ilike('nome', '%' + q + '%').limit(8),
      sb.from('fv_contratti').select('id,numero,anno,cliente_nome,imponibile,aliquota_iva,stato,fatture').ilike('cliente_nome', '%' + q + '%').limit(8)
    ]);
    var clienti = resCF[0].data || [];
    var contrFv = (resCF[1].data || []).filter(function (x) { return x.stato !== 'annullato'; });
    _fgModale.fvContrattiTrovati = contrFv;
    if (clienti.length === 0 && contrFv.length === 0) {
      html = '<div style="font-size:11px;color:var(--text-muted);padding:6px;font-style:italic">Nessun cliente trovato</div>';
    } else {
      html = '<div style="font-size:11px;color:var(--text-muted);margin-bottom:6px">Risultati (click per selezionare):</div>';
      clienti.forEach(function(c) {
        html += '<div onclick="_fgSelezionaContraente(\'' + esc(c.id) + '\',\'' + esc(c.nome).replace(/'/g, "\\'") + '\',\'cliente\')" style="padding:6px 10px;border:0.5px solid var(--border);border-radius:4px;margin-bottom:3px;cursor:pointer;font-size:12px" onmouseover="this.style.background=\'#E6F1FB\'" onmouseout="this.style.background=\'transparent\'">' + esc(c.nome) + '</div>';
      });
      contrFv.forEach(function (c) {
        html += '<div onclick="_fgSelezionaContrattoFv(\'' + esc(c.id) + '\')" style="padding:6px 10px;border:0.5px solid #BA7517;border-left:3px solid #BA7517;border-radius:4px;margin-bottom:3px;cursor:pointer;font-size:12px;background:#FFF7E0" onmouseover="this.style.background=\'#FAEEDA\'" onmouseout="this.style.background=\'#FFF7E0\'">☀️ ' + esc(c.cliente_nome || '') + ' <span style="font-size:10.5px;color:#854F0B;font-weight:600">· Fotovoltaico · ' + esc(_fgFvEtContratto(c)) + '</span></div>';
      });
    }
  } else {
    // Uscite: cerco tra fornitori sia in fatture ricevute sia in ordini (deduplicato)
    var [resF, resFR] = await Promise.all([
      sb.from('ordini').select('fornitore').eq('tipo_ordine', 'entrata_deposito').ilike('fornitore', '%' + q + '%').limit(50),
      sb.from('fatture_ricevute').select('fornitore_nome').ilike('fornitore_nome', '%' + q + '%').limit(50)
    ]);
    var fornSet = {};
    (resF.data || []).forEach(function(o) { if (o.fornitore) fornSet[o.fornitore] = true; });
    (resFR.data || []).forEach(function(fr) { if (fr.fornitore_nome) fornSet[fr.fornitore_nome] = true; });
    var fornitori = Object.keys(fornSet).slice(0, 8);
    if (fornitori.length === 0) {
      html = '<div style="font-size:11px;color:var(--text-muted);padding:6px;font-style:italic">Nessun fornitore trovato</div>';
    } else {
      html = '<div style="font-size:11px;color:var(--text-muted);margin-bottom:6px">Risultati (click per selezionare):</div>';
      fornitori.forEach(function(nome) {
        html += '<div onclick="_fgSelezionaContraente(null,\'' + esc(nome).replace(/'/g, "\\'") + '\',\'fornitore\')" style="padding:6px 10px;border:0.5px solid var(--border);border-radius:4px;margin-bottom:3px;cursor:pointer;font-size:12px" onmouseover="this.style.background=\'#E6F1FB\'" onmouseout="this.style.background=\'transparent\'">' + esc(nome) + '</div>';
      });
    }
  }
  elRes.innerHTML = html;
}


async function _fgSelezionaContraente(id, nome, tipo) {
  _fgModale.contraenteSelezionato = { id: id, nome: nome, tipo: tipo };
  document.getElementById('fg-risultati-cerca').innerHTML = '<div style="background:var(--bg);padding:8px 12px;border-radius:4px;font-size:12px;display:flex;justify-content:space-between;align-items:center"><span><strong>Selezionato:</strong> ' + esc(nome) + '</span><button onclick="_fgRisetContraente()" style="background:transparent;border:0.5px solid var(--border);border-radius:4px;font-size:10px;padding:2px 8px;cursor:pointer">Cambia</button></div>';

  // Carico fatture/ordini aperti del contraente
  var elFatt = document.getElementById('fg-fatture-trovate');
  elFatt.innerHTML = '<div style="font-size:11px;color:var(--text-muted);padding:6px">Caricamento fatture aperte...</div>';

  if (tipo === 'cliente') {
    var resV = await sb.from('estratto_conto_cliente').select('*').eq('cliente_id', id).gt('saldo_residuo', 0.01).order('data', { ascending: false }).limit(20);
    _fgModale.fattureTrovate = resV.data || [];
    // v20260819a — quali di queste fatture sono in un modulo di anticipo
    // ancora aperto, e presso quale banca
    _fgModale.anticipiPerFattura = await _fgCaricaAnticipi(_fgModale.fattureTrovate);
    elFatt.innerHTML = _fgRenderListaFatture();
    // v20260819b — il contatore "da assegnare" va riempito subito: prima
    // restava vuoto finche' non si toccava una riga, e con l'importo gia'
    // scritto sembrava che non funzionasse.
    _fgAggiornaStatusModale();
  } else if (_fgModale.modo === 'D') {
    // Modo D: ordini SENZA fattura ricevuta (per pagamento anticipato)
    // TUTTI gli ordini al fornitore (deposito e non), non solo le entrate deposito
    var resOd = await sb.from('ordini').select('id,data,fornitore,prodotto,litri,costo_litro,trasporto_litro,iva,giorni_pagamento,pagato_fornitore').ilike('fornitore', nome).neq('stato', 'annullato').eq('pagato_fornitore', false).is('fattura_ricevuta_id', null).order('data', { ascending: true }).limit(200);
    _fgModale.ordiniTrovati = resOd.data || [];
    elFatt.innerHTML = _fgRenderListaOrdini();
  } else {
    // Modo A (uscita): fatture ricevute non saldate del fornitore
    var resFR = await sb.from('v_fatture_ricevute_saldi').select('*').eq('fornitore_nome', nome).gt('saldo_residuo', 0.01)
      .order('data_scadenza', { ascending: true, nullsFirst: false }).order('data_fattura', { ascending: true }).limit(40);
    _fgModale.fattureRicevuteTrovate = resFR.data || [];
    elFatt.innerHTML = _fgRenderListaFattureRicevute();
  }
}


function _fgRisetContraente() {
  _fgModale.contraenteSelezionato = null;
  _fgModale.importoAuto = false;
  _fgModale.fvContratto = null;
  _fgModale.fvSit = null;
  _fgModale.fattureTrovate = [];
  _fgModale.ordiniTrovati = [];
  _fgModale.imputazioni = {};
  _fgModale.anticipiPerFattura = {};
  document.getElementById('fg-risultati-cerca').innerHTML = '';
  document.getElementById('fg-fatture-trovate').innerHTML = '';
  document.getElementById('fg-cerca-contraente').value = '';
  document.getElementById('fg-cerca-contraente').focus();
}


// ════════════════════════════════════════════════════════════════════════
// v20260819a · ANTICIPI SULLE FATTURE DEL CLIENTE
// ════════════════════════════════════════════════════════════════════════
// Una fattura anticipata e' gia' stata scontata in banca: quando il cliente
// paga, i soldi entrano sul conto ma la banca si riprende la sua parte.
// Qui si guarda soltanto QUALI fatture sono anticipate e presso chi. Lo
// storno vero lo fa antEstinguiAnticipo() in pf-anticipi.js, che e' il
// punto unico dal 27/07 e non si riscrive.
// Gli id si mandano a blocchi: centinaia di UUID dentro l'URL fanno
// rispondere 400 al server e tornerebbe un elenco vuoto senza dirlo.
function _fgAblocchi(arr, n) {
  var out = [];
  for (var i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}

async function _fgCaricaAnticipi(fatture) {
  var mappa = {};
  var ids = (fatture || []).map(function (f) { return f.fattura_id; }).filter(Boolean);
  if (!ids.length) return mappa;

  try {
    var righe = [];
    var blocchi = _fgAblocchi(ids, 50);
    for (var i = 0; i < blocchi.length; i++) {
      var r = await sb.from('anticipi_sbf_fatture')
        .select('id,fattura_id,numero_fattura,cliente_nome,totale_fattura,importo_anticipato_calcolato,importo_estinto,stato,presentazione_id')
        .in('fattura_id', blocchi[i])
        .in('stato', ['anticipata', 'anticipata_parziale']);
      if (r.error) throw r.error;
      righe = righe.concat(r.data || []);
    }
    if (!righe.length) return mappa;

    // catena per il nome della banca: presentazione → affidamento → istituto
    var presIds = [], visti = {};
    righe.forEach(function (x) { if (x.presentazione_id && !visti[x.presentazione_id]) { visti[x.presentazione_id] = 1; presIds.push(x.presentazione_id); } });
    var affPerPres = {}, istPerAff = {};
    if (presIds.length) {
      var rp = await sb.from('anticipi_sbf_presentazioni').select('id,affidamento_id').in('id', presIds);
      (rp.data || []).forEach(function (p) { affPerPres[p.id] = p.affidamento_id; });
      var affIds = [], vistiA = {};
      Object.keys(affPerPres).forEach(function (k) {
        var a = affPerPres[k];
        if (a && !vistiA[a]) { vistiA[a] = 1; affIds.push(a); }
      });
      if (affIds.length) {
        var ra = await sb.from('banche_affidamenti').select('id,istituto_id').in('id', affIds);
        (ra.data || []).forEach(function (a) { istPerAff[a.id] = a.istituto_id; });
      }
    }
    var nomeBanca = {};
    (_fgListaBanche || []).forEach(function (b) { nomeBanca[b.id] = b.nome; });

    righe.forEach(function (x) {
      var istId = istPerAff[affPerPres[x.presentazione_id]];
      x._banca = nomeBanca[istId] || null;
      x._residuoAnticipo = Math.max(0, Number(x.importo_anticipato_calcolato || 0) - Number(x.importo_estinto || 0));
      mappa[x.fattura_id] = x;
    });
  } catch (e) {
    // fallire aperto: senza questa informazione l'incasso si registra lo
    // stesso, semplicemente non verra' proposto lo storno
    console.warn('[fg] anticipi non letti:', (e && e.message) || e);
  }
  return mappa;
}


// Quanto resta da assegnare fra le fatture: importo del movimento meno la
// somma di quanto gia' imputato.
function _fgDaAssegnare() {
  var el = document.getElementById('fg-mod-importo');
  var imp = el ? (parseFloat(el.value) || 0) : 0;
  var tot = 0;
  Object.keys(_fgModale.imputazioni).forEach(function (k) { tot += _fgModale.imputazioni[k]; });
  return Math.round((imp - tot) * 100) / 100;
}


function _fgRenderListaFatture() {
  var f = _fgModale.fattureTrovate;
  if (!f.length) {
    return '<div style="font-size:11px;color:var(--text-muted);padding:8px;font-style:italic;background:var(--bg);border-radius:4px">Nessuna fattura aperta per questo cliente</div>';
  }
  var ant = _fgModale.anticipiPerFattura || {};
  var nAnt = f.filter(function (fa) { return ant[fa.fattura_id]; }).length;

  var html = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:10px;flex-wrap:wrap">';
  html += '<div style="font-size:11px;color:var(--text-muted)">Fatture aperte (' + f.length + ')'
        + (nAnt ? ' · <span style="color:#26215C;font-weight:600">&#127974; ' + nAnt
                + (nAnt === 1 ? ' anticipata in banca' : ' anticipate in banca') + '</span>' : '') + '</div>';
  html += '<div id="fg-da-assegnare" style="font-size:11px"></div>';
  html += '</div>';

  html += '<table style="width:100%;font-size:11px;border-collapse:collapse">';
  html += '<thead><tr style="background:var(--bg)">'
        + '<th style="width:26px;padding:5px 6px"></th>'
        + '<th style="text-align:left;padding:5px 6px">N°</th>'
        + '<th style="text-align:left;padding:5px 6px">Data</th>'
        + '<th style="text-align:right;padding:5px 6px">Totale</th>'
        + '<th style="text-align:right;padding:5px 6px">Saldo</th>'
        + '<th style="text-align:right;padding:5px 6px">Imputa €</th></tr></thead><tbody>';

  f.forEach(function (fa) {
    var imp = _fgModale.imputazioni['fatt:' + fa.fattura_id] || '';
    var residuo = Number(fa.saldo_residuo || 0);
    var a = ant[fa.fattura_id];
    var pieno = imp !== '' && Math.abs(Number(imp) - residuo) < 0.01;
    var parziale = imp !== '' && Number(imp) > 0 && Number(imp) < residuo - 0.005;

    html += '<tr style="border-bottom:0.5px solid var(--border)">';
    html += '<td style="padding:5px 6px;text-align:center"><input type="checkbox" ' + (imp !== '' && Number(imp) > 0 ? 'checked' : '')
          + ' onchange="_fgFlagFattura(\'' + fa.fattura_id + '\',this.checked)" title="Assegna l\'intera fattura, o quel che resta da assegnare" style="cursor:pointer"/></td>';
    html += '<td style="padding:5px 6px;font-family:var(--font-mono);font-weight:500">';
    if (a) {
      // v20260819b — il simbolo sta ACCANTO al numero: si deve capire a
      // colpo d'occhio che si sta toccando una fattura gia' scontata in
      // banca, senza doversi leggere una riga di testo sotto.
      html += '<span title="Anticipata' + (a._banca ? ' su ' + esc(a._banca) : '') + ' · '
            + _fgFmtImporto(a.importo_anticipato_calcolato) + ' € in banca" '
            + 'style="cursor:help;margin-right:4px">&#127974;</span>';
    }
    html += esc(String(fa.numero || '')) + '/' + esc(String(fa.anno || ''));
    if (a && a._banca) {
      html += '<div style="font-size:9px;color:#26215C;font-weight:600;margin-top:1px">' + esc(a._banca) + '</div>';
    }
    html += '</td>';
    html += '<td style="padding:5px 6px">' + _fgFmtData(fa.data) + '</td>';
    html += '<td style="padding:5px 6px;text-align:right;font-family:var(--font-mono)">' + _fgFmtImporto(fa.importo_totale) + '</td>';
    html += '<td style="padding:5px 6px;text-align:right;font-family:var(--font-mono);color:#BA7517;font-weight:500">' + _fgFmtImporto(residuo) + '</td>';
    html += '<td style="padding:5px 6px;text-align:right">'
          + '<input type="number" step="0.01" min="0" max="' + residuo + '" value="' + imp + '" placeholder="0,00" '
          + 'oninput="_fgImputaFattura(\'' + fa.fattura_id + '\',this.value)" '
          + 'style="width:90px;font-family:var(--font-mono);font-size:11px;padding:3px 6px;border:0.5px solid var(--border);border-radius:3px;text-align:right"/>'
          + '<div id="fg-nota-' + esc(fa.fattura_id) + '" style="font-size:9px;margin-top:2px;color:'
          + (parziale ? '#BA7517' : '#27500A') + '">'
          + (parziale ? 'acconto · restano ' + _fgFmtImporto(residuo - Number(imp)) : (pieno ? 'saldo' : ''))
          + '</div></td>';
    html += '</tr>';
  });
  html += '</tbody></table>';
  return html;
}


// v20260819a — La spunta assegna l'intera fattura. Se quel che resta da
// assegnare non basta, ci mette dentro il residuo e la riga diventa un
// acconto: cosi un incasso da 10.000 copre una fattura da 5.000 per intero
// e la successiva da 8.000 solo per 5.000, dicendo che restano 3.000.
function _fgFlagFattura(id, checked) {
  var chiave = 'fatt:' + id;
  if (!checked) {
    delete _fgModale.imputazioni[chiave];
    _fgRidisegnaFatture();
    return;
  }
  var fa = (_fgModale.fattureTrovate || []).filter(function (x) { return x.fattura_id === id; })[0];
  if (!fa) return;
  var residuo = Number(fa.saldo_residuo || 0);
  var resta = _fgDaAssegnare();
  if (resta <= 0.005) {
    if (typeof toast === 'function') toast('Importo gia assegnato tutto: libera qualche riga o alza l\'importo');
    _fgRidisegnaFatture();
    return;
  }
  _fgModale.imputazioni[chiave] = Math.round(Math.min(residuo, resta) * 100) / 100;
  _fgRidisegnaFatture();
}


function _fgRidisegnaFatture() {
  var el = document.getElementById('fg-fatture-trovate');
  if (el) el.innerHTML = _fgRenderListaFatture();
  _fgAggiornaStatusModale();
}


function _fgImputaFattura(id, val) {
  var v = parseFloat(val) || 0;
  if (v <= 0) delete _fgModale.imputazioni['fatt:' + id];
  else _fgModale.imputazioni['fatt:' + id] = v;
  // v20260819a — si aggiorna solo la nota di questa riga, non tutta la
  // tabella: ridisegnarla mentre si digita farebbe perdere il fuoco.
  var fa = (_fgModale.fattureTrovate || []).filter(function (x) { return x.fattura_id === id; })[0];
  var nota = document.getElementById('fg-nota-' + id);
  if (fa && nota) {
    var residuo = Number(fa.saldo_residuo || 0);
    if (v > 0 && v < residuo - 0.005) {
      nota.style.color = '#BA7517';
      nota.textContent = 'acconto · restano ' + _fgFmtImporto(residuo - v);
    } else if (v > 0 && Math.abs(v - residuo) < 0.01) {
      nota.style.color = '#27500A';
      nota.textContent = 'saldo';
    } else if (v > residuo + 0.005) {
      nota.style.color = '#A32D2D';
      nota.textContent = 'oltre il saldo della fattura';
    } else {
      nota.textContent = '';
    }
  }
  _fgAggiornaStatusModale();
}


function _fgRenderListaOrdini() {
  var o = _fgModale.ordiniTrovati;
  if (!o.length) {
    return '<div style="font-size:11px;color:var(--text-muted);padding:8px;font-style:italic;background:var(--bg);border-radius:4px">Nessun ordine aperto per questo fornitore</div>';
  }
  var html = '<div style="font-size:11px;color:var(--text-muted);margin-bottom:6px">Ordini non pagati (' + o.length + '):</div>';
  html += '<table style="width:100%;font-size:11px;border-collapse:collapse">';
  html += '<thead><tr style="background:var(--bg)"><th style="text-align:left;padding:5px 6px">Data</th><th style="text-align:left;padding:5px 6px">Prodotto</th><th style="text-align:right;padding:5px 6px">Litri</th><th style="text-align:right;padding:5px 6px">Importo</th><th style="text-align:right;padding:5px 6px">Imputa €</th></tr></thead><tbody>';
  o.forEach(function(or) {
    var costo = (Number(or.costo_litro || 0) + Number(or.trasporto_litro || 0)) * Number(or.litri || 0) * (1 + (Number(or.iva || 22)) / 100);
    var imp = _fgModale.imputazioni['ord:' + or.id] || '';
    html += '<tr style="border-bottom:0.5px solid var(--border)">';
    html += '<td style="padding:5px 6px">' + _fgFmtData(or.data) + '</td>';
    html += '<td style="padding:5px 6px">' + esc(or.prodotto || '—') + '</td>';
    html += '<td style="padding:5px 6px;text-align:right;font-family:var(--font-mono)">' + Number(or.litri || 0).toLocaleString('it-IT') + '</td>';
    html += '<td style="padding:5px 6px;text-align:right;font-family:var(--font-mono);color:#BA7517;font-weight:500">' + _fgFmtImporto(costo) + '</td>';
    html += '<td style="padding:5px 6px;text-align:right"><input type="number" step="0.01" min="0" value="' + imp + '" placeholder="0,00" oninput="_fgImputaOrdine(\'' + or.id + '\',this.value)" style="width:90px;font-family:var(--font-mono);font-size:11px;padding:3px 6px;border:0.5px solid var(--border);border-radius:3px;text-align:right"/></td>';
    html += '</tr>';
  });
  html += '</tbody></table>';
  return html;
}


function _fgImputaOrdine(id, val) {
  var v = parseFloat(val) || 0;
  if (v <= 0) delete _fgModale.imputazioni['ord:' + id];
  else _fgModale.imputazioni['ord:' + id] = v;
  _fgAggiornaStatusModale();
}


// ────────────────────────────────────────────────────────────────────────
// FATTURE RICEVUTE (Modo A uscite) — render + imputa
// ────────────────────────────────────────────────────────────────────────
function _fgRenderListaFattureRicevute() {
  var f = _fgModale.fattureRicevuteTrovate || [];
  if (!f.length) {
    return '<div style="font-size:11px;color:var(--text-muted);padding:8px;font-style:italic;background:var(--bg);border-radius:4px">Nessuna fattura ricevuta aperta per questo fornitore. Per pagare un ordine non ancora fatturato usa il Modo D.</div>';
  }
  var html = '<div style="font-size:11px;color:var(--text-muted);margin-bottom:6px">Fatture ricevute aperte (' + f.length + ') — dalla scadenza piu\' vicina:</div>';
  html += '<table style="width:100%;font-size:11px;border-collapse:collapse">';
  html += '<thead><tr style="background:var(--bg)"><th style="width:26px;padding:5px 6px"></th><th style="text-align:left;padding:5px 6px">N°</th><th style="text-align:left;padding:5px 6px">Data</th><th style="text-align:left;padding:5px 6px">Scadenza</th><th style="text-align:right;padding:5px 6px">Totale</th><th style="text-align:right;padding:5px 6px">Saldo</th><th style="text-align:right;padding:5px 6px">Imputa €</th></tr></thead><tbody>';
  var oggi = (typeof oggiISO !== 'undefined') ? oggiISO : new Date().toISOString().slice(0, 10);
  f.forEach(function(fa) {
    var imp = _fgModale.imputazioni['fr:' + fa.id] || '';
    var scad = fa.data_scadenza || '';
    var scaduta = scad && scad < oggi;
    html += '<tr style="border-bottom:0.5px solid var(--border)">';
    html += '<td style="padding:5px 6px;text-align:center"><input type="checkbox" ' + (imp !== '' && Number(imp) > 0 ? 'checked' : '')
          + ' onchange="_fgFlagFatturaRicevuta(\'' + fa.id + '\',this.checked)" title="Paga l\'intera fattura (o quel che resta da assegnare)" style="cursor:pointer"/></td>';
    html += '<td style="padding:5px 6px;font-family:var(--font-mono);font-weight:500">' + esc(String(fa.numero_fattura || '—')) + '</td>';
    html += '<td style="padding:5px 6px">' + _fgFmtData(fa.data_fattura) + '</td>';
    html += '<td style="padding:5px 6px;font-weight:' + (scaduta ? '600' : '400') + ';color:' + (scaduta ? '#A32D2D' : (scad === oggi ? '#BA7517' : 'inherit')) + '">' + (scad ? _fgFmtData(scad) + (scaduta ? ' ⚠' : '') : '—') + '</td>';
    html += '<td style="padding:5px 6px;text-align:right;font-family:var(--font-mono)">' + _fgFmtImporto(fa.importo_dichiarato) + '</td>';
    html += '<td style="padding:5px 6px;text-align:right;font-family:var(--font-mono);color:#BA7517;font-weight:500">' + _fgFmtImporto(fa.saldo_residuo) + '</td>';
    html += '<td style="padding:5px 6px;text-align:right"><input type="number" step="0.01" min="0" max="' + fa.saldo_residuo + '" value="' + imp + '" placeholder="0,00" oninput="_fgImputaFatturaRicevuta(\'' + fa.id + '\',this.value)" style="width:90px;font-family:var(--font-mono);font-size:11px;padding:3px 6px;border:0.5px solid var(--border);border-radius:3px;text-align:right"/></td>';
    html += '</tr>';
  });
  html += '</tbody></table>';
  return html;
}

function _fgImputaFatturaRicevuta(id, val) {
  var v = parseFloat(val) || 0;
  if (v <= 0) delete _fgModale.imputazioni['fr:' + id];
  else _fgModale.imputazioni['fr:' + id] = v;
  // digitando a mano l'Importo in alto non si tocca (resta come lo hai scritto)
  _fgModale.importoAuto = false;
  _fgAggiornaStatusModale();
}

// v20260916c — spunta su una fattura fornitore
function _fgFlagFatturaRicevuta(id, checked) {
  var chiave = 'fr:' + id;
  var elImp = document.getElementById('fg-mod-importo');
  var importoTop = elImp ? (parseFloat(elImp.value) || 0) : 0;
  var fa = (_fgModale.fattureRicevuteTrovate || []).filter(function (x) { return x.id === id; })[0];
  if (!checked) {
    delete _fgModale.imputazioni[chiave];
    if (_fgModale.importoAuto && elImp) elImp.value = _fgSommaImputazioni().toFixed(2);
    _fgRidisegnaFattureRicevute();
    return;
  }
  if (!fa) return;
  var saldo = Math.round(Number(fa.saldo_residuo || 0) * 100) / 100;
  if (importoTop <= 0 || _fgModale.importoAuto) {
    // Importo vuoto (o costruito dalle spunte): la spunta prende tutta la fattura e alza l'Importo
    _fgModale.imputazioni[chiave] = saldo;
    _fgModale.importoAuto = true;
    if (elImp) elImp.value = _fgSommaImputazioni().toFixed(2);
  } else {
    // Importo scritto a mano: la spunta imputa quel che resta da assegnare
    var resta = _fgDaAssegnare();
    if (resta <= 0.005) {
      if (typeof toast === 'function') toast('Importo gia\' assegnato tutto: libera qualche riga o alza l\'importo');
      _fgRidisegnaFattureRicevute();
      return;
    }
    _fgModale.imputazioni[chiave] = Math.round(Math.min(saldo, resta) * 100) / 100;
  }
  _fgRidisegnaFattureRicevute();
}
function _fgSommaImputazioni() {
  var tot = 0;
  Object.keys(_fgModale.imputazioni).forEach(function (k) { tot += Number(_fgModale.imputazioni[k]) || 0; });
  return Math.round(tot * 100) / 100;
}
function _fgRidisegnaFattureRicevute() {
  var el = document.getElementById('fg-fatture-trovate');
  if (el) el.innerHTML = _fgRenderListaFattureRicevute();
  _fgAggiornaStatusModale();
}


// ════════════════════════════════════════════════════════════════════════
// v20261230a · INCASSO DI UNA FATTURA FOTOVOLTAICO DAL FOGLIO GIORNALE
// ════════════════════════════════════════════════════════════════════════
// Le fatture ai clienti del fotovoltaico stanno nel contratto
// (fv_contratti.fatture), non fra le fatture dei carburanti: "Cerca fattura
// cliente" non le trovava e l'incasso non si poteva richiamare.
// Ora la ricerca cliente trova anche i contratti fotovoltaico (☀️). Scelto il
// contratto si vedono le sue fatture con incassato e residuo; alla conferma
// nasce UN MOVIMENTO PER OGNI FATTURA spuntata, gia' collegato al contratto
// (fv_contratto_id) e alla fattura (investimento_fattura), con la causale di
// incasso del ramo vendite. Nella scheda del contratto incassi e saldo si
// aggiornano da soli: stessi campi che prima si compilavano a mano da li'.
var _FG_FV_ACC = '__acconto';

function _fgFvR2(v) { return Math.round(Number(v || 0) * 100) / 100; }

// Fatture scritte nel contratto, con il totale IVA compresa (stessa lettura
// di _fvFattDi in pf-fotovoltaico.js).
function _fgFvFattureDi(c) {
  var f = c && c.fatture;
  if (typeof f === 'string') { try { f = JSON.parse(f); } catch (e) { f = null; } }
  f = Array.isArray(f) ? f : [];
  return f.map(function (y) {
    var imp = Number(y.imponibile || 0), al = y.aliq != null ? Number(y.aliq) : 0;
    return { id: y.id, num: y.num || '', data: y.data || '', imponibile: imp, aliq: al,
             totale: _fgFvR2(imp * (1 + al / 100)) };
  }).sort(function (a, b) { return String(a.data || '9999').localeCompare(String(b.data || '9999')); });
}

// Situazione del contratto: per ogni fattura incassato e residuo, piu' gli
// incassi non legati a una fattura. Funzione pura.
function _fgFvSituazione(c, movs) {
  var fatt = _fgFvFattureDi(c), ids = {}, perF = {}, senza = 0, tot = 0;
  fatt.forEach(function (f) { ids[f.id] = true; });
  (movs || []).forEach(function (m) {
    var v = Number(m.importo || 0);
    tot += v;
    if (m.investimento_fattura && ids[m.investimento_fattura]) perF[m.investimento_fattura] = (perF[m.investimento_fattura] || 0) + v;
    else senza += v;
  });
  fatt.forEach(function (f) {
    f.incassato = _fgFvR2(perF[f.id] || 0);
    f.residuo = _fgFvR2(f.totale - f.incassato);
  });
  var totContratto = _fgFvR2(Number(c.imponibile || 0) * (1 + Number(c.aliquota_iva || 0) / 100));
  return { fatture: fatt, totContratto: totContratto, incassato: _fgFvR2(tot),
           senzaFattura: _fgFvR2(senza), residuoContratto: _fgFvR2(totContratto - tot) };
}

function _fgFvEtContratto(c) {
  return 'contratto n. ' + (c.numero != null ? c.numero : '?') + '/' + (c.anno || '');
}

// Righe da scrivere in foglio_giornale_movimenti: una per fattura spuntata
// (o per l'acconto senza fattura). Funzione pura.
function _fgFvRigheMovimento(c, sit, imputazioni, base) {
  var righe = [];
  Object.keys(imputazioni || {}).forEach(function (k) {
    if (k.indexOf('fv:') !== 0) return;
    var v = _fgFvR2(imputazioni[k]);
    if (!(v > 0)) return;
    var fid = k.substring(3);
    var f = fid === _FG_FV_ACC ? null : (sit.fatture || []).filter(function (x) { return x.id === fid; })[0];
    if (fid !== _FG_FV_ACC && !f) return;
    var aliq = f ? Number(f.aliq || 0) : Number(c.aliquota_iva || 0);
    var descr = (c.cliente_nome || 'Cliente fotovoltaico') + ' — '
      + (f ? 'fatt. n. ' + (f.num || '?') + (f.data ? ' del ' + _fgFmtData(f.data) : '')
           : 'acconto ' + _fgFvEtContratto(c));
    righe.push({
      data: base.data, tipo: 'entrata', importo: v, descrizione: descr,
      banca_id: base.banca_id || null, cassa_tipo: base.cassa_tipo || null,
      metodo: base.metodo, origine: 'manuale', note: null,
      causale_investimento_id: base.causaleId,
      investimento_impianto_id: null, investimento_voce_id: null,
      aliquota_iva: aliq, imponibile: _fgFvR2(v / (1 + aliq / 100)),
      nota_imputazione: descr,
      fv_contratto_id: c.id,
      investimento_fattura: f ? f.id : null
    });
  });
  return righe;
}

// Causale di incasso del ramo vendite (oggi "Incassi vendita impianti fotovoltaici").
function _fgFvCausaleIncasso() {
  return (_fgInvCausali || []).filter(function (x) {
    return x.tipo === 'incasso' && (x.ambito || 'investimenti') === 'vendite';
  })[0] || null;
}

async function _fgSelezionaContrattoFv(id) {
  var c = (_fgModale.fvContrattiTrovati || []).filter(function (x) { return x.id === id; })[0];
  if (!c) return;
  _fgModale.contraenteSelezionato = { id: c.id, nome: c.cliente_nome, tipo: 'fv' };
  _fgModale.fvContratto = c;
  _fgModale.imputazioni = {};
  _fgModale.importoAuto = false;
  document.getElementById('fg-risultati-cerca').innerHTML = '<div style="background:#FFF7E0;border-left:3px solid #BA7517;padding:8px 12px;border-radius:0 4px 4px 0;font-size:12px;display:flex;justify-content:space-between;align-items:center;gap:8px"><span>☀️ <strong>Fotovoltaico:</strong> ' + esc(c.cliente_nome || '') + ' · ' + esc(_fgFvEtContratto(c)) + '</span><button onclick="_fgRisetContraente()" style="background:transparent;border:0.5px solid var(--border);border-radius:4px;font-size:10px;padding:2px 8px;cursor:pointer">Cambia</button></div>';
  var elFatt = document.getElementById('fg-fatture-trovate');
  elFatt.innerHTML = '<div style="font-size:11px;color:var(--text-muted);padding:6px">Caricamento fatture del contratto...</div>';
  var r = await sb.from('foglio_giornale_movimenti').select('id,importo,investimento_fattura')
    .eq('fv_contratto_id', c.id).eq('tipo', 'entrata');
  if (r.error) {
    elFatt.innerHTML = '<div style="font-size:12px;color:#A32D2D;padding:8px">Errore nella lettura degli incassi: ' + esc(r.error.message) + '</div>';
    return;
  }
  _fgModale.fvSit = _fgFvSituazione(c, r.data || []);
  elFatt.innerHTML = _fgRenderListaFattureFv();
  _fgAggiornaStatusModale();
}

function _fgRenderListaFattureFv() {
  var c = _fgModale.fvContratto, s = _fgModale.fvSit;
  if (!c || !s) return '';
  var td = 'padding:5px 6px', mono = ';font-family:var(--font-mono)';
  var html = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:10px;flex-wrap:wrap">';
  html += '<div style="font-size:11px;color:var(--text-muted)">Contratto ' + _fgFmtImporto(s.totContratto) + ' € · incassato '
        + _fgFmtImporto(s.incassato) + ' € · <strong style="color:' + (s.residuoContratto > 0.005 ? '#BA7517' : '#27500A') + '">da incassare '
        + _fgFmtImporto(Math.max(0, s.residuoContratto)) + ' €</strong></div>';
  html += '<div id="fg-da-assegnare" style="font-size:11px"></div></div>';

  html += '<table style="width:100%;font-size:11px;border-collapse:collapse">';
  html += '<thead><tr style="background:var(--bg)"><th style="width:26px;' + td + '"></th>'
        + '<th style="text-align:left;' + td + '">Fattura</th><th style="text-align:left;' + td + '">Data</th>'
        + '<th style="text-align:right;' + td + '">Totale</th><th style="text-align:right;' + td + '">Incassato</th>'
        + '<th style="text-align:right;' + td + '">Residuo</th><th style="text-align:right;' + td + '">Imputa €</th></tr></thead><tbody>';

  function riga(key, cells, residuo) {
    var imp = _fgModale.imputazioni['fv:' + key];
    imp = (imp == null) ? '' : imp;
    var nota = '';
    if (residuo != null && imp !== '' && Number(imp) > 0) {
      if (Number(imp) > residuo + 0.005) nota = '<div style="font-size:9px;margin-top:2px;color:#A32D2D">oltre il residuo della fattura</div>';
      else if (Number(imp) < residuo - 0.005) nota = '<div style="font-size:9px;margin-top:2px;color:#BA7517">acconto · restano ' + _fgFmtImporto(residuo - Number(imp)) + '</div>';
      else nota = '<div style="font-size:9px;margin-top:2px;color:#27500A">saldo</div>';
    }
    return '<tr style="border-bottom:0.5px solid var(--border)">'
      + '<td style="' + td + ';text-align:center"><input type="checkbox" ' + (imp !== '' && Number(imp) > 0 ? 'checked' : '')
      + ' onchange="_fgFlagFatturaFv(\'' + key + '\',this.checked)" style="cursor:pointer"/></td>' + cells
      + '<td style="' + td + ';text-align:right"><input type="number" step="0.01" min="0" value="' + imp + '" placeholder="0,00" '
      + 'onchange="_fgImputaFatturaFv(\'' + key + '\',this.value)" '
      + 'style="width:90px;font-family:var(--font-mono);font-size:11px;padding:3px 6px;border:0.5px solid var(--border);border-radius:3px;text-align:right"/>' + nota + '</td></tr>';
  }

  s.fatture.forEach(function (f) {
    html += riga(esc(f.id),
      '<td style="' + td + mono + ';font-weight:500">' + esc(f.num || '?') + '</td>'
      + '<td style="' + td + '">' + _fgFmtData(f.data) + '</td>'
      + '<td style="' + td + ';text-align:right' + mono + '">' + _fgFmtImporto(f.totale) + '</td>'
      + '<td style="' + td + ';text-align:right' + mono + ';color:#185FA5">' + _fgFmtImporto(f.incassato) + '</td>'
      + '<td style="' + td + ';text-align:right' + mono + ';color:#BA7517;font-weight:500">' + _fgFmtImporto(f.residuo) + '</td>',
      f.residuo);
  });
  html += riga(_FG_FV_ACC,
    '<td colspan="5" style="' + td + ';color:var(--text-muted)">Acconto senza fattura — si lega alla fattura dopo, dalla scheda del contratto'
    + (s.senzaFattura > 0.005 ? ' (già ' + _fgFmtImporto(s.senzaFattura) + ' € senza fattura)' : '') + '</td>', null);
  html += '</tbody></table>';
  if (!s.fatture.length) {
    html += '<div style="font-size:11px;color:#854F0B;margin-top:6px">Su questo contratto non c\'è ancora nessuna fattura: si inserisce in Fotovoltaico → Vendita a clienti → scheda del contratto → Fatture e incassi cliente.</div>';
  }
  html += '<div style="font-size:10.5px;color:var(--text-muted);margin-top:6px">Ogni riga spuntata diventa una riga del foglio giornale, già collegata al contratto e alla fattura.</div>';
  return html;
}

function _fgRidisegnaFattureFv() {
  var el = document.getElementById('fg-fatture-trovate');
  if (el) el.innerHTML = _fgRenderListaFattureFv();
  _fgAggiornaStatusModale();
}

function _fgImputaFatturaFv(key, val) {
  var v = _fgFvR2(parseFloat(val) || 0);
  if (v <= 0) delete _fgModale.imputazioni['fv:' + key];
  else _fgModale.imputazioni['fv:' + key] = v;
  _fgModale.importoAuto = false;
  _fgRidisegnaFattureFv();
}

// Spunta: con l'Importo vuoto prende tutto il residuo della fattura e alza
// l'Importo; con l'Importo gia' scritto imputa quel che resta da assegnare.
function _fgFlagFatturaFv(key, checked) {
  var chiave = 'fv:' + key;
  var elImp = document.getElementById('fg-mod-importo');
  var importoTop = elImp ? (parseFloat(elImp.value) || 0) : 0;
  if (!checked) {
    delete _fgModale.imputazioni[chiave];
    if (_fgModale.importoAuto && elImp) { var sm = _fgSommaImputazioni(); elImp.value = sm > 0 ? sm.toFixed(2) : ''; }
    _fgRidisegnaFattureFv();
    return;
  }
  var f = ((_fgModale.fvSit || {}).fatture || []).filter(function (x) { return x.id === key; })[0];
  var residuo = f ? Math.max(0, f.residuo) : null;      // acconto: nessun residuo proprio
  if (importoTop <= 0 || _fgModale.importoAuto) {
    if (residuo == null || residuo <= 0.005) {
      if (typeof toast === 'function') toast(residuo == null ? 'Scrivi prima l\'importo incassato, poi spunta l\'acconto' : 'Fattura già incassata per intero: scrivi l\'importo a mano se serve');
      _fgRidisegnaFattureFv();
      return;
    }
    _fgModale.imputazioni[chiave] = _fgFvR2(residuo);
    _fgModale.importoAuto = true;
    if (elImp) elImp.value = _fgSommaImputazioni().toFixed(2);
  } else {
    var resta = _fgDaAssegnare();
    if (resta <= 0.005) {
      if (typeof toast === 'function') toast('Importo già assegnato tutto: libera qualche riga o alza l\'importo');
      _fgRidisegnaFattureFv();
      return;
    }
    _fgModale.imputazioni[chiave] = _fgFvR2(residuo == null || residuo <= 0.005 ? resta : Math.min(residuo, resta));
  }
  _fgRidisegnaFattureFv();
}

async function _fgConfermaIncassoFv(importo, banca_id, cassa_tipo, metodo) {
  var m = _fgModale, c = m.fvContratto, s = m.fvSit;
  if (!c || !s) { alert('⚠ Scegli di nuovo il contratto fotovoltaico'); return; }
  var cau = _fgFvCausaleIncasso();
  if (!cau) { alert('⚠ Manca la causale di incasso del ramo vendite fotovoltaico (tipo "incasso", ambito "vendite"). Va creata in Fotovoltaico prima di registrare.'); return; }
  var righe = _fgFvRigheMovimento(c, s, m.imputazioni, {
    data: m.data, banca_id: banca_id, cassa_tipo: cassa_tipo, metodo: metodo, causaleId: cau.id
  });
  if (!righe.length) { alert('⚠ Spunta almeno una fattura (o l\'acconto senza fattura) e indica quanto imputare.'); return; }
  var tot = _fgFvR2(righe.reduce(function (a, r) { return a + r.importo; }, 0));
  if (Math.abs(tot - importo) > 0.01) {
    alert('⚠ La somma imputata (' + _fgFmtImporto(tot) + ' €) non coincide con l\'importo (' + _fgFmtImporto(importo) + ' €).\n\nOgni riga diventa un movimento: assegna tutto l\'importo. Quel che non riguarda una fattura mettilo su "Acconto senza fattura".');
    return;
  }
  var oltre = righe.filter(function (r) {
    var f = s.fatture.filter(function (x) { return x.id === r.investimento_fattura; })[0];
    return f && r.importo > Math.max(0, f.residuo) + 0.005;
  });
  if (oltre.length && !confirm('⚠ Su ' + oltre.length + (oltre.length === 1 ? ' fattura imputi' : ' fatture imputi') + ' più del residuo. Registro lo stesso?')) return;

  var ins = await sb.from('foglio_giornale_movimenti').insert(righe).select('id');
  if (ins.error) { alert('Errore inserimento: ' + ins.error.message); console.error(ins.error); return; }

  if (typeof _auditLog === 'function') {
    _auditLog('foglio_giornale', 'foglio_giornale_movimenti', 'incasso fotovoltaico ' + _fgFmtImporto(tot) + ' € · ' + (c.cliente_nome || '') + ' · ' + righe.length + (righe.length === 1 ? ' riga' : ' righe'));
  }
  toast('✅ Incasso fotovoltaico di € ' + _fgFmtImporto(tot) + ' registrato' + (righe.length > 1 ? ' in ' + righe.length + ' righe' : ''));
  _fgChiudiModale();
  caricaFoglioGiornale();
  if (typeof _fgFullscreenGiornoIso !== 'undefined' && _fgFullscreenGiornoIso) _fgRenderFullscreen();
}


function _fgAggiornaStatusModale() {
  // v20260819a — contatore "da assegnare" sopra l'elenco fatture: scala a
  // ogni riga assegnata, cosi si vede sempre quanto manca senza fare i
  // conti a mente.
  var box = document.getElementById('fg-da-assegnare');
  if (box) {
    var elImp = document.getElementById('fg-mod-importo');
    var totMov = elImp ? (parseFloat(elImp.value) || 0) : 0;
    if (totMov <= 0) {
      box.innerHTML = '<span style="color:var(--text-muted)">Inserisci prima l\'importo del movimento</span>';
    } else {
      var resta = _fgDaAssegnare();
      if (Math.abs(resta) < 0.01) {
        box.innerHTML = '<span style="color:#27500A;font-weight:600">✓ tutto assegnato</span>';
      } else if (resta > 0) {
        box.innerHTML = '<span style="color:#BA7517;font-weight:600">da assegnare ' + _fgFmtImporto(resta) + ' €</span>';
      } else {
        box.innerHTML = '<span style="color:#A32D2D;font-weight:600">assegnati ' + _fgFmtImporto(-resta) + ' € in piu\' dell\'importo</span>';
      }
    }
  }

  var st = document.getElementById('fg-mod-status');
  if (!st) return;
  var imp = parseFloat(document.getElementById('fg-mod-importo').value) || 0;
  var totImputato = 0;
  Object.keys(_fgModale.imputazioni).forEach(function(k) { totImputato += _fgModale.imputazioni[k]; });
  if (_fgModale.modo === 'B') { st.innerHTML = ''; return; }
  if (Object.keys(_fgModale.imputazioni).length === 0) { st.innerHTML = ''; return; }
  var diff = imp - totImputato;
  if (Math.abs(diff) < 0.01) {
    st.innerHTML = '<span style="color:#27500A">✓ Imputato ' + _fgFmtImporto(totImputato) + ' / ' + _fgFmtImporto(imp) + ' €</span>';
  } else if (diff > 0) {
    st.innerHTML = '<span style="color:#BA7517">⚠ Imputato ' + _fgFmtImporto(totImputato) + ' / ' + _fgFmtImporto(imp) + ' € — diff +' + _fgFmtImporto(diff) + '</span>';
  } else {
    st.innerHTML = '<span style="color:#A32D2D">✗ Imputato ' + _fgFmtImporto(totImputato) + ' / ' + _fgFmtImporto(imp) + ' € — eccesso ' + _fgFmtImporto(-diff) + '</span>';
  }
}


// ────────────────────────────────────────────────────────────────────────
// MODO B: generica / no fattura
// ────────────────────────────────────────────────────────────────────────
function _fgRenderModoB() {
  var m = _fgModale;
  var sub = m.tipo === 'entrata'
    ? 'Entrata generica senza fattura collegata (es. ricevuta libera, restituzione, accredito vario).'
    : 'Spesa generica senza fattura in sistema (es. stipendio, F24, affitto, bolletta, piccola spesa).';
  var html = '<div style="background:var(--bg);border-left:3px solid var(--text-muted);padding:8px 12px;font-size:11px;color:var(--text-muted);border-radius:0 4px 4px 0;margin-bottom:10px;font-style:italic">' + sub + '</div>';
  html += '<div><label style="display:block;font-size:11px;color:var(--text-muted);margin-bottom:4px;font-weight:500">Descrizione *</label>';
  html += '<input type="text" id="fg-descr-b" placeholder="Es: Stipendio Aprile 2026" style="width:100%;font-size:12px;padding:6px 10px;border:0.5px solid var(--border);border-radius:4px"/></div>';
  html += '<div style="margin-top:10px"><label style="display:block;font-size:11px;color:var(--text-muted);margin-bottom:4px;font-weight:500">Note (opzionale)</label>';
  html += '<textarea id="fg-note-b" rows="2" style="width:100%;font-size:12px;padding:6px 10px;border:0.5px solid var(--border);border-radius:4px;resize:vertical"></textarea></div>';
  return html;
}


// ────────────────────────────────────────────────────────────────────────
// MODO C: cumulativo (split su più fatture/ordini di stesso contraente)
// ────────────────────────────────────────────────────────────────────────
function _fgRenderModoC() {
  // Per Modo C riusiamo la logica di Modo A ma permettendo selezione multipla
  // (l'utente seleziona checkbox e imputa importi su più righe)
  var m = _fgModale;
  var html = '<div style="background:#E6F1FB;border-left:3px solid #185FA5;padding:8px 12px;font-size:11px;color:#0C447C;border-radius:0 4px 4px 0;margin-bottom:10px">';
  html += 'Modo cumulativo: imputa l\'importo su più fatture/ordini ' + (m.tipo === 'entrata' ? 'dello stesso cliente' : 'dello stesso fornitore') + '. Lo split deve quadrare con l\'importo totale.';
  html += '</div>';
  // Cerca contraente come modo A
  html += _fgRenderModoA();
  return html;
}


// ────────────────────────────────────────────────────────────────────────
// CONFERMA: scrittura DB
// ────────────────────────────────────────────────────────────────────────
// ════════════════════════════════════════════════════════════════════════
// v20260819a · STORNO DELL'ANTICIPO DOPO L'INCASSO
// ════════════════════════════════════════════════════════════════════════
// Quando il cliente paga una fattura gia' anticipata, i soldi entrano sul
// conto ma la banca si riprende la sua parte. Monte dei Paschi e BCC vanno
// avvisate a mano; Intesa a volte scarica da sola. Quindi il programma non
// decide: CHIEDE se il pagamento e' stato comunicato alla banca.
//   · Si'  → chiede la data e chiama antEstinguiAnticipo(), che aggiorna il
//            modulo E scrive l'uscita di rientro sul conto
//   · No   → l'anticipo resta com'e', la fattura risulta pagata dal cliente
// La quota proposta e' PROPORZIONALE: su una fattura da 5.000 anticipata
// all'80%, un incasso di 5.000 ne manda 4.000 alla banca e ne lascia 1.000
// sul conto. Su un acconto di 2.500 ne andrebbero 2.000. Il numero resta
// modificabile, perche' la banca puo' trattenere altro.
function _fgQuotaStorno(anticipo, incassato) {
  var tot = Number(anticipo.totale_fattura || 0);
  var antic = Number(anticipo.importo_anticipato_calcolato || 0);
  if (!(tot > 0) || !(antic > 0)) return 0;
  var quota = Number(incassato) * (antic / tot);
  var residuo = Number(anticipo._residuoAnticipo != null ? anticipo._residuoAnticipo : antic);
  if (quota > residuo) quota = residuo;
  return Math.round(quota * 100) / 100;
}


// Un modale per volta, in fila. Restituisce una promessa che si risolve
// con { storna: bool, importo, data } quando l'utente decide.
function _fgChiediStorno(anticipo, incassato, dataMovimento) {
  return new Promise(function (resolve) {
    var quota = _fgQuotaStorno(anticipo, incassato);
    var idOv = 'fg-storno-ov';
    var vecchio = document.getElementById(idOv);
    if (vecchio) vecchio.remove();

    var h = '<div id="' + idOv + '" style="position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.45);z-index:100000;display:flex;align-items:center;justify-content:center;padding:16px">';
    h += '<div style="background:white;border-radius:12px;padding:20px;width:520px;max-width:100%;box-shadow:0 12px 40px rgba(0,0,0,0.3)">';

    h += '<div style="font-size:15px;font-weight:600;color:#26215C;margin-bottom:4px">Fattura anticipata'
       + (anticipo._banca ? ' su ' + esc(anticipo._banca) : '') + '</div>';
    h += '<div style="font-size:11px;color:var(--text-muted);margin-bottom:14px">Fattura <strong style="font-family:var(--font-mono)">'
       + esc(anticipo.numero_fattura || '?') + '</strong>'
       + (anticipo.cliente_nome ? ' · ' + esc(anticipo.cliente_nome) : '') + '</div>';

    h += '<div style="background:var(--bg);border-radius:6px;padding:10px 14px;margin-bottom:14px;display:grid;grid-template-columns:repeat(3,1fr);gap:8px;font-size:11px">';
    h += '<div><span style="color:var(--text-muted);font-size:9px;text-transform:uppercase;letter-spacing:0.3px;display:block">Incassato ora</span><strong style="font-family:var(--font-mono)">' + _fgFmtImporto(incassato) + ' €</strong></div>';
    h += '<div><span style="color:var(--text-muted);font-size:9px;text-transform:uppercase;letter-spacing:0.3px;display:block">Anticipato in banca</span><strong style="font-family:var(--font-mono);color:#26215C">' + _fgFmtImporto(anticipo.importo_anticipato_calcolato) + ' €</strong></div>';
    h += '<div><span style="color:var(--text-muted);font-size:9px;text-transform:uppercase;letter-spacing:0.3px;display:block">Resta sul conto</span><strong style="font-family:var(--font-mono);color:#27500A">' + _fgFmtImporto(Number(incassato) - quota) + ' €</strong></div>';
    h += '</div>';

    h += '<div style="font-size:12.5px;line-height:1.6;margin-bottom:12px">Hai gia\' <strong>comunicato il pagamento alla banca</strong>? '
       + 'Se si\', l\'anticipo si storna e viene registrata l\'uscita di rientro sul conto.</div>';

    h += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:6px">';
    h += '<div><label style="display:block;font-size:11px;color:var(--text-muted);margin-bottom:4px;font-weight:500">Data comunicazione</label>'
       + '<input type="date" id="fg-storno-data" value="' + esc(dataMovimento || '') + '" style="width:100%;font-size:12px;padding:6px 10px;border:0.5px solid var(--border);border-radius:4px"/></div>';
    h += '<div><label style="display:block;font-size:11px;color:var(--text-muted);margin-bottom:4px;font-weight:500">Importo da stornare €</label>'
       + '<input type="number" step="0.01" min="0" id="fg-storno-importo" value="' + quota.toFixed(2) + '" style="width:100%;font-family:var(--font-mono);font-weight:600;font-size:12px;padding:6px 10px;border:0.5px solid var(--border);border-radius:4px;text-align:right"/></div>';
    h += '</div>';
    h += '<div style="font-size:10px;color:var(--text-muted);margin-bottom:14px">Proposto in proporzione alla percentuale anticipata. Cambialo se la banca ha trattenuto altro.</div>';

    h += '<div style="display:flex;justify-content:flex-end;gap:8px">';
    h += '<button id="fg-storno-no" style="font-size:12px;padding:7px 14px;background:transparent;border:0.5px solid var(--border);border-radius:4px;cursor:pointer">No, non toccare l\'anticipo</button>';
    h += '<button id="fg-storno-si" style="font-size:12px;padding:7px 14px;background:#26215C;color:white;border:none;border-radius:4px;cursor:pointer;font-weight:500">Si\', storna l\'anticipo</button>';
    h += '</div>';

    h += '</div></div>';
    document.body.insertAdjacentHTML('beforeend', h);

    function chiudi(esito) {
      var ov = document.getElementById(idOv);
      if (ov) ov.remove();
      resolve(esito);
    }
    document.getElementById('fg-storno-no').onclick = function () { chiudi({ storna: false }); };
    document.getElementById('fg-storno-si').onclick = function () {
      var d = document.getElementById('fg-storno-data').value;
      var v = parseFloat(document.getElementById('fg-storno-importo').value) || 0;
      if (!d) { alert('Indica la data della comunicazione alla banca'); return; }
      if (!(v > 0)) { alert('L\'importo da stornare dev\'essere maggiore di zero'); return; }
      chiudi({ storna: true, importo: v, data: d });
    };
  });
}


// Passa in rassegna le fatture appena incassate che risultano anticipate e
// chiede una per una. Non blocca mai la registrazione: se qualcosa va
// storto lo dice e va avanti, il movimento e' gia' salvato.
async function _fgStornaAnticipiIncassati(imputazioni, mappaAnticipi, dataMovimento) {
  if (typeof antEstinguiAnticipo !== 'function') return 0;
  var fatti = 0;
  for (var i = 0; i < imputazioni.length; i++) {
    var imp = imputazioni[i];
    if (imp.tipo !== 'fattura') continue;
    var a = mappaAnticipi[imp.id];
    if (!a) continue;
    var esito = await _fgChiediStorno(a, imp.importo, dataMovimento);
    if (!esito || !esito.storna) continue;
    try {
      await antEstinguiAnticipo(a.id, {
        importo: esito.importo,
        data: esito.data,
        note: 'Storno da incasso cliente del ' + _fgFmtData(dataMovimento)
      });
      fatti++;
    } catch (e) {
      alert('Storno non riuscito per la fattura ' + (a.numero_fattura || '?') + ': ' + ((e && e.message) || e)
        + '\n\nL\'incasso resta registrato. Puoi stornare a mano dalla sezione Anticipi.');
    }
  }
  return fatti;
}


async function _fgConfermaMovimento() {
  var m = _fgModale;
  var importo = parseFloat(document.getElementById('fg-mod-importo').value) || 0;
  var conto = document.getElementById('fg-mod-conto').value;
  var metodo = document.getElementById('fg-mod-metodo').value;

  // Validazioni
  if (importo <= 0) { alert('⚠ Inserisci un importo > 0'); return; }
  if (!conto) { alert('⚠ Seleziona il conto (banca o cassa)'); return; }

  // Validazione metodo per imputazioni su fatture ricevute:
  // pagamenti_fornitori.modalita accetta SOLO bonifico/riba/assegno (no contanti/pos/altro)
  // Avviso ESPLICITO all'utente invece di mapping silenzioso a "bonifico" come prima
  var haImputazFatturaRic = Object.keys(m.imputazioni).some(function(k){ return k.indexOf('fr:') === 0; });
  if (haImputazFatturaRic && ['bonifico','riba','assegno'].indexOf(metodo) === -1) {
    alert('⚠ Per pagamenti su fatture ricevute il metodo deve essere Bonifico, RIBA o Assegno (no contanti/POS/altro).\n\nSeleziona un metodo valido oppure imputa solo a documenti di tipo diverso.');
    return;
  }

  var banca_id = null, cassa_tipo = null;
  if (conto.indexOf('banca:') === 0) banca_id = conto.substring(6);
  else if (conto.indexOf('cassa:') === 0) cassa_tipo = conto.substring(6);

  // v20261230a — incasso di un contratto fotovoltaico scelto dalla ricerca cliente
  if (!m.invCausale && m.tipo === 'entrata' && m.modo !== 'B' && m.contraenteSelezionato && m.contraenteSelezionato.tipo === 'fv') {
    await _fgConfermaIncassoFv(importo, banca_id, cassa_tipo, metodo);
    return;
  }

  // Costruisci descrizione + verifica imputazioni in base al modo
  var descrizione = '';
  var imputazioni = [];

  if (m.invCausale) {
    // Spesa di un ramo investimenti: nessuna riconciliazione, basta la descrizione.
    var elNotaInv = document.getElementById('fg-mod-inv-nota');
    if (elNotaInv) m.invNota = elNotaInv.value;
    descrizione = String(m.invNota || '').trim()
      || (document.getElementById('fg-descr-b') ? (document.getElementById('fg-descr-b').value || '').trim() : '');
    if (!descrizione) {
      var nomeCau = (_fgInvCausali || []).filter(function (c) { return c.id === m.invCausale; })[0];
      descrizione = nomeCau ? nomeCau.nome : 'Spesa investimenti';
    }
    m.imputazioni = {};
  } else if (m.modo === 'B') {
    descrizione = (document.getElementById('fg-descr-b').value || '').trim();
    if (!descrizione) { alert('⚠ Inserisci la descrizione'); return; }
  } else {
    // Modo A o C: serve almeno una imputazione
    var impKeys = Object.keys(m.imputazioni);
    if (impKeys.length === 0) {
      alert('⚠ Imputa l\'importo su almeno una fattura/ordine. Per movimenti senza fattura usa il Modo B.');
      return;
    }
    // Quadratura
    var totImp = 0;
    impKeys.forEach(function(k) { totImp += m.imputazioni[k]; });
    if (Math.abs(totImp - importo) > 0.01) {
      if (!confirm('⚠ La somma delle imputazioni (' + _fgFmtImporto(totImp) + ') non corrisponde all\'importo totale (' + _fgFmtImporto(importo) + ').\n\nDifferenza: ' + _fgFmtImporto(totImp - importo) + '\n\nProcedere comunque? (la differenza resterà non imputata)')) return;
    }
    // Costruisco imputazioni e descrizione
    impKeys.forEach(function(k) {
      var v = m.imputazioni[k];
      if (k.indexOf('fatt:') === 0) {
        imputazioni.push({ tipo: 'fattura', id: k.substring(5), importo: v });
      } else if (k.indexOf('ord:') === 0) {
        imputazioni.push({ tipo: 'ordine', id: k.substring(4), importo: v });
      } else if (k.indexOf('fr:') === 0) {
        imputazioni.push({ tipo: 'fattura_ricevuta', id: k.substring(3), importo: v });
      }
    });
    descrizione = (m.contraenteSelezionato ? m.contraenteSelezionato.nome : 'Movimento') + ' — ' + impKeys.length + (impKeys.length === 1 ? ' documento' : ' documenti');
  }

  var note = (document.getElementById('fg-note-b') ? document.getElementById('fg-note-b').value : '') || null;

  // v20260821d — dalle scadenze: la data la sceglie l'utente (proposta oggi)
  // e lo scarto dalla scadenza finisce nelle note, cosi resta scritto che
  // quella fattura scadeva un altro giorno.
  if (m.daScadenza) {
    var elData = document.getElementById('fg-mod-data');
    if (elData && elData.value) m.data = elData.value;
    var sc = _fgScadScarto();
    if (sc && sc.gg !== 0) note = note ? (note + ' · ' + sc.testo) : sc.testo;
  }

  // INSERT movimento
  // 05/10 — spesa su investimento: imponibile scorporato, impianto obbligatorio
  var invCausale = m.invCausale || null, invImpianto = null, invVoce = null;   // impianto e voce si assegnano dalla pagina Investimenti
  var invIva = null, invImponibile = null;
  if (invCausale) {
    invIva = Number(m.invIva);
    if (!isFinite(invIva) || invIva < 0) invIva = 22;
    invImponibile = Math.round((importo / (1 + invIva / 100)) * 100) / 100;
  }

  var insMov = await sb.from('foglio_giornale_movimenti').insert([{
    data: m.data,
    tipo: m.tipo,
    importo: importo,
    descrizione: descrizione,
    banca_id: banca_id,
    cassa_tipo: cassa_tipo,
    metodo: metodo,
    origine: 'manuale',
    note: note,
    causale_investimento_id: invCausale,
    investimento_impianto_id: invImpianto,
    investimento_voce_id: invVoce,
    aliquota_iva: invIva,
    imponibile: invImponibile,
    nota_imputazione: (invCausale && String(m.invNota || '').trim()) ? String(m.invNota).trim() : null
  }]).select('id').single();

  if (insMov.error) {
    alert('Errore inserimento movimento: ' + insMov.error.message);
    console.error(insMov.error);
    return;
  }
  var movId = insMov.data.id;

  // INSERT riconciliazioni se presenti
  if (imputazioni.length > 0) {
    var rows = imputazioni.map(function(i) {
      return {
        movimento_id: movId,
        fattura_emessa_id: i.tipo === 'fattura' ? i.id : null,
        ordine_id: i.tipo === 'ordine' ? i.id : null,
        fattura_ricevuta_id: i.tipo === 'fattura_ricevuta' ? i.id : null,
        importo_imputato: i.importo
      };
    });
    var insRic = await sb.from('foglio_giornale_riconciliazioni').insert(rows);
    if (insRic.error) {
      alert('Movimento creato ma errore riconciliazioni: ' + insRic.error.message);
      console.error(insRic.error);
      _fgChiudiModale();
      caricaFoglioGiornale();
      if (typeof _fgFullscreenGiornoIso !== 'undefined' && _fgFullscreenGiornoIso) _fgRenderFullscreen();
      return;
    }

    // Post-riconciliazione: integrazione scadenzario fornitori
    // Batch ottimizzato: evita loop O(n) di query sequenziali quando ci sono N imputazioni
    // (utile soprattutto per Modo C cumulativo con più fatture/ordini)
    var modalitaPag = (metodo === 'riba' || metodo === 'assegno') ? metodo : 'bonifico';

    // 1) Raccolgo le imputazioni per tipo
    var impFattRic = imputazioni.filter(function(i){ return i.tipo === 'fattura_ricevuta'; });
    var impOrdModoD = (m.modo === 'D')
      ? imputazioni.filter(function(i){ return i.tipo === 'ordine'; })
      : [];

    // 2) Batch insert pagamenti_fornitori (un'unica query invece di N)
    var fattureSaldateIds = [];
    if (impFattRic.length > 0) {
      var pagamentiBatch = impFattRic.map(function(imp){
        return {
          fattura_ricevuta_id: imp.id,
          importo: imp.importo,
          data_pagamento: m.data,
          modalita: modalitaPag,
          conto_id: null,
          riferimento_esterno: null,
          movimento_foglio_id: movId
        };
      });
      var pagIns = await sb.from('pagamenti_fornitori').insert(pagamentiBatch);
      if (pagIns.error) {
        console.warn('[fg] batch insert pagamenti_fornitori fallito:', pagIns.error.message);
      } else {
        // 3) Verifico in una sola query quali fatture sono ora saldate
        var fattIds = impFattRic.map(function(i){ return i.id; });
        var saldiRes = await sb.from('v_fatture_ricevute_saldi').select('id,saldo_residuo').in('id', fattIds);
        if (!saldiRes.error && saldiRes.data) {
          fattureSaldateIds = saldiRes.data
            .filter(function(s){ return Number(s.saldo_residuo) <= 0.01; })
            .map(function(s){ return s.id; });
        }
      }
    }

    // 4) Batch update ordini "pagato" — sia per fatture saldate (modo A/C) sia per modo D
    if (fattureSaldateIds.length > 0) {
      var updRic = await sb.from('ordini')
        .update({ pagato_fornitore: true, data_pagamento_fornitore: m.data })
        .in('fattura_ricevuta_id', fattureSaldateIds);
      if (updRic.error) console.warn('[fg] propagazione pagato sugli ordini fatturati fallita:', updRic.error.message);
    }
    if (impOrdModoD.length > 0) {
      var ordIds = impOrdModoD.map(function(i){ return i.id; });
      var updOrd = await sb.from('ordini')
        .update({ pagato_fornitore: true, data_pagamento_fornitore: m.data })
        .in('id', ordIds);
      if (updOrd.error) console.warn('[fg] propagazione pagato modo D fallita:', updOrd.error.message);
    }
  }

  // Audit (se disponibile)
  if (typeof _auditLog === 'function') {
    _auditLog('foglio_giornale', 'foglio_giornale_movimenti', m.tipo + ' ' + _fgFmtImporto(importo) + ' € · ' + descrizione);
  }

  toast('✅ ' + (m.tipo === 'entrata' ? 'Entrata' : 'Uscita') + ' di € ' + _fgFmtImporto(importo) + ' registrata');
  _fgChiudiModale();

  // v20260819a — Fatture anticipate: si chiede DOPO aver registrato il
  // movimento, cosi se l'utente annulla lo storno l'incasso resta salvato.
  // Lo storno vero lo fa antEstinguiAnticipo() di pf-anticipi.js.
  var anticipiDaChiedere = _fgModale.anticipiPerFattura || {};
  if (m.tipo === 'entrata' && imputazioni.length) {
    try {
      await _fgStornaAnticipiIncassati(imputazioni, anticipiDaChiedere, m.data);
    } catch (e) {
      console.warn('[fg] storno anticipi interrotto:', (e && e.message) || e);
    }
  }

  caricaFoglioGiornale();
  // Patch v20260503d: se la vista fullscreen è aperta, ricarico anche quella
  if (typeof _fgFullscreenGiornoIso !== 'undefined' && _fgFullscreenGiornoIso) {
    _fgRenderFullscreen();
  }
}


// ═══════════════════════════════════════════════════════════════════════════
// STEP 5 — STAMPA PDF FOGLIO GIORNALE (Patch v20260502g)
// ═══════════════════════════════════════════════════════════════════════════
// Tre modalità: giorno singolo, settimana, mese.
// Apre una finestra HTML stampabile (window.print() invocato automaticamente).
// Pattern coerente con il resto del sistema (es. pf-anagrafica, pf-deposito).
// ═══════════════════════════════════════════════════════════════════════════


function _fgToggleMenuStampa(ev) {
  if (ev) ev.stopPropagation();
  var menu = document.getElementById('fg-menu-stampa');
  if (!menu) return;
  if (menu.style.display === 'none' || !menu.style.display) {
    menu.style.display = 'block';
    setTimeout(function() {
      document.addEventListener('click', _fgChiudiMenuStampa, { once: true });
    }, 100);
  } else {
    _fgChiudiMenuStampa();
  }
}

function _fgChiudiMenuStampa() {
  var menu = document.getElementById('fg-menu-stampa');
  if (menu) menu.style.display = 'none';
}


// CSS comune per tutte le stampe
function _fgStampaCSS() {
  return '<style>' +
    '@page { size: A4; margin: 12mm; }' +
    '* { box-sizing: border-box; }' +
    'body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #1a2332; margin: 0; padding: 0; font-size: 11pt; line-height: 1.4; }' +
    '.header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #1a2332; padding-bottom: 10px; margin-bottom: 16px; }' +
    '.azienda { font-size: 14pt; font-weight: 700; }' +
    '.azienda-sub { font-size: 9pt; color: #666; margin-top: 2px; }' +
    '.titolo { font-size: 13pt; font-weight: 600; text-align: right; }' +
    '.titolo-sub { font-size: 10pt; color: #666; margin-top: 2px; text-align: right; }' +
    '.partita-doppia { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 14px; }' +
    '.col-titolo { font-size: 10pt; text-transform: uppercase; font-weight: 700; padding: 6px 10px; border-radius: 4px; margin-bottom: 8px; letter-spacing: 0.5px; }' +
    '.col-entrate { background: #EAF3DE; color: #173404; }' +
    '.col-uscite { background: #FCEBEB; color: #501313; }' +
    '.riga-mov { font-size: 10pt; padding: 6px 10px; border-bottom: 0.5px solid #ddd; display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }' +
    '.riga-desc { flex: 1; }' +
    '.riga-meta { font-size: 8pt; color: #666; margin-top: 2px; }' +
    '.riga-importo { font-family: "SF Mono", Monaco, monospace; font-weight: 600; white-space: nowrap; }' +
    '.imp-pos { color: #173404; }' +
    '.imp-neg { color: #501313; }' +
    '.imp-sbf { color: #0C447C; }' +
    '.totale { background: #f5f5f5; padding: 8px 10px; border-radius: 4px; font-weight: 700; font-size: 11pt; display: flex; justify-content: space-between; margin-top: 8px; }' +
    '.saldo-box { background: #FAEEDA; border: 1px solid #BA7517; border-radius: 6px; padding: 10px 14px; margin-top: 14px; display: flex; justify-content: space-between; align-items: center; font-size: 12pt; }' +
    '.giorno-block { page-break-inside: avoid; margin-bottom: 22px; }' +
    '.giorno-titolo { font-size: 12pt; font-weight: 700; padding: 6px 10px; background: #f0f0f0; border-radius: 4px; margin-bottom: 8px; }' +
    'table { width: 100%; border-collapse: collapse; font-size: 10pt; }' +
    'th { text-align: left; padding: 6px 8px; background: #f5f5f5; font-weight: 600; font-size: 9pt; text-transform: uppercase; letter-spacing: 0.3px; border-bottom: 1px solid #ddd; }' +
    'td { padding: 5px 8px; border-bottom: 0.5px solid #eee; }' +
    '.tbl-totale { font-weight: 700; background: #f5f5f5; }' +
    '.kpi-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 14px; }' +
    '.kpi-card { background: #f5f5f5; border-radius: 4px; padding: 8px 10px; }' +
    '.kpi-label { font-size: 8pt; text-transform: uppercase; letter-spacing: 0.4px; color: #666; }' +
    '.kpi-val { font-family: "SF Mono", Monaco, monospace; font-size: 12pt; font-weight: 600; margin-top: 2px; }' +
    '.footer { position: fixed; bottom: 6mm; left: 12mm; right: 12mm; font-size: 8pt; color: #999; text-align: center; border-top: 0.5px solid #ddd; padding-top: 4px; }' +
    '.no-print button { padding: 8px 16px; margin: 0 4px; background: #6B5FCC; color: white; border: none; border-radius: 6px; cursor: pointer; font-size: 12pt; font-weight: 600; }' +
    '.no-print { position: fixed; bottom: 20px; right: 20px; }' +
    '@media print { .no-print { display: none !important; } }' +
    '</style>';
}


function _fgStampaHeader(titolo, sottotitolo) {
  var oggi = new Date().toLocaleDateString('it-IT', { day: '2-digit', month: 'long', year: 'numeric' });
  return '<div class="header">' +
    '<div><div class="azienda">PHOENIX FUEL S.r.l.</div>' +
    '<div class="azienda-sub">Vibo Valentia (VV) — Distribuzione carburanti</div></div>' +
    '<div><div class="titolo">' + esc(titolo) + '</div>' +
    '<div class="titolo-sub">' + esc(sottotitolo) + '</div>' +
    '<div class="titolo-sub" style="font-size:8pt;margin-top:4px">Stampa: ' + oggi + '</div></div>' +
    '</div>';
}


function _fgStampaFooter() {
  return '<div class="footer">PhoenixFuel ERP — Foglio giornale aziendale — pagina <span class="page"></span></div>' +
    '<div class="no-print"><button onclick="window.print()">🖨️ Stampa</button>' +
    '<button onclick="window.close()" style="background:#A32D2D">✕ Chiudi</button></div>';
}


function _fgRigaMovimentoHTML(m, tipo) {
  var classImp = 'imp-' + (tipo === 'entrata' ? 'pos' : 'neg');
  var sign = tipo === 'entrata' ? '+ ' : '− ';
  if (m.origine === 'auto-anticipo-erogato' || m.origine === 'auto-anticipo-rientro' || m.origine === 'auto-anticipo-insoluto') {
    classImp = 'imp-sbf';
  }
  var meta = [];
  if (m.banca_id) meta.push('Banca');
  else if (m.cassa_tipo) meta.push(m.cassa_tipo === 'cassa_centrale' ? 'Cassa centrale' : 'Cassa stazione');
  if (m.metodo) meta.push(m.metodo);
  if (m.origine === 'auto-anticipo-erogato') meta.push('anticipo SBF');
  else if (m.origine === 'auto-anticipo-rientro') meta.push('rientro SBF');
  else if (m.origine === 'auto-anticipo-insoluto') meta.push('insoluto SBF');

  var html = '<div class="riga-mov">';
  html += '<div class="riga-desc"><div>' + esc(m.descrizione) + '</div>';
  if (meta.length) html += '<div class="riga-meta">' + esc(meta.join(' · ')) + '</div>';
  html += '</div>';
  html += '<div class="riga-importo ' + classImp + '">' + sign + _fgFmtImporto(m.importo) + '</div>';
  html += '</div>';
  return html;
}


function _fgRenderBloccoGiorno(iso, dati) {
  var d = _fgIsoToDate(iso);
  var label = _FG_GIORNI_FULL[d.getDay()] + ' ' + d.getDate() + ' ' + _FG_MESI[d.getMonth()] + ' ' + d.getFullYear();
  var saldo = dati.totEnt - dati.totUsc;
  var nMov = (dati.entrate || []).length + (dati.uscite || []).length;

  var html = '<div class="giorno-block">';
  html += '<div class="giorno-titolo">' + esc(label) + ' · ' + nMov + ' movimenti</div>';

  html += '<div class="partita-doppia">';

  // Entrate
  html += '<div>';
  html += '<div class="col-titolo col-entrate">▼ Entrate</div>';
  if (!(dati.entrate || []).length) {
    html += '<div style="font-size:10pt;color:#999;font-style:italic;padding:6px">Nessuna entrata</div>';
  } else {
    dati.entrate.forEach(function(m) { html += _fgRigaMovimentoHTML(m, 'entrata'); });
  }
  html += '<div class="totale"><span>Totale entrate</span><span class="imp-pos">+ ' + _fgFmtImporto(dati.totEnt) + '</span></div>';
  html += '</div>';

  // Uscite
  html += '<div>';
  html += '<div class="col-titolo col-uscite">▼ Uscite</div>';
  if (!(dati.uscite || []).length) {
    html += '<div style="font-size:10pt;color:#999;font-style:italic;padding:6px">Nessuna uscita</div>';
  } else {
    dati.uscite.forEach(function(m) { html += _fgRigaMovimentoHTML(m, 'uscita'); });
  }
  html += '<div class="totale"><span>Totale uscite</span><span class="imp-neg">− ' + _fgFmtImporto(dati.totUsc) + '</span></div>';
  html += '</div>';

  html += '</div>';

  // Saldo netto
  html += '<div class="saldo-box">';
  html += '<span style="color:#633806;font-weight:600">Saldo netto giornata</span>';
  html += '<span class="riga-importo ' + (saldo >= 0 ? 'imp-pos' : 'imp-neg') + '" style="font-size:13pt">' +
    (saldo >= 0 ? '+ ' : '− ') + _fgFmtImporto(Math.abs(saldo)) + ' €</span>';
  html += '</div>';

  html += '</div>';
  return html;
}


// ───────────────────────────────────────────────────────────────────
// 1. STAMPA GIORNO SINGOLO
// ───────────────────────────────────────────────────────────────────
async function fgStampaGiorno() {
  var iso = _fgStato.giornoSelezionato;
  if (!iso) { toast('⚠ Seleziona prima un giorno dal calendario'); return; }

  var movimenti = await _fgCaricaMovimenti(iso, iso);
  var dati = { entrate: [], uscite: [], totEnt: 0, totUsc: 0 };
  movimenti.forEach(function(m) {
    if (m.tipo === 'entrata') { dati.entrate.push(m); dati.totEnt += Number(m.importo || 0); }
    else { dati.uscite.push(m); dati.totUsc += Number(m.importo || 0); }
  });

  var d = _fgIsoToDate(iso);
  var label = _FG_GIORNI_FULL[d.getDay()] + ' ' + d.getDate() + ' ' + _FG_MESI[d.getMonth()] + ' ' + d.getFullYear();

  var w = window.open('', '_blank', 'width=900,height=1100');
  var html = '<!DOCTYPE html><html lang="it"><head><meta charset="UTF-8"><title>Foglio giornale ' + _fgFmtData(iso) + '</title>';
  html += _fgStampaCSS() + '</head><body>';
  html += _fgStampaHeader('Foglio giornale', label);
  html += _fgRenderBloccoGiorno(iso, dati);
  html += _fgStampaFooter();
  html += '<script>window.onload=function(){setTimeout(function(){window.print()},300)}</' + 'script>';
  html += '</body></html>';

  w.document.open();
  w.document.write(html);
  w.document.close();
}


// ───────────────────────────────────────────────────────────────────
// 2. STAMPA SETTIMANA
// ───────────────────────────────────────────────────────────────────
async function fgStampaSettimana() {
  // Calcolo settimana basata sul giorno selezionato
  var ancora = _fgIsoToDate(_fgStato.giornoSelezionato || _fgStato.dataAncora);
  var dow = ancora.getDay();
  var diffLun = dow === 0 ? -6 : 1 - dow;
  var lunedi = new Date(ancora);
  lunedi.setDate(ancora.getDate() + diffLun);
  var domenica = new Date(lunedi);
  domenica.setDate(lunedi.getDate() + 6);
  var daISO = _fgDateToIso(lunedi);
  var aISO = _fgDateToIso(domenica);

  var movimenti = await _fgCaricaMovimenti(daISO, aISO);

  // Aggrego per giorno
  var perGiorno = {};
  movimenti.forEach(function(m) {
    if (!perGiorno[m.data]) perGiorno[m.data] = { entrate: [], uscite: [], totEnt: 0, totUsc: 0 };
    if (m.tipo === 'entrata') { perGiorno[m.data].entrate.push(m); perGiorno[m.data].totEnt += Number(m.importo || 0); }
    else { perGiorno[m.data].uscite.push(m); perGiorno[m.data].totUsc += Number(m.importo || 0); }
  });

  // KPI settimana
  var totEnt = 0, totUsc = 0;
  Object.keys(perGiorno).forEach(function(k) { totEnt += perGiorno[k].totEnt; totUsc += perGiorno[k].totUsc; });

  var label = 'Settimana dal ' + _fgFmtData(daISO) + ' al ' + _fgFmtData(aISO);

  var w = window.open('', '_blank', 'width=900,height=1100');
  var html = '<!DOCTYPE html><html lang="it"><head><meta charset="UTF-8"><title>Foglio giornale settimanale</title>';
  html += _fgStampaCSS() + '</head><body>';
  html += _fgStampaHeader('Foglio giornale settimanale', label);

  // KPI in alto
  html += '<div class="kpi-row">';
  html += '<div class="kpi-card"><div class="kpi-label">Movimenti</div><div class="kpi-val">' + movimenti.length + '</div></div>';
  html += '<div class="kpi-card"><div class="kpi-label">Totale entrate</div><div class="kpi-val imp-pos">+ ' + _fgFmtImporto(totEnt) + '</div></div>';
  html += '<div class="kpi-card"><div class="kpi-label">Totale uscite</div><div class="kpi-val imp-neg">− ' + _fgFmtImporto(totUsc) + '</div></div>';
  var saldo = totEnt - totUsc;
  html += '<div class="kpi-card"><div class="kpi-label">Saldo netto</div><div class="kpi-val ' + (saldo >= 0 ? 'imp-pos' : 'imp-neg') + '">' + (saldo >= 0 ? '+' : '−') + ' ' + _fgFmtImporto(Math.abs(saldo)) + '</div></div>';
  html += '</div>';

  // Blocchi giornalieri (lun-dom, anche giorni vuoti per chiarezza calendariale)
  var d = new Date(lunedi);
  for (var i = 0; i < 7; i++) {
    var iso = _fgDateToIso(d);
    var dati = perGiorno[iso] || { entrate: [], uscite: [], totEnt: 0, totUsc: 0 };
    if (dati.entrate.length === 0 && dati.uscite.length === 0) {
      // Giorno vuoto: blocco compatto
      var dl = _fgIsoToDate(iso);
      var lbl = _FG_GIORNI_FULL[dl.getDay()] + ' ' + dl.getDate() + ' ' + _FG_MESI[dl.getMonth()];
      html += '<div class="giorno-block" style="padding:6px 10px;background:#fafafa;border-radius:4px;color:#999;font-size:10pt;font-style:italic">' + esc(lbl) + ' — nessun movimento</div>';
    } else {
      html += _fgRenderBloccoGiorno(iso, dati);
    }
    d.setDate(d.getDate() + 1);
  }

  html += _fgStampaFooter();
  html += '<script>window.onload=function(){setTimeout(function(){window.print()},300)}</' + 'script>';
  html += '</body></html>';

  w.document.open();
  w.document.write(html);
  w.document.close();
}


// ───────────────────────────────────────────────────────────────────
// 3. STAMPA MESE
// ───────────────────────────────────────────────────────────────────
async function fgStampaMese() {
  var ancora = _fgIsoToDate(_fgStato.giornoSelezionato || _fgStato.dataAncora);
  var primo = new Date(ancora.getFullYear(), ancora.getMonth(), 1);
  var ultimo = new Date(ancora.getFullYear(), ancora.getMonth() + 1, 0);
  var daISO = _fgDateToIso(primo);
  var aISO = _fgDateToIso(ultimo);

  var movimenti = await _fgCaricaMovimenti(daISO, aISO);

  // KPI globali e per settimana
  var totEnt = 0, totUsc = 0;
  movimenti.forEach(function(m) {
    if (m.tipo === 'entrata') totEnt += Number(m.importo || 0);
    else totUsc += Number(m.importo || 0);
  });

  var label = _FG_MESI[ancora.getMonth()] + ' ' + ancora.getFullYear();

  var w = window.open('', '_blank', 'width=900,height=1100');
  var html = '<!DOCTYPE html><html lang="it"><head><meta charset="UTF-8"><title>Foglio giornale mensile ' + esc(label) + '</title>';
  html += _fgStampaCSS() + '</head><body>';
  html += _fgStampaHeader('Foglio giornale mensile', label);

  // KPI globali
  html += '<div class="kpi-row">';
  html += '<div class="kpi-card"><div class="kpi-label">Movimenti</div><div class="kpi-val">' + movimenti.length + '</div></div>';
  html += '<div class="kpi-card"><div class="kpi-label">Totale entrate</div><div class="kpi-val imp-pos">+ ' + _fgFmtImporto(totEnt) + '</div></div>';
  html += '<div class="kpi-card"><div class="kpi-label">Totale uscite</div><div class="kpi-val imp-neg">− ' + _fgFmtImporto(totUsc) + '</div></div>';
  var saldo = totEnt - totUsc;
  html += '<div class="kpi-card"><div class="kpi-label">Saldo netto</div><div class="kpi-val ' + (saldo >= 0 ? 'imp-pos' : 'imp-neg') + '">' + (saldo >= 0 ? '+' : '−') + ' ' + _fgFmtImporto(Math.abs(saldo)) + '</div></div>';
  html += '</div>';

  // Tabella elenco completo movimenti del mese (compatta)
  if (movimenti.length === 0) {
    html += '<div style="padding:20px;text-align:center;color:#999;font-style:italic">Nessun movimento registrato in questo mese</div>';
  } else {
    html += '<table>';
    html += '<thead><tr><th>Data</th><th>Tipo</th><th>Descrizione</th><th>Conto</th><th>Metodo</th><th style="text-align:right">Importo</th></tr></thead><tbody>';
    movimenti.forEach(function(m) {
      var classImp = m.tipo === 'entrata' ? 'imp-pos' : 'imp-neg';
      var sign = m.tipo === 'entrata' ? '+' : '−';
      var conto = m.banca_id ? 'Banca' : (m.cassa_tipo === 'cassa_centrale' ? 'Cassa centrale' : (m.cassa_tipo === 'cassa_stazione' ? 'Cassa stazione' : '—'));
      var origine = '';
      if (m.origine === 'auto-anticipo-erogato') origine = ' [SBF↑]';
      else if (m.origine === 'auto-anticipo-rientro') origine = ' [SBF↓]';
      else if (m.origine === 'auto-anticipo-insoluto') origine = ' [SBF✗]';
      html += '<tr>';
      html += '<td>' + _fgFmtData(m.data) + '</td>';
      html += '<td>' + (m.tipo === 'entrata' ? 'Entrata' : 'Uscita') + '</td>';
      html += '<td>' + esc(m.descrizione) + esc(origine) + '</td>';
      html += '<td>' + esc(conto) + '</td>';
      html += '<td>' + esc(m.metodo || '—') + '</td>';
      html += '<td style="text-align:right" class="riga-importo ' + classImp + '">' + sign + ' ' + _fgFmtImporto(m.importo) + '</td>';
      html += '</tr>';
    });
    // Riga totale
    html += '<tr class="tbl-totale"><td colspan="5" style="text-align:right">SALDO NETTO MESE</td>';
    html += '<td style="text-align:right" class="riga-importo ' + (saldo >= 0 ? 'imp-pos' : 'imp-neg') + '">' + (saldo >= 0 ? '+' : '−') + ' ' + _fgFmtImporto(Math.abs(saldo)) + '</td></tr>';
    html += '</tbody></table>';
  }

  html += _fgStampaFooter();
  html += '<script>window.onload=function(){setTimeout(function(){window.print()},300)}</' + 'script>';
  html += '</body></html>';

  w.document.open();
  w.document.write(html);
  w.document.close();
}


// ═══════════════════════════════════════════════════════════════════════════
// PATCH v20260502i — RIEPILOGO PERIODO (KPI 2x2 + grafico barre giornaliero)
// ═══════════════════════════════════════════════════════════════════════════
// Pannello compatto sopra il calendario con:
//  - 4 KPI: entrate, uscite, saldo netto, n° movimenti
//  - Grafico SVG a barre verticali: una coppia entrate/uscite per ogni giorno
//    del periodo selezionato. Click su una barra → seleziona quel giorno.
// ═══════════════════════════════════════════════════════════════════════════


function _fgRenderRiepilogo(p, perGiorno) {
  // Calcolo totali periodo
  var totEnt = 0, totUsc = 0, nMov = 0;
  Object.keys(perGiorno).forEach(function(iso) {
    totEnt += perGiorno[iso].totEnt;
    totUsc += perGiorno[iso].totUsc;
    nMov += (perGiorno[iso].entrate || []).length + (perGiorno[iso].uscite || []).length;
  });
  var saldoNetto = totEnt - totUsc;

  // Genero serie giornaliera per il periodo (per barre)
  var giorniSerie = _fgSerieGiornaliera(p, perGiorno);

  var html = '<div style="background:var(--bg-card);border:0.5px solid var(--border);border-radius:8px;padding:12px;margin-bottom:14px">';

  // Layout 3 colonne: 2 KPI sx, 2 KPI centro, grafico dx (più largo)
  html += '<div style="display:grid;grid-template-columns:1fr 1fr 2fr;gap:10px">';

  // Colonna 1: Entrate + Uscite
  html += '<div style="display:flex;flex-direction:column;gap:6px">';
  html += '<div style="background:#EAF3DE;padding:8px 10px;border-radius:6px;border-left:3px solid #639922">';
  html += '<div style="font-size:9px;text-transform:uppercase;color:#27500A;letter-spacing:0.4px;font-weight:500">Entrate</div>';
  html += '<div style="font-family:var(--font-mono);font-size:16px;font-weight:500;color:#173404">+ ' + _fgFmtImporto(totEnt) + '</div>';
  html += '</div>';
  html += '<div style="background:#FCEBEB;padding:8px 10px;border-radius:6px;border-left:3px solid #A32D2D">';
  html += '<div style="font-size:9px;text-transform:uppercase;color:#791F1F;letter-spacing:0.4px;font-weight:500">Uscite</div>';
  html += '<div style="font-family:var(--font-mono);font-size:16px;font-weight:500;color:#501313">− ' + _fgFmtImporto(totUsc) + '</div>';
  html += '</div>';
  html += '</div>';

  // Colonna 2: Saldo + Movimenti
  html += '<div style="display:flex;flex-direction:column;gap:6px">';
  var saldoBg = saldoNetto >= 0 ? '#FAEEDA' : '#FCEBEB';
  var saldoBorder = saldoNetto >= 0 ? '#BA7517' : '#A32D2D';
  var saldoColor = saldoNetto >= 0 ? '#173404' : '#501313';
  var saldoLabelColor = saldoNetto >= 0 ? '#412402' : '#791F1F';
  html += '<div style="background:' + saldoBg + ';padding:8px 10px;border-radius:6px;border-left:3px solid ' + saldoBorder + '">';
  html += '<div style="font-size:9px;text-transform:uppercase;color:' + saldoLabelColor + ';letter-spacing:0.4px;font-weight:500">Saldo netto</div>';
  html += '<div style="font-family:var(--font-mono);font-size:16px;font-weight:500;color:' + saldoColor + '">' + (saldoNetto >= 0 ? '+ ' : '− ') + _fgFmtImporto(Math.abs(saldoNetto)) + '</div>';
  html += '</div>';
  html += '<div style="background:var(--bg);padding:8px 10px;border-radius:6px">';
  html += '<div style="font-size:9px;text-transform:uppercase;color:var(--text-muted);letter-spacing:0.4px;font-weight:500">Movimenti</div>';
  html += '<div style="font-family:var(--font-mono);font-size:16px;font-weight:500;color:var(--text)">' + nMov + '</div>';
  html += '</div>';
  html += '</div>';

  // Colonna 3: grafico barre
  html += '<div style="background:var(--bg);padding:8px 10px;border-radius:6px;display:flex;flex-direction:column;min-height:96px">';
  html += '<div style="font-size:9px;text-transform:uppercase;color:var(--text-muted);letter-spacing:0.4px;font-weight:500;margin-bottom:6px">Andamento ' + (_fgStato.modo === 'anno' ? 'mensile' : 'giornaliero') + '</div>';
  html += _fgRenderBarreGrafico(giorniSerie);
  html += '</div>';

  html += '</div>'; // chiude grid 3 colonne
  html += '</div>'; // chiude card
  return html;
}


// Serie aggregata per il grafico in base al modo
function _fgSerieGiornaliera(p, perGiorno) {
  var serie = [];
  if (_fgStato.modo === 'anno') {
    // Aggrega per mese
    var perMese = {};
    Object.keys(perGiorno).forEach(function(iso) {
      var mese = iso.substring(0, 7);
      if (!perMese[mese]) perMese[mese] = { ent: 0, usc: 0 };
      perMese[mese].ent += perGiorno[iso].totEnt;
      perMese[mese].usc += perGiorno[iso].totUsc;
    });
    var anno = _fgIsoToDate(p.daISO).getFullYear();
    for (var m = 1; m <= 12; m++) {
      var key = anno + '-' + String(m).padStart(2, '0');
      serie.push({
        label: _FG_MESI[m - 1].substring(0, 3),
        iso: key + '-15', // metà mese (per click)
        ent: (perMese[key] || {}).ent || 0,
        usc: (perMese[key] || {}).usc || 0
      });
    }
  } else {
    // Settimana o mese: una barra per giorno
    var inizio = _fgIsoToDate(p.daISO);
    var fine = _fgIsoToDate(p.aISO);
    var d = new Date(inizio);
    while (d <= fine) {
      var iso = _fgDateToIso(d);
      var dati = perGiorno[iso] || { totEnt: 0, totUsc: 0 };
      serie.push({
        label: String(d.getDate()),
        iso: iso,
        ent: dati.totEnt,
        usc: dati.totUsc
      });
      d.setDate(d.getDate() + 1);
    }
  }
  return serie;
}


// SVG barre verticali entrate (verde sopra zero) / uscite (rosso sotto zero)
function _fgRenderBarreGrafico(serie) {
  if (!serie.length) {
    return '<div style="font-size:11px;color:var(--text-muted);font-style:italic;text-align:center;padding:12px">Nessun dato</div>';
  }

  // Trovo max (entrate o uscite, in assoluto)
  var maxVal = 0;
  serie.forEach(function(s) {
    if (s.ent > maxVal) maxVal = s.ent;
    if (s.usc > maxVal) maxVal = s.usc;
  });
  if (maxVal <= 0) maxVal = 1; // evita div/0

  // Layout SVG
  var w = 600;
  var h = 70;
  var nBarre = serie.length;
  var slotW = w / nBarre;
  var barreW = Math.max(2, Math.min(slotW * 0.6, 14));
  var spacingX = (slotW - barreW) / 2;
  var middleY = h / 2;
  var maxBarH = (h / 2) - 4; // spazio per linea zero

  var svg = '<svg viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" style="width:100%;height:60px;flex:1">';

  // Linea zero (orizzontale tratteggiata)
  svg += '<line x1="0" y1="' + middleY + '" x2="' + w + '" y2="' + middleY + '" stroke="rgba(0,0,0,0.15)" stroke-width="0.5" stroke-dasharray="2,2"/>';

  // Barre
  serie.forEach(function(s, idx) {
    var x = idx * slotW + spacingX;
    var heEnt = (s.ent / maxVal) * maxBarH;
    var heUsc = (s.usc / maxVal) * maxBarH;

    if (heEnt > 0) {
      svg += '<rect x="' + x.toFixed(1) + '" y="' + (middleY - heEnt).toFixed(1) + '" width="' + barreW.toFixed(1) + '" height="' + heEnt.toFixed(1) + '" fill="#639922" rx="1" style="cursor:pointer" onclick="fgSelezionaGiorno(\'' + s.iso + '\')"><title>' + esc(s.label) + ' — Entrate: + ' + _fgFmtImporto(s.ent) + '</title></rect>';
    }
    if (heUsc > 0) {
      svg += '<rect x="' + x.toFixed(1) + '" y="' + middleY + '" width="' + barreW.toFixed(1) + '" height="' + heUsc.toFixed(1) + '" fill="#A32D2D" rx="1" style="cursor:pointer" onclick="fgSelezionaGiorno(\'' + s.iso + '\')"><title>' + esc(s.label) + ' — Uscite: − ' + _fgFmtImporto(s.usc) + '</title></rect>';
    }
  });

  svg += '</svg>';

  // Etichette: prima, metà, ultima
  var html = svg;
  html += '<div style="display:flex;justify-content:space-between;font-size:9px;color:var(--text-muted);margin-top:2px;padding:0 2px">';
  if (serie.length >= 3) {
    html += '<span>' + esc(serie[0].label) + '</span>';
    html += '<span>' + esc(serie[Math.floor(serie.length / 2)].label) + '</span>';
    html += '<span>' + esc(serie[serie.length - 1].label) + '</span>';
  } else if (serie.length === 2) {
    html += '<span>' + esc(serie[0].label) + '</span><span>' + esc(serie[1].label) + '</span>';
  } else if (serie.length === 1) {
    html += '<span>' + esc(serie[0].label) + '</span>';
  }
  html += '</div>';

  return html;
}


// ═══════════════════════════════════════════════════════════════════════════
// PATCH v20260503d — VISTA FULLSCREEN GIORNO + MODIFICA/ELIMINA MOVIMENTI
// ═══════════════════════════════════════════════════════════════════════════
// Modale a tutto schermo per visualizzare/gestire un singolo giorno con
// più spazio. Include navigazione ◀ ▶ giorno per giorno, modifica e
// eliminazione di movimenti manuali (origine='manuale').
// I movimenti automatici (auto-anticipo-*) sono read-only.
// ═══════════════════════════════════════════════════════════════════════════


var _fgFullscreenGiornoIso = null;


async function fgApriFullscreenGiorno(iso) {
  _fgFullscreenGiornoIso = iso || _fgStato.giornoSelezionato;
  await _fgRenderFullscreen();
}


function fgChiudiFullscreen() {
  var ov = document.getElementById('fg-fullscreen-overlay');
  if (ov) ov.remove();
  _fgFullscreenGiornoIso = null;
  // Re-render foglio sotto per riflettere eventuali modifiche
  if (typeof caricaFoglioGiornale === 'function') caricaFoglioGiornale();
}


async function fgFullscreenNavigaGiorno(direzione) {
  if (!_fgFullscreenGiornoIso) return;
  var d = _fgIsoToDate(_fgFullscreenGiornoIso);
  d.setDate(d.getDate() + direzione);
  _fgFullscreenGiornoIso = _fgDateToIso(d);
  // Aggiorno anche il giorno selezionato del foglio sotto
  _fgStato.giornoSelezionato = _fgFullscreenGiornoIso;
  await _fgRenderFullscreen();
}


async function _fgRenderFullscreen() {
  var iso = _fgFullscreenGiornoIso;
  if (!iso) return;

  // Carico movimenti del giorno
  var movimenti = await _fgCaricaMovimenti(iso, iso);
  var dati = { entrate: [], uscite: [], totEnt: 0, totUsc: 0 };
  movimenti.forEach(function(m) {
    if (m.tipo === 'entrata') {
      dati.entrate.push(m);
      dati.totEnt += Number(m.importo || 0);
    } else {
      dati.uscite.push(m);
      dati.totUsc += Number(m.importo || 0);
    }
  });

  var d = _fgIsoToDate(iso);
  var labelGiorno = _FG_GIORNI_FULL[d.getDay()] + ' ' + d.getDate() + ' ' + _FG_MESI[d.getMonth()] + ' ' + d.getFullYear();
  var saldo = dati.totEnt - dati.totUsc;
  var nMov = dati.entrate.length + dati.uscite.length;

  // Rimuovo overlay esistente se c'è (re-render)
  var existing = document.getElementById('fg-fullscreen-overlay');
  if (existing) existing.remove();

  var html = '<div id="fg-fullscreen-overlay" style="position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.45);z-index:99998;display:flex;align-items:center;justify-content:center;padding:20px" onclick="if(event.target===this)fgChiudiFullscreen()">';
  html += '<div style="background:white;border-radius:12px;width:100%;max-width:1400px;height:calc(100vh - 40px);display:flex;flex-direction:column;box-shadow:0 16px 48px rgba(0,0,0,0.35);overflow:hidden">';

  // Header fullscreen
  html += '<div style="padding:16px 20px;border-bottom:0.5px solid var(--border);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;background:#FAF8F2">';

  // Lato sx: titolo + nav giorni
  html += '<div style="display:flex;align-items:center;gap:10px">';
  html += '<button onclick="fgFullscreenNavigaGiorno(-1)" style="font-size:16px;padding:6px 12px;background:white;border:0.5px solid var(--border);border-radius:6px;cursor:pointer">◀</button>';
  html += '<div>';
  html += '<div style="font-size:18px;font-weight:500;color:var(--text)">' + esc(labelGiorno) + '</div>';
  html += '<div style="font-size:12px;color:var(--text-muted);margin-top:2px">' + nMov + ' movimenti · click ◀ ▶ per cambiare giorno</div>';
  html += '</div>';
  html += '<button onclick="fgFullscreenNavigaGiorno(1)" style="font-size:16px;padding:6px 12px;background:white;border:0.5px solid var(--border);border-radius:6px;cursor:pointer">▶</button>';
  html += '</div>';

  // Lato dx: bottoni azione + chiudi
  html += '<div style="display:flex;gap:8px;align-items:center">';
  if (_fgPuoRegistrare()) {
    html += '<button onclick="fgApriModaleEntrata(\'' + iso + '\')" style="font-size:12px;padding:8px 14px;background:#27500A;color:white;border:none;border-radius:6px;cursor:pointer;font-weight:500">+ Entrata</button>';
    html += '<button onclick="fgApriModaleUscita(\'' + iso + '\')" style="font-size:12px;padding:8px 14px;background:#A32D2D;color:white;border:none;border-radius:6px;cursor:pointer;font-weight:500">+ Uscita</button>';
  }
  html += '<button onclick="fgChiudiFullscreen()" title="Chiudi vista espansa" style="font-size:14px;padding:8px 12px;background:white;border:0.5px solid var(--border);border-radius:6px;cursor:pointer">✕</button>';
  html += '</div>';
  html += '</div>'; // fine header

  // KPI 4 colonne
  html += '<div style="padding:14px 20px;background:var(--bg);border-bottom:0.5px solid var(--border);display:grid;grid-template-columns:repeat(4,1fr);gap:10px">';
  html += '<div style="background:white;padding:10px 14px;border-radius:6px;border-left:3px solid #639922">';
  html += '<div style="font-size:10px;text-transform:uppercase;color:#27500A;letter-spacing:0.4px;font-weight:500">Entrate</div>';
  html += '<div style="font-family:var(--font-mono);font-size:18px;font-weight:500;color:#173404;margin-top:2px">+ ' + _fgFmtImporto(dati.totEnt) + '</div></div>';
  html += '<div style="background:white;padding:10px 14px;border-radius:6px;border-left:3px solid #A32D2D">';
  html += '<div style="font-size:10px;text-transform:uppercase;color:#791F1F;letter-spacing:0.4px;font-weight:500">Uscite</div>';
  html += '<div style="font-family:var(--font-mono);font-size:18px;font-weight:500;color:#501313;margin-top:2px">− ' + _fgFmtImporto(dati.totUsc) + '</div></div>';
  var saldoBg = saldo >= 0 ? '#BA7517' : '#A32D2D';
  var saldoColor = saldo >= 0 ? '#173404' : '#501313';
  html += '<div style="background:white;padding:10px 14px;border-radius:6px;border-left:3px solid ' + saldoBg + '">';
  html += '<div style="font-size:10px;text-transform:uppercase;color:' + (saldo >= 0 ? '#412402' : '#791F1F') + ';letter-spacing:0.4px;font-weight:500">Saldo netto</div>';
  html += '<div style="font-family:var(--font-mono);font-size:18px;font-weight:500;color:' + saldoColor + ';margin-top:2px">' + (saldo >= 0 ? '+ ' : '− ') + _fgFmtImporto(Math.abs(saldo)) + '</div></div>';
  html += '<div style="background:white;padding:10px 14px;border-radius:6px;border-left:3px solid #185FA5">';
  html += '<div style="font-size:10px;text-transform:uppercase;color:#0C447C;letter-spacing:0.4px;font-weight:500">Movimenti</div>';
  html += '<div style="font-family:var(--font-mono);font-size:18px;font-weight:500;color:#0C447C;margin-top:2px">' + nMov + '</div></div>';
  html += '</div>';

  // Body: 2 colonne grandi entrate/uscite
  html += '<div style="flex:1;overflow-y:auto;padding:18px 20px">';

  if (nMov === 0) {
    html += '<div style="text-align:center;padding:60px 20px;color:var(--text-muted);font-style:italic;font-size:14px">';
    html += 'Nessun movimento registrato in questo giorno.';
    if (_fgPuoRegistrare()) {
      html += '<br/><br/>Usa i bottoni <strong>+ Entrata</strong> o <strong>+ Uscita</strong> in alto a destra per registrare un movimento.';
    }
    html += '</div>';
  } else {
    html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:18px">';

    // Colonna entrate
    html += '<div>';
    html += '<div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:10px;padding:0 4px">';
    html += '<div style="font-size:12px;text-transform:uppercase;color:#27500A;font-weight:600;letter-spacing:0.5px">▼ Entrate (' + dati.entrate.length + ')</div>';
    html += '<div style="font-family:var(--font-mono);font-size:14px;font-weight:600;color:#173404">+ ' + _fgFmtImporto(dati.totEnt) + ' €</div>';
    html += '</div>';
    if (dati.entrate.length === 0) {
      html += '<div style="font-size:12px;color:var(--text-muted);font-style:italic;padding:20px;text-align:center;background:var(--bg);border-radius:6px">Nessuna entrata</div>';
    } else {
      dati.entrate.forEach(function(m) {
        html += _fgRenderRigaMovimentoFs(m, 'entrata');
      });
    }
    html += '</div>';

    // Colonna uscite
    html += '<div>';
    html += '<div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:10px;padding:0 4px">';
    html += '<div style="font-size:12px;text-transform:uppercase;color:#791F1F;font-weight:600;letter-spacing:0.5px">▼ Uscite (' + dati.uscite.length + ')</div>';
    html += '<div style="font-family:var(--font-mono);font-size:14px;font-weight:600;color:#501313">− ' + _fgFmtImporto(dati.totUsc) + ' €</div>';
    html += '</div>';
    if (dati.uscite.length === 0) {
      html += '<div style="font-size:12px;color:var(--text-muted);font-style:italic;padding:20px;text-align:center;background:var(--bg);border-radius:6px">Nessuna uscita</div>';
    } else {
      dati.uscite.forEach(function(m) {
        html += _fgRenderRigaMovimentoFs(m, 'uscita');
      });
    }
    html += '</div>';

    html += '</div>'; // fine grid 2 colonne
  }

  html += '</div>'; // fine body

  // Footer fisso con saldo grande
  if (nMov > 0) {
    html += '<div style="padding:14px 20px;background:' + (saldo >= 0 ? '#FAEEDA' : '#FCEBEB') + ';border-top:1px solid ' + (saldo >= 0 ? '#BA7517' : '#A32D2D') + ';display:flex;justify-content:space-between;align-items:center">';
    html += '<span style="font-size:13px;color:' + (saldo >= 0 ? '#633806' : '#791F1F') + ';font-weight:500">Saldo netto giornata</span>';
    html += '<span style="font-family:var(--font-mono);font-size:20px;font-weight:600;color:' + saldoColor + '">' + (saldo >= 0 ? '+ ' : '− ') + _fgFmtImporto(Math.abs(saldo)) + ' €</span>';
    html += '</div>';
  }

  html += '</div>'; // fine modal box
  html += '</div>'; // fine overlay

  document.body.insertAdjacentHTML('beforeend', html);
}


// Render riga movimento per fullscreen (più ricco, con bottoni modifica/elimina)
function _fgRenderRigaMovimentoFs(m, tipo) {
  var bg, borderL, amountColor;
  if (tipo === 'entrata') {
    bg = '#EAF3DE'; borderL = '#639922'; amountColor = '#173404';
  } else {
    bg = '#FCEBEB'; borderL = '#A32D2D'; amountColor = '#501313';
  }
  // Override per movimenti SBF auto
  var isAuto = m.origine && m.origine.indexOf('auto-') === 0;
  if (isAuto) {
    bg = '#E6F1FB'; borderL = '#185FA5'; amountColor = '#0C447C';
  }
  var sign = tipo === 'entrata' ? '+ ' : '− ';

  // Tag origine
  var tagHtml = '';
  if (m.origine === 'auto-anticipo-erogato') {
    tagHtml = '<span style="background:#BFDFF7;color:#0C447C;font-size:10px;padding:2px 6px;border-radius:3px;font-weight:600;margin-left:6px">anticipo SBF</span>';
  } else if (m.origine === 'auto-anticipo-rientro') {
    tagHtml = '<span style="background:#BFDFF7;color:#0C447C;font-size:10px;padding:2px 6px;border-radius:3px;font-weight:600;margin-left:6px">rientro SBF</span>';
  } else if (m.origine === 'auto-anticipo-insoluto') {
    tagHtml = '<span style="background:#F7C1C1;color:#791F1F;font-size:10px;padding:2px 6px;border-radius:3px;font-weight:600;margin-left:6px">insoluto SBF</span>';
  }

  var contoLabel = m.banca_id ? 'Banca' : (m.cassa_tipo === 'cassa_centrale' ? 'Cassa centrale' : (m.cassa_tipo === 'cassa_stazione' ? 'Cassa stazione' : '—'));

  var html = '<div style="background:' + bg + ';border-left:4px solid ' + borderL + ';border-radius:0 8px 8px 0;padding:12px 14px;font-size:13px;margin-bottom:8px">';
  html += '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px">';
  // Lato sx: descrizione + meta + note
  html += '<div style="flex:1;min-width:0">';
  html += '<div style="font-weight:500;line-height:1.3">' + esc(m.descrizione) + tagHtml + '</div>';
  html += '<div style="font-size:11px;color:var(--text-muted);margin-top:4px">';
  html += esc(contoLabel);
  if (m.metodo) html += ' · ' + esc(m.metodo);
  html += '</div>';
  if (m.note) {
    html += '<div style="font-size:11px;color:var(--text-muted);margin-top:4px;font-style:italic;background:rgba(255,255,255,0.5);padding:4px 8px;border-radius:4px">📝 ' + esc(m.note) + '</div>';
  }
  html += '</div>';
  // Lato dx: importo + bottoni azione
  html += '<div style="text-align:right;flex-shrink:0">';
  html += '<div style="font-family:var(--font-mono);font-weight:600;font-size:15px;color:' + amountColor + '">' + sign + _fgFmtImporto(m.importo) + ' €</div>';
  if (!isAuto && _fgPuoRegistrare()) {
    html += '<div style="display:flex;gap:4px;justify-content:flex-end;margin-top:6px">';
    html += '<button onclick="fgModificaMovimento(\'' + m.id + '\')" title="Modifica movimento" style="font-size:11px;padding:3px 8px;background:white;border:0.5px solid var(--border);border-radius:4px;cursor:pointer">✏️</button>';
    html += '<button onclick="fgEliminaMovimento(\'' + m.id + '\')" title="Elimina movimento" style="font-size:11px;padding:3px 8px;background:white;border:0.5px solid #A32D2D;color:#A32D2D;border-radius:4px;cursor:pointer">🗑️</button>';
    html += '</div>';
  } else if (isAuto) {
    html += '<div style="font-size:9px;color:var(--text-muted);font-style:italic;margin-top:4px" title="Generato automaticamente dal sistema">🔒 auto</div>';
  }
  html += '</div>';
  html += '</div>';
  html += '</div>';
  return html;
}


// ────────────────────────────────────────────────────────────────────────
// MODIFICA movimento manuale
// ────────────────────────────────────────────────────────────────────────
async function fgModificaMovimento(movId) {
  if (!_fgPuoRegistrare()) { if (typeof toast === 'function') toast('Permesso negato'); return; }
  if (!movId) return;

  // Carico movimento
  var resM = await sb.from('foglio_giornale_movimenti').select('*').eq('id', movId).single();
  if (resM.error || !resM.data) { if (typeof toast === 'function') toast('Movimento non trovato'); return; }
  var m = resM.data;

  if (m.origine && m.origine.indexOf('auto-') === 0) {
    if (typeof toast === 'function') toast('Movimento automatico, non modificabile');
    return;
  }

  // Carico banche se non in cache
  if (!_fgListaBanche) {
    var banchRes = await sb.from('banche_istituti').select('id,nome').order('nome');
    _fgListaBanche = banchRes.data || [];
  }

  // Costruisco modale modifica (semplice: importo + descrizione + conto + metodo + note)
  // Le riconciliazioni con fatture/ordini NON le tocco (per ora)
  var html = '<div style="max-width:560px;width:100%">';
  html += '<div style="font-size:15px;font-weight:500;margin-bottom:12px;color:' + (m.tipo === 'entrata' ? '#27500A' : '#791F1F') + '">';
  html += '✏️ Modifica ' + (m.tipo === 'entrata' ? 'entrata' : 'uscita') + ' del ' + _fgFmtData(m.data);
  html += '</div>';

  html += '<div style="background:var(--bg);padding:12px;border-radius:6px;margin-bottom:12px">';
  html += '<div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:10px">';

  html += '<div><label style="display:block;font-size:11px;color:var(--text-muted);margin-bottom:4px;font-weight:500">Data</label>';
  html += '<input type="date" id="fg-mod-edit-data" value="' + esc(m.data || '') + '" style="width:100%;font-size:12px;padding:6px 8px;border:0.5px solid var(--border);border-radius:4px"/></div>';

  html += '<div><label style="display:block;font-size:11px;color:var(--text-muted);margin-bottom:4px;font-weight:500">Importo €</label>';
  html += '<input type="number" step="0.01" min="0.01" id="fg-mod-edit-importo" value="' + Number(m.importo).toFixed(2) + '" style="width:100%;font-family:var(--font-mono);font-weight:500;font-size:13px;padding:6px 10px;border:0.5px solid var(--border);border-radius:4px"/></div>';

  // Conto: precompilo
  var contoCorrente = '';
  if (m.banca_id) contoCorrente = 'banca:' + m.banca_id;
  else if (m.cassa_tipo) contoCorrente = 'cassa:' + m.cassa_tipo;

  html += '<div><label style="display:block;font-size:11px;color:var(--text-muted);margin-bottom:4px;font-weight:500">Conto</label>';
  html += '<select id="fg-mod-edit-conto" style="width:100%;font-size:12px;padding:6px 10px;border:0.5px solid var(--border);border-radius:4px">';
  html += '<option value="">— scegli —</option>';
  _fgListaBanche.forEach(function(b) {
    var sel = ('banca:' + b.id) === contoCorrente ? ' selected' : '';
    html += '<option value="banca:' + esc(b.id) + '"' + sel + '>' + esc(b.nome) + '</option>';
  });
  html += '<option value="cassa:cassa_centrale"' + (contoCorrente === 'cassa:cassa_centrale' ? ' selected' : '') + '>Cassa centrale</option>';
  html += '<option value="cassa:cassa_stazione"' + (contoCorrente === 'cassa:cassa_stazione' ? ' selected' : '') + '>Cassa stazione</option>';
  html += '</select></div>';

  html += '<div><label style="display:block;font-size:11px;color:var(--text-muted);margin-bottom:4px;font-weight:500">Metodo</label>';
  html += '<select id="fg-mod-edit-metodo" style="width:100%;font-size:12px;padding:6px 10px;border:0.5px solid var(--border);border-radius:4px">';
  ['bonifico','riba','contanti','assegno','pos','altro'].forEach(function(opt) {
    var sel = m.metodo === opt ? ' selected' : '';
    html += '<option value="' + opt + '"' + sel + '>' + opt.charAt(0).toUpperCase() + opt.slice(1) + '</option>';
  });
  html += '</select></div>';

  html += '</div></div>';

  // 09/10 — movimento del ramo fotovoltaico: l'IVA serve a ricalcolare l'imponibile
  if (m.causale_investimento_id) {
    html += '<div style="background:#FFF7E0;border-left:4px solid #BA7517;border-radius:0 6px 6px 0;padding:9px 12px;margin-bottom:12px;display:flex;gap:12px;align-items:center;flex-wrap:wrap">';
    html += '<div><label style="display:block;font-size:11px;color:#854F0B;margin-bottom:4px;font-weight:600">IVA %</label>';
    html += '<input type="number" step="0.1" min="0" id="fg-mod-edit-iva" value="' + (m.aliquota_iva != null ? Number(m.aliquota_iva) : 10) + '" style="width:90px;font-family:var(--font-mono);font-size:13px;padding:6px 8px;border:0.5px solid var(--border);border-radius:4px;text-align:right"/></div>';
    html += '<div style="font-size:11px;color:#412402;flex:1;min-width:200px">Movimento del ramo fotovoltaico: salvando, l\'imponibile si ricalcola dall\'importo e dall\'IVA. In Investimenti conta l\'imponibile.</div>';
    html += '</div>';
  }

  html += '<div><label style="display:block;font-size:11px;color:var(--text-muted);margin-bottom:4px;font-weight:500">Descrizione *</label>';
  html += '<input type="text" id="fg-mod-edit-descrizione" value="' + esc(m.descrizione || '') + '" style="width:100%;font-size:12px;padding:6px 10px;border:0.5px solid var(--border);border-radius:4px"/></div>';

  html += '<div style="margin-top:10px"><label style="display:block;font-size:11px;color:var(--text-muted);margin-bottom:4px;font-weight:500">Note</label>';
  html += '<textarea id="fg-mod-edit-note" rows="2" style="width:100%;font-size:12px;padding:6px 10px;border:0.5px solid var(--border);border-radius:4px;resize:vertical">' + esc(m.note || '') + '</textarea></div>';

  if ((m.fatture_collegate_count || 0) > 0 || (m.ordini_collegati_count || 0) > 0) {
    html += '<div style="background:#FAEEDA;border-left:3px solid #BA7517;padding:8px 12px;font-size:11px;color:#412402;margin-top:10px;border-radius:0 4px 4px 0">⚠ Movimento collegato a fatture/ordini: data, metodo e importo vengono riportati sul pagamento fornitore collegato. Se le fatture collegate sono piu\' di una, l\'importo non si puo\' cambiare qui: elimina il movimento e registralo di nuovo.</div>';
  }

  html += '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px;padding-top:12px;border-top:0.5px solid var(--border)">';
  html += '<button onclick="chiudiModal()" style="font-size:12px;padding:6px 14px;background:transparent;border:0.5px solid var(--border);border-radius:4px;cursor:pointer">Annulla</button>';
  html += '<button onclick="_fgConfermaModificaMovimento(\'' + movId + '\')" style="font-size:12px;padding:6px 14px;background:#185FA5;color:white;border:none;border-radius:4px;cursor:pointer;font-weight:500">Salva modifiche</button>';
  html += '</div>';

  html += '</div>';

  apriModal(html);
}


async function _fgConfermaModificaMovimento(movId) {
  var dataNuova = (document.getElementById('fg-mod-edit-data') || {}).value || '';
  var importo = parseFloat(document.getElementById('fg-mod-edit-importo').value) || 0;
  var conto = document.getElementById('fg-mod-edit-conto').value;
  var metodo = document.getElementById('fg-mod-edit-metodo').value;
  var descrizione = (document.getElementById('fg-mod-edit-descrizione').value || '').trim();
  var note = (document.getElementById('fg-mod-edit-note').value || '').trim() || null;

  if (importo <= 0) { alert('⚠ Inserisci un importo > 0'); return; }
  if (!descrizione) { alert('⚠ Inserisci la descrizione'); return; }
  if (!dataNuova) { alert('⚠ Inserisci la data'); return; }

  var banca_id = null, cassa_tipo = null;
  if (conto.indexOf('banca:') === 0) banca_id = conto.substring(6);
  else if (conto.indexOf('cassa:') === 0) cassa_tipo = conto.substring(6);

  // Pagamenti fornitore collegati a questo movimento (nati dalla registrazione dell'uscita)
  var resPag = await sb.from('pagamenti_fornitori').select('id,importo,fattura_ricevuta_id').eq('movimento_foglio_id', movId);
  var pagColl = (resPag.data || []);
  var resOld = await sb.from('foglio_giornale_movimenti').select('importo,data').eq('id', movId).single();
  var importoVecchio = resOld.data ? Number(resOld.data.importo) : importo;
  var importoCambiato = Math.abs(importoVecchio - importo) > 0.005;
  if (importoCambiato && pagColl.length > 1) {
    alert('⚠ Questo movimento salda ' + pagColl.length + ' fatture fornitore: l\'importo non si puo\' cambiare qui.\nElimina il movimento e registralo di nuovo con gli importi giusti.');
    return;
  }

  var updMov = {
    data: dataNuova,
    importo: importo,
    descrizione: descrizione,
    banca_id: banca_id,
    cassa_tipo: cassa_tipo,
    metodo: metodo,
    note: note
  };
  // 09/10 — ramo fotovoltaico: imponibile ricalcolato dal nuovo importo
  var elIva = document.getElementById('fg-mod-edit-iva');
  if (elIva) {
    var ivaN = parseFloat(elIva.value);
    if (!isFinite(ivaN) || ivaN < 0) { alert('⚠ Aliquota IVA non valida'); return; }
    updMov.aliquota_iva = ivaN;
    updMov.imponibile = Math.round((importo / (1 + ivaN / 100)) * 100) / 100;
  }
  var resU = await sb.from('foglio_giornale_movimenti').update(updMov).eq('id', movId);

  if (resU.error) { alert('Errore aggiornamento: ' + resU.error.message); console.error(resU.error); return; }

  // Propago al pagamento fornitore collegato: data, modalita' e (se una sola fattura) importo
  if (pagColl.length > 0) {
    var modalitaPag = (metodo === 'riba' || metodo === 'assegno') ? metodo : 'bonifico';
    var updPag = { data_pagamento: dataNuova, modalita: modalitaPag };
    if (importoCambiato && pagColl.length === 1) updPag.importo = importo;
    var resPU = await sb.from('pagamenti_fornitori').update(updPag).eq('movimento_foglio_id', movId);
    if (resPU.error) console.warn('[fg] aggiornamento pagamenti_fornitori:', resPU.error.message);
    // data pagamento sugli ordini che questo movimento aveva marcato pagati
    var fattIds = pagColl.map(function(p){ return p.fattura_ricevuta_id; }).filter(Boolean);
    if (fattIds.length) {
      await sb.from('ordini').update({ data_pagamento_fornitore: dataNuova }).in('fattura_ricevuta_id', fattIds).eq('pagato_fornitore', true);
    }
  }

  if (typeof _auditLog === 'function') {
    _auditLog('foglio_giornale', 'foglio_giornale_movimenti', 'Modifica movimento ' + movId.substring(0,8) + ' nuovo importo ' + _fgFmtImporto(importo));
  }

  if (typeof toast === 'function') toast('✓ Movimento aggiornato');
  chiudiModal();

  // Re-render fullscreen e foglio sotto
  if (_fgFullscreenGiornoIso) await _fgRenderFullscreen();
  if (typeof caricaFoglioGiornale === 'function') caricaFoglioGiornale();
}


// ────────────────────────────────────────────────────────────────────────
// ELIMINA movimento manuale (con conferma + cleanup riconciliazioni)
// ────────────────────────────────────────────────────────────────────────
async function fgEliminaMovimento(movId) {
  if (!_fgPuoRegistrare()) { if (typeof toast === 'function') toast('Permesso negato'); return; }
  if (!movId) return;

  // Carico movimento per verifica
  var resM = await sb.from('foglio_giornale_movimenti').select('id,tipo,importo,descrizione,origine').eq('id', movId).single();
  if (resM.error || !resM.data) { if (typeof toast === 'function') toast('Movimento non trovato'); return; }
  var m = resM.data;

  if (m.origine && m.origine.indexOf('auto-') === 0) {
    if (typeof toast === 'function') toast('Movimento automatico, non eliminabile');
    return;
  }

  if (!confirm('Vuoi davvero eliminare questo movimento?\n\n' +
      (m.tipo === 'entrata' ? 'Entrata' : 'Uscita') + ' di € ' + _fgFmtImporto(m.importo) +
      '\n"' + m.descrizione + '"\n\nL\'operazione non è reversibile. Vengono tolti anche il pagamento fornitore collegato e le riconciliazioni: le fatture/ordini tornano "da pagare".')) return;

  // Cosa aveva saldato questo movimento (per rimettere "da pagare" dopo la cancellazione)
  var resRic = await sb.from('foglio_giornale_riconciliazioni').select('ordine_id,fattura_ricevuta_id').eq('movimento_id', movId);
  var ricRows = resRic.data || [];
  var ordiniModoD = ricRows.map(function(r){ return r.ordine_id; }).filter(Boolean);
  var fattureColl = ricRows.map(function(r){ return r.fattura_ricevuta_id; }).filter(Boolean);
  var resPag = await sb.from('pagamenti_fornitori').select('id,fattura_ricevuta_id').eq('movimento_foglio_id', movId);
  (resPag.data || []).forEach(function(p){ if (p.fattura_ricevuta_id && fattureColl.indexOf(p.fattura_ricevuta_id) < 0) fattureColl.push(p.fattura_ricevuta_id); });

  // 1) pagamenti fornitore nati da questo movimento
  var resPD = await sb.from('pagamenti_fornitori').delete().eq('movimento_foglio_id', movId);
  if (resPD.error) { alert('Errore: non riesco a togliere il pagamento fornitore collegato: ' + resPD.error.message); return; }

  // 2) riconciliazioni (CASCADE dovrebbe farlo da DB ma sicurezza in più)
  var resR = await sb.from('foglio_giornale_riconciliazioni').delete().eq('movimento_id', movId);
  if (resR.error) console.warn('[fgElimina] errore pulizia riconciliazioni:', resR.error);

  // 3) movimento
  var resD = await sb.from('foglio_giornale_movimenti').delete().eq('id', movId);
  if (resD.error) { alert('Errore eliminazione: ' + resD.error.message); console.error(resD.error); return; }

  // 4) fatture che tornano con residuo > 0 → i loro ordini tornano "da pagare"
  if (fattureColl.length) {
    var saldi = await sb.from('v_fatture_ricevute_saldi').select('id,saldo_residuo').in('id', fattureColl);
    var riaperte = (saldi.data || []).filter(function(f){ return Number(f.saldo_residuo) > 0.01; }).map(function(f){ return f.id; });
    if (riaperte.length) {
      var u1 = await sb.from('ordini').update({ pagato_fornitore: false, data_pagamento_fornitore: null }).in('fattura_ricevuta_id', riaperte);
      if (u1.error) console.warn('[fgElimina] ordini da fatture:', u1.error.message);
    }
  }
  // 5) ordini pagati direttamente (modo D) → "da pagare"
  if (ordiniModoD.length) {
    var u2 = await sb.from('ordini').update({ pagato_fornitore: false, data_pagamento_fornitore: null }).in('id', ordiniModoD);
    if (u2.error) console.warn('[fgElimina] ordini modo D:', u2.error.message);
  }

  if (typeof _auditLog === 'function') {
    _auditLog('foglio_giornale', 'foglio_giornale_movimenti', 'Eliminato movimento ' + movId.substring(0,8) + ' (' + m.tipo + ' ' + _fgFmtImporto(m.importo) + ' €)');
  }

  if (typeof toast === 'function') toast('🗑️ Movimento eliminato');

  // Re-render fullscreen e foglio sotto
  if (_fgFullscreenGiornoIso) await _fgRenderFullscreen();
  if (typeof caricaFoglioGiornale === 'function') caricaFoglioGiornale();
}


// Listener ESC per chiudere fullscreen
document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape' && document.getElementById('fg-fullscreen-overlay')) {
    fgChiudiFullscreen();
  }
});
