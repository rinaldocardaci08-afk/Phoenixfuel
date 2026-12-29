// PhoenixFuel — Stazione: Prezzi pompa, Versamenti, Magazzino, Acquisti
// v20261229c — Acquisti stazione: filtri periodo corretti (vince l'ultimo toccato,
//   data singola valida, mese senza anno = anno corrente), filtro prodotto,
//   colonna DAS che apre il DAS firmato della consegna (o il documento del
//   fornitore), numero DAS in stampa, riepilogo per mese (pagina e stampa).
async function caricaTabPrezzi() { await caricaStoricoPrezzi(); }

async function salvaPrezziPompa() {
  const data = document.getElementById('stz-data-prezzo').value;
  if (!data) { toast('Seleziona una data'); return; }
  if (!_checkSaved('btn-salva-prezzi')) return;
  const gasolio = parseFloat(document.getElementById('stz-prezzo-gasolio').value);
  const benzina = parseFloat(document.getElementById('stz-prezzo-benzina').value);
  if (isNaN(gasolio) && isNaN(benzina)) { toast('Inserisci almeno un prezzo'); return; }
  let salvati = 0, anyOffline = false;
  if (!isNaN(gasolio)) {
    const r = await _sbWrite('stazione_prezzi', 'upsert', { data, prodotto:'Gasolio Autotrazione', prezzo_litro:gasolio }, 'data,prodotto');
    if (r.error) { toast('Errore: '+r.error.message); return; }
    if (r._offline) anyOffline = true;
    salvati++;
  }
  if (!isNaN(benzina)) {
    const r = await _sbWrite('stazione_prezzi', 'upsert', { data, prodotto:'Benzina', prezzo_litro:benzina }, 'data,prodotto');
    if (r.error) { toast('Errore: '+r.error.message); return; }
    if (r._offline) anyOffline = true;
    salvati++;
  }
  toast(anyOffline ? '⚡ ' + salvati + ' prezzi salvati offline' : salvati + ' prezzi salvati!');
  _markSaved('btn-salva-prezzi');
  document.getElementById('stz-prezzo-gasolio').value = '';
  document.getElementById('stz-prezzo-benzina').value = '';
  caricaStoricoPrezzi();
}

async function caricaStoricoPrezzi() {
  const { data } = await sb.from('stazione_prezzi').select('*').order('data',{ascending:false}).limit(50);
  const tbody = document.getElementById('stz-storico-prezzi');
  if (!data||!data.length) { tbody.innerHTML='<tr><td colspan="4" class="loading">Nessun prezzo</td></tr>'; return; }
  const perData = {};
  data.forEach(r => { if(!perData[r.data]) perData[r.data]={}; perData[r.data][r.prodotto]=r; });
  var html = '';
  Object.entries(perData).sort((a,b)=>b[0].localeCompare(a[0])).forEach(([data,prodotti]) => {
    const g = prodotti['Gasolio Autotrazione'];
    const b = prodotti['Benzina'];
    const cpG = prodotti['Gasolio Autotrazione (cambio prezzo)'];
    const cpB = prodotti['Benzina (cambio prezzo)'];
    html += '<tr><td>' + data + '</td><td style="font-family:var(--font-mono)">' + (g?'€ '+Number(g.prezzo_litro).toFixed(3):'—') + '</td><td style="font-family:var(--font-mono)">' + (b?'€ '+Number(b.prezzo_litro).toFixed(3):'—') + '</td><td><button class="btn-danger" onclick="eliminaPrezziPompa(\''+data+'\')">x</button></td></tr>';
    if (cpG || cpB) {
      html += '<tr style="background:#f5f5f0;font-size:10px"><td style="padding:3px 8px"><span style="background:#1a1a18;color:#fff;padding:1px 5px;border-radius:4px;font-size:8px">cambio prezzo</span></td><td style="padding:3px 8px;font-family:var(--font-mono);color:#1a1a18">' + (cpG ? '€ '+Number(cpG.prezzo_litro).toFixed(3) : '') + '</td><td style="padding:3px 8px;font-family:var(--font-mono);color:#1a1a18">' + (cpB ? '€ '+Number(cpB.prezzo_litro).toFixed(3) : '') + '</td><td></td></tr>';
    }
  });
  tbody.innerHTML = html;
}

async function eliminaPrezziPompa(data) {
  if (!confirm('Eliminare i prezzi del ' + data + '?')) return;
  await sb.from('stazione_prezzi').delete().eq('data',data);
  toast('Prezzi eliminati');
  caricaStoricoPrezzi();
}

// ── Versamenti ──
async function caricaTabVersamenti() { await caricaStoricoVersamenti(); }

async function salvaVersamento() {
  const data = document.getElementById('stz-data-vers').value;
  if (!data) { toast('Seleziona una data'); return; }
  const contanti = parseFloat(document.getElementById('stz-vers-cash').value) || 0;
  const pos = parseFloat(document.getElementById('stz-vers-pos-input').value) || 0;
  if (contanti === 0 && pos === 0) { toast('Inserisci almeno un importo'); return; }
  const note = document.getElementById('stz-vers-note').value.trim();
  const r = await _sbWrite('stazione_versamenti', 'insert', [{ data, contanti, pos, note: note || null }]);
  if (r.error) { toast('Errore: '+r.error.message); return; }
  toast(r._offline ? '⚡ Versamento salvato offline' : 'Versamento salvato! Totale: ' + fmtE(contanti+pos));
  document.getElementById('stz-vers-cash').value = '';
  document.getElementById('stz-vers-pos-input').value = '';
  document.getElementById('stz-vers-note').value = '';
  caricaStoricoVersamenti();
}

async function caricaStoricoVersamenti() {
  const { data } = await sb.from('stazione_versamenti').select('*').order('data',{ascending:false}).limit(30);
  const tbody = document.getElementById('stz-storico-versamenti');
  if (!data||!data.length) { tbody.innerHTML='<tr><td colspan="6" class="loading">Nessun versamento</td></tr>'; return; }
  tbody.innerHTML = data.map(r => {
    const tot = Number(r.contanti||0)+Number(r.pos||0);
    return '<tr><td>' + fmtD(r.data) + '</td><td style="font-family:var(--font-mono)">' + fmtE(r.contanti||0) + '</td><td style="font-family:var(--font-mono)">' + fmtE(r.pos||0) + '</td><td style="font-family:var(--font-mono);font-weight:bold">' + fmtE(tot) + '</td><td style="font-size:11px;color:var(--text-muted)">' + esc(r.note||'—') + '</td><td><button class="btn-danger" onclick="eliminaVersamento(\''+r.id+'\')">x</button></td></tr>';
  }).join('');
}

async function eliminaVersamento(id) {
  if (!confirm('Eliminare questo versamento?')) return;
  await sb.from('stazione_versamenti').delete().eq('id',id);
  toast('Versamento eliminato');
  caricaStoricoVersamenti();
}

// ── Marginalità cercata (obiettivo prezzo per prodotto) ──
async function _stzImpostaMargineObiettivo(prodNome){
  var pi = cacheProdotti.find(function(p){ return p.nome === prodNome; });
  if (!pi) { toast('Prodotto non trovato'); return; }
  var attuale = pi.margine_obiettivo != null ? String(pi.margine_obiettivo).replace('.', ',') : '';
  var inp = prompt('Marginalità cercata per ' + prodNome + ' (€/L) — es. 0,105:', attuale);
  if (inp === null) return;
  var val = parseFloat(String(inp).replace(',', '.').trim());
  if (isNaN(val) || val < 0) { toast('Valore non valido'); return; }
  var up = await sb.from('prodotti').update({ margine_obiettivo: val }).eq('id', pi.id);
  if (up.error) { toast('Errore: ' + up.error.message); return; }
  pi.margine_obiettivo = val;
  toast('✓ Marginalità cercata aggiornata');
  caricaMagazzinoStazione();
}
window._stzImpostaMargineObiettivo = _stzImpostaMargineObiettivo;

// ── Magazzino stazione ──
async function caricaMagazzinoStazione() {
  await caricaTabelaPompe();
  await caricaGiacenzeStazione();
  caricaRettifiche('stazione');
}

