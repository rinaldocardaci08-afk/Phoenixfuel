// ═══════════════════════════════════════════════════════════════════
// v20261230a — aggancio a fattura esistente: finestra con i conti e importo
//              della fattura aggiornato insieme all'aggancio (prima restava
//              quello vecchio e il residuo usciva sbagliato)
// v20260803a — la query madre porta anche la base di carico, oltre a cliente,
//              sede di scarico e destinazione
// pf-debito-fornitori.js — QUERY MADRE del DEBITO FORNITORI
// v20260724a — sugli ordini di fatture con acconti sono esposti anche
//   fattPagatoVal (acconti versati) e fattResiduo (residuo della fattura),
//   così elenchi e stampa mostrano il debito residuo senza ricalcoli.
// v20260723d — FIDO SEMPRE DAGLI ORDINI (direttiva Rinaldo, ripristinata):
//   l'esposizione è Σ totale IVA inc. degli ORDINI ancora vivi (non pagati e
//   non su fattura saldata) MENO gli acconti registrati sulle fatture aperte.
//   L'importo DICHIARATO della fattura NON entra mai nel fido: l'ordine pesa
//   dal momento in cui esiste (just in time), la fattura porta solo numero e
//   scadenza, il pagamento libera. Gli scarti dichiarato↔ordini restano
//   visibili SOLO nell'override quadratura. (v20260723c aveva fatto seguire
//   al fido il dichiarato: direttiva violata, annullata qui.)
// v20260723c — FIX FIDO (squadratura segnalata da Rinaldo su Q8): una fattura
//   agganciata a ordini TUTTI flag-pagati (pagato_fornitore, es. avvio dati)
//   è un debito GIÀ ESTINTO anche se nessun pagamento è registrato in
//   pagamenti_fornitori — prima rientrava nell'esposizione a pieno residuo,
//   gonfiando il fido occupato dell'importo della fattura. Ora saldata=true.
// v20260723b — ogni ordine è arricchito anche con numeroFattura e fattSaldata
//   della fattura a cui è agganciato: così le viste mostrano il numero in riga
//   (come in Consegne clienti) senza un elenco fatture separato.
// v20260723a
//
// REGOLA QUERY MADRE (costituzionale, Rinaldo): una sola query per dominio,
// da cui DERIVANO tutte le viste come rami con parametri. Niente query
// disgiunte da riconciliare a mano: i numeri combaciano per costruzione.
//
// Questo modulo è l'UNICO punto del programma che legge il debito fornitori.
// Consumatori (rami): estratto conto fornitore, scadenzario/Fatture Fornitori,
// linguetta Senza fattura, pannello fido in dashboard, scheda fornitori.
// I moduli non ancora convertiti sono elencati in QUERY_MADRI_PHOENIXFUEL.md.
//
// REGOLE INCORPORATE (una volta sola, qui):
//   • PERIMETRO: tutti gli ordini dei fornitori in ANAGRAFICA, dal 1° gennaio
//     dell'anno precedente. NESSUN filtro su tipo_ordine: un ordine fornitore
//     è un debito qualunque sia il luogo di scarico (deposito, Oppido,
//     consegna diretta dal cliente). Phoenix non è in anagrafica → esce da sé.
//   • SCADENZA: pfScadenzaFornitore — giorni SEMPRE da fornitori.giorni_pagamento
//     (mai dall'ordine), la data_scadenza della fattura prevale, sab/dom → lunedì.
//   • IMPORTI: imponibile = costo_litro × litri; totale = imponibile × (1+iva/100),
//     iva default 22. Il fido si calcola sul totale IVA compresa.
//   • PAGINAZIONE: _pfFetchAllPages sempre (tabella che cresce).
//
// USO:
//   var d = await pfDebitoDati();          // cache di sessione
//   var d = await pfDebitoDati(true);      // ricarica forzata
//   pfDebitoInvalida();                    // da chiamare DOPO OGNI SCRITTURA
//                                          // su ordini/fatture_ricevute/pagamenti_fornitori
// Restituisce { fornitori, fornitoriMap, ordini, fatture, pagamenti }:
//   ordini  arricchiti: imponibile, totale, scadenza, pagato, fatturaId (+ campi grezzi)
//   fatture arricchite: totale, pagato, nPag, ultimoPag, residuo, saldata, ordini[]
// ═══════════════════════════════════════════════════════════════════

