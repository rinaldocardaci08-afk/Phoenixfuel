// VERSIONE 29/12/2026 a - Testata riepilogativa (venduto, carte, contanti con percentuali;
//   controllo versamenti: da versare, versato, resta, giorni non versati recenti e vecchi).
//   Periodo libero: anno intero, mese, oppure date Da/A. Tabella giorni raggruppata per mese
//   quando il periodo ne copre più di uno. Corretto il caricamento dei giorni nella modifica
//   di un versamento (leggeva una tabella che non esiste).
// VERSIONE 08/06/2026 a - Fix versamenti a cavallo mese: filtro per giorni coperti (competenza)
// ═══════════════════════════════════════════════════════════════════
// PhoenixFuel — Corrispettivi & Versamenti bancari (vista mensile)
// Legge dati da stazione_cassa (già compilata dal foglio giornaliero)
// + stazione_spese_contanti + versamenti_banca (nuova tabella)
// ═══════════════════════════════════════════════════════════════════

var _corrData = null;
var CORR_GG_TOLLERANZA = 5; // giorni entro cui è normale che un incasso non sia ancora versato
var _CORR_MESI = ['', 'Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];

// ── Date: tutto in ISO AAAA-MM-GG, calcoli in UTC per non slittare di un giorno ──
function _corrOggi() {
  var d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function _corrPiuGiorni(iso, n) {
  var p = String(iso).split('-');
  var d = new Date(Date.UTC(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10)));
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().split('T')[0];
}
function _corrFmtData(iso, conAnno) {
  var p = String(iso).split('-');
  return p[2] + '/' + p[1] + (conAnno ? '/' + p[0] : '');
}
function _corrGiornoIso(g) {
  return String(g).substring(0, 10);
}
function _corrR2(v) {
  return Math.round(Number(v || 0) * 100) / 100;
}

// ── Periodo scelto a schermo ──
// Date Da/A (anche una sola) vincono su anno e mese. Senza niente: anno in corso.
function _corrPeriodo() {
  var val = function(id) { var el = document.getElementById(id); return el ? (el.value || '') : ''; };
  var oggi = _corrOggi();
  var anno = val('corr-anno') || oggi.substring(0, 4);
  var mese = val('corr-mese');
  var da = val('corr-da'), a = val('corr-a');
  var daISO, aISO, label;
  if (da || a) {
    if (da && a && da > a) { var t = da; da = a; a = t; }
    daISO = da || (a.substring(0, 4) + '-01-01'); // solo "A": dall'inizio di quell'anno
    aISO = a || oggi;                             // solo "Da": fino a oggi
    if (aISO < daISO) aISO = daISO;
    label = _corrFmtData(daISO, true) + ' — ' + _corrFmtData(aISO, true);
  } else if (mese) {
    var ultimo = new Date(Number(anno), Number(mese), 0).getDate();
    daISO = anno + '-' + mese + '-01';
    aISO = anno + '-' + mese + '-' + String(ultimo).padStart(2, '0');
    label = _CORR_MESI[Number(mese)] + ' ' + anno;
  } else {
    daISO = anno + '-01-01';
    aISO = anno + '-12-31';
    label = 'Anno ' + anno;
  }
  return { da: daISO, a: aISO, label: label, anno: anno, mese: mese };
}

// Chiamata dai filtri: 'mese' = anno o mese, 'date' = Da o A. Vince l'ultimo toccato.
function corrCambiaPeriodo(origine) {
  var elAnno = document.getElementById('corr-anno'), elMese = document.getElementById('corr-mese');
  var elDa = document.getElementById('corr-da'), elA = document.getElementById('corr-a');
  if (origine === 'date') {
    if ((elDa && elDa.value) || (elA && elA.value)) { if (elMese) elMese.value = ''; }
  } else {
    if (elDa) elDa.value = '';
    if (elA) elA.value = '';
  }
  caricaCorrispettivi();
}

function corrAnnoInCorso() {
  var elAnno = document.getElementById('corr-anno');
  if (elAnno) elAnno.value = _corrOggi().substring(0, 4);
  ['corr-mese', 'corr-da', 'corr-a'].forEach(function(id) { var el = document.getElementById(id); if (el) el.value = ''; });
  caricaCorrispettivi();
}

// ── Una riga per giorno: stessi calcoli di sempre ──
function _corrRigaGiorno(dataISO, c, totSpese) {
  var venduto = c ? Number(c.totale_vendite || 0) : 0;
  var bancomat = c ? Number(c.bancomat || 0) : 0;
  var nexi = c ? Number(c.carte_nexi || 0) : 0;
  var aziendali = c ? Number(c.carte_aziendali || 0) : 0;
  var totCarte = bancomat + nexi + aziendali;
  var contanti = Math.max(0, venduto - totCarte);

  var crediti = c ? Number(c.crediti_emessi || 0) : 0;
  var rimborsi = c ? Number(c.rimborsi_effettuati || 0) : 0;
  var rimborsiPrec = c ? Number(c.rimborsi_giorni_prec || 0) : 0;
  var saldoCrediti = crediti - rimborsi - rimborsiPrec;

  // Contanti contati (buste = dal conteggio banconote)
  var contatiContanti = 0;
  if (c) {
    [100, 50, 20, 10, 5, 2, 1].forEach(function(t) {
      contatiContanti += (Number(c['banconote_' + t] || 0)) * t;
    });
    contatiContanti += Number(c.monete_varie || 0);
  }

  // Da versare = contanti attesi + crediti netti - spese
  var daVersare = Math.round((contanti + saldoCrediti - totSpese) * 100) / 100;
  // Differenza busta = contati - da versare
  var diffBusta = contatiContanti > 0 ? Math.round((contatiContanti - daVersare) * 100) / 100 : 0;

  return {
    data: dataISO,
    giorno: Number(dataISO.substring(8, 10)),
    venduto: venduto, bancomat: bancomat, nexi: nexi, aziendali: aziendali,
    totCarte: totCarte, contanti: contanti, contatiContanti: contatiContanti,
    spese: totSpese, crediti: crediti, rimborsi: rimborsi + rimborsiPrec,
    saldoCrediti: saldoCrediti, daVersare: daVersare, diffBusta: diffBusta,
    eccessoCarte: Math.max(0, totCarte - venduto),
    versamento: null, quotaVersata: 0, hasCassa: !!c
  };
}

// ── Carica i giorni di un intervallo con i loro versamenti ──
// I versamenti si prendono per COMPETENZA (giorni coperti), non per data di
// versamento. Un versamento vale per i giorni spuntati: il suo importo si
// divide fra quei giorni in proporzione al dovuto di ciascuno, così un
// versamento a cavallo di due periodi pesa su ognuno per la sua parte.
async function _corrCaricaGiorni(daISO, aISO) {
  var leggi = async function(costruisci) {
    if (typeof _pfFetchAllPages === 'function') return (await _pfFetchAllPages(costruisci)) || [];
    var res = await costruisci();
    if (res.error) throw new Error(res.error.message);
    return res.data || [];
  };

  var versTutti = await leggi(function() {
    return sb.from('versamenti_banca').select('*')
      .gte('data_versamento', _corrPiuGiorni(daISO, -31)).lte('data_versamento', _corrPiuGiorni(aISO, 92))
      .order('data_versamento').order('id');
  });
  var versamenti = versTutti.filter(function(v) {
    return (v.giorni_coperti || []).some(function(g) { var gs = _corrGiornoIso(g); return gs >= daISO && gs <= aISO; });
  });

  // Intervallo da leggere: il periodo più i giorni coperti che cadono fuori
  var minD = daISO, maxD = aISO;
  versamenti.forEach(function(v) {
    (v.giorni_coperti || []).forEach(function(g) {
      var gs = _corrGiornoIso(g);
      if (gs < minD) minD = gs;
      if (gs > maxD) maxD = gs;
    });
  });

  var ris = await Promise.all([
    leggi(function() { return sb.from('stazione_cassa').select('*').gte('data', minD).lte('data', maxD).order('data'); }),
    leggi(function() { return sb.from('stazione_spese_contanti').select('*').gte('data', minD).lte('data', maxD).order('data').order('id'); })
  ]);
  var cassaMap = {};
  ris[0].forEach(function(c) { cassaMap[_corrGiornoIso(c.data)] = c; });
  var spesePerGiorno = {};
  ris[1].forEach(function(s) { var k = _corrGiornoIso(s.data); spesePerGiorno[k] = (spesePerGiorno[k] || 0) + Number(s.importo || 0); });

  var riga = function(d) { return _corrRigaGiorno(d, cassaMap[d] || null, spesePerGiorno[d] || 0); };

  // giorno → versamento, e quota di versato per giorno
  var giornoToVers = {}, quota = {};
  versamenti.forEach(function(v) {
    var giorni = (v.giorni_coperti || []).map(_corrGiornoIso);
    giorni.forEach(function(g) { giornoToVers[g] = v; });
    var pesi = giorni.map(function(g) { return Math.max(0, riga(g).daVersare); });
    var somma = pesi.reduce(function(s, x) { return s + x; }, 0);
    var importo = Number(v.importo_versato || 0);
    giorni.forEach(function(g, i) {
      var parte = somma > 0 ? importo * pesi[i] / somma : (giorni.length ? importo / giorni.length : 0);
      quota[g] = (quota[g] || 0) + parte;
    });
  });

  // Righe del periodo, senza i giorni futuri
  var oggi = _corrOggi();
  var fine = aISO > oggi ? oggi : aISO;
  var righe = [];
  for (var d = daISO; d <= fine; d = _corrPiuGiorni(d, 1)) {
    var r = riga(d);
    r.versamento = giornoToVers[d] || null;
    r.quotaVersata = quota[d] || 0;
    righe.push(r);
  }
  return { righe: righe, versamenti: versamenti };
}

// ── Riepilogo del periodo (funzione pura: solo conti) ──
function _corrCalcolaRiepilogo(righe, oggi, ggTolleranza) {
  var s = { giorniCassa: 0, venduto: 0, nexi: 0, bancomat: 0, aziendali: 0, carte: 0, contanti: 0,
            crediti: 0, rimborsi: 0, spese: 0, daVersare: 0, versato: 0, eccessoCarte: 0, giorniEccesso: 0,
            recenti: 0, vecchi: 0, giorniRecenti: [], giorniVecchi: [], dovutoCoperti: 0, versatoCoperti: 0 };
  var soglia = _corrPiuGiorni(oggi, -ggTolleranza);
  (righe || []).forEach(function(r) {
    if (r.hasCassa) s.giorniCassa++;
    s.venduto += r.venduto; s.nexi += r.nexi; s.bancomat += r.bancomat; s.aziendali += r.aziendali;
    s.carte += r.totCarte; s.contanti += r.contanti;
    s.crediti += r.crediti; s.rimborsi += r.rimborsi; s.spese += r.spese;
    s.daVersare += r.daVersare; s.versato += r.quotaVersata;
    if (r.eccessoCarte > 0.005) { s.eccessoCarte += r.eccessoCarte; s.giorniEccesso++; }
    if (r.versamento) {
      s.dovutoCoperti += r.daVersare; s.versatoCoperti += r.quotaVersata;
    } else if (Math.abs(r.daVersare) >= 0.005) {
      var voce = { data: r.data, importo: r.daVersare, senzaCassa: !r.hasCassa };
      if (r.data >= soglia) { s.recenti += r.daVersare; s.giorniRecenti.push(voce); }
      else { s.vecchi += r.daVersare; s.giorniVecchi.push(voce); }
    }
  });
  ['venduto', 'nexi', 'bancomat', 'aziendali', 'carte', 'contanti', 'crediti', 'rimborsi', 'spese', 'daVersare', 'versato', 'eccessoCarte', 'recenti', 'vecchi', 'dovutoCoperti', 'versatoCoperti']
    .forEach(function(k) { s[k] = _corrR2(s[k]); });
  s.resta = _corrR2(s.daVersare - s.versato);
  // differenza sui giorni già versati: dovuto di quei giorni meno quanto versato
  s.diffVersati = _corrR2(s.resta - s.recenti - s.vecchi);
  var base = s.carte + s.contanti;
  s.pctCarte = base > 0 ? Math.round(s.carte / base * 1000) / 10 : 0;
  s.pctContanti = base > 0 ? Math.round((100 - s.pctCarte) * 10) / 10 : 0;
  return s;
}

function _corrEuro(v) {
  return '€ ' + _fmtC(_corrR2(v));
}

// ── Testata riepilogativa ──
function _corrRenderRiepilogo() {
  var el = document.getElementById('corr-riepilogo');
  if (!el || !_corrData) return;
  var s = _corrData.riepilogo, mono = 'font-family:var(--font-mono)';
  var h = '<div class="card" style="margin-bottom:16px">';
  h += '<div class="card-title" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px"><span>📊 Riepilogo vendite e versamenti</span>'
    + '<span style="font-size:12px;font-weight:400;color:var(--text-muted)">Periodo: <strong style="color:var(--text)">' + esc(_corrData.label) + '</strong> · ' + s.giorniCassa + ' giorni con cassa</span></div>';

  if (!s.giorniCassa && !s.versato) {
    h += '<div class="loading">Nessun registro cassa nel periodo selezionato</div></div>';
    el.innerHTML = h;
    return;
  }

  // Venduto / carte / contanti
  h += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px">';
  h += '<div style="background:var(--bg);border:0.5px solid var(--border);border-radius:10px;padding:14px 16px">'
    + '<div style="font-size:11px;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.4px"><span style="font-size:22px;vertical-align:middle;margin-right:6px">⛽</span>Venduto</div>'
    + '<div style="' + mono + ';font-size:22px;font-weight:700;margin-top:6px">' + _corrEuro(s.venduto) + '</div></div>';
  h += '<div style="background:#E6F1FB;border:0.5px solid #85B7EB;border-radius:10px;padding:14px 16px">'
    + '<div style="font-size:11px;color:#0C447C;text-transform:uppercase;letter-spacing:0.4px"><span style="font-size:22px;vertical-align:middle;margin-right:6px">💳</span>Carte</div>'
    + '<div style="' + mono + ';font-size:22px;font-weight:700;margin-top:6px;color:#0C447C">' + _corrEuro(s.carte) + ' <span style="font-size:15px">' + String(s.pctCarte).replace('.', ',') + '%</span></div>'
    + '<div style="font-size:11px;color:#0C447C;margin-top:4px">Nexi ' + _fmtC(s.nexi) + ' · PagoBancomat ' + _fmtC(s.bancomat) + ' · Aziendali ' + _fmtC(s.aziendali) + '</div></div>';
  h += '<div style="background:#EAF3DE;border:0.5px solid #97C459;border-radius:10px;padding:14px 16px">'
    + '<div style="font-size:11px;color:#27500A;text-transform:uppercase;letter-spacing:0.4px"><span style="font-size:22px;vertical-align:middle;margin-right:6px">💶</span>Contanti</div>'
    + '<div style="' + mono + ';font-size:22px;font-weight:700;margin-top:6px;color:#27500A">' + _corrEuro(s.contanti) + ' <span style="font-size:15px">' + String(s.pctContanti).replace('.', ',') + '%</span></div>'
    + '<div style="font-size:11px;color:#27500A;margin-top:4px">venduto meno carte</div></div>';
  h += '</div>';
  h += '<div title="Carte ' + s.pctCarte + '% · Contanti ' + s.pctContanti + '%" style="display:flex;height:12px;border-radius:6px;overflow:hidden;margin-top:10px;background:var(--border)">'
    + '<div style="width:' + s.pctCarte + '%;background:#378ADD"></div><div style="width:' + s.pctContanti + '%;background:#639922"></div></div>';
  if (s.giorniEccesso > 0) {
    h += '<div style="margin-top:8px;font-size:11.5px;color:#854F0B;background:#FAEEDA;border-radius:6px;padding:6px 10px">In ' + s.giorniEccesso + ' giorni le carte superano il venduto, per ' + _corrEuro(s.eccessoCarte) + ' in tutto: in quei giorni i contanti contano zero. Le percentuali sono calcolate su carte più contanti.</div>';
  }

  // Controllo versamenti
  var riga = function(et, val, stile) {
    return '<tr><td style="padding:6px 0;border-bottom:0.5px solid var(--border);font-size:13px' + (stile || '') + '">' + et + '</td><td style="padding:6px 0;border-bottom:0.5px solid var(--border);text-align:right;' + mono + ';font-size:13px' + (stile || '') + '">' + val + '</td></tr>';
  };
  h += '<div style="font-size:12px;font-weight:600;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.4px;margin:18px 0 6px"><span style="font-size:18px;vertical-align:middle;margin-right:6px">🏦</span>Controllo versamenti contanti</div>';
  h += '<table style="width:100%;border-collapse:collapse">';
  h += riga('Contanti incassati', _fmtC(s.contanti));
  h += riga('+ Crediti emessi', '+ ' + _fmtC(s.crediti));
  h += riga('− Rimborsi (del giorno e di giorni precedenti)', '− ' + _fmtC(s.rimborsi), s.rimborsi > 0 ? ';color:#A32D2D' : '');
  h += riga('− Spese pagate in contanti', '− ' + _fmtC(s.spese), s.spese > 0 ? ';color:#A32D2D' : '');
  h += riga('= Da versare in banca', _fmtC(s.daVersare), ';font-weight:700');
  h += riga('Versato in banca (versamenti registrati con le spunte)', _fmtC(s.versato));
  h += '</table>';

  var rosso = s.resta > 0.005, pari = Math.abs(s.resta) <= 0.005;
  var bg = pari ? '#EAF3DE' : rosso ? '#FCEBEB' : '#E6F1FB', col = pari ? '#27500A' : rosso ? '#A32D2D' : '#0C447C';
  var titolo = pari ? 'Tutto versato' : rosso ? 'Resta da versare in banca' : 'Versato in più del dovuto';
  h += '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;background:' + bg + ';border-radius:10px;padding:12px 16px;margin-top:10px">'
    + '<span style="font-size:15px;font-weight:700;color:' + col + '">' + titolo + '</span>'
    + '<span style="' + mono + ';font-size:22px;font-weight:700;color:' + col + '">' + _corrEuro(Math.abs(s.resta)) + '</span></div>';

  // Da cosa è fatto il saldo
  var elenco = function(voci) {
    if (!voci.length) return '<div style="font-size:11px;color:var(--text-muted);margin-top:4px">nessun giorno</div>';
    var mostrati = voci.slice(0, 12).map(function(v) {
      return _corrFmtData(v.data, voci.length > 0 && v.data.substring(0, 4) !== _corrData.da.substring(0, 4)) + ' ' + _corrEuro(v.importo) + (v.senzaCassa ? ' (senza cassa)' : '');
    }).join(' · ');
    return '<div style="font-size:11px;color:var(--text-muted);margin-top:4px;line-height:1.5">' + mostrati + (voci.length > 12 ? ' · e altri ' + (voci.length - 12) + ' giorni' : '') + '</div>';
  };
  h += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin-top:12px">';
  h += '<div style="border:0.5px solid var(--border);border-radius:10px;padding:12px 14px"><div style="font-size:11px;color:var(--text-muted);text-transform:uppercase">Giorni recenti non versati (ultimi ' + CORR_GG_TOLLERANZA + ')</div>'
    + '<div style="' + mono + ';font-size:17px;font-weight:700;margin-top:4px">' + _corrEuro(s.recenti) + '</div><div style="font-size:11px;color:var(--text-muted)">' + s.giorniRecenti.length + ' giorni · versamento ancora da fare, normale</div>' + elenco(s.giorniRecenti) + '</div>';
  var haVecchi = s.giorniVecchi.length > 0;
  h += '<div style="border:' + (haVecchi ? '1.5px solid #E24B4A' : '0.5px solid var(--border)') + ';border-radius:10px;padding:12px 14px"><div style="font-size:11px;text-transform:uppercase;color:' + (haVecchi ? '#A32D2D' : 'var(--text-muted)') + '">Giorni più vecchi non versati</div>'
    + '<div style="' + mono + ';font-size:17px;font-weight:700;margin-top:4px;color:' + (haVecchi ? '#A32D2D' : 'var(--text)') + '">' + _corrEuro(s.vecchi) + '</div><div style="font-size:11px;color:var(--text-muted)">' + s.giorniVecchi.length + ' giorni' + (haVecchi ? ' · da controllare' : '') + '</div>' + elenco(s.giorniVecchi) + '</div>';
  var haDiff = Math.abs(s.diffVersati) > 0.005;
  h += '<div style="border:' + (haDiff ? '1.5px solid #BA7517' : '0.5px solid var(--border)') + ';border-radius:10px;padding:12px 14px"><div style="font-size:11px;text-transform:uppercase;color:' + (haDiff ? '#854F0B' : 'var(--text-muted)') + '">Differenza sui giorni già versati</div>'
    + '<div style="' + mono + ';font-size:17px;font-weight:700;margin-top:4px;color:' + (haDiff ? '#854F0B' : 'var(--text)') + '">' + (s.diffVersati > 0.005 ? '' : s.diffVersati < -0.005 ? '− ' : '') + _corrEuro(Math.abs(s.diffVersati)) + '</div>'
    + '<div style="font-size:11px;color:var(--text-muted)">dovuto ' + _fmtC(s.dovutoCoperti) + ' · versato ' + _fmtC(s.versatoCoperti) + (s.diffVersati > 0.005 ? ' · versato meno del dovuto' : s.diffVersati < -0.005 ? ' · versato più del dovuto' : '') + '</div></div>';
  h += '</div></div>';
  el.innerHTML = h;
}

var _corrGiro = 0;

async function caricaCorrispettivi() {
  var el = document.getElementById('corr-tabella');
  if (!el) return;

  var selAnno = document.getElementById('corr-anno');
  if (selAnno && !selAnno.options.length) {
    var ac = new Date().getFullYear();
    for (var a = ac; a >= ac - 4; a--) selAnno.innerHTML += '<option value="' + a + '">' + a + '</option>';
  }

  var p = _corrPeriodo();
  var giro = ++_corrGiro;
  el.innerHTML = '<tr><td colspan="14" class="loading" style="padding:16px">Caricamento...</td></tr>';
  var dati;
  try {
    dati = await _corrCaricaGiorni(p.da, p.a);
  } catch (e) {
    if (giro !== _corrGiro) return;
    el.innerHTML = '<tr><td colspan="14" style="padding:16px;color:#A32D2D">Errore nella lettura dei dati: ' + esc((e && e.message) ? e.message : String(e)) + '</td></tr>';
    return;
  }
  if (giro !== _corrGiro) return;

  _corrData = {
    righe: dati.righe, versamenti: dati.versamenti,
    anno: p.anno, mese: p.mese, da: p.da, a: p.a, label: p.label,
    riepilogo: _corrCalcolaRiepilogo(dati.righe, _corrOggi(), CORR_GG_TOLLERANZA)
  };
  _corrRenderRiepilogo();
  _corrRender();
  _corrRenderStoricoVers();
}

// Apre o chiude i giorni di un mese nella tabella
function corrApriMese(chiave) {
  if (!_corrData) return;
  _corrData.mesiAperti = _corrData.mesiAperti || {};
  _corrData.mesiAperti[chiave] = !_corrData.mesiAperti[chiave];
  var aperto = _corrData.mesiAperti[chiave];
  document.querySelectorAll('#corr-tabella tr[data-corr-mese="' + chiave + '"]').forEach(function(tr) { tr.style.display = aperto ? '' : 'none'; });
  var fr = document.getElementById('corr-freccia-' + chiave);
  if (fr) fr.textContent = aperto ? '▼' : '▶';
}

function _corrRender() {
  var m = _corrData;
  if (!m) return;
  var el = document.getElementById('corr-tabella');
  if (!el) return;

  var html = '';
  var totVenduto = 0, totCarte = 0, totContanti = 0, totSpese = 0;
  var totCrediti = 0, totRimborsi = 0, totDaVersare = 0, totContati = 0;
  var totDiff = 0;
  var versRenderati = {}; // per non ripetere righe versamento

  // La riga "↳ Versamento" va sotto l'ULTIMO giorno componente visibile
  var ultimoIdxPerVers = {};
  m.righe.forEach(function(r, idx) {
    if (r.versamento && r.versamento.id) ultimoIdxPerVers[r.versamento.id] = idx;
  });

  // Più mesi: una riga per mese che si apre con un clic. Aperto solo l'ultimo.
  var mesi = {};
  m.righe.forEach(function(r) {
    var k = r.data.substring(0, 7);
    if (!mesi[k]) mesi[k] = { venduto: 0, carte: 0, contanti: 0, contati: 0, spese: 0, rimborsi: 0, crediti: 0, diff: 0, daVersare: 0, versato: 0, giorni: 0, scoperti: 0 };
    var t = mesi[k];
    t.venduto += r.venduto; t.carte += r.totCarte; t.contanti += r.contanti; t.contati += r.contatiContanti;
    t.spese += r.spese; t.rimborsi += r.rimborsi; t.crediti += r.crediti; t.diff += r.diffBusta;
    t.daVersare += r.daVersare; t.versato += r.quotaVersata;
    if (r.hasCassa) t.giorni++;
    if (r.hasCassa && !r.versamento) t.scoperti++;
  });
  var chiaviMesi = Object.keys(mesi).sort();
  var aGruppi = chiaviMesi.length > 1;
  if (aGruppi && !m.mesiAperti) { m.mesiAperti = {}; m.mesiAperti[chiaviMesi[chiaviMesi.length - 1]] = true; }
  var meseCorrente = '';

  m.righe.forEach(function(r, i) {
    var chiave = r.data.substring(0, 7);
    if (aGruppi && chiave !== meseCorrente) {
      meseCorrente = chiave;
      var t = mesi[chiave], ap = !!m.mesiAperti[chiave];
      var resto = _corrR2(t.daVersare - t.versato);
      html += '<tr onclick="corrApriMese(\'' + chiave + '\')" style="background:#EEEDFE;cursor:pointer;font-weight:600;border-bottom:1px solid #AFA9EC">';
      html += '<td style="padding:7px 4px;text-align:center"><span id="corr-freccia-' + chiave + '">' + (ap ? '▼' : '▶') + '</span></td>';
      html += '<td style="padding:7px 6px;color:#26215C">' + _CORR_MESI[Number(chiave.substring(5, 7))] + ' ' + chiave.substring(0, 4) + '</td>';
      html += '<td style="padding:7px 6px;text-align:right;font-family:var(--font-mono)">' + _fmtC(t.venduto) + '</td>';
      html += '<td colspan="3" style="padding:7px 6px;text-align:right;font-family:var(--font-mono);color:#0C447C">carte ' + _fmtC(t.carte) + '</td>';
      html += '<td style="padding:7px 6px;text-align:right;font-family:var(--font-mono)">' + _fmtC(t.contanti) + '</td>';
      html += '<td style="padding:7px 6px;text-align:right;font-family:var(--font-mono)">' + (t.contati ? _fmtC(t.contati) : '—') + '</td>';
      html += '<td style="padding:7px 6px;text-align:right;font-family:var(--font-mono);color:#E24B4A">' + (t.spese ? _fmtC(t.spese) : '—') + '</td>';
      html += '<td style="padding:7px 6px;text-align:right;font-family:var(--font-mono);color:#E24B4A">' + (t.rimborsi ? _fmtC(t.rimborsi) : '—') + '</td>';
      html += '<td style="padding:7px 6px;text-align:right;font-family:var(--font-mono)">' + (t.crediti ? _fmtC(t.crediti) : '—') + '</td>';
      html += '<td style="padding:7px 6px;text-align:right;font-family:var(--font-mono)">' + (t.contati ? (t.diff >= 0 ? '+' : '') + _fmtC(t.diff) : '—') + '</td>';
      html += '<td style="padding:7px 6px;text-align:right;font-family:var(--font-mono);color:#27500A">' + _fmtC(t.daVersare) + '</td>';
      html += '<td style="padding:7px 6px;text-align:center;font-size:10px;color:' + (Math.abs(resto) < 0.01 ? '#27500A' : '#A32D2D') + '">' + (Math.abs(resto) < 0.01 ? 'versato' : 'resta ' + _fmtC(resto)) + '</td>';
      html += '</tr>';
    }
    var attrMese = aGruppi ? ' data-corr-mese="' + chiave + '"' : '';
    var nascosto = aGruppi && !m.mesiAperti[chiave] ? 'display:none;' : '';

    var bgRow = i % 2 === 1 ? 'background:var(--bg-card)' : '';
    var opac = r.hasCassa ? '' : 'opacity:0.3;';

    // Accumula totali
    totVenduto += r.venduto;
    totCarte += r.totCarte;
    totContanti += r.contanti;
    totSpese += r.spese;
    totCrediti += r.crediti;
    totRimborsi += r.rimborsi;
    totDaVersare += r.daVersare;
    totContati += r.contatiContanti;
    totDiff += r.diffBusta;

    var dataFmt = _corrFmtData(r.data, false);

    html += '<tr' + attrMese + ' style="' + nascosto + 'border-bottom:0.5px solid var(--border);' + bgRow + opac + '">';
    // Checkbox
    html += '<td style="padding:3px;text-align:center">';
    if (r.hasCassa && !r.versamento) {
      html += '<input type="checkbox" id="corr-chk-' + r.data + '" data-giorno="' + r.data + '" data-importo="' + r.daVersare + '" onchange="_corrAggiornaSelezionati()" style="accent-color:#639922" />';
    } else if (r.versamento) {
      html += '<span style="color:#639922;font-size:13px">✓</span>';
    }
    html += '</td>';
    // Data
    html += '<td style="padding:4px 6px;font-family:var(--font-mono);font-weight:500">' + dataFmt + '</td>';
    // Venduto
    html += '<td style="padding:4px 6px;text-align:right;font-family:var(--font-mono)">' + (r.venduto ? _fmtC(r.venduto) : '—') + '</td>';
    // Carte (Nexi + PagoBancomat + Aziendali)
    html += '<td style="padding:4px 6px;text-align:right;font-family:var(--font-mono);color:var(--text-muted)">' + (r.nexi ? _fmtC(r.nexi) : '—') + '</td>';
    html += '<td style="padding:4px 6px;text-align:right;font-family:var(--font-mono);color:var(--text-muted)">' + (r.bancomat ? _fmtC(r.bancomat) : '—') + '</td>';
    html += '<td style="padding:4px 6px;text-align:right;font-family:var(--font-mono);color:var(--text-muted)">' + (r.aziendali ? _fmtC(r.aziendali) : '—') + '</td>';
    // Tot contanti
    html += '<td style="padding:4px 6px;text-align:right;font-family:var(--font-mono);font-weight:500;background:rgba(186,117,23,0.05)">' + (r.contanti ? _fmtC(r.contanti) : '—') + '</td>';
    // Versato (busta / contati)
    html += '<td style="padding:4px 6px;text-align:right;font-family:var(--font-mono)">' + (r.contatiContanti ? _fmtC(r.contatiContanti) : '—') + '</td>';
    // Spese + rimborsi
    html += '<td style="padding:4px 6px;text-align:right;font-family:var(--font-mono);color:#E24B4A">' + (r.spese ? _fmtC(r.spese) : '—') + '</td>';
    html += '<td style="padding:4px 6px;text-align:right;font-family:var(--font-mono);color:#E24B4A">' + (r.rimborsi ? _fmtC(r.rimborsi) : '—') + '</td>';
    // Incassi resti (crediti)
    html += '<td style="padding:4px 6px;text-align:right;font-family:var(--font-mono)">' + (r.crediti ? _fmtC(r.crediti) : '—') + '</td>';
    // Diff busta
    var dCol = r.diffBusta >= 0 ? '#639922' : '#E24B4A';
    html += '<td style="padding:4px 6px;text-align:right;font-family:var(--font-mono);color:' + (r.contatiContanti ? dCol : 'var(--text-muted)') + '">' + (r.contatiContanti ? (r.diffBusta >= 0 ? '+' : '') + _fmtC(r.diffBusta) : '—') + '</td>';
    // Da versare
    html += '<td style="padding:4px 6px;text-align:right;font-family:var(--font-mono);font-weight:600;background:rgba(99,153,34,0.05);color:#27500A">' + (r.daVersare ? _fmtC(r.daVersare) : '—') + '</td>';
    // Versamento data
    if (r.versamento) {
      var vData = new Date(r.versamento.data_versamento + 'T12:00:00').toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' });
      html += '<td style="padding:4px 6px;text-align:center"><span style="background:#EAF3DE;color:#27500A;padding:2px 6px;border-radius:4px;font-size:10px">' + vData + '</span></td>';
    } else {
      html += '<td style="padding:4px 6px;text-align:center;color:var(--text-muted);font-size:10px">—</td>';
    }
    html += '</tr>';

    // Riga versamento raggruppato (dopo l'ULTIMO giorno componente)
    if (r.versamento && ultimoIdxPerVers[r.versamento.id] === i && !versRenderati[r.versamento.id]) {
      versRenderati[r.versamento.id] = true;
      var v = r.versamento;
      var giorniCop = (v.giorni_coperti || []).map(function(g) {
        return _corrFmtData(_corrGiornoIso(g), false);
      }).join(', ');
      var vDataFmt = new Date(v.data_versamento + 'T12:00:00').toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' });

      html += '<tr' + attrMese + ' style="' + nascosto + 'background:#E6F1FB;border-bottom:2px solid #378ADD">';
      html += '<td colspan="2" style="padding:6px;font-weight:500;color:#0C447C;font-size:10px">↳ Versamento ' + vDataFmt + '</td>';
      html += '<td colspan="4" style="padding:6px;font-size:10px;color:#0C447C">' + esc(v.banca || '') + ' — ' + esc(v.note || '') + '</td>';
      html += '<td colspan="5" style="padding:6px;font-size:10px;color:#0C447C">Giorni: ' + giorniCop + '</td>';
      html += '<td style="padding:6px"></td>';
      html += '<td style="padding:6px;text-align:right;font-family:var(--font-mono);font-weight:600;color:#0C447C">' + _fmtC(Number(v.importo_versato || 0)) + '</td>';
      html += '<td style="padding:6px;text-align:center">';
      html += '<button onclick="_corrModificaVersamento(\'' + v.id + '\')" style="background:#FFC107;color:#1a3a5a;padding:2px 7px;border-radius:4px;font-size:9px;border:none;cursor:pointer;margin-right:3px" title="Modifica versamento">✏️</button>';
      if (v.ricevuta_url) {
        html += '<a href="' + v.ricevuta_url + '" target="_blank" style="background:#378ADD;color:white;padding:2px 6px;border-radius:4px;font-size:9px;text-decoration:none">📎 PDF</a>';
      }
      html += '</td>';
      html += '</tr>';
    }
  });

  if (!m.righe.length) {
    html += '<tr><td colspan="14" class="loading" style="padding:16px">Nessun giorno nel periodo selezionato</td></tr>';
  }

  // Riga totale periodo
  html += '<tr style="background:#EAF3DE;font-weight:500">';
  html += '<td colspan="2" style="padding:8px 6px;color:#27500A">TOTALE ' + esc(String(m.label).toUpperCase()) + '</td>';
  html += '<td style="padding:8px 6px;text-align:right;font-family:var(--font-mono);color:#27500A">' + _fmtC(totVenduto) + '</td>';
  html += '<td style="padding:8px 6px;text-align:right;font-family:var(--font-mono);color:#27500A">' + _fmtC(totCarte) + '</td>';
  html += '<td colspan="2" style="padding:8px 6px"></td>';
  html += '<td style="padding:8px 6px;text-align:right;font-family:var(--font-mono);color:#27500A;background:rgba(99,153,34,0.1)">' + _fmtC(totContanti) + '</td>';
  html += '<td style="padding:8px 6px;text-align:right;font-family:var(--font-mono);color:#27500A">' + _fmtC(totContati) + '</td>';
  html += '<td style="padding:8px 6px;text-align:right;font-family:var(--font-mono);color:#27500A">' + _fmtC(totSpese) + '</td>';
  html += '<td style="padding:8px 6px;text-align:right;font-family:var(--font-mono);color:#27500A">' + _fmtC(totRimborsi) + '</td>';
  html += '<td style="padding:8px 6px;text-align:right;font-family:var(--font-mono);color:#27500A">' + _fmtC(totCrediti) + '</td>';
  html += '<td style="padding:8px 6px;text-align:right;font-family:var(--font-mono);color:#27500A">' + (totDiff >= 0 ? '+' : '') + _fmtC(totDiff) + '</td>';
  html += '<td style="padding:8px 6px;text-align:right;font-family:var(--font-mono);color:#27500A;background:rgba(99,153,34,0.1)">' + _fmtC(totDaVersare) + '</td>';
  html += '<td style="padding:8px 6px"></td>';
  html += '</tr>';

  el.innerHTML = html;

  // Card riassuntive sotto la tabella: stessi numeri della testata
  var s = m.riepilogo;
  var elCartePct = document.getElementById('corr-carte-pct');
  var elContPct = document.getElementById('corr-cont-pct');
  var elVersBanca = document.getElementById('corr-vers-banca');
  if (elCartePct) elCartePct.innerHTML = '<div style="font-size:10px;color:var(--text-muted);text-transform:uppercase">Carte (' + String(s.pctCarte).replace('.', ',') + '%)</div><div style="font-family:var(--font-mono);font-size:16px;font-weight:500">' + _fmtC(s.carte) + '</div>';
  if (elContPct) elContPct.innerHTML = '<div style="font-size:10px;color:var(--text-muted);text-transform:uppercase">Contanti (' + String(s.pctContanti).replace('.', ',') + '%)</div><div style="font-family:var(--font-mono);font-size:16px;font-weight:500">' + _fmtC(s.contanti) + '</div>';
  if (elVersBanca) elVersBanca.innerHTML = '<div style="font-size:10px;color:var(--text-muted);text-transform:uppercase">Versati / Restanti</div><div style="font-family:var(--font-mono);font-size:16px;font-weight:500">' + _fmtC(s.versato) + ' <span style="font-size:11px;color:' + (s.resta > 0.005 ? '#E24B4A' : '#639922') + '">/ ' + _fmtC(s.resta) + '</span></div>';

  var pannello = document.getElementById('corr-registra-panel');
  if (pannello) pannello.style.display = 'none';
}

// ── Checkbox: aggiorna pannello "Registra versamento" ──
function _corrAggiornaSelezionati() {
  var checks = document.querySelectorAll('#corr-tabella input[type=checkbox]:checked');
  var pannello = document.getElementById('corr-registra-panel');
  if (!checks.length) {
    if (pannello) pannello.style.display = 'none';
    return;
  }
  if (pannello) pannello.style.display = 'block';

  var giorni = [];
  var totale = 0;
  checks.forEach(function(c) {
    giorni.push(c.dataset.giorno);
    totale += Number(c.dataset.importo || 0);
  });
  totale = Math.round(totale * 100) / 100;

  var elGiorni = document.getElementById('corr-reg-giorni');
  var elTotale = document.getElementById('corr-reg-totale');
  var elImporto = document.getElementById('corr-reg-importo');

  if (elGiorni) elGiorni.textContent = giorni.map(function(g) {
    return new Date(g + 'T12:00:00').toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' });
  }).join(', ');
  if (elTotale) elTotale.textContent = _fmtC(totale);
  if (elImporto && !elImporto.dataset.touched) elImporto.value = totale.toFixed(2);

  // Differenza live
  var diff = Number(elImporto ? elImporto.value : 0) - totale;
  var elDiff = document.getElementById('corr-reg-diff');
  if (elDiff) {
    var col = Math.abs(diff) < 0.01 ? '#639922' : '#E24B4A';
    elDiff.innerHTML = 'Differenza: <span style="font-family:var(--font-mono);color:' + col + '">' + (diff >= 0 ? '+' : '') + _fmtC(diff) + '</span>';
  }
}

// ── Registra versamento bancario ──
async function _corrRegistraVersamento() {
  var checks = document.querySelectorAll('#corr-tabella input[type=checkbox]:checked');
  if (!checks.length) { toast('Seleziona almeno un giorno'); return; }

  var giorni = [];
  var totAtteso = 0;
  checks.forEach(function(c) {
    giorni.push(c.dataset.giorno);
    totAtteso += Number(c.dataset.importo || 0);
  });

  var dataVers = document.getElementById('corr-reg-data').value;
  var banca = document.getElementById('corr-reg-banca').value;
  var importo = parseFloat(document.getElementById('corr-reg-importo').value) || 0;
  var note = document.getElementById('corr-reg-note').value.trim();

  if (!dataVers) { toast('Inserisci la data del versamento'); return; }
  if (!importo) { toast('Inserisci l\'importo versato'); return; }

  var record = {
    data_versamento: dataVers,
    banca: banca,
    importo_versato: importo,
    importo_atteso: Math.round(totAtteso * 100) / 100,
    differenza: Math.round((importo - totAtteso) * 100) / 100,
    giorni_coperti: giorni,
    note: note,
    created_by: utenteCorrente ? utenteCorrente.auth_id : null
  };

  // Upload ricevuta se presente
  var fileInput = document.getElementById('corr-reg-file');
  var uploadedPath = null; // per rollback in caso di errore insert DB
  if (fileInput && fileInput.files && fileInput.files.length) {
    var file = fileInput.files[0];
    if (file.size > 15 * 1024 * 1024) { toast('File ricevuta troppo grande (max 15MB)'); return; }
    // Sanitizza filename (come in pf-allegati.js): rimuove accenti, spazi, caratteri speciali
    var safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    var path = 'versamenti-banca/' + dataVers + '_' + Date.now() + '_' + safeName;
    var { error: upErr } = await sb.storage.from('allegati').upload(path, file, { contentType: file.type });
    if (upErr) {
      toast('Errore upload ricevuta: ' + (upErr.message || upErr));
      console.error('[registraVersamento] upload fallito:', upErr);
      return; // blocca: utente capisce che non è andato
    }
    var { data: urlData } = sb.storage.from('allegati').getPublicUrl(path);
    record.ricevuta_url = urlData.publicUrl;
    uploadedPath = path;
  }

  var { error } = await sb.from('versamenti_banca').insert([record]);
  if (error) {
    // Rollback Storage: se insert DB fallisce, rimuove il file caricato (evita orfani)
    if (uploadedPath) {
      try { await sb.storage.from('allegati').remove([uploadedPath]); } catch(_) {}
    }
    toast('Errore: ' + error.message);
    return;
  }

  toast('Versamento registrato!' + (uploadedPath ? ' (ricevuta allegata)' : ''));
  document.getElementById('corr-registra-panel').style.display = 'none';
  var _impEl = document.getElementById('corr-reg-importo');
  if (_impEl) { delete _impEl.dataset.touched; _impEl.value = ''; }
  caricaCorrispettivi();
}

// ── PDF Corrispettivi ──
function _corrStampaPDF() {
  if (!_corrData) return;
  var m = _corrData;
  var MESI = ['', 'Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];

  var w = window.open('', '_blank');
  var h = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Corrispettivi ' + esc(m.label) + '</title>';
  h += '<style>body{font-family:Arial,sans-serif;font-size:11px;margin:20px;color:#1a1a18}';
  h += 'table{width:100%;border-collapse:collapse;margin-top:12px}';
  h += 'th,td{padding:5px 6px;border:0.5px solid #ccc;font-size:10px}';
  h += 'th{background:#1a1a18;color:#fff;text-transform:uppercase;font-size:9px;letter-spacing:0.3px}';
  h += 'td.m{font-family:"Courier New",monospace;text-align:right}';
  h += '.tot{background:#EAF3DE;font-weight:bold;color:#27500A}';
  h += '@media print{body{margin:10px}}</style></head><body>';
  h += '<div style="text-align:center;margin-bottom:16px"><strong style="font-size:14px">PHOENIX FUEL S.R.L.</strong><br>Stazione Oppido Mamertina<br><strong>Registro Corrispettivi — ' + esc(m.label) + '</strong></div>';

  h += '<table><thead><tr><th>Data</th><th>Venduto €</th></tr></thead><tbody>';

  var totale = 0;
  m.righe.forEach(function(r) {
    if (!r.hasCassa) return;
    totale += r.venduto;
    var dataFmt = new Date(r.data + 'T12:00:00').toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' });
    h += '<tr><td>' + dataFmt + '</td><td class="m">' + _fmtC(r.venduto) + '</td></tr>';
  });

  h += '<tr class="tot"><td>TOTALE ' + esc(String(m.label).toUpperCase()) + '</td><td class="m" style="font-size:12px">' + _fmtC(totale) + '</td></tr>';
  h += '</tbody></table>';
  h += '<div style="margin-top:24px;font-size:9px;color:#888">Generato il ' + new Date().toLocaleDateString('it-IT') + ' da PhoenixFuel</div>';
  h += '</body></html>';

  w.document.write(h);
  w.document.close();
  setTimeout(function() { w.print(); }, 300);
}

// ── Helper formato valuta ──
function _fmtC(v) {
  if (typeof v !== 'number' || isNaN(v)) return '—';
  return v.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// ═══════════════════════════════════════════════════════════════════
// STORICO VERSAMENTI BANCARI
// ═══════════════════════════════════════════════════════════════════
function _corrRenderStoricoVers() {
  var m = _corrData;
  if (!m) return;
  var tbody = document.getElementById('corr-storico-vers');
  if (!tbody) return;

  // Carica TUTTI i versamenti (non solo del mese selezionato)
  sb.from('versamenti_banca').select('*').order('data_versamento', { ascending: false }).limit(50)
    .then(function(res) {
      var vers = res.data || [];
      if (!vers.length) {
        tbody.innerHTML = '<tr><td colspan="9" style="padding:12px;color:var(--text-muted);text-align:center">Nessun versamento registrato</td></tr>';
        return;
      }

      var html = '';
      vers.forEach(function(v, i) {
        var dataFmt = new Date(v.data_versamento + 'T12:00:00').toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' });
        var giorniCop = (v.giorni_coperti || []).map(function(g) {
          return new Date(g + 'T12:00:00').toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' });
        }).join(', ');
        var diff = Number(v.differenza || 0);
        var diffCol = Math.abs(diff) < 0.01 ? '#639922' : '#E24B4A';
        var bgRow = i % 2 === 1 ? 'background:var(--bg-card)' : '';

        html += '<tr style="border-bottom:0.5px solid var(--border);' + bgRow + '">';
        html += '<td style="padding:6px;font-family:var(--font-mono);font-weight:500">' + dataFmt + '</td>';
        html += '<td style="padding:6px">' + esc(v.banca || '—') + '</td>';
        html += '<td style="padding:6px;text-align:right;font-family:var(--font-mono);font-weight:500">' + _fmtC(Number(v.importo_versato || 0)) + '</td>';
        html += '<td style="padding:6px;text-align:right;font-family:var(--font-mono);color:var(--text-muted)">' + _fmtC(Number(v.importo_atteso || 0)) + '</td>';
        html += '<td style="padding:6px;text-align:right;font-family:var(--font-mono);color:' + diffCol + '">' + (diff >= 0 ? '+' : '') + _fmtC(diff) + '</td>';
        html += '<td style="padding:6px;font-size:10px;color:var(--text-muted)">' + giorniCop + '</td>';
        html += '<td style="padding:6px;font-size:11px">' + esc(v.note || '—') + '</td>';
        // Ricevuta: link se c'è, pallino rosso se manca
        if (v.ricevuta_url) {
          html += '<td style="padding:6px;text-align:center"><a href="' + v.ricevuta_url + '" target="_blank" style="background:#378ADD;color:white;padding:3px 8px;border-radius:4px;font-size:10px;text-decoration:none">📎 Vedi</a></td>';
        } else {
          html += '<td style="padding:6px;text-align:center"><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#E24B4A" title="Ricevuta mancante"></span></td>';
        }
        // Bottone elimina
        html += '<td style="padding:6px;text-align:center"><button onclick="_corrEliminaVersamento(\'' + v.id + '\')" style="background:transparent;border:0.5px solid var(--border);padding:3px 6px;border-radius:4px;cursor:pointer;font-size:10px;color:#E24B4A" title="Elimina">✕</button></td>';
        html += '</tr>';
      });

      tbody.innerHTML = html;
    });
}

// ── Elimina versamento ──
async function _corrEliminaVersamento(id) {
  if (!confirm('Eliminare questo versamento bancario?')) return;
  var { error } = await sb.from('versamenti_banca').delete().eq('id', id);
  if (error) { toast('Errore: ' + error.message); return; }
  toast('Versamento eliminato');
  caricaCorrispettivi();
}

// ── MODIFICA VERSAMENTO BANCARIO ──────────────────────────────────────
// Apre un modale con i dati del versamento, permette di modificare data, banca, importo, note,
// e opzionalmente sostituire la ricevuta. Permette anche di aggiungere/togliere giorni coperti
// (i giorni di altri versamenti restano disabled).
async function _corrModificaVersamento(id) {
  if (!id) { toast('ID versamento non valido'); return; }

  // Carico il versamento dal DB
  var { data: v, error } = await sb.from('versamenti_banca').select('*').eq('id', id).single();
  if (error || !v) { toast('Errore: versamento non trovato'); return; }

  // Banche disponibili (lette dalla tabella banche se presente, altrimenti lista costituzionale)
  var bancheLista = [];
  try {
    var { data: bk } = await sb.from('banche').select('nome').order('nome');
    bancheLista = (bk || []).map(function(b) { return b.nome; });
  } catch (_) {}
  if (!bancheLista.length) bancheLista = ['Intesa', 'MPS', 'BNL', 'BCC'];

  // Stato locale per il modale: array dei giorni selezionati e info per render
  var giorniCorrenti = (v.giorni_coperti || []).slice();
  window._modVersStato = { id: id, giorniSelezionati: giorniCorrenti, righeMese: [] };

  // Giorni proposti: il mese del versamento, allargato ai giorni che copre
  var dataVersDate = new Date(v.data_versamento + 'T12:00:00');
  var annoV = dataVersDate.getFullYear();
  var meseV = dataVersDate.getMonth() + 1;
  var righeMese = [];
  try {
    righeMese = await _corrCaricaRigheMese(annoV, meseV, giorniCorrenti);
  } catch (e) {
    toast('Errore nella lettura dei giorni: ' + ((e && e.message) ? e.message : e));
    return;
  }
  window._modVersStato.righeMese = righeMese;

  var html = '<div style="font-size:15px;font-weight:600;margin-bottom:10px;color:#0C447C">✏️ Modifica versamento bancario</div>';

  html += '<div class="form-group"><label>Data versamento</label><input type="date" id="modvers-data" value="' + (v.data_versamento || '') + '" /></div>';

  html += '<div class="form-group"><label>Banca</label><select id="modvers-banca">';
  bancheLista.forEach(function(b) {
    html += '<option value="' + esc(b) + '"' + (b === v.banca ? ' selected' : '') + '>' + esc(b) + '</option>';
  });
  html += '</select></div>';

  // Lista giorni coperti (checkbox: corrente checkato, altri liberi disabili checkabili, altri versamenti disabled)
  html += '<div class="form-group"><label>Giorni coperti dal versamento</label>';
  html += '<div style="max-height:160px;overflow-y:auto;border:1px solid var(--border);border-radius:6px;padding:6px;background:#FAFCFE">';
  html += '<div id="modvers-giorni-lista">' + _corrModVersRenderGiorni() + '</div>';
  html += '</div>';
  html += '<div style="margin-top:6px;font-size:11px;color:var(--text-muted)">Importo atteso ricalcolato: <strong id="modvers-atteso" style="color:#0C447C">€ ' + Number(v.importo_atteso || 0).toFixed(2) + '</strong></div>';
  html += '</div>';

  html += '<div class="form-group"><label>Importo versato (€)</label><input type="number" step="0.01" id="modvers-importo" value="' + Number(v.importo_versato || 0).toFixed(2) + '" oninput="_corrModVersAggiornaDiff()" /></div>';
  html += '<div style="margin-top:-8px;margin-bottom:10px;font-size:11px">Differenza: <strong id="modvers-diff" style="font-family:var(--font-mono)">€ ' + Number(v.differenza || 0).toFixed(2) + '</strong></div>';

  html += '<div class="form-group"><label>Note</label><input type="text" id="modvers-note" value="' + esc(v.note || '') + '" /></div>';

  html += '<div class="form-group"><label>Sostituisci ricevuta (PDF, opzionale)</label><input type="file" id="modvers-file" accept=".pdf,image/*" />';
  if (v.ricevuta_url) html += '<div style="font-size:10px;color:var(--text-muted);margin-top:4px">Ricevuta attuale: <a href="' + v.ricevuta_url + '" target="_blank" style="color:#378ADD">📎 Visualizza</a></div>';
  html += '</div>';

  html += '<div style="display:flex;gap:8px;margin-top:14px">';
  html += '<button onclick="chiudiModal()" style="flex:1;padding:8px 16px;border:0.5px solid var(--border);border-radius:var(--radius);background:var(--bg);cursor:pointer">Annulla</button>';
  html += '<button onclick="_corrSalvaModificaVersamento(\'' + id + '\')" style="flex:1;padding:8px 16px;border:none;border-radius:var(--radius);background:#0C447C;color:#fff;cursor:pointer;font-weight:600">💾 Salva</button>';
  html += '</div>';

  apriModal(html);
  _corrModVersAggiornaDiff();
}

// Render della lista checkbox giorni nel modale modifica versamento
function _corrModVersRenderGiorni() {
  var st = window._modVersStato;
  if (!st || !st.righeMese) return '<div style="padding:8px;color:#888;font-size:11px">Nessun dato disponibile per questo mese</div>';
  var html = '';
  st.righeMese.forEach(function(r) {
    if (!r.hasCassa) return; // niente cassa = niente da versare = saltiamo
    var dataR = r.data;
    var coperto = (r.versamento && r.versamento.id) ? r.versamento.id : null;
    var inQuestoVers = st.giorniSelezionati.indexOf(dataR) >= 0;
    var inAltroVers = coperto && coperto !== st.id && !inQuestoVers;
    var dataFmt = new Date(dataR + 'T12:00:00').toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' });
    var bg = inQuestoVers ? '#E6F1FB' : (inAltroVers ? '#F4F4F4' : '#fff');
    var col = inAltroVers ? '#999' : '#1a1a1a';
    var dis = inAltroVers ? ' disabled' : '';
    var chk = inQuestoVers ? ' checked' : '';
    var infoAltro = inAltroVers && r.versamento ? ' <span style="font-size:10px;color:#999">→ versamento ' + new Date(r.versamento.data_versamento + 'T12:00:00').toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' }) + '</span>' : '';
    html += '<div style="display:flex;align-items:center;gap:8px;padding:4px 6px;background:' + bg + ';border-radius:4px;margin-bottom:2px;color:' + col + ';font-size:12px">';
    html += '<input type="checkbox" data-data="' + dataR + '" data-importo="' + r.daVersare + '"' + chk + dis + ' onchange="_corrModVersToggleGiorno(this)" style="accent-color:#639922" />';
    html += '<span style="font-weight:600">' + dataFmt + '</span>';
    html += '<span style="margin-left:auto;font-family:var(--font-mono)">' + _fmtC(Number(r.daVersare || 0)) + '</span>';
    html += infoAltro;
    html += '</div>';
  });
  if (!html) html = '<div style="padding:8px;color:#888;font-size:11px">Nessun giorno con cassa in questo mese</div>';
  return html;
}

// Gestione check/uncheck giorno nel modale modifica versamento
function _corrModVersToggleGiorno(cb) {
  var st = window._modVersStato;
  if (!st) return;
  var dataR = cb.dataset.data;
  if (cb.checked) {
    if (st.giorniSelezionati.indexOf(dataR) < 0) st.giorniSelezionati.push(dataR);
  } else {
    st.giorniSelezionati = st.giorniSelezionati.filter(function(d) { return d !== dataR; });
  }
  _corrModVersAggiornaDiff();
}

// Ricalcolo importo atteso e differenza ogni volta che cambia selezione o importo versato
function _corrModVersAggiornaDiff() {
  var st = window._modVersStato;
  if (!st) return;
  var atteso = 0;
  st.righeMese.forEach(function(r) {
    if (st.giorniSelezionati.indexOf(r.data) >= 0) atteso += Number(r.daVersare || 0);
  });
  atteso = Math.round(atteso * 100) / 100;
  var versato = parseFloat(document.getElementById('modvers-importo')?.value || 0) || 0;
  var diff = Math.round((versato - atteso) * 100) / 100;
  var elA = document.getElementById('modvers-atteso');
  var elD = document.getElementById('modvers-diff');
  if (elA) elA.textContent = '€ ' + atteso.toFixed(2);
  if (elD) {
    elD.textContent = (diff >= 0 ? '+' : '') + '€ ' + Math.abs(diff).toFixed(2);
    elD.style.color = diff < 0 ? '#E24B4A' : (diff > 0 ? '#639922' : '#1a3a5a');
  }
}

// Giorni per la modifica di un versamento: il mese indicato, allargato ai
// giorni già coperti dal versamento anche se cadono in un altro mese.
async function _corrCaricaRigheMese(anno, mese, giorniCoperti) {
  var mm = String(mese).padStart(2, '0');
  var daISO = anno + '-' + mm + '-01';
  var aISO = anno + '-' + mm + '-' + String(new Date(anno, mese, 0).getDate()).padStart(2, '0');
  (giorniCoperti || []).forEach(function(g) {
    var gs = _corrGiornoIso(g);
    if (gs < daISO) daISO = gs;
    if (gs > aISO) aISO = gs;
  });
  var dati = await _corrCaricaGiorni(daISO, aISO);
  return dati.righe;
}

async function _corrSalvaModificaVersamento(id) {
  var st = window._modVersStato;
  if (!st || st.id !== id) { toast('Stato modifica perso, riapri la modale'); return; }

  var dataNuova = document.getElementById('modvers-data').value;
  var bancaNuova = document.getElementById('modvers-banca').value;
  var importoNuovo = parseFloat(document.getElementById('modvers-importo').value) || 0;
  var noteNuove = document.getElementById('modvers-note').value.trim();
  var giorniNuovi = st.giorniSelezionati.slice().sort();

  if (!dataNuova || !/^\d{4}-\d{2}-\d{2}$/.test(dataNuova)) { toast('Data non valida'); return; }
  if (!importoNuovo) { toast('Inserisci l\'importo versato'); return; }
  if (!giorniNuovi.length) { toast('Seleziona almeno un giorno coperto'); return; }

  // Ricalcolo importo_atteso dai giorni selezionati
  var attesoNuovo = 0;
  st.righeMese.forEach(function(r) {
    if (giorniNuovi.indexOf(r.data) >= 0) attesoNuovo += Number(r.daVersare || 0);
  });
  attesoNuovo = Math.round(attesoNuovo * 100) / 100;
  var differenzaNuova = Math.round((importoNuovo - attesoNuovo) * 100) / 100;

  var updatePayload = {
    data_versamento: dataNuova,
    banca: bancaNuova,
    importo_versato: importoNuovo,
    importo_atteso: attesoNuovo,
    differenza: differenzaNuova,
    giorni_coperti: giorniNuovi,
    note: noteNuove
  };

  // Sostituzione ricevuta opzionale
  var fileInput = document.getElementById('modvers-file');
  var newUploadedPath = null;
  if (fileInput && fileInput.files && fileInput.files.length) {
    var file = fileInput.files[0];
    if (file.size > 15 * 1024 * 1024) { toast('File ricevuta troppo grande (max 15MB)'); return; }
    var safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    var path = 'versamenti-banca/' + dataNuova + '_' + Date.now() + '_' + safeName;
    var { error: upErr } = await sb.storage.from('allegati').upload(path, file, { contentType: file.type });
    if (upErr) { toast('Errore upload ricevuta: ' + (upErr.message || upErr)); return; }
    var { data: urlData } = sb.storage.from('allegati').getPublicUrl(path);
    updatePayload.ricevuta_url = urlData.publicUrl;
    newUploadedPath = path;
  }

  var { error } = await sb.from('versamenti_banca').update(updatePayload).eq('id', id);
  if (error) {
    if (newUploadedPath) { try { await sb.storage.from('allegati').remove([newUploadedPath]); } catch(_) {} }
    toast('Errore: ' + error.message);
    return;
  }

  toast('✅ Versamento aggiornato' + (newUploadedPath ? ' (nuova ricevuta)' : ''));
  window._modVersStato = null;
  chiudiModal();
  caricaCorrispettivi();
}