async function caricaTabelaPompe() {
  // Popola dropdown prodotti
  const sel = document.getElementById('stz-pompa-prodotto');
  if (sel) {
    sel.innerHTML = cacheProdotti.filter(p => p.attivo && p.categoria === 'benzine').map(p => '<option value="' + esc(p.nome) + '">' + esc(p.nome) + '</option>').join('');
  }

  const { data: pompe } = await sb.from('stazione_pompe').select('*').order('ordine');
  const tbody = document.getElementById('stz-tabella-pompe');
  if (!pompe || !pompe.length) { tbody.innerHTML = '<tr><td colspan="5" class="loading">Nessuna pompa</td></tr>'; return; }
  tbody.innerHTML = pompe.map(p => {
    const prodInfo = cacheProdotti.find(pr => pr.nome === p.prodotto);
    const colore = prodInfo ? prodInfo.colore : '#888';
    const statoBadge = p.attiva ? '<span class="badge green">Attiva</span>' : '<span class="badge red">Disattiva</span>';
    return '<tr>' +
      '<td style="font-family:var(--font-mono)">' + p.ordine + '</td>' +
      '<td><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:' + colore + ';margin-right:6px"></span><strong>' + esc(p.nome) + '</strong></td>' +
      '<td>' + esc(p.prodotto) + '</td>' +
      '<td>' + statoBadge + '</td>' +
      '<td>' +
        '<button class="btn-edit" onclick="editaPompa(\'' + p.id + '\')" title="Modifica">✏️</button>' +
        '<button class="btn-edit" onclick="togglePompa(\'' + p.id + '\',' + p.attiva + ')" title="' + (p.attiva ? 'Disattiva' : 'Attiva') + '">' + (p.attiva ? '🔒' : '🔓') + '</button>' +
        '<button class="btn-danger" onclick="eliminaPompa(\'' + p.id + '\',\'' + esc(p.nome) + '\')">x</button>' +
      '</td></tr>';
  }).join('');
}

async function salvaPompa() {
  const nome = document.getElementById('stz-pompa-nome').value.trim();
  const prodotto = document.getElementById('stz-pompa-prodotto').value;
  if (!nome) { toast('Inserisci un nome per la pompa'); return; }
  if (!prodotto) { toast('Seleziona un prodotto'); return; }
  // Calcola ordine successivo
  const { data: existing } = await sb.from('stazione_pompe').select('ordine').order('ordine',{ascending:false}).limit(1);
  const nextOrdine = existing && existing.length ? existing[0].ordine + 1 : 1;
  const { error } = await sb.from('stazione_pompe').insert([{ nome, prodotto, ordine: nextOrdine }]);
  if (error) { toast('Errore: ' + error.message); return; }
  toast('Pompa "' + nome + '" aggiunta!');
  document.getElementById('stz-pompa-nome').value = '';
  caricaTabelaPompe();
}

async function editaPompa(id) {
  const { data: p } = await sb.from('stazione_pompe').select('*').eq('id', id).single();
  if (!p) return;
  const opzProd = cacheProdotti.filter(pr => pr.attivo && pr.categoria === 'benzine').map(pr =>
    '<option value="' + esc(pr.nome) + '"' + (pr.nome === p.prodotto ? ' selected' : '') + '>' + esc(pr.nome) + '</option>'
  ).join('');
  let html = '<div style="font-size:15px;font-weight:500;margin-bottom:16px">Modifica pompa: ' + esc(p.nome) + '</div>';
  html += '<div class="form-grid">';
  html += '<div class="form-group"><label>Nome</label><input type="text" id="edit-pompa-nome" value="' + esc(p.nome) + '" /></div>';
  html += '<div class="form-group"><label>Prodotto</label><select id="edit-pompa-prodotto">' + opzProd + '</select></div>';
  html += '<div class="form-group"><label>Ordine</label><input type="number" id="edit-pompa-ordine" value="' + p.ordine + '" /></div>';
  html += '</div>';
  html += '<div style="display:flex;gap:8px;margin-top:12px"><button class="btn-primary" onclick="confermaEditaPompa(\'' + id + '\')">Salva</button><button class="btn-secondary" onclick="chiudiModal()">Annulla</button></div>';
  apriModal(html);
}

async function confermaEditaPompa(id) {
  const nome = document.getElementById('edit-pompa-nome').value.trim();
  const prodotto = document.getElementById('edit-pompa-prodotto').value;
  const ordine = parseInt(document.getElementById('edit-pompa-ordine').value) || 0;
  if (!nome) { toast('Nome obbligatorio'); return; }
  const { error } = await sb.from('stazione_pompe').update({ nome, prodotto, ordine }).eq('id', id);
  if (error) { toast('Errore: ' + error.message); return; }
  toast('Pompa aggiornata!');
  chiudiModal();
  caricaTabelaPompe();
}

async function togglePompa(id, attiva) {
  const { error } = await sb.from('stazione_pompe').update({ attiva: !attiva }).eq('id', id);
  if (error) { toast('Errore: ' + error.message); return; }
  toast(attiva ? 'Pompa disattivata' : 'Pompa attivata');
  caricaTabelaPompe();
}

async function eliminaPompa(id, nome) {
  if (!confirm('Eliminare la pompa "' + nome + '"?\n\nATTENZIONE: le letture associate verranno perse.')) return;
  await sb.from('stazione_letture').delete().eq('pompa_id', id);
  const { error } = await sb.from('stazione_pompe').delete().eq('id', id);
  if (error) { toast('Errore: ' + error.message); return; }
  toast('Pompa eliminata');
  caricaTabelaPompe();
}