var _dfCache = null;

// ── Regola di scadenza UNICA (spostata qui da pf-estratto-fornitore.js;
//    la usano anche pf-finanze.js e pf-scadenzario-fornitori.js) ──
function pfScadenzaFornitore(dataOrdine, ggFornitore, dataScadenzaFattura) {
  var base = dataScadenzaFattura ? String(dataScadenzaFattura).slice(0, 10) : null;
  if (!base) {
    if (!dataOrdine) return null;
    var d = new Date(String(dataOrdine).slice(0, 10) + 'T12:00:00');
    d.setDate(d.getDate() + Number(ggFornitore || 30));
    base = d.toISOString().slice(0, 10);
  }
  var x = new Date(base + 'T12:00:00');
  var g = x.getDay();
  if (g === 6) x.setDate(x.getDate() + 2);
  if (g === 0) x.setDate(x.getDate() + 1);
  return x.toISOString().slice(0, 10);
}

function pfDebitoInvalida() { _dfCache = null; }

async function pfDebitoDati(force) {
  if (_dfCache && !force) return _dfCache;

  var da = (new Date().getFullYear() - 1) + '-01-01';
  var r = await Promise.all([
    sb.from('fornitori').select('id,nome,fido_massimo,giorni_pagamento,colore').order('nome'),
    _pfFetchAllPages(function () {
      return sb.from('ordini')
        .select('id,data,fornitore,prodotto,litri,costo_litro,trasporto_litro,iva,stato,tipo_ordine,pagato_fornitore,data_pagamento_fornitore,fattura_ricevuta_id,das_firmato_url,cliente,sede_scarico_nome,destinazione,base_carico_id,basi_carico(nome)')
        .neq('stato', 'annullato')
        .gte('data', da)
        .order('data', { ascending: false });
    }),
    // PAGINATE anche queste (30/07): senza, PostgREST taglia a 1000 righe e le
    // fatture piu vecchie non arrivano — gli ordini collegati restavano SENZA
    // numero (visibile col filtro "Tutti") e i pagamenti mancanti facevano
    // sembrare non pagate fatture gia saldate.
    _pfFetchAllPages(function () {
      return sb.from('fatture_ricevute').select('*').order('data_fattura', { ascending: false });
    }),
    _pfFetchAllPages(function () {
      return sb.from('pagamenti_fornitori').select('*').order('data_pagamento', { ascending: true });
    })
  ]);

  var fornitori = r[0].data || [];
  var fornitoriMap = {};
  fornitori.forEach(function (f) {
    if (f.nome) fornitoriMap[String(f.nome).toLowerCase().trim()] = f;
  });

  // Perimetro: SOLO fornitori in anagrafica (Phoenix siamo noi, non c'è).
  var ordini = (r[1] || []).filter(function (o) {
    return !!fornitoriMap[String(o.fornitore || '').toLowerCase().trim()];
  });

  // NB: _pfFetchAllPages restituisce un ARRAY NUDO, non { data } — leggerlo
  // come r[2].data darebbe undefined e svuoterebbe tutto (30/07).
  var fatture = r[2] || [];
  var pagamenti = r[3] || [];
  var fattMap = {};
  fatture.forEach(function (f) { fattMap[f.id] = f; });

  // Arricchimento ordini: importi e scadenza con la regola unica.
  ordini.forEach(function (o) {
    var forn = fornitoriMap[String(o.fornitore || '').toLowerCase().trim()] || {};
    var gg = Number(forn.giorni_pagamento || 30);
    var fatt = o.fattura_ricevuta_id ? fattMap[o.fattura_ricevuta_id] : null;
    o.imponibile = Math.round(Number(o.costo_litro || 0) * Number(o.litri || 0) * 100) / 100;
    o.totale = Math.round(Number(o.costo_litro || 0) * Number(o.litri || 0) * (1 + Number(o.iva == null ? 22 : o.iva) / 100) * 100) / 100;
    o.scadenza = pfScadenzaFornitore(o.data, gg, fatt ? fatt.data_scadenza : null);
    o.pagato = !!o.pagato_fornitore;
    o.fatturaId = o.fattura_ricevuta_id || null;
    // v20260803a — dove e finito quel carico: serve nell'estratto conto
    // fornitore, perche un ordine dello stesso fornitore puo essere andato
    // a un cliente, a una stazione o al deposito, e la base di carico
    // cambia il costo del trasporto.
    o.baseNome = (o.basi_carico && o.basi_carico.nome) ? o.basi_carico.nome : null;
    o.costoL = Number(o.costo_litro || 0);
  });

  // Arricchimento fatture: pagato/residuo/saldata e ordini collegati.
  var pagPerFatt = {};
  pagamenti.forEach(function (p) {
    if (!pagPerFatt[p.fattura_ricevuta_id]) pagPerFatt[p.fattura_ricevuta_id] = { tot: 0, n: 0, ultima: null };
    var m = pagPerFatt[p.fattura_ricevuta_id];
    m.tot += Number(p.importo || 0); m.n++;
    if (!m.ultima || String(p.data_pagamento) > String(m.ultima)) m.ultima = p.data_pagamento;
  });
  fatture.forEach(function (f) {
    var ords = ordini.filter(function (o) { return o.fatturaId === f.id; });
    ords.forEach(function (o) { o.numeroFattura = f.numero_fattura || null; });
    var tot = Number(f.importo_dichiarato || 0) || ords.reduce(function (s, o) { return s + o.totale; }, 0);
    var pg = pagPerFatt[f.id] || { tot: 0, n: 0, ultima: null };
    f.numero = f.numero_fattura;
    f.data = f.data_fattura;
    f.scadenza = f.data_scadenza;
    f.totale = tot;
    f.pagato = pg.tot; f.nPag = pg.n; f.ultimoPag = pg.ultima;
    f.residuo = Math.round((tot - pg.tot) * 100) / 100;
    // Debito estinto anche via flag ordini: PAGATO vince pure sul calcolo,
    // non solo sul label (regola ibrida — il flag dice che è stato pagato).
    var flagPagata = ords.length > 0 && ords.every(function (o) { return !!o.pagato; });
    f.saldata = f.residuo <= 0.01 || flagPagata;
    if (f.saldata && f.residuo > 0.01) f.residuo = 0;
    f.ordini = ords;
    ords.forEach(function (o) {
      o.fattSaldata = f.saldata;
      o.fattAcconti = f.nPag > 0 && !f.saldata;
      o.fattPagatoVal = f.pagato;
      o.fattResiduo = f.residuo;
    });
  });

  _dfCache = { fornitori: fornitori, fornitoriMap: fornitoriMap, ordini: ordini, fatture: fatture, pagamenti: pagamenti };
  return _dfCache;
}

// ═══════════════════════════════════════════════════════════════════
// RAMI — derivazioni con parametri, nessuna query propria
// ═══════════════════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════════════════
// NUMERO FATTURA GIA' USATO (27/07 — richiesta Rinaldo)
// Un fornitore fattura piu ordini nella STESSA fattura, quindi trovare il
// numero gia presente non deve essere un blocco: si aggancia l'ordine alla
// fattura che esiste. Il vincolo unique (fornitore, numero) resta e va
// rispettato — non si crea mai una seconda fattura con lo stesso numero.
// Scritto qui una volta sola e usato dai tre punti che registrano un numero:
// motore (pf-reg-fattura), scadenzario, estratto conto.
// ═══════════════════════════════════════════════════════════════════

// Cerca la fattura di quel fornitore con quel numero. null se non c'e.
async function pfFatturaConNumero(fornitoreId, fornitoreNome, numero) {
  var num = String(numero || '').trim();
  if (!num) return null;
  try {
    var q = sb.from('fatture_ricevute').select('*').eq('numero_fattura', num);
    if (fornitoreId) q = q.eq('fornitore_id', fornitoreId);
    else if (fornitoreNome) q = q.ilike('fornitore_nome', String(fornitoreNome).trim());
    var res = await q;
    if (res.error) return null;
    return (res.data && res.data[0]) || null;
  } catch (e) {
    console.warn('[debito] ricerca numero fattura', e);
    return null;
  }
}