async function caricaGiacenzeStazione() {
  // Patch v20260501j: auto-heal cisterne PRIMA del SELECT.
  // Allinea livello_attuale al calcolato (apertura + ricezioni - vendite letture
  // + rettifiche). Così il pannello mostra sempre dati canonici, senza che
  // l'utente debba premere "⚖️ Allinea cisterne".
  try {
    var prodRes = await sb.from('cisterne').select('prodotto').eq('sede','stazione_oppido');
    var prodSet = {};
    (prodRes.data || []).forEach(function(c){ if(c.prodotto) prodSet[c.prodotto] = true; });
    var prodList = Object.keys(prodSet);
    // Perf 20/07: auto-heal per prodotto IN PARALLELO (era in fila = apertura lenta).
    // Ogni prodotto lavora su cisterne diverse (filtro .eq('prodotto')), nessuna contesa.
    if (typeof pfStzRicalcolaCisterne === 'function') {
      await Promise.all(prodList.map(function(p){
        return pfStzRicalcolaCisterne(p).catch(function(e){ console.warn('auto-heal stazione errore ' + p + ':', e); });
      }));
    }
  } catch (e) { console.warn('caricaGiacenzeStazione auto-heal errore:', e); }

  const { data: cisterne } = await sb.from('cisterne').select('*').eq('sede','stazione_oppido').order('tipo').order('nome');

  let cisHtmlAll = '';
  if (cisterne && cisterne.length) {
    const perProdotto = {};
    cisterne.forEach(c => {
      if (!perProdotto[c.prodotto]) perProdotto[c.prodotto] = [];
      perProdotto[c.prodotto].push(c);
    });

    // NOTA (19/04/2026): rimosso blocco di ripartizione in memoria via pfData.
    // Le cisterne a DB sono ora mantenute allineate al calcolato tramite
    // agganci nei flussi (applicaUscitaCisterne su letture, DAS firmato, Ricevi,
    // Distribuisci). Non serve piu' ricalcolare a runtime.

    Object.entries(perProdotto).forEach(([prodNome, gruppo]) => {
      const prodInfo = cacheProdotti.find(p => p.nome === prodNome);
      const colore = prodInfo ? prodInfo.colore : '#888';
      const nCis = gruppo.length;
      const capGruppo = gruppo.reduce((s, c) => s + Number(c.capacita_max), 0);
      let totG = 0;

      let cisHtml = '';
      gruppo.forEach((c, idx) => {
        const capMax = Number(c.capacita_max);
        const livAtt = Number(c.livello_attuale);
        const pct = capMax > 0 ? Math.round((livAtt / capMax) * 100) : 0;
        // Patch v20260501j: il CMP individuale per cisterna NON va più mostrato.
        // Il CMP è proprietà del PRODOTTO, non della cisterna (modello "fiume").
        // Il valore unico ponderato è già visibile sopra il gruppo prodotto (cmpLabel).
        // costo_medio resta in DB per il calcolo della media ponderata.
        totG += livAtt;
        // Numero progressivo dentro il gruppo (1, 2, 3…) — evita di prendere la capacità dal nome
        var numCis = idx + 1;
        var coloreTesto = typeof _testoSuColore === 'function' ? _testoSuColore(colore) : '#ffffff';
        var labelColor = pct < 10 ? '#dc2626' : '#0f172a';
        cisHtml += '<div class="dep-cisterna-v2' + (pct < 30 ? ' alert' : '') + '" style="--prod-color:' + colore + ';--prod-text:' + coloreTesto + '">' +
          '<div class="hdr"><div class="badge">' + esc(prodNome) + '</div><div class="num">' + numCis + '</div></div>' +
          '<div class="centro">' +
            '<div class="tank-wrap">' + cisternasvg(pct, colore) + '</div>' +
            '<div class="barra-wrap">' +
              '<div class="barra">' + (pct > 0 ? '<div class="barra-fill" style="height:' + pct + '%"></div>' : '') + '</div>' +
              '<div class="barra-label" style="bottom:' + pct + '%;color:' + labelColor + '">' + pct + '%</div>' +
            '</div>' +
          '</div>' +
          '<div class="litri-wrap"><div class="litri-box"><span class="litri-valore">' + livAtt.toLocaleString('it-IT') + '</span><span class="litri-unita">L</span></div></div>' +
          '<div class="info"><span class="pct">' + pct + '%</span> · cap. ' + capMax.toLocaleString('it-IT') + ' L</div>' +
          '</div>';
      });

      const subLabel = nCis + (nCis === 1 ? ' cisterna' : ' cisterne') + ' · ' + _sep(capGruppo.toLocaleString('it-IT')).replace(/\./g, "'") + ' L';
      let cmpGruppo = 0, valGruppo = 0;
      gruppo.forEach(c => { valGruppo += Number(c.livello_attuale||0) * Number(c.costo_medio||0); });
      cmpGruppo = totG > 0 ? valGruppo / totG : 0;
      // Guardia permesso modifica CMP: admin sempre, altri solo se sub-permesso 'deposito.modifica-cmp' attivo
      var puoModificareCmp = typeof _haPermesso === 'function' ? _haPermesso('deposito.modifica-cmp') : (utenteCorrente && utenteCorrente.ruolo === 'admin');
      var cmpEditBtn = puoModificareCmp ? ' <button onclick="_apriModificaCMP(\'' + esc(prodNome) + '\',\'' + gruppo.map(function(c){return c.id;}).join(',') + '\',' + totG + ',' + cmpGruppo.toFixed(6) + ',\'stazione_oppido\')" style="font-size:9px;padding:1px 6px;background:none;border:0.5px solid var(--border);border-radius:4px;cursor:pointer;color:var(--text-muted)" title="Modifica CMP">✏️</button>' : '';
      var cmpAnalisiBtn = ' <button onclick="_apriAnalisiCMP(\'' + esc(prodNome) + '\',\'stazione_oppido\')" style="font-size:9px;padding:1px 6px;background:none;border:0.5px solid var(--border);border-radius:4px;cursor:pointer;color:var(--text-muted)" title="Analisi CMP">🔍 Analisi</button>';
      // v20260817a — Calcolo CMP e prezzi: simulatore su carichi non ancora entrati (pf-stz-prezzi.js).
      var cmpCalcBtn = ' <button onclick="_stzApriCalcoloPrezzi(\'' + esc(prodNome) + '\')" style="font-size:13px;padding:6px 14px;background:#185FA5;border:0.5px solid #185FA5;border-radius:6px;cursor:pointer;color:#fff;font-weight:500" title="Calcolo CMP e prezzi">🧮 Calcolo CMP e Prezzi</button>';
      const cmpLabel = cmpGruppo > 0 ? '<div class="cmp-riga">CMP: <strong style="font-family:var(--font-mono);color:#A32D2D">€ ' + cmpGruppo.toFixed(6) + '</strong> · Valore: <strong style="font-family:var(--font-mono)">' + fmtE(totG * cmpGruppo) + '</strong>' + cmpEditBtn + cmpAnalisiBtn + cmpCalcBtn + '</div>' : '';
      // Marginalità cercata (obiettivo per prodotto) + prezzo consigliato su CMP
      var _margOb = (prodInfo && prodInfo.margine_obiettivo != null) ? Number(prodInfo.margine_obiettivo) : null;
      var _margObStr = _margOb != null ? String(_margOb).replace('.', ',') : '—';
      var _prezzoCmp = (_margOb != null && cmpGruppo > 0) ? ' · <span style="color:#0C447C">Prezzo su CMP:</span> <strong style="font-family:var(--font-mono);color:#0C447C">€ ' + (cmpGruppo + _margOb).toFixed(4).replace('.', ',') + '</strong> <span style="color:#BA7517;font-family:var(--font-mono);font-size:11px">IVA inc. € ' + ((cmpGruppo + _margOb) * 1.22).toFixed(4).replace('.', ',') + '</span>' : '';
      const margObLabel = '<div class="cmp-riga" style="margin-top:2px">Marginalità cercata: <strong style="font-family:var(--font-mono)">' + _margObStr + '</strong> €/L <button onclick="_stzImpostaMargineObiettivo(\'' + esc(prodNome) + '\')" style="font-size:9px;padding:1px 6px;background:none;border:0.5px solid var(--border);border-radius:4px;cursor:pointer;color:var(--text-muted)" title="Imposta marginalità cercata">✏️</button>' + _prezzoCmp + '</div>';
      const distBtn = nCis > 1 ? '<button class="btn-distribuisci" onclick="apriDistribuzioneCisterne(\'' + esc(prodNome) + '\',\'stazione_oppido\')"><span class="icon">⚖️</span><span>Distribuisci</span></button>' : '';
      const pctGruppo = capGruppo > 0 ? Math.round((totG / capGruppo) * 100) : 0;
      const pctTotHtml = '<div class="tot-pct"><span class="val">' + pctGruppo + '%</span> della capacità totale</div>';
      cisHtmlAll += '<div class="dep-blocco-v2" style="--prod-color:' + colore + '">' +
        '<div class="dep-product-header-v2">' +
          '<div class="titolo-row"><div class="pallino"></div><div class="titolo">' + esc(prodNome) + '</div></div>' +
          '<div class="sub">' + subLabel + '</div>' +
          cmpLabel +
          margObLabel +
          '<div class="azioni">' + distBtn +
            '<div class="tot-wrap"><div class="tot-litri">' + totG.toLocaleString('it-IT') + '<span class="u">L</span></div>' + pctTotHtml + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="dep-cisterne-grid-v2">' + cisHtml + '</div>' +
        '</div>';
    });
  } else {
    cisHtmlAll = '<div class="loading">Nessuna cisterna configurata per la stazione</div>';
  }
  const elCis = document.getElementById('stz-cisterne-grafiche');
  if (elCis) elCis.innerHTML = cisHtmlAll;

  // Popola dropdown anni
  const selAnno = document.getElementById('stz-acq-anno');
  if (selAnno && selAnno.options.length <= 1) {
    const annoCorr = new Date().getFullYear();
    for (let y = annoCorr; y >= annoCorr - 5; y--) {
      selAnno.innerHTML += '<option value="' + y + '">' + y + '</option>';
    }
    selAnno.value = annoCorr;
    caricaReportAcquistiStazione();
  }

  const { data: pompe } = await sb.from('stazione_pompe').select('*').eq('attiva',true).order('ordine');
  const { data: links } = await sb.from('pompe_cisterne').select('*, stazione_pompe(nome), cisterne(nome)');
  let linkHtml = '';
  if (pompe && pompe.length) {
    linkHtml += '<div style="font-size:12px;font-weight:600;color:var(--text-muted);margin-bottom:8px">collegamento pompe e cisterne</div>';
    linkHtml += '<div style="display:flex;flex-wrap:wrap;gap:10px">';
    pompe.forEach(p => {
      const prodInfo = cacheProdotti.find(pr => pr.nome === p.prodotto);
      const colore = prodInfo ? prodInfo.colore : '#888';
      const collegati = (links||[]).filter(l => l.pompa_id === p.id).map(l => l.cisterne?.nome || '?');
      linkHtml += '<div style="background:var(--bg);border:0.5px solid var(--border);border-radius:8px;padding:10px 14px;min-width:180px">' +
        '<div style="display:flex;align-items:center;gap:6px;margin-bottom:4px"><div style="width:8px;height:8px;border-radius:50%;background:' + colore + '"></div><strong style="font-size:13px">' + esc(p.nome) + '</strong></div>' +
        '<div style="font-size:11px;color:var(--text-muted)">' + (collegati.length ? collegati.join(', ') : 'Nessuna cisterna') + '</div>' +
        '</div>';
    });
    linkHtml += '</div>';
  }
  document.getElementById('stz-magazzino-content').innerHTML = linkHtml;
}

// ══════════════════════════════════════════════════════════════════
// ACQUISTI STAZIONE OPPIDO — v20261229c
// Filtri: anno / mese / da / a / prodotto. Regole:
//   • vince l'ULTIMO filtro di periodo toccato: se cambi anno o mese le date
//     si svuotano; se metti una data, anno e mese tornano su "Tutti";
//   • una data sola vale: solo "Da" = da quel giorno in poi, solo "A" = fino
//     a quel giorno;
//   • mese senza anno = anno corrente;
//   • il prodotto si somma al periodo.
// DAS, in ordine: (1) DAS FIRMATO della consegna, il file allegato in
// Consegne (ordini.das_firmato_url); (2) documenti del fornitore caricati in
// Allegati → DAS ricevuti (documenti_ordine, tipo 'das'). Il numero viene dal
// registro fiscale o dal DAS emesso da noi (das_documenti). Sulla pagina ogni
// riga ha il pulsante per aprire il file; in stampa esce solo il numero.
// Un DAS emesso ma senza file firmato si vede come "emesso, non firmato".
// RIEPILOGO PER MESE: una riga per mese sugli stessi ordini filtrati, con i
// litri divisi per prodotto quando i prodotti sono più di uno.
// ══════════════════════════════════════════════════════════════════
var _STZ_ACQ_MESI = ['','Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno','Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'];

function _stzAcqVal(id) {
  var el = document.getElementById(id);
  return el ? (el.value || '') : '';
}

function _stzAcqFmtData(iso) {
  return new Date(iso + 'T12:00:00').toLocaleDateString('it-IT');
}