// Chiede se agganciare gli ordini alla fattura esistente.
// v20261230a — FINESTRA CON I CONTI al posto del confirm() del browser.
//   Prima l'aggancio spostava solo gli ordini e l'importo della fattura
//   restava quello vecchio: il residuo da pagare usciva sbagliato (caso
//   Ludoil V1/62963 del 14/12/2026: fattura da 81.172,88 con tre ordini per
//   88.008,29). Ora la finestra mostra importo attuale, ordini che si
//   aggiungono e NUOVO IMPORTO (attuale + ordini nuovi, modificabile), e
//   pfAgganciaOrdiniAFattura lo salva insieme all'aggancio.
// Ritorna false se annullato, altrimenti { importo, override, importoPrima }.
var PF_TOLL_QUADRATURA = 2.00;

function _dfR2(v) { return Math.round(Number(v || 0) * 100) / 100; }
function _dfTotOrdine(o) {
  return _dfR2(Number(o.costo_litro || 0) * Number(o.litri || 0) * (1 + Number(o.iva != null ? o.iva : 22) / 100));
}
function _dfEsc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Conti dell'aggancio — funzione pura, nessuna lettura dal database.
//   f              fattura esistente (riga di fatture_ricevute)
//   ordiniGia      ordini gia agganciati a quella fattura
//   ordiniNuovi    ordini che si stanno aggiungendo
//   pagato         pagamenti gia registrati sulla fattura
//   pagatoInArrivo pagamenti che arrivano insieme agli ordini (estratto conto)
function pfAggancioConti(f, ordiniGia, ordiniNuovi, pagato, pagatoInArrivo) {
  var idNuovi = {};
  (ordiniNuovi || []).forEach(function (o) { idNuovi[o.id] = true; });
  var gia = (ordiniGia || []).filter(function (o) { return !idNuovi[o.id]; });
  var totGia = _dfR2(gia.reduce(function (s, o) { return s + _dfTotOrdine(o); }, 0));
  var totNuovi = _dfR2((ordiniNuovi || []).reduce(function (s, o) { return s + _dfTotOrdine(o); }, 0));
  var dich = Number(f && f.importo_dichiarato || 0);
  var attuale = dich > 0 ? _dfR2(dich) : totGia;
  return {
    nGia: gia.length, totGia: totGia,
    nNuovi: (ordiniNuovi || []).length, totNuovi: totNuovi,
    attuale: attuale,
    proposto: _dfR2(attuale + totNuovi),
    sommaOrdini: _dfR2(totGia + totNuovi),
    pagato: _dfR2(Number(pagato || 0) + Number(pagatoInArrivo || 0))
  };
}

// Controllo dell'importo scelto — funzione pura.
function pfAggancioEsito(conti, importoDigitato, spuntaVerificato) {
  var imp = _dfR2(importoDigitato);
  if (!(imp > 0)) return { ok: false, errore: 'Inserisci il nuovo importo della fattura.' };
  var diff = _dfR2(imp - conti.sommaOrdini);
  var fuori = Math.abs(diff) > PF_TOLL_QUADRATURA;
  var residuo = _dfR2(imp - conti.pagato);
  if (fuori && !spuntaVerificato) {
    return { ok: false, serveSpunta: true, diff: diff, residuo: residuo, importo: imp,
             errore: 'L\'importo non coincide con la somma degli ordini: spunta "Ho verificato la differenza" per procedere.' };
  }
  return { ok: true, importo: imp, override: fuori, diff: diff, residuo: residuo, importoPrima: conti.attuale };
}