// Legge i filtri a schermo e restituisce intervallo, prodotto ed etichetta.
function _stzAcqFiltri() {
  var anno = _stzAcqVal('stz-acq-anno');
  var mese = _stzAcqVal('stz-acq-mese');
  var da = _stzAcqVal('stz-acq-da');
  var a = _stzAcqVal('stz-acq-a');
  var prodotto = _stzAcqVal('stz-acq-prodotto');
  var dal = '', al = '', periodoLabel = 'Tutti i dati';

  if (da || a) {
    // Se le due date sono invertite si scambiano: l'intervallo resta valido.
    if (da && a && da > a) { var t = da; da = a; a = t; }
    dal = da; al = a;
    if (da && a) periodoLabel = _stzAcqFmtData(da) + ' — ' + _stzAcqFmtData(a);
    else if (da) periodoLabel = 'dal ' + _stzAcqFmtData(da);
    else periodoLabel = 'fino al ' + _stzAcqFmtData(a);
  } else if (mese) {
    if (!anno) anno = String(new Date().getFullYear());
    var ultimoGiorno = new Date(parseInt(anno, 10), parseInt(mese, 10), 0).getDate();
    dal = anno + '-' + mese + '-01';
    al = anno + '-' + mese + '-' + String(ultimoGiorno).padStart(2, '0');
    periodoLabel = _STZ_ACQ_MESI[parseInt(mese, 10)] + ' ' + anno;
  } else if (anno) {
    dal = anno + '-01-01';
    al = anno + '-12-31';
    periodoLabel = 'Anno ' + anno;
  }
  return { dal: dal, al: al, prodotto: prodotto, periodoLabel: periodoLabel, prodottoLabel: prodotto || 'Tutti i prodotti' };
}

// Chiamata dai filtri di periodo: 'mese' = anno o mese, 'date' = Da o A.
function stzAcqCambiaPeriodo(origine) {
  var elAnno = document.getElementById('stz-acq-anno');
  var elMese = document.getElementById('stz-acq-mese');
  var elDa = document.getElementById('stz-acq-da');
  var elA = document.getElementById('stz-acq-a');
  if (origine === 'date') {
    if ((elDa && elDa.value) || (elA && elA.value)) {
      if (elAnno) elAnno.value = '';
      if (elMese) elMese.value = '';
    }
  } else {
    if (elDa) elDa.value = '';
    if (elA) elA.value = '';
    // mese scelto senza anno: si mostra l'anno corrente, che è quello usato
    if (elMese && elMese.value && elAnno && !elAnno.value) elAnno.value = String(new Date().getFullYear());
  }
  caricaReportAcquistiStazione();
}

function stzAcqAzzeraFiltri() {
  var elAnno = document.getElementById('stz-acq-anno');
  if (elAnno) elAnno.value = String(new Date().getFullYear());
  ['stz-acq-mese', 'stz-acq-da', 'stz-acq-a', 'stz-acq-prodotto'].forEach(function(id) {
    var el = document.getElementById(id);
    if (el) el.value = '';
  });
  caricaReportAcquistiStazione();
}

// Tendina prodotti: quelli delle cisterne della stazione. Si riempie una volta.
async function _stzAcqPopolaProdotti() {
  var sel = document.getElementById('stz-acq-prodotto');
  if (!sel || sel.options.length > 1) return;
  var res = await sb.from('cisterne').select('prodotto').eq('sede', 'stazione_oppido');
  var visti = {};
  (res.data || []).forEach(function(c) { if (c.prodotto) visti[c.prodotto] = true; });
  var nomi = Object.keys(visti).sort(function(x, y) {
    var gx = x.toLowerCase().indexOf('gasolio') >= 0, gy = y.toLowerCase().indexOf('gasolio') >= 0;
    if (gx && !gy) return -1;
    if (!gx && gy) return 1;
    return x.localeCompare(y);
  });
  if (sel.options.length > 1) return; // un altro caricamento ha già riempito
  nomi.forEach(function(n) { _stzAcqAggiungiProdotto(sel, n); });
}

function _stzAcqAggiungiProdotto(sel, nome) {
  for (var i = 0; i < sel.options.length; i++) { if (sel.options[i].value === nome) return; }
  var o = document.createElement('option');
  o.value = nome; o.textContent = nome;
  sel.appendChild(o);
}

async function _queryAcquistiStazione() {
  var f = _stzAcqFiltri();
  var costruisci = function() {
    var q = sb.from('ordini').select('*').eq('tipo_ordine', 'stazione_servizio').neq('stato', 'annullato');
    if (f.dal) q = q.gte('data', f.dal);
    if (f.al) q = q.lte('data', f.al);
    if (f.prodotto) q = q.eq('prodotto', f.prodotto);
    return q.order('data', { ascending: false }).order('id', { ascending: true });
  };
  var ordini = [], errore = null;
  try {
    if (typeof _pfFetchAllPages === 'function') {
      ordini = await _pfFetchAllPages(costruisci);
    } else {
      var res = await costruisci();
      if (res.error) errore = res.error.message;
      ordini = res.data || [];
    }
  } catch (e) {
    errore = (e && e.message) ? e.message : String(e);
  }
  return { ordini: ordini || [], periodoLabel: f.periodoLabel, prodottoLabel: f.prodottoLabel, filtri: f, errore: errore };
}

// DAS del fornitore e numeri DAS degli ordini. Mappa per ordine_id:
//   { firmato: {url, nome} | null, docs: [ {nome_file, percorso_storage, ...} ],
//     emesso: true se esiste un DAS emesso da noi, numero: 'testo' | '' }
async function _stzAcqCaricaDas(ordini) {
  var mappa = {};
  var ids = (ordini || []).map(function(o) {
    var url = String(o.das_firmato_url || '').trim();
    mappa[o.id] = {
      firmato: /^https?:\/\//i.test(url) ? { url: url, nome: o.das_firmato_nome || 'DAS firmato' } : null,
      docs: [], emesso: false, numero: ''
    };
    return o.id;
  });
  var avvisi = [];
  var BLOCCO = 80; // id per chiamata: evita indirizzi troppo lunghi
  for (var i = 0; i < ids.length; i += BLOCCO) {
    var parte = ids.slice(i, i + BLOCCO);
    var ris = await Promise.all([
      sb.from('documenti_ordine').select('ordine_id,nome_file,percorso_storage,tipo,created_at').eq('tipo', 'das').in('ordine_id', parte),
      sb.from('movimenti_fiscali').select('ordine_id,num_das').in('ordine_id', parte),
      sb.from('das_documenti').select('ordine_id,numero_progressivo,anno,num_documento').in('ordine_id', parte)
    ]);
    if (ris[0].error) avvisi.push('documenti DAS: ' + ris[0].error.message);
    if (ris[1].error) avvisi.push('numeri DAS (registro): ' + ris[1].error.message);
    if (ris[2].error) avvisi.push('numeri DAS (documenti): ' + ris[2].error.message);
    (ris[0].data || []).forEach(function(d) { if (mappa[d.ordine_id]) mappa[d.ordine_id].docs.push(d); });
    // Numero: prima quello del registro fiscale, poi quello del documento DAS.
    (ris[1].data || []).forEach(function(m) {
      if (mappa[m.ordine_id] && m.num_das) mappa[m.ordine_id].numero = String(m.num_das);
    });
    (ris[2].data || []).forEach(function(d) {
      var v = mappa[d.ordine_id];
      if (!v) return;
      v.emesso = true;
      if (v.numero) return;
      if (d.num_documento) v.numero = String(d.num_documento);
      else if (d.numero_progressivo != null) v.numero = d.numero_progressivo + (d.anno ? '/' + d.anno : '');
    });
  }
  Object.keys(mappa).forEach(function(k) {
    mappa[k].docs.sort(function(x, y) { return String(x.created_at || '') < String(y.created_at || '') ? -1 : 1; });
  });
  return { mappa: mappa, avvisi: avvisi };
}

function _stzAcqUrlDas(percorso) {
  return SUPABASE_URL + '/storage/v1/object/public/Das/' + encodeURI(percorso || '');
}

function _stzAcqEImmagine(nome) {
  return /\.(jpe?g|png|gif|webp)$/i.test(String(nome || ''));
}

function _stzAcqHaFile(info) {
  return !!(info && (info.firmato || info.docs.length));
}

function _stzAcqPulsanteDas(url, nomeFile, etichetta, verde) {
  var stile = 'display:inline-block;background:' + (verde ? '#EAF3DE' : '#E6F1FB') + ';border:0.5px solid ' + (verde ? '#639922' : '#378ADD') + ';color:' + (verde ? '#27500A' : '#0C447C') + ';font-size:11px;font-weight:600;padding:4px 10px;border-radius:6px;cursor:pointer;text-decoration:none;margin:1px 2px;font-family:inherit';
  var pulito = String(url).replace(/'/g, '%27').replace(/"/g, '%22').replace(/</g, '%3C').replace(/>/g, '%3E');
  // immagine se lo dice il nome del file o l'indirizzo (senza la parte dopo ?)
  if (_stzAcqEImmagine(nomeFile) || _stzAcqEImmagine(String(url).split('?')[0])) {
    return '<button type="button" title="' + esc(nomeFile) + '" onclick="apriLightbox(\'' + pulito + '\')" style="' + stile + '">' + etichetta + '</button>';
  }
  return '<a href="' + pulito + '" target="_blank" rel="noopener" title="' + esc(nomeFile) + '" style="' + stile + '">' + etichetta + '</a>';
}

// Cella DAS per la pagina: pulsanti che aprono i file, oppure lo stato.
function _stzAcqCellaDas(info) {
  var numero = info && info.numero ? '<div style="font-family:var(--font-mono);font-size:11px;color:var(--text-muted)">n. ' + esc(info.numero) + '</div>' : '';
  if (!_stzAcqHaFile(info)) {
    if (info && info.emesso) {
      return '<span title="Il DAS è stato emesso ma in Consegne non è allegato il file firmato" style="display:inline-block;background:#FAEEDA;color:#633806;font-size:11px;font-weight:600;padding:3px 9px;border-radius:6px">emesso, non firmato</span>' + numero;
    }
    return '<span style="display:inline-block;background:#FCEBEB;color:#A32D2D;font-size:11px;font-weight:600;padding:3px 9px;border-radius:6px">manca</span>' + numero;
  }
  var h = '';
  if (info.firmato) h += _stzAcqPulsanteDas(info.firmato.url, info.firmato.nome, '📄 Apri DAS', true);
  info.docs.forEach(function(d, i) {
    h += _stzAcqPulsanteDas(_stzAcqUrlDas(d.percorso_storage), d.nome_file, '📎 DAS fornitore' + (info.docs.length > 1 ? ' ' + (i + 1) : ''), false);
  });
  return h + numero;
}

// Testo DAS per la stampa: solo il numero.
function _stzAcqTestoDasStampa(info) {
  if (info && info.numero) return esc(info.numero);
  if (_stzAcqHaFile(info)) return 'allegato, numero non registrato';
  return '—';
}

function _calcolaRiepilogoAcquisti(ordini) {
  var perProdotto = {};
  var totLitri = 0, totImponibile = 0, totIva = 0, totTotale = 0;
  ordini.forEach(function(r) {
    var litri = Number(r.litri);
    // Costo REALE per litro alla stazione = costo prodotto + trasporto per portarlo a Oppido.
    // Senza trasporto il CMP della stazione risulta sottostimato → margine gonfiato.
    var costoL = Number(r.costo_litro) + Number(r.trasporto_litro || 0);
    var aliquotaIva = Number(r.iva) || 22;
    var imponibile = costoL * litri;
    var iva = imponibile * aliquotaIva / 100;
    var totale = imponibile + iva;
    totLitri += litri; totImponibile += imponibile; totIva += iva; totTotale += totale;
    if (!perProdotto[r.prodotto]) perProdotto[r.prodotto] = { litri:0, imponibile:0, iva:0, totale:0, ordini:0, costoSum:0 };
    var p = perProdotto[r.prodotto];
    p.litri += litri; p.imponibile += imponibile; p.iva += iva; p.totale += totale; p.ordini++; p.costoSum += costoL * litri;
  });
  return { perProdotto, totLitri, totImponibile, totIva, totTotale };
}

// Totali per mese sugli ordini già filtrati. Stessi calcoli del riepilogo
// per prodotto, così i totali delle due tabelle coincidono.
function _stzAcqRiepilogoMesi(ordini) {
  var perMese = {}, prodotti = {};
  (ordini || []).forEach(function(r) {
    var chiave = String(r.data || '').substring(0, 7); // AAAA-MM
    var litri = Number(r.litri);
    var costoL = Number(r.costo_litro) + Number(r.trasporto_litro || 0);
    var aliquotaIva = Number(r.iva) || 22;
    var imponibile = costoL * litri;
    var iva = imponibile * aliquotaIva / 100;
    if (!perMese[chiave]) perMese[chiave] = { chiave: chiave, ordini: 0, litri: 0, imponibile: 0, iva: 0, totale: 0, litriProdotto: {} };
    var m = perMese[chiave];
    m.ordini++; m.litri += litri; m.imponibile += imponibile; m.iva += iva; m.totale += imponibile + iva;
    m.litriProdotto[r.prodotto] = (m.litriProdotto[r.prodotto] || 0) + litri;
    prodotti[r.prodotto] = (prodotti[r.prodotto] || 0) + litri;
  });
  var mesi = Object.keys(perMese).sort().map(function(k) {
    var m = perMese[k];
    var mm = parseInt(k.substring(5, 7), 10);
    m.label = (_STZ_ACQ_MESI[mm] || k) + ' ' + k.substring(0, 4);
    return m;
  });
  var nomi = Object.keys(prodotti).sort(function(x, y) {
    var gx = String(x).toLowerCase().indexOf('gasolio') >= 0, gy = String(y).toLowerCase().indexOf('gasolio') >= 0;
    if (gx && !gy) return -1;
    if (!gx && gy) return 1;
    return String(x).localeCompare(String(y));
  });
  return { mesi: mesi, prodotti: nomi, litriProdotto: prodotti };
}

// Tabella "Riepilogo per mese". perStampa = stile del report stampabile.
function _stzAcqTabellaMesi(ordini, r, perStampa) {
  var rm = _stzAcqRiepilogoMesi(ordini);
  var conProdotti = rm.prodotti.length > 1;
  var c = perStampa ? 'padding:6px 8px;border:1px solid #ddd' : '';
  var n = (perStampa ? c + ';' : '') + 'text-align:right;font-family:' + (perStampa ? 'Courier New,monospace' : 'var(--font-mono)');
  var td = function(stile, testo) { return '<td' + (stile ? ' style="' + stile + '"' : '') + '>' + testo + '</td>'; };
  var h = '<table><thead><tr><th>Mese</th><th>Ordini</th>';
  if (conProdotti) rm.prodotti.forEach(function(p) { h += '<th>Litri ' + esc(p) + '</th>'; });
  h += '<th>Litri' + (conProdotti ? ' totali' : '') + '</th><th>Prezzo medio €/L</th><th>Imponibile</th><th>IVA</th><th>Totale</th></tr></thead><tbody>';
  rm.mesi.forEach(function(m) {
    h += '<tr>' + td(c, '<strong>' + esc(m.label) + '</strong>') + td((c ? c + ';' : '') + 'text-align:center', m.ordini);
    if (conProdotti) rm.prodotti.forEach(function(p) { h += td(n, m.litriProdotto[p] ? fmtL(m.litriProdotto[p]) : '—'); });
    h += td(n, fmtL(m.litri)) + td(n, m.litri > 0 ? '€ ' + (m.imponibile / m.litri).toFixed(6) : '—') + td(n, fmtE(m.imponibile)) + td(n, fmtE(m.iva)) + td(n + ';font-weight:' + (perStampa ? 'bold' : '600'), fmtE(m.totale)) + '</tr>';
  });
  var ct = perStampa ? 'padding:8px;border:1px solid #ddd' : '';
  var nt = (perStampa ? ct + ';' : '') + 'text-align:right;font-family:' + (perStampa ? 'Courier New,monospace' : 'var(--font-mono)');
  h += '<tr' + (perStampa ? ' class="tot"' : ' style="border-top:2px solid var(--accent);font-weight:600"') + '>' + td(ct, 'TOTALE') + td((ct ? ct + ';' : '') + 'text-align:center', ordini.length);
  if (conProdotti) rm.prodotti.forEach(function(p) { h += td(nt, fmtL(rm.litriProdotto[p])); });
  h += td(nt, fmtL(r.totLitri)) + td(nt, r.totLitri > 0 ? '€ ' + (r.totImponibile / r.totLitri).toFixed(6) : '—') + td(nt, fmtE(r.totImponibile)) + td(nt, fmtE(r.totIva)) + td(nt + ';font-weight:' + (perStampa ? 'bold' : '700'), fmtE(r.totTotale)) + '</tr>';
  return h + '</tbody></table>';
}

var _stzAcqGiro = 0; // scarta le risposte arrivate dopo un filtro più recente

async function caricaReportAcquistiStazione() {
  var el = document.getElementById('stz-acquisti-report');
  if (!el) return;
  var giro = ++_stzAcqGiro;
  await _stzAcqPopolaProdotti();
  var q = await _queryAcquistiStazione();
  if (giro !== _stzAcqGiro) return;
  var ordini = q.ordini;
  var mono = 'font-family:var(--font-mono)';

  // Striscia dei filtri applicati: si vede sempre cosa sta filtrando la tabella
  var striscia = '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:12px;padding:8px 12px;background:var(--bg);border:0.5px solid var(--border);border-radius:8px;font-size:12px">'
    + '<span style="color:var(--text-muted)">Filtro applicato:</span>'
    + '<strong>' + esc(q.periodoLabel) + '</strong>'
    + '<span style="color:var(--text-muted)">·</span>'
    + '<strong>' + esc(q.prodottoLabel) + '</strong>'
    + '</div>';

  if (q.errore) {
    el.innerHTML = striscia + '<div style="background:#FCEBEB;border-left:4px solid #E24B4A;border-radius:8px;padding:12px 14px;color:#791F1F;font-size:12.5px">Errore nella lettura degli acquisti: ' + esc(q.errore) + '</div>';
    return;
  }
  if (!ordini.length) {
    el.innerHTML = striscia + '<div class="loading">Nessun acquisto trovato per il filtro selezionato</div>';
    return;
  }

  // Prodotti presenti negli ordini ma non nelle cisterne: entrano nella tendina
  var selProd = document.getElementById('stz-acq-prodotto');
  if (selProd && !q.filtri.prodotto) {
    ordini.forEach(function(o) { if (o.prodotto) _stzAcqAggiungiProdotto(selProd, o.prodotto); });
  }

  var das = await _stzAcqCaricaDas(ordini);
  if (giro !== _stzAcqGiro) return;
  var nMancanti = 0;
  ordini.forEach(function(o) { if (!_stzAcqHaFile(das.mappa[o.id])) nMancanti++; });

  var r = _calcolaRiepilogoAcquisti(ordini);
  var html = striscia;

  if (das.avvisi.length) {
    html += '<div style="background:#FAEEDA;border-left:4px solid #BA7517;border-radius:8px;padding:10px 14px;margin-bottom:12px;color:#633806;font-size:12px">Non è stato possibile leggere tutto sui DAS — ' + esc(das.avvisi.join(' · ')) + '</div>';
  }

  // KPI cards
  var kpi = function(etichetta, valore, coloreSfondo, coloreTesto) {
    return '<div style="background:' + (coloreSfondo || '#EEEDFE') + ';border-radius:8px;padding:12px 20px;flex:1;min-width:120px;text-align:center"><div style="font-size:10px;color:' + (coloreTesto || '#26215C') + ';text-transform:uppercase">' + etichetta + '</div><div style="font-size:20px;font-weight:700;' + mono + (coloreTesto ? ';color:' + coloreTesto : '') + '">' + valore + '</div></div>';
  };
  html += '<div style="display:flex;gap:12px;margin-bottom:16px;flex-wrap:wrap">';
  html += kpi('Litri totali', fmtL(r.totLitri));
  html += kpi('Imponibile', fmtE(r.totImponibile));
  html += kpi('IVA', fmtE(r.totIva));
  html += kpi('Totale IVA incl.', fmtE(r.totTotale));
  html += kpi('Ordini', ordini.length);
  html += nMancanti > 0 ? kpi('Senza file DAS', nMancanti, '#FCEBEB', '#A32D2D') : kpi('Senza file DAS', '0', '#EAF3DE', '#27500A');
  html += '</div>';

  // Riepilogo per prodotto
  html += '<div style="font-size:12px;font-weight:600;color:#6B5FCC;margin-bottom:6px;text-transform:uppercase">Riepilogo per prodotto</div>';
  html += '<div style="overflow-x:auto"><table><thead><tr><th>Prodotto</th><th>Ordini</th><th>Litri</th><th>Prezzo medio €/L</th><th>Imponibile</th><th>IVA</th><th>Totale</th></tr></thead><tbody>';
  Object.entries(r.perProdotto).forEach(function(e) {
    var prod = e[0], v = e[1];
    var pm = v.litri > 0 ? (v.costoSum / v.litri).toFixed(6) : '—';
    html += '<tr><td><strong>'+esc(prod)+'</strong></td><td style="text-align:center">'+v.ordini+'</td><td style="'+mono+';text-align:right">'+fmtL(v.litri)+'</td><td style="'+mono+';text-align:right">€ '+pm+'</td><td style="'+mono+';text-align:right">'+fmtE(v.imponibile)+'</td><td style="'+mono+';text-align:right">'+fmtE(v.iva)+'</td><td style="'+mono+';text-align:right;font-weight:600">'+fmtE(v.totale)+'</td></tr>';
  });
  html += '<tr style="border-top:2px solid var(--accent);font-weight:600"><td>TOTALE</td><td style="text-align:center">'+ordini.length+'</td><td style="'+mono+';text-align:right">'+fmtL(r.totLitri)+'</td><td style="'+mono+';text-align:right">€ '+(r.totLitri>0?(r.totImponibile/r.totLitri).toFixed(6):'—')+'</td><td style="'+mono+';text-align:right">'+fmtE(r.totImponibile)+'</td><td style="'+mono+';text-align:right">'+fmtE(r.totIva)+'</td><td style="'+mono+';text-align:right;font-weight:700">'+fmtE(r.totTotale)+'</td></tr>';
  html += '</tbody></table></div>';

  // Riepilogo per mese
  html += '<div style="font-size:12px;font-weight:600;color:#6B5FCC;margin-bottom:6px;margin-top:16px;text-transform:uppercase">Riepilogo per mese</div>';
  html += '<div style="overflow-x:auto">' + _stzAcqTabellaMesi(ordini, r, false) + '</div>';

  // Dettaglio ordini
  html += '<div style="font-size:12px;font-weight:600;color:#6B5FCC;margin-bottom:6px;margin-top:16px;text-transform:uppercase">Dettaglio ordini</div>';
  html += '<div style="overflow-x:auto"><table><thead><tr><th>#</th><th>Data</th><th>Prodotto</th><th>Fornitore</th><th>Litri</th><th>€/L netto<br><span style="font-weight:400;font-size:9px;color:#888">(prodotto + trasporto)</span></th><th>Imponibile</th><th>IVA</th><th>Totale</th><th>DAS</th></tr></thead><tbody>';
  ordini.forEach(function(o, i) {
    var litri = Number(o.litri), costoL = Number(o.costo_litro) + Number(o.trasporto_litro || 0), aliq = Number(o.iva)||22;
    var imp = costoL*litri, iva = imp*aliq/100, tot = imp+iva;
    html += '<tr><td style="text-align:center">'+(i+1)+'</td><td>'+_stzAcqFmtData(o.data)+'</td><td>'+esc(o.prodotto)+'</td><td>'+esc(o.fornitore)+'</td><td style="'+mono+';text-align:right">'+fmtL(litri)+'</td><td style="'+mono+';text-align:right">'+fmt(costoL)+'</td><td style="'+mono+';text-align:right">'+fmtE(imp)+'</td><td style="'+mono+';text-align:right">'+fmtE(iva)+'</td><td style="'+mono+';text-align:right;font-weight:600">'+fmtE(tot)+'</td><td style="text-align:center;white-space:nowrap">'+_stzAcqCellaDas(das.mappa[o.id])+'</td></tr>';
  });
  html += '<tr style="border-top:2px solid var(--accent);font-weight:600"><td colspan="4">TOTALE</td><td style="'+mono+';text-align:right">'+fmtL(r.totLitri)+'</td><td></td><td style="'+mono+';text-align:right">'+fmtE(r.totImponibile)+'</td><td style="'+mono+';text-align:right">'+fmtE(r.totIva)+'</td><td style="'+mono+';text-align:right;font-weight:700">'+fmtE(r.totTotale)+'</td><td></td></tr>';
  html += '</tbody></table></div>';
  el.innerHTML = html;
}

async function stampaReportAcquistiStazione() {
  var w = _apriReport("Report acquisti stazione"); if (!w) return;
  var q = await _queryAcquistiStazione();
  var ordini = q.ordini, periodoLabel = q.periodoLabel;
  if (q.errore) { toast('Errore: ' + q.errore); try { w.close(); } catch (e) {} return; }
  if (!ordini || !ordini.length) { toast('Nessun acquisto trovato'); try { w.close(); } catch (e) {} return; }
  var r = _calcolaRiepilogoAcquisti(ordini);
  var das = await _stzAcqCaricaDas(ordini);
  var cella = 'padding:6px 8px;border:1px solid #ddd';
  var cellaN = cella + ';text-align:right;font-family:Courier New,monospace';

  // Riepilogo per prodotto HTML
  var riepilogoHtml = '';
  Object.entries(r.perProdotto).forEach(function(e) {
    var prod = e[0], v = e[1];
    var pm = v.litri > 0 ? (v.costoSum / v.litri).toFixed(6) : '—';
    riepilogoHtml += '<tr><td style="'+cella+'"><strong>'+esc(prod)+'</strong></td><td style="'+cella+';text-align:center">'+v.ordini+'</td><td style="'+cellaN+'">'+fmtL(v.litri)+'</td><td style="'+cellaN+'">€ '+pm+'</td><td style="'+cellaN+'">'+fmtE(v.imponibile)+'</td><td style="'+cellaN+'">'+fmtE(v.iva)+'</td><td style="'+cellaN+';font-weight:bold">'+fmtE(v.totale)+'</td></tr>';
  });
  riepilogoHtml += '<tr class="tot"><td style="padding:8px;border:1px solid #ddd">TOTALE</td><td style="padding:8px;border:1px solid #ddd;text-align:center">'+ordini.length+'</td><td style="padding:8px;border:1px solid #ddd;text-align:right;font-family:Courier New,monospace">'+fmtL(r.totLitri)+'</td><td style="padding:8px;border:1px solid #ddd;text-align:right;font-family:Courier New,monospace">€ '+(r.totLitri>0?(r.totImponibile/r.totLitri).toFixed(6):'—')+'</td><td style="padding:8px;border:1px solid #ddd;text-align:right;font-family:Courier New,monospace">'+fmtE(r.totImponibile)+'</td><td style="padding:8px;border:1px solid #ddd;text-align:right;font-family:Courier New,monospace">'+fmtE(r.totIva)+'</td><td style="padding:8px;border:1px solid #ddd;text-align:right;font-family:Courier New,monospace;font-weight:bold">'+fmtE(r.totTotale)+'</td></tr>';

  // Dettaglio ordini HTML
  var righeHtml = '';
  ordini.forEach(function(o, i) {
    var litri = Number(o.litri), costoL = Number(o.costo_litro) + Number(o.trasporto_litro || 0), aliq = Number(o.iva)||22;
    var imp = costoL*litri, iva = imp*aliq/100, tot = imp+iva;
    righeHtml += '<tr><td style="'+cella+';text-align:center">'+(i+1)+'</td><td style="'+cella+'">'+_stzAcqFmtData(o.data)+'</td><td style="'+cella+'">'+esc(o.prodotto)+'</td><td style="'+cella+'">'+esc(o.fornitore)+'</td><td style="'+cellaN+'">'+fmtL(litri)+'</td><td style="'+cellaN+'">'+fmt(costoL)+'</td><td style="'+cellaN+'">'+fmtE(imp)+'</td><td style="'+cellaN+'">'+fmtE(iva)+'</td><td style="'+cellaN+';font-weight:bold">'+fmtE(tot)+'</td><td style="'+cella+';text-align:center;font-family:Courier New,monospace">'+_stzAcqTestoDasStampa(das.mappa[o.id])+'</td></tr>';
  });
  righeHtml += '<tr class="tot"><td style="padding:8px;border:1px solid #ddd" colspan="4">TOTALE</td><td style="padding:8px;border:1px solid #ddd;text-align:right;font-family:Courier New,monospace">'+fmtL(r.totLitri)+'</td><td style="padding:8px;border:1px solid #ddd"></td><td style="padding:8px;border:1px solid #ddd;text-align:right;font-family:Courier New,monospace">'+fmtE(r.totImponibile)+'</td><td style="padding:8px;border:1px solid #ddd;text-align:right;font-family:Courier New,monospace">'+fmtE(r.totIva)+'</td><td style="padding:8px;border:1px solid #ddd;text-align:right;font-family:Courier New,monospace;font-weight:bold">'+fmtE(r.totTotale)+'</td><td style="padding:8px;border:1px solid #ddd"></td></tr>';

  var html = '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Acquisti Stazione Oppido</title>' +
    '<style>body{font-family:Arial,sans-serif;font-size:11px;margin:0;padding:15mm}' +
    '@media print{.no-print{display:none!important}@page{size:landscape;margin:10mm}}' +
    '@media(max-width:600px){body{padding:4mm!important;font-size:10px}table{font-size:9px}th,td{padding:4px 3px!important}}' +
    'table{width:100%;border-collapse:collapse;margin-bottom:16px}' +
    'th{background:#6B5FCC;color:#fff;padding:8px 6px;font-size:9px;text-transform:uppercase;letter-spacing:0.4px;border:1px solid #5A4FBB;text-align:center}' +
    '.tot td{border-top:3px solid #6B5FCC!important;font-weight:bold;font-size:12px;background:#EEEDFE!important}' +
    '</style></head><body>';

  html += '<div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #6B5FCC;padding-bottom:10px;margin-bottom:14px">';
  html += '<div><div style="font-size:20px;font-weight:bold;color:#6B5FCC">ACQUISTI STAZIONE OPPIDO</div>';
  html += '<div style="font-size:12px;color:#666;margin-top:3px">Periodo: <strong>' + esc(periodoLabel) + '</strong> — Prodotto: <strong>' + esc(q.prodottoLabel) + '</strong> — Ordini: <strong>' + ordini.length + '</strong></div></div>';
  html += '<div style="text-align:right"><div style="font-size:16px;font-weight:bold;letter-spacing:1px">PHOENIX FUEL SRL</div>';
  html += '<div style="font-size:10px;color:#666">Generato il: ' + new Date().toLocaleDateString('it-IT') + '</div></div></div>';

  html += '<div style="display:flex;gap:12px;margin-bottom:14px;flex-wrap:wrap">';
  html += '<div style="background:#EEEDFE;border:1px solid #6B5FCC;border-radius:6px;padding:12px 20px;text-align:center"><div style="font-size:9px;color:#26215C;text-transform:uppercase">Litri totali</div><div style="font-size:20px;font-weight:bold;font-family:Courier New,monospace">'+fmtL(r.totLitri)+'</div></div>';
  html += '<div style="background:#EEEDFE;border:1px solid #6B5FCC;border-radius:6px;padding:12px 20px;text-align:center"><div style="font-size:9px;color:#26215C;text-transform:uppercase">Imponibile</div><div style="font-size:20px;font-weight:bold;font-family:Courier New,monospace">'+fmtE(r.totImponibile)+'</div></div>';
  html += '<div style="background:#EEEDFE;border:1px solid #6B5FCC;border-radius:6px;padding:12px 20px;text-align:center"><div style="font-size:9px;color:#26215C;text-transform:uppercase">IVA</div><div style="font-size:20px;font-weight:bold;font-family:Courier New,monospace">'+fmtE(r.totIva)+'</div></div>';
  html += '<div style="background:#EEEDFE;border:1px solid #6B5FCC;border-radius:6px;padding:12px 20px;text-align:center"><div style="font-size:9px;color:#26215C;text-transform:uppercase">Totale</div><div style="font-size:20px;font-weight:bold;font-family:Courier New,monospace">'+fmtE(r.totTotale)+'</div></div>';
  html += '</div>';

  html += '<div style="font-size:12px;font-weight:bold;color:#6B5FCC;margin-bottom:6px;text-transform:uppercase">Riepilogo per prodotto</div>';
  html += '<table><thead><tr><th>Prodotto</th><th>Ordini</th><th>Litri</th><th>Prezzo medio €/L</th><th>Imponibile</th><th>IVA</th><th>Totale</th></tr></thead><tbody>' + riepilogoHtml + '</tbody></table>';

  html += '<div style="font-size:12px;font-weight:bold;color:#6B5FCC;margin-bottom:6px;text-transform:uppercase">Riepilogo per mese</div>';
  html += _stzAcqTabellaMesi(ordini, r, true);

  html += '<div style="font-size:12px;font-weight:bold;color:#6B5FCC;margin-bottom:6px;text-transform:uppercase">Dettaglio ordini</div>';
  html += '<table><thead><tr><th>#</th><th>Data</th><th>Prodotto</th><th>Fornitore</th><th>Litri</th><th>€/L netto</th><th>Imponibile</th><th>IVA</th><th>Totale</th><th>N. DAS</th></tr></thead><tbody>' + righeHtml + '</tbody></table>';

  html += '<div class="no-print" style="position:fixed;bottom:20px;right:20px;display:flex;gap:8px">';
  html += '<button onclick="window.print()" style="border:none;padding:10px 18px;border-radius:8px;font-size:13px;cursor:pointer;font-weight:bold;background:#6B5FCC;color:#fff">🖨️ Stampa / PDF</button>';
  html += '<button onclick="window.close()" style="border:none;padding:10px 18px;border-radius:8px;font-size:13px;cursor:pointer;font-weight:bold;background:#E24B4A;color:#fff">✕ Chiudi</button>';
  html += '</div></body></html>';

  w.document.open(); w.document.write(html); w.document.close();
}

// ── Report stazione ──

// ══════════════════════════════════════════════════════════════════
// DISTRIBUZIONE CISTERNE (stesso prodotto, totale invariato)
// ══════════════════════════════════════════════════════════════════

async function apriDistribuzioneCisterne(prodotto, sede) {
  var { data: cisterne } = await sb.from('cisterne').select('*').eq('sede', sede).eq('prodotto', prodotto).order('nome');
  if (!cisterne || cisterne.length < 2) { toast('Servono almeno 2 cisterne dello stesso prodotto'); return; }

  var totale = 0;
  cisterne.forEach(function(c) { totale += Number(c.livello_attuale || 0); });
  totale = Math.round(totale);

  var pi = cacheProdotti.find(function(p) { return p.nome === prodotto; });
  var colore = pi ? pi.colore : '#888';

  window._distCisterne = { cisterne: cisterne, totale: totale, prodotto: prodotto, sede: sede };

  var html = '<div style="font-size:16px;font-weight:600;margin-bottom:4px">⚖️ Distribuisci ' + esc(prodotto) + '</div>';
  html += '<div style="font-size:13px;color:var(--text-muted);margin-bottom:16px">Sposta il carburante tra le cisterne. Il totale resta invariato.</div>';

  // KPI totale
  html += '<div style="background:#EAF3DE;border-radius:8px;padding:14px 20px;margin-bottom:16px;display:flex;justify-content:space-between;align-items:center">';
  html += '<div><div style="font-size:11px;color:#3B6D11;text-transform:uppercase">Totale ' + esc(prodotto) + '</div><div style="font-size:24px;font-weight:600;font-family:var(--font-mono);color:#27500A">' + _sep(totale.toLocaleString('it-IT')) + ' L</div></div>';
  html += '<div style="text-align:right"><div style="font-size:11px;color:#3B6D11;text-transform:uppercase">Da assegnare</div><div id="dist-rimanente" style="font-size:24px;font-weight:600;font-family:var(--font-mono);color:#27500A">0 L</div></div>';
  html += '</div>';

  // Cisterne
  html += '<div style="display:flex;flex-direction:column;gap:14px;margin-bottom:16px">';
  cisterne.forEach(function(c, idx) {
    var cap = Number(c.capacita_max) || 10000;
    var att = Math.round(Number(c.livello_attuale || 0));
    html += '<div style="background:var(--bg);border-radius:8px;padding:14px;border-left:4px solid ' + colore + ';border-radius:0">';
    html += '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">';
    html += '<div><div style="font-size:14px;font-weight:500">' + esc(c.nome) + '</div><div style="font-size:12px;color:var(--text-muted)">Capacità: ' + _sep(cap.toLocaleString('it-IT')) + ' L</div></div>';
    html += '<div style="font-size:12px;color:var(--text-muted)">Attuale: <strong style="font-family:var(--font-mono)">' + _sep(att.toLocaleString('it-IT')) + ' L</strong></div>';
    html += '</div>';
    html += '<div style="display:flex;align-items:center;gap:12px">';
    html += '<input type="range" class="dist-slider" data-idx="' + idx + '" min="0" max="' + totale + '" value="' + att + '" step="1" oninput="_distSlider(' + idx + ')" style="flex:1" />';
    html += '<div style="display:flex;align-items:center;gap:4px"><input type="number" id="dist-val-' + idx + '" class="dist-val" data-idx="' + idx + '" value="' + att + '" min="0" max="' + totale + '" step="1" oninput="_distInput(' + idx + ')" style="width:100px;font-family:var(--font-mono);font-size:15px;text-align:right;padding:6px 8px" /><span style="font-size:13px;color:var(--text-muted)">L</span></div>';
    html += '</div>';
    html += '<div style="margin-top:6px;height:6px;background:var(--border);border-radius:3px;overflow:hidden"><div id="dist-bar-' + idx + '" style="height:100%;width:' + Math.round(att / cap * 100) + '%;background:' + colore + ';border-radius:3px;transition:width 0.2s"></div></div>';
    var pctFill = cap > 0 ? Math.round(att / cap * 100) : 0;
    html += '<div id="dist-pct-' + idx + '" style="font-size:10px;color:var(--text-muted);margin-top:2px;text-align:right">' + pctFill + '% della capacità</div>';
    html += '</div>';
  });
  html += '</div>';

  // Warning overflow
  html += '<div id="dist-warning" style="display:none;background:#FCEBEB;border-radius:8px;padding:10px 14px;margin-bottom:12px;font-size:13px;color:#791F1F;font-weight:500"></div>';

  html += '<div style="display:flex;gap:8px">';
  html += '<button class="btn-primary" style="flex:1;padding:12px;font-size:15px;background:#639922" onclick="salvaDistribuzione()">💾 Salva distribuzione</button>';
  html += '<button onclick="chiudiModalePermessi()" style="padding:12px 20px;border:0.5px solid var(--border);border-radius:var(--radius);background:var(--bg);cursor:pointer;font-size:14px">Annulla</button>';
  html += '</div>';

  apriModal(html);
  _distRicalcola();
}

function _distSlider(changedIdx) {
  var d = window._distCisterne; if (!d) return;
  var n = d.cisterne.length;
  var totale = d.totale;
  var val = parseInt(document.querySelector('.dist-slider[data-idx="' + changedIdx + '"]').value) || 0;

  // Aggiorna il campo numerico di quello cambiato
  document.getElementById('dist-val-' + changedIdx).value = val;

  // Calcola quanto resta per gli altri
  var usato = val;
  var altriIdx = [];
  for (var i = 0; i < n; i++) {
    if (i !== changedIdx) altriIdx.push(i);
  }

  // Se solo 2 cisterne: l'altro prende il resto
  if (n === 2) {
    var altroIdx = altriIdx[0];
    var resto = totale - val;
    if (resto < 0) resto = 0;
    document.getElementById('dist-val-' + altroIdx).value = resto;
    document.querySelector('.dist-slider[data-idx="' + altroIdx + '"]').value = resto;
  } else {
    // Con 3+ cisterne: distribuisci proporzionalmente tra gli altri
    var restoTotale = totale - val;
    if (restoTotale < 0) restoTotale = 0;
    var sommaAltri = 0;
    altriIdx.forEach(function(i) { sommaAltri += parseInt(document.getElementById('dist-val-' + i).value) || 0; });
    altriIdx.forEach(function(i) {
      var attuale = parseInt(document.getElementById('dist-val-' + i).value) || 0;
      var nuovo = sommaAltri > 0 ? Math.round(attuale / sommaAltri * restoTotale) : Math.round(restoTotale / altriIdx.length);
      document.getElementById('dist-val-' + i).value = nuovo;
      document.querySelector('.dist-slider[data-idx="' + i + '"]').value = nuovo;
    });
  }
  _distRicalcola();
}

function _distInput(changedIdx) {
  var d = window._distCisterne; if (!d) return;
  var val = parseInt(document.getElementById('dist-val-' + changedIdx).value) || 0;
  if (val < 0) val = 0;
  if (val > d.totale) val = d.totale;
  document.querySelector('.dist-slider[data-idx="' + changedIdx + '"]').value = val;
  _distSlider(changedIdx);
}

function _distRicalcola() {
  var d = window._distCisterne; if (!d) return;
  var totAssegnato = 0;
  var warnings = [];
  for (var i = 0; i < d.cisterne.length; i++) {
    var val = parseInt(document.getElementById('dist-val-' + i).value) || 0;
    var cap = Number(d.cisterne[i].capacita_max) || 10000;
    totAssegnato += val;
    var pct = cap > 0 ? Math.round(val / cap * 100) : 0;
    var barEl = document.getElementById('dist-bar-' + i);
    var pctEl = document.getElementById('dist-pct-' + i);
    if (barEl) barEl.style.width = Math.min(100, pct) + '%';
    if (pctEl) pctEl.textContent = pct + '% della capacità';
    if (val > cap) warnings.push(d.cisterne[i].nome + ': ' + _sep(val.toLocaleString('it-IT')) + ' L supera la capacità di ' + _sep(cap.toLocaleString('it-IT')) + ' L');
  }
  var rim = d.totale - totAssegnato;
  var elRim = document.getElementById('dist-rimanente');
  if (elRim) {
    elRim.textContent = rim + ' L';
    elRim.style.color = rim === 0 ? '#27500A' : '#A32D2D';
  }
  var warnEl = document.getElementById('dist-warning');
  if (warnEl) {
    if (warnings.length || rim !== 0) {
      var msg = '';
      if (rim !== 0) msg += '⚠️ Il totale assegnato (' + _sep(totAssegnato.toLocaleString('it-IT')) + ' L) non corrisponde al totale (' + _sep(d.totale.toLocaleString('it-IT')) + ' L). ';
      if (warnings.length) msg += warnings.join('. ');
      warnEl.textContent = msg;
      warnEl.style.display = '';
    } else {
      warnEl.style.display = 'none';
    }
  }
}

async function salvaDistribuzione() {
  var d = window._distCisterne; if (!d) return;
  // Verifica totale
  var totAssegnato = 0;
  var valori = [];
  for (var i = 0; i < d.cisterne.length; i++) {
    var val = parseInt(document.getElementById('dist-val-' + i).value) || 0;
    totAssegnato += val;
    valori.push(val);
  }
  if (totAssegnato !== d.totale) {
    toast('Il totale assegnato (' + totAssegnato + ' L) deve essere uguale al totale (' + d.totale + ' L)');
    return;
  }
  // Salva
  for (var i = 0; i < d.cisterne.length; i++) {
    await sb.from('cisterne').update({ livello_attuale: valori[i] }).eq('id', d.cisterne[i].id);
  }
  _auditLog('distribuzione_cisterne', 'cisterne', d.prodotto + ' ' + d.sede + ': ' + valori.join(' + ') + ' = ' + d.totale + ' L');
  toast('✅ Distribuzione salvata! Totale invariato: ' + _sep(d.totale.toLocaleString('it-IT')) + ' L');
  chiudiModalePermessi();
  if (d.sede === 'stazione_oppido') caricaGiacenzeStazione();
  else if (typeof caricaDeposito === 'function') caricaDeposito();
}