async function pfChiediAggancioFattura(f, ordiniNuoviIds, fmt, opts) {
  var euro = fmt || function (v) { return '€ ' + Number(v || 0).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var ids = Array.isArray(ordiniNuoviIds) ? ordiniNuoviIds : [];
  opts = opts || {};

  // Dati veri: ordini gia dentro, ordini che arrivano, pagamenti registrati.
  var gia = [], nuovi = [], pagato = 0;
  var rg = await sb.from('ordini').select('id,data,prodotto,litri,costo_litro,iva').eq('fattura_ricevuta_id', f.id);
  if (rg.error) throw rg.error;
  gia = rg.data || [];
  if (ids.length) {
    var rn = await sb.from('ordini').select('id,data,prodotto,litri,costo_litro,iva').in('id', ids);
    if (rn.error) throw rn.error;
    nuovi = (rn.data || []).sort(function (a, b) { return String(a.data || '').localeCompare(String(b.data || '')); });
  }
  var rp = await sb.from('pagamenti_fornitori').select('importo').eq('fattura_ricevuta_id', f.id);
  if (rp.error) throw rp.error;
  (rp.data || []).forEach(function (p) { pagato += Number(p.importo || 0); });

  var c = pfAggancioConti(f, gia, nuovi, pagato, opts.pagatoInArrivo);
  var dataIt = function (d) { return d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—'; };
  var litri = function (v) { return Number(v || 0).toLocaleString('it-IT', { maximumFractionDigits: 0 }) + ' L'; };

  var righeNuovi = nuovi.map(function (o) {
    return '<tr><td style="padding:5px 8px;border-bottom:0.5px solid var(--border)">' + dataIt(o.data) + '</td>'
      + '<td style="padding:5px 8px;border-bottom:0.5px solid var(--border)">' + _dfEsc(o.prodotto || '') + '</td>'
      + '<td style="padding:5px 8px;border-bottom:0.5px solid var(--border);text-align:right;font-family:var(--font-mono)">' + litri(o.litri) + '</td>'
      + '<td style="padding:5px 8px;border-bottom:0.5px solid var(--border);text-align:right;font-family:var(--font-mono)">' + euro(_dfTotOrdine(o)) + '</td></tr>';
  }).join('');

  var riga = function (et, val, forte) {
    return '<div style="display:flex;justify-content:space-between;gap:12px;padding:6px 0;border-bottom:0.5px dashed var(--border);font-size:13px' + (forte ? ';font-weight:700' : '') + '">'
      + '<span>' + et + '</span><span style="font-family:var(--font-mono)">' + val + '</span></div>';
  };

  var h = '<div style="background:var(--bg-card,#fff);color:var(--text,#222);border-radius:14px;padding:22px;width:94%;max-width:620px;max-height:90vh;overflow-y:auto;box-shadow:0 12px 40px rgba(0,0,0,0.35)">'
    + '<div style="font-size:16px;font-weight:700;margin-bottom:4px">Il numero ' + _dfEsc(f.numero_fattura) + ' esiste già</div>'
    + '<div style="font-size:12.5px;color:var(--text-muted);margin-bottom:14px">' + _dfEsc(f.fornitore_nome || '') + ' · fattura del ' + dataIt(f.data_fattura)
    + '. Non si crea una seconda fattura con lo stesso numero: gli ordini si aggiungono a questa e il suo importo si aggiorna.</div>'

    + '<div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.4px;color:var(--text-muted);margin-bottom:2px">Fattura com\'è adesso</div>'
    + riga('Importo attuale', euro(c.attuale))
    + riga(c.nGia ? (c.nGia + (c.nGia === 1 ? ' ordine già agganciato' : ' ordini già agganciati')) : 'Nessun ordine agganciato', c.nGia ? euro(c.totGia) : '—')
    + riga('Già pagato' + (Number(opts.pagatoInArrivo || 0) > 0 ? ' (compresi i pagamenti che arrivano con questi ordini)' : ''), euro(c.pagato))

    + '<div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.4px;color:var(--text-muted);margin:14px 0 4px">Ordini che stai aggiungendo</div>'
    + (c.nNuovi
        ? '<table style="width:100%;border-collapse:collapse;font-size:12.5px;display:table;white-space:normal"><tbody>' + righeNuovi
          + '<tr><td colspan="3" style="padding:6px 8px;font-weight:700">Totale ' + c.nNuovi + (c.nNuovi === 1 ? ' ordine' : ' ordini') + '</td>'
          + '<td style="padding:6px 8px;text-align:right;font-family:var(--font-mono);font-weight:700">' + euro(c.totNuovi) + '</td></tr></tbody></table>'
        : '<div style="font-size:12.5px;color:var(--text-muted)">Nessun ordine da spostare.</div>')

    + '<div style="margin-top:16px;padding:14px;border:1.5px solid #378ADD;border-radius:10px;background:#E6F1FB">'
    + '<label for="pfagg-importo" style="display:block;font-size:12px;font-weight:700;color:#0C447C;margin-bottom:6px">Nuovo importo della fattura (€) — importo attuale + ordini nuovi, correggilo se la fattura di carta dice altro</label>'
    + '<input type="number" id="pfagg-importo" step="0.01" inputmode="decimal" value="' + c.proposto.toFixed(2) + '" style="width:100%;box-sizing:border-box;font-family:var(--font-mono);font-size:20px;font-weight:700;text-align:right;padding:8px 10px;border:1px solid #85B7EB;border-radius:8px;background:#fff;color:#222" />'
    + '<div id="pfagg-conti" style="margin-top:10px;font-size:12.5px;color:#0C447C"></div>'
    + '</div>'

    + '<label id="pfagg-spunta-wrap" style="display:none;margin-top:12px;padding:10px 12px;border:1px solid #F09595;border-radius:8px;background:#FCEBEB;color:#791F1F;font-size:12.5px;cursor:pointer">'
    + '<input type="checkbox" id="pfagg-spunta" style="margin-right:8px" />Ho verificato la differenza: l\'importo della fattura è giusto così</label>'
    + '<div id="pfagg-errore" style="display:none;margin-top:10px;color:#A32D2D;font-size:12.5px;font-weight:600"></div>'

    + '<div style="display:flex;gap:8px;margin-top:18px;flex-wrap:wrap">'
    + '<button id="pfagg-ok" class="btn-primary" style="flex:1;min-width:220px;padding:11px 16px;font-size:13px;background:#27500A;color:#fff">✓ Aggancia e aggiorna l\'importo</button>'
    + '<button id="pfagg-annulla" style="padding:11px 18px;font-size:13px;border:0.5px solid var(--border);border-radius:8px;background:var(--bg);color:var(--text);cursor:pointer">Annulla</button>'
    + '</div></div>';

  return new Promise(function (resolve) {
    var ov = document.createElement('div');
    ov.id = 'pfagg-overlay';
    // Sopra a ogni altra finestra (la registrazione fattura sta a 1001).
    // Nessuna chiusura cliccando fuori: ci sono dati inseriti.
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.55);z-index:1300;display:flex;align-items:center;justify-content:center';
    ov.innerHTML = h;
    document.body.appendChild(ov);

    var inp = ov.querySelector('#pfagg-importo');
    var spunta = ov.querySelector('#pfagg-spunta');
    var wrap = ov.querySelector('#pfagg-spunta-wrap');
    var box = ov.querySelector('#pfagg-conti');
    var err = ov.querySelector('#pfagg-errore');

    function aggiorna() {
      var imp = _dfR2(inp.value);
      var diff = _dfR2(imp - c.sommaOrdini);
      var fuori = Math.abs(diff) > PF_TOLL_QUADRATURA;
      var residuo = _dfR2(imp - c.pagato);
      wrap.style.display = fuori ? 'block' : 'none';
      err.style.display = 'none';
      box.innerHTML = 'Somma di tutti gli ordini della fattura: <b>' + euro(c.sommaOrdini) + '</b>'
        + (Math.abs(diff) < 0.005 ? ' · coincide'
           : ' · la fattura è <b>' + (diff > 0 ? 'più alta' : 'più bassa') + ' di ' + euro(Math.abs(diff)) + '</b>'
             + (fuori ? '' : ' (entro la tolleranza di ' + euro(PF_TOLL_QUADRATURA) + ')'))
        + '<br>Residuo da pagare dopo l\'aggancio: <b>' + euro(Math.max(0, residuo)) + '</b>'
        + (residuo < -0.005 ? ' · <b>pagato in più ' + euro(Math.abs(residuo)) + '</b>' : '');
    }
    function chiudi(esito) {
      if (ov.parentNode) ov.parentNode.removeChild(ov);
      resolve(esito);
    }
    inp.addEventListener('input', aggiorna);
    ov.querySelector('#pfagg-annulla').addEventListener('click', function () { chiudi(false); });
    ov.querySelector('#pfagg-ok').addEventListener('click', function () {
      var e = pfAggancioEsito(c, inp.value, !!spunta.checked);
      if (!e.ok) {
        err.textContent = e.errore;
        err.style.display = 'block';
        if (e.serveSpunta) wrap.style.display = 'block';
        return;
      }
      chiudi({ importo: e.importo, override: e.override, importoPrima: e.importoPrima, residuo: e.residuo });
    });
    aggiorna();
  });
}

// Aggancia gli ordini alla fattura esistente e, se la finestra ha restituito
// il nuovo importo (esito), lo scrive sulla fattura NELLA STESSA OPERAZIONE.
// Se l'aggancio degli ordini fallisce, l'importo torna quello di prima.
async function pfAgganciaOrdiniAFattura(fatturaId, ordiniIds, esito) {
  var ids = ordiniIds || [];
  var conImporto = esito && typeof esito === 'object' && Number(esito.importo) > 0;
  var prima = null;

  if (conImporto) {
    var cur = await sb.from('fatture_ricevute').select('importo_dichiarato,override_quadratura').eq('id', fatturaId).single();
    if (cur.error) throw cur.error;
    prima = cur.data;
    var upF = await sb.from('fatture_ricevute')
      .update({ importo_dichiarato: _dfR2(esito.importo), override_quadratura: !!esito.override })
      .eq('id', fatturaId);
    if (upF.error) throw upF.error;
  }

  if (ids.length) {
    var res = await sb.from('ordini').update({ fattura_ricevuta_id: fatturaId }).in('id', ids);
    if (res.error) {
      if (conImporto && prima) {
        await sb.from('fatture_ricevute')
          .update({ importo_dichiarato: prima.importo_dichiarato, override_quadratura: prima.override_quadratura })
          .eq('id', fatturaId);
      }
      throw res.error;
    }
  }

  pfDebitoInvalida();
  if (conImporto && typeof _auditLog === 'function') {
    _auditLog('aggancio_fattura_importo', 'fatture_ricevute',
      'fattura ' + fatturaId + ' · importo da ' + Number(prima && prima.importo_dichiarato || 0).toFixed(2)
      + ' a ' + _dfR2(esito.importo).toFixed(2) + ' · +' + ids.length + ' ordini');
  }
  return true;
}

// Esposizione = FIDO DAGLI ORDINI (regola costituzionale):
//   Σ totale IVA inc. degli ordini VIVI (non flag-pagati e non su fattura
//   saldata) − acconti registrati sulle fatture aperte.
// Il dichiarato della fattura non entra: il debito in tempo reale è l'ordine.
function pfDebitoEsposizione(ordini, fatture) {
  var a = ordini.filter(function (o) { return !o.pagato && !o.fattSaldata; })
                .reduce(function (s, o) { return s + o.totale; }, 0);
  var acconti = fatture.reduce(function (s, f) { return s + (f.saldata ? 0 : Number(f.pagato || 0)); }, 0);
  return Math.round(Math.max(0, a - acconti) * 100) / 100;
}

// Ramo: ordini e fatture di UN fornitore (estratto conto, linguetta Senza fattura).
async function pfDebitoFornitore(nome, force) {
  var d = await pfDebitoDati(force);
  var k = String(nome || '').toLowerCase().trim();
  var ordini = d.ordini.filter(function (o) { return String(o.fornitore || '').toLowerCase().trim() === k; });
  var fatture = d.fatture.filter(function (f) {
    return String(f.fornitore_nome || '').toLowerCase().trim() === k
        || ordini.some(function (o) { return o.fatturaId === f.id; });
  }).sort(function (a, b) { return String(b.data || '').localeCompare(String(a.data || '')); });
  return { ordini: ordini, fatture: fatture, fornitore: d.fornitoriMap[k] || null };
}

// Ramo: card per fornitore (panoramica estratto conto + pannello fido dashboard).
// annoSel = anno per "acquistato"; l'esposizione è sempre lo stato attuale.
async function pfDebitoCards(annoSel, force) {
  var d = await pfDebitoDati(force);
  var annoG = Number(annoSel) || new Date().getFullYear();
  var oggi = new Date().toISOString().slice(0, 10);

  return d.fornitori.map(function (f) {
    var nome = String(f.nome || ''), gg = Number(f.giorni_pagamento || 30), fido = Number(f.fido_massimo || 0);
    var k = nome.toLowerCase().trim();
    var suoi = d.ordini.filter(function (o) { return String(o.fornitore || '').toLowerCase().trim() === k; });
    var sueFatt = d.fatture.filter(function (x) { return String(x.fornitore_nome || '').toLowerCase().trim() === k; });
    var aperti = suoi.filter(function (o) { return !o.pagato && !o.fatturaId; });
    var esp = pfDebitoEsposizione(suoi, sueFatt);
    // PROSSIMA SCADENZA (28/07): si guardano gli ordini VIVI — non pagati e non
    // su fattura saldata — cioe' lo stesso perimetro dell'esposizione. Prima si
    // guardavano solo quelli SENZA fattura, quindi un ordine gia numerato ma da
    // pagare non contava: per Q8 usciva 07/09 invece del 06/08 reale.
    var vivi = suoi.filter(function (o) { return !o.pagato && !o.fattSaldata; });
    var scad = vivi.map(function (o) { return o.scadenza; }).filter(Boolean).sort();
    var annoOrd = suoi.filter(function (o) { return String(o.data).slice(0, 4) === String(annoG); });
    return {
      id: f.id, nome: nome, gg: gg, fido: fido,
      esp: esp,
      // quota dell'esposizione GIA' su fattura e quota ancora DA FATTURARE
      // (30/07): servono a colorare la barra del fido in due toni
      espFatturato: vivi.filter(function (o) { return o.fatturaId; })
                        .reduce(function (a, o) { return a + Number(o.totale || 0); }, 0),
      espDaFatturare: vivi.filter(function (o) { return !o.fatturaId; })
                          .reduce(function (a, o) { return a + Number(o.totale || 0); }, 0),
      nAperti: aperti.length,
      prossima: scad.length ? scad[0] : null,
      prossimaImporto: scad.length ? vivi.filter(function (o) { return o.scadenza === scad[0]; })
                                         .reduce(function (a, o) { return a + Number(o.totale || 0); }, 0) : 0,
      scadute: scad.filter(function (x) { return x < oggi; }).length,
      acq: annoOrd.reduce(function (s, o) { return s + o.imponibile; }, 0),
      litri: annoOrd.reduce(function (s, o) { return s + Number(o.litri || 0); }, 0),
      euro: annoOrd.reduce(function (s, o) { return s + o.totale; }, 0),
      ordiniAnno: annoOrd
    };
  }).filter(function (c) { return c.fido > 0 || c.nAperti > 0 || c.acq > 0; })
    .sort(function (a, b) { return b.esp - a.esp; });
}
