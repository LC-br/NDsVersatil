'use strict';
/* =========================================================
   NDs · Versátil — versão 2 (multiusuário)
   ========================================================= */
const VERSAO = '3.1';
const KEY = 'nds2.dados', KEY_SYNC = 'nds2.sync', KEY_EU = 'nds2.eu', KEY_DIR = 'nds2.dirOk', KEY_PIN = 'nds2.admPub';
const SALT = 'versatil-nds-v2', SALT_V1 = 'versatil-nds-v1';
const SYNC_URL = 'https://caderno-sync.lc-br.workers.dev';
const ADM_PUB = ''; // chave pública do administrador fixada no código (opcional, reforça a verificação)

const ETAPAS_PADRAO = [
  { id: 'e1', nome: 'Aguardando RDO', papel: '', ord: 1 },
  { id: 'e2', nome: 'Coletando documentos', papel: '', ord: 2 },
  { id: 'e3', nome: 'Em elaboração', papel: '', ord: 3 },
  { id: 'e4', nome: 'Enviada à consorciada', papel: 'resposta', ord: 4 },
  { id: 'e5', nome: 'Correção solicitada', papel: 'correcao', ord: 5 },
  { id: 'e6', nome: 'Aprovada pela consorciada', papel: '', ord: 6 },
  { id: 'e7', nome: 'Enviada ao financeiro', papel: 'fim', ord: 7 },
];
const PAPEIS = [
  { id: '', nome: 'Normal' },
  { id: 'resposta', nome: 'Aguardando consorciada' },
  { id: 'correcao', nome: 'Correção' },
  { id: 'fim', nome: 'Concluída' },
];
const CFG_PADRAO = {
  id: 'cfg', prazoDia: 15, avisoDias: 5, respDias: 3, docDias: 3, recDias: 3,
  diarioHora: '17:00', semDia: 5, semHora: '15:00', alertaHora: '09:00', carnaval: true, extras: [],
};
const ST = [
  { id: 'pend', nome: 'Pendente', cls: '' },
  { id: 'sol', nome: 'Solicitado', cls: 'warn' },
  { id: 'rec', nome: 'Recebido', cls: 'info' },
  { id: 'lan', nome: 'Lançado', cls: 'ok' },
  { id: 'na', nome: 'Não se aplica', cls: 'dim' },
];
const ST_COR = { lan: 'var(--ok)', rec: 'var(--info)', sol: 'var(--warn)', na: 'var(--mute)' };
const REC_ST = {
  analise: { nome: 'Em análise', acao: 'Recebida', cls: 'info' },
  revisao: { nome: 'Revisão pedida', acao: 'Revisão pedida', cls: 'warn' },
  aprovada: { nome: 'Aprovada', acao: 'Aprovada', cls: 'ok' },
  fin: { nome: 'Enviada ao financeiro', acao: 'Enviada ao financeiro', cls: 'dim' },
};
const AVISOS = [
  ['prazo', 'Prazo de envio chegando'],
  ['resp', 'Consorciada sem resposta'],
  ['doc', 'Documento solicitado e não recebido'],
  ['rec', 'ND recebida parada'],
  ['tarefa', 'Tarefas com data'],
  ['aprov', 'Nova ND aprovada (com PDF na Status)'],
  ['fin', 'ND enviada ao financeiro'],
  ['diario', 'Resumo diário'],
  ['semanal', 'Resumo semanal'],
];
const todosAvisos = v => Object.fromEntries(AVISOS.map(([k]) => [k, v]));
const MESES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const MES_CURTO = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const SEMANA = ['domingo','segunda','terça','quarta','quinta','sexta','sábado'];

/* =========================================================
   UTILITÁRIOS
   ========================================================= */
const $ = s => document.querySelector(s);
const pad = n => String(n).padStart(2, '0');
const norm = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
function nowStr() { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; }
const todayStr = () => nowStr().slice(0, 10);
const ymNow = () => nowStr().slice(0, 7);
function addM(ym, n) { let [y, m] = ym.split('-').map(Number); m += n; y += Math.floor((m - 1) / 12); m = ((m - 1) % 12 + 12) % 12 + 1; return `${y}-${pad(m)}`; }
function addD(ds, n) { const [y, m, d] = ds.split('-').map(Number); const t = new Date(y, m - 1, d + n); return `${t.getFullYear()}-${pad(t.getMonth()+1)}-${pad(t.getDate())}`; }
function dim(ym) { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); }
const dateIn = (ym, day) => `${ym}-${pad(Math.min(day, dim(ym)))}`;
const nomeMes = ym => `${MESES[+ym.slice(5, 7) - 1]} de ${ym.slice(0, 4)}`;
const mesAno = ym => `${MESES[+ym.slice(5, 7) - 1]} ${ym.slice(0, 4)}`;
const mesCurto = ym => `${MES_CURTO[+ym.slice(5, 7) - 1]}/${ym.slice(2, 4)}`;
const dm = ds => ds ? `${ds.slice(8, 10)}/${ds.slice(5, 7)}` : '';
const dmy = ds => ds ? `${ds.slice(8, 10)}/${ds.slice(5, 7)}/${ds.slice(0, 4)}` : '';
const dmh = ts => ts ? `${dm(ts)}${ts.length > 10 ? ' · ' + ts.slice(11, 16) : ''}` : '';
const dow = ds => { const [y, m, d] = ds.split('-').map(Number); return new Date(y, m - 1, d).getDay(); };
const diasEntre = (a, b) => Math.round((Date.UTC(...b.split('-').map((x, i) => i === 1 ? x - 1 : +x)) - Date.UTC(...a.split('-').map((x, i) => i === 1 ? x - 1 : +x))) / 864e5);
const plural = (n, s, p) => `${n} ${n === 1 ? s : (p || s + 's')}`;
function quando(ds) {
  const h = todayStr();
  if (ds === h) return 'hoje';
  if (ds === addD(h, 1)) return 'amanhã';
  if (ds === addD(h, -1)) return 'ontem';
  return `${SEMANA[dow(ds)].slice(0, 3)}, ${dm(ds)}`;
}
function relativo(ts) {
  if (!ts) return '—';
  const d = ts.slice(0, 10), h = todayStr();
  if (d === h) return `hoje, ${ts.slice(11, 16)}`;
  if (d === addD(h, -1)) return `ontem, ${ts.slice(11, 16)}`;
  return dmy(d);
}
const igual = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
/* Grava só os campos que a pessoa mudou no formulário (comparando com o que ela viu ao abrir).
   O resto fica como está no registro, que pode ter sido atualizado por outra pessoa nesse meio-tempo. */
function aplicarMud(alvo, base, novo, campos) {
  const mud = [];
  for (const k of campos) {
    if (igual(novo[k], base[k])) continue;
    if (novo[k] == null) delete alvo[k]; else alvo[k] = novo[k];
    mud.push(k);
  }
  return mud;
}
const ico = (n, cls = '') => `<svg class="ic ${cls}"><use href="#i-${n}"/></svg>`;
const iniciais = nome => String(nome || '?').trim().split(/\s+/).filter(Boolean).map((p, i, a) => (i === 0 || i === a.length - 1) ? p[0] : '').join('').slice(0, 2).toUpperCase() || '?';

/* ---------- feriados e dias úteis (Santo André) ---------- */
function pascoa(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return `${y}-${pad(mes)}-${pad(dia)}`;
}
const FIXOS = [['01-01', 'Confraternização Universal'], ['04-08', 'Aniversário de Santo André'], ['04-21', 'Tiradentes'], ['05-01', 'Dia do Trabalho'],
  ['07-09', 'Revolução Constitucionalista'], ['09-07', 'Independência'], ['10-12', 'Nossa Senhora Aparecida'], ['11-02', 'Finados'],
  ['11-15', 'Proclamação da República'], ['11-20', 'Consciência Negra'], ['12-25', 'Natal']];
let _fer = { k: '', m: null };
function feriados(y) {
  const c = cfg(), k = y + '|' + c.carnaval + '|' + JSON.stringify(c.extras);
  if (_fer.k === k) return _fer.m;
  const m = new Map(FIXOS.map(([d, n]) => [`${y}-${d}`, n])), p = pascoa(y);
  m.set(addD(p, -2), 'Paixão de Cristo'); m.set(addD(p, 60), 'Corpus Christi');
  if (c.carnaval) { m.set(addD(p, -48), 'Carnaval'); m.set(addD(p, -47), 'Carnaval'); }
  for (const x of c.extras || []) if (x.data && x.data.startsWith(y + '-')) m.set(x.data, x.nome || 'Folga');
  _fer = { k, m }; return m;
}
const feriado = ds => feriados(+ds.slice(0, 4)).get(ds);
const util = ds => { const w = dow(ds); return w !== 0 && w !== 6 && !feriado(ds); };
function addUteis(ds, n) { let d = ds, c = 0, g = 0; while (c < n && g++ < 400) { d = addD(d, 1); if (util(d)) c++; } return d; }
function uteisEntre(a, b) { let n = 0, d = a, g = 0; while (d < b && g++ < 800) { d = addD(d, 1); if (util(d)) n++; } return n; }
const difUteis = (a, b) => b >= a ? uteisEntre(a, b) : -uteisEntre(b, a);
function subUteis(ds, n) { let d = ds, c = 0, g = 0; while (c < n && g++ < 400) { d = addD(d, -1); if (util(d)) c++; } return d; }
const nUteis = n => plural(n, 'dia útil', 'dias úteis');

/* =========================================================
   DADOS
   ========================================================= */
let S;
const COLS = ['obras', 'nds', 'recs', 'etapas', 'subs', 'prefs', 'sis', 'pedidos', 'acessos', 'log', 'grade', 'anexos', 'chats', 'aparelhos', 'lixeira'];
function vazio() { return {}; }
function load() {
  try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) { S = null; }
  normalizar(); tirarFoto();
}
function normalizar() {
  if (!S || typeof S !== 'object') S = vazio();
  S.v = 2;
  S.del ??= {};
  for (const c of COLS) S[c] ??= [];
  for (const r of S.recs) r.hist ??= [];
  if (!S.etapas.length) S.etapas = structuredClone(ETAPAS_PADRAO);
  if (!S.prefs.some(p => p.id === 'cfg')) S.prefs.push(structuredClone(CFG_PADRAO));
  for (const nd of S.nds) { nd.hist ??= []; nd.rodadas ??= []; nd.itens ??= []; nd.notas ??= []; for (const it of nd.itens) it.notas ??= []; }
  for (const o of S.obras) {
    o.cats ??= []; o.contato ??= {};
    if (!o.empresas) o.empresas = String(o.consorciada || '').split(/\s*,\s*/).filter(Boolean).map(nome => ({ id: 'c-' + norm(nome).replace(/[^a-z0-9]+/g, ''), nome }));
  }
}
function persistir() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { toast('Não consegui salvar neste aparelho'); }
}
let SAVES = 0;
function save() {
  carimbar(); podarLog(); persistir(); SAVES++;
  if (SY && !SY.pend) { SY.pend = true; saveSync(); }
  agendarSync(); agendarFila(1500);
}

/* ---------- carimbos de alteração (a sincronização usa para saber o que é mais novo) ----------
   Desde a 2.5, obras, NDs, recebidas, Status, anexos, etapas e ajustes guardam a hora de cada campo (uf),
   e listas com id (histórico, envios, itens, anotações) são comparadas item a item. Assim, duas pessoas
   mexendo em partes diferentes do mesmo registro não apagam o trabalho uma da outra. */
const COLS_CAMPO = new Set(['obras', 'nds', 'recs', 'etapas', 'prefs', 'grade', 'anexos']);
const SEP = '\u001f';
const ehListaId = v => Array.isArray(v) && v.every(x => x && typeof x === 'object' && !Array.isArray(x) && typeof x.id === 'string' && x.id && !x.id.includes(SEP))
  && new Set(v.map(x => x.id)).size === v.length;
function achatar(o, pre = '', out = new Map()) {
  for (const k of Object.keys(o)) {
    if (!pre && (k === 'u' || k === 'uf' || k === 'u0')) continue;
    const v = o[k], p = pre + k;
    if (v === undefined) continue;
    if (ehListaId(v)) { out.set(p + SEP + '@', JSON.stringify(v.map(x => x.id))); for (const x of v) achatar(x, p + SEP + '#' + x.id + SEP, out); }
    else out.set(p, JSON.stringify(v));
  }
  return out;
}
function montar(ent) {
  const o = {}, grupos = new Map();
  for (const [segs, j] of ent) {
    if (segs.length === 1) { o[segs[0]] = JSON.parse(j); continue; }
    if (!grupos.has(segs[0])) grupos.set(segs[0], []);
    grupos.get(segs[0]).push([segs.slice(1), j]);
  }
  for (const [k, l] of grupos) {
    if (k in o) continue;
    let ordem = []; const itens = new Map();
    for (const [sg, j] of l) {
      if (sg[0] === '@') { ordem = JSON.parse(j); continue; }
      const id = sg[0].slice(1); if (!itens.has(id)) itens.set(id, []);
      itens.get(id).push([sg.slice(1), j]);
    }
    const arr = [], vistos = new Set();
    const pega = id => { if (vistos.has(id) || !itens.has(id)) return; vistos.add(id); const x = montar(itens.get(id)); if (x.id !== undefined) arr.push(x); };
    for (const id of ordem) pega(id);
    for (const id of [...itens.keys()].sort()) pega(id);
    o[k] = arr;
  }
  return o;
}
/* hora de cada campo; registro mexido por uma versão antiga do app vale inteiro pela hora dele */
function relogio(x) {
  const uf = x.uf || {}, base = x.u0 ?? x.u ?? 0;
  let mx = base; for (const k in uf) if (uf[k] > mx) mx = uf[k];
  const legado = (x.u || 0) > mx;
  return { base: legado ? x.u : base, t: k => legado ? x.u : (uf[k] ?? base) };
}
function mesclarReg(a, b) {
  if (JSON.stringify(a) === JSON.stringify(b)) return a;
  const fa = achatar(a), fb = achatar(b), ra = relogio(a), rb = relogio(b);
  const chaves = new Set([...fa.keys(), ...fb.keys(), ...Object.keys(a.uf || {}), ...Object.keys(b.uf || {})]);
  const u0 = Math.min(ra.base, rb.base), vals = [], uf = {};
  let u = Math.max(u0, a.u || 0, b.u || 0), soA = true, soB = true;
  for (const k of [...chaves].sort()) {
    const ta = ra.t(k), tb = rb.t(k), va = fa.get(k), vb = fb.get(k);
    const ganhaB = tb !== ta ? tb > ta : va === vb ? false : String(vb ?? '') > String(va ?? '');
    const v = ganhaB ? vb : va, t = ganhaB ? tb : ta;
    if (va !== vb || ta !== tb) { if (ganhaB) soA = false; else soB = false; }
    if (v !== undefined) vals.push([k.split(SEP), v]);
    if (t !== u0) uf[k] = t;
    if (t > u) u = t;
  }
  // um lado já tem tudo o que vale: fica ele, sem reescrever (evita vaivém com aparelhos ainda na versão antiga)
  if (soB && (b.u || 0) >= (a.u || 0)) return b;
  if (soA && (a.u || 0) >= (b.u || 0)) return a;
  const o = montar(vals);
  o.u = u; o.u0 = u0; if (Object.keys(uf).length) o.uf = uf;
  return o;
}
/* marca a hora só dos campos que mudaram neste aparelho */
function marcarCampos(o, antJ, agora) {
  if (antJ == null) { o.u0 = agora; delete o.uf; return; }
  let ant; try { ant = JSON.parse(antJ); } catch (e) { return; }
  const r = relogio(o), uf = {};
  for (const k in o.uf || {}) if (o.uf[k] > r.base) uf[k] = o.uf[k];
  const fa = achatar(ant), fn = achatar(o), velho = agora - 180 * 864e5;
  for (const k of new Set([...fa.keys(), ...fn.keys()])) if (fa.get(k) !== fn.get(k)) uf[k] = agora;
  for (const k in uf) if (!fn.has(k) && uf[k] < velho) delete uf[k];
  o.u0 = r.base;
  if (Object.keys(uf).length) o.uf = uf; else delete o.uf;
}
function itensSync(st) {
  const out = [];
  for (const c of COLS) for (const it of st[c] || []) out.push([c + ':' + it.id, it]);
  return out;
}
const semU = o => { const { u, uf, u0, ...r } = o; return JSON.stringify(r); };
let SNAP = new Map();
function tirarFoto() { SNAP = new Map(itensSync(S).map(([k, o]) => [k, semU(o)])); }
/* ND que passa a "aprovada" e já tem PDF anexado: marca para o aviso do financeiro */
function checarAprov(k, o, ant, agora) {
  const col = k.slice(0, k.indexOf(':')), pre = { nds: 'nd:', recs: 'rec:', grade: 'g:' }[col];
  if (!pre || ant == null) return;
  try { if (stRef(pre + o.id, o) !== 'aprov' || stRef(pre + o.id, JSON.parse(ant)) === 'aprov') return; } catch (e) { return; }
  if (anexosDe(pre + o.id).length) { o.aprovAviso = agora + 60e3; delete o.aprovOk; }
}
function carimbar() {
  const agora = Date.now(), vistos = new Set();
  for (const [k, o] of itensSync(S)) {
    vistos.add(k);
    const ant = SNAP.get(k);
    if (ant !== semU(o)) {
      checarAprov(k, o, ant, agora);
      if (COLS_CAMPO.has(k.slice(0, k.indexOf(':')))) marcarCampos(o, ant, agora);
      o.u = agora;
    }
    if (S.del[k] && S.del[k] <= (o.u || 0)) delete S.del[k];
  }
  for (const k of SNAP.keys()) if (!vistos.has(k)) S.del[k] = agora;
  const limite = agora - 180 * 864e5; for (const k in S.del) if (S.del[k] < limite) delete S.del[k];
  tirarFoto();
}

/* ---------- registro de atividade ---------- */
function reg(txt, ref) {
  if (!EU) return;
  S.log.push({ id: uid(), em: nowStr(), por: EU.uid, txt, ...(ref ? { ref } : {}) });
}
function podarLog() {
  if (S.log.length <= 1500) return;
  S.log.sort((a, b) => a.em.localeCompare(b.em));
  S.log = S.log.slice(-1500);
}

/* =========================================================
   USUÁRIOS (lista assinada pelo administrador)
   ========================================================= */
let EU = null; try { EU = JSON.parse(localStorage.getItem(KEY_EU)); } catch (e) { EU = null; }
const saveEu = () => { EU ? localStorage.setItem(KEY_EU, JSON.stringify(EU)) : localStorage.removeItem(KEY_EU); };
const dirRec = () => S.sis.find(x => x.id === 'dir');
const DIR = () => (dirRec() || {}).data || { users: [], cargos: [] };
const usuarios = () => DIR().users || [];
const cargos = () => DIR().cargos || [];
const usuario = id => usuarios().find(u => u.id === id);
const usuarioLogin = l => usuarios().find(u => norm(u.login) === norm(l));
const cargo = id => cargos().find(c => c.id === id);
const eu = () => EU && usuario(EU.uid);
const souAdm = () => !!(eu() && eu().admin);
/* o que cada cargo vê (sem a lista = vê tudo; administrador vê tudo) */
const PERMS = [['painel', 'Painel'], ['status', 'Status'], ['nds', 'NDs emitidas'], ['recebidas', 'NDs recebidas'], ['obras', 'Obras'], ['tarefas', 'Tarefas'], ['ind', 'Indicadores'],
  ['busca', 'Buscar e anotações'], ['equipe', 'Ajustes da equipe', 'etapas, prazos e feriados'], ['dados', 'Exportar planilha e backup']];
function pode(k) { const u = eu(); if (!u) return false; if (u.admin) return true; const c = cargo(u.cargo); return !c || !Array.isArray(c.abas) || c.abas.includes(k); }
const abasVisiveis = () => NAV.map(x => x[0]).filter(pode);
const nomeU = id => (usuario(id) || {}).nome || 'Alguém';
const primeiro = id => nomeU(id).split(' ')[0];
const avatar = (id, cls = '') => { const u = usuario(id); return `<span class="av ${u && u.admin ? 'b' : ''} ${cls}" title="${esc(u ? u.nome : '')}">${esc(iniciais(u ? u.nome : '?'))}</span>`; };
const ativos = () => usuarios().filter(u => !u.removido);
const pedido = id => S.pedidos.find(p => p.id === id);
const acesso = id => S.acessos.find(a => a.id === id);
function statusU(u) {
  if (u.removido) return { t: 'Removido', c: 'bad' };
  if (!u.aprovado) return pedido(u.id) ? { t: 'Pediu acesso', c: 'warn' } : { t: 'Aguardando 1º acesso', c: '' };
  return { t: 'Ativo', c: 'ok' };
}
const pendentes = () => usuarios().filter(u => !u.removido && !u.aprovado && pedido(u.id));

/* =========================================================
   REGRAS
   ========================================================= */
const cfg = () => { const c = S.prefs.find(p => p.id === 'cfg') || {}; return { ...CFG_PADRAO, ...c }; };
function cfgRef() { let c = S.prefs.find(p => p.id === 'cfg'); if (!c) { c = structuredClone(CFG_PADRAO); S.prefs.push(c); } c.extras ??= []; return c; }
const etapas = () => [...S.etapas].sort((a, b) => a.ord - b.ord);
const etapa = id => S.etapas.find(e => e.id === id);
const papel = id => (etapa(id) || {}).papel || '';
const etNome = id => (etapa(id) || {}).nome || 'Etapa removida';
const etIdx = id => etapas().findIndex(e => e.id === id);
function etCls(id) {
  const p = papel(id);
  if (p === 'resposta') return 'info';
  if (p === 'correcao') return 'bad';
  if (p === 'fim') return 'ok';
  const ord = etapas(), i = etIdx(id), iR = ord.findIndex(e => e.papel === 'resposta');
  if (iR >= 0 && i > iR) return 'ok';
  return i <= 0 ? '' : 'warn';
}
const pillEt = id => `<span class="pill ${etCls(id)}"><i></i>${esc(etNome(id))}</span>`;
const pillSt = st => { const s = ST.find(x => x.id === st) || ST[0]; return `<span class="pill ${s.cls}"><i></i>${s.nome}</span>`; };
const pillRec = st => `<span class="pill ${REC_ST[st].cls}"><i></i>${REC_ST[st].nome}</span>`;
const obra = id => S.obras.find(o => o.id === id);
const obrasOrd = () => [...S.obras].sort((a, b) => String(a.num).localeCompare(String(b.num), 'pt-BR', { numeric: true }));
const obraNome = o => o ? `Obra ${o.num}` : 'Obra removida';
const nd = id => S.nds.find(n => n.id === id);
/* id previsível para ND e ND recebida: se duas pessoas criarem a mesma ao mesmo tempo, viram um registro só ao sincronizar */
function idFixo(tipo, ...p) { const id = tipo + '-' + p.join('-'), col = tipo === 'nd' ? S.nds : S.recs; return col.some(x => x.id === id) ? uid() : id; }
const ndsObra = oid => S.nds.filter(n => n.obra === oid).sort((a, b) => b.comp.localeCompare(a.comp) || (b.num - a.num));
const ndDe = (oid, comp) => S.nds.find(n => n.obra === oid && n.comp === comp);
const compPadrao = () => addM(ymNow(), -1);
/* prazo do mês seguinte; se cair em fim de semana ou feriado, vale o dia útil anterior */
function prazoData(comp) { let d = dateIn(addM(comp, 1), cfg().prazoDia), g = 0; while (!util(d) && g++ < 15) d = addD(d, -1); return d; }
const ndTitulo = n => `${obraNome(obra(n.obra))} · ND ${n.num}`;
const respND = n => n.resp || (usuarios().find(u => u.admin) || {}).id;
function foiEnviada(n) {
  const p = papel(n.etapa); if (p === 'resposta' || p === 'correcao' || p === 'fim') return true;
  const ord = etapas(), iR = ord.findIndex(e => e.papel === 'resposta'), i = etIdx(n.etapa);
  if (iR >= 0 && i > iR) return true;
  return n.hist.some(h => ['resposta', 'fim'].includes(papel(h.etapa)));
}
const concluida = n => papel(n.etapa) === 'fim';
const ultRodada = n => n.rodadas[n.rodadas.length - 1];
const dataEnvio = n => { const r = [...n.rodadas].reverse().find(r => r.env); return r ? r.env : null; };
function semResposta(n, asOf = todayStr()) {
  if (papel(n.etapa) !== 'resposta') return 0;
  const r = ultRodada(n); if (!r || !r.env || r.resp) return 0;
  const d = r.env.slice(0, 10); if (addUteis(d, cfg().respDias) > asOf) return 0;
  return uteisEntre(d, asOf);
}
const itemAtrasado = (it, asOf = todayStr()) => it.st === 'sol' && it.solEm && addUteis(it.solEm, cfg().docDias) <= asOf;
const docsAtrasados = (n, asOf) => n.itens.filter(it => itemAtrasado(it, asOf));
function todasTarefas() {
  const out = [];
  for (const n of S.nds) {
    for (const x of n.notas) if (x.tarefa) out.push({ t: x, n, it: null });
    for (const it of n.itens) for (const x of it.notas || []) if (x.tarefa) out.push({ t: x, n, it });
  }
  return out;
}
const tarefasAbertas = () => todasTarefas().filter(x => !x.t.feito);
const nTarefasND = n => [...n.notas, ...n.itens.flatMap(i => i.notas || [])].filter(x => x.tarefa && !x.feito).length;
const ordTar = (a, b) => (a.t.data || '9999').localeCompare(b.t.data || '9999') || (a.t.hora || '99').localeCompare(b.t.hora || '99') || (a.t.em || '').localeCompare(b.t.em || '');

/* ---------- NDs recebidas ---------- */
const recData = r => r.receb || '';
const recUlt = r => r.hist[r.hist.length - 1];
const recsAbertas = () => S.recs.filter(r => r.st !== 'fin').sort((a, b) => recData(a).localeCompare(recData(b)));
function recParada(r, asOf = todayStr()) {
  if (r.st === 'fin') return null;
  const u = recUlt(r), desde = (u ? u.em : r.receb || '').slice(0, 10); if (!desde) return null;
  const lim = addUteis(desde, cfg().recDias);
  if (lim > asOf) return { lim, dias: 0, desde };
  return { lim, dias: uteisEntre(desde, asOf), desde };
}
const REC_ALERTA = {
  analise: (o, d) => `${obraNome(o)}: ND da consorciada em análise há ${plural(d, 'dia útil', 'dias úteis')}`,
  revisao: (o, d) => `${obraNome(o)}: consorciada não reenviou a revisão há ${plural(d, 'dia útil', 'dias úteis')}`,
  aprovada: (o, d) => `${obraNome(o)}: aprovada e não enviada ao financeiro há ${plural(d, 'dia útil', 'dias úteis')}`,
};
function alertasRec(asOf = todayStr()) {
  const out = [];
  for (const r of S.recs) {
    const p = recParada(r, asOf); if (!p || !p.dias) continue;
    out.push({ sev: 'am', o: 3, txt: REC_ALERTA[r.st](obra(r.obra), p.dias), sub: `${r.num ? 'ND ' + r.num + ' · ' : ''}${mesCurto(r.comp)} · recebida ${dm(r.receb)}`, act: 'abrirRec', id: r.id });
  }
  return out;
}

function alertas(asOf = todayStr()) {
  const c = cfg(), out = [], comp = addM(asOf.slice(0, 7), -1);
  for (const o of obrasOrd()) {
    const n = ndDe(o.id, comp);
    if (n && foiEnviada(n)) continue;
    const D = prazoData(comp), dif = difUteis(asOf, D);
    if (dif < 0) out.push({ sev: 'red', o: 0, txt: `${obraNome(o)}: ND de ${MESES[+comp.slice(5) - 1]} não enviada`, sub: `Prazo venceu dia ${dm(D)}, há ${nUteis(-dif)}`, act: n ? 'abrirND' : 'abrirObra', id: n ? n.id : o.id });
    else if (dif <= c.avisoDias) out.push({ sev: 'am', o: 1, txt: `${obraNome(o)}: ND de ${MESES[+comp.slice(5) - 1]} ${n ? 'ainda não enviada' : 'ainda não criada'}`, sub: dif === 0 ? `Prazo é hoje (${dm(D)})` : `Prazo ${dm(D)}, faltam ${nUteis(dif)}`, act: n ? 'abrirND' : 'abrirObra', id: n ? n.id : o.id });
  }
  for (const n of S.nds) {
    if (n.comp >= comp || foiEnviada(n)) continue;
    out.push({ sev: 'red', o: 0, txt: `${ndTitulo(n)} (${mesCurto(n.comp)}) não enviada`, sub: `Prazo venceu dia ${dm(prazoData(n.comp))}`, act: 'abrirND', id: n.id });
  }
  for (const n of S.nds) {
    if (concluida(n)) continue;
    const sr = semResposta(n, asOf);
    if (sr) out.push({ sev: 'red', o: 2, txt: `${ndTitulo(n)}: consorciada sem resposta`, sub: `Enviada dia ${dm(dataEnvio(n))}, há ${plural(sr, 'dia útil', 'dias úteis')}`, act: 'abrirND', id: n.id });
    for (const it of docsAtrasados(n, asOf)) out.push({ sev: 'am', o: 3, txt: `${obraNome(obra(n.obra))}: ${it.nome} não recebido`, sub: `Solicitado${it.solPara ? ' a ' + it.solPara : ''} dia ${dm(it.solEm)}, há ${plural(uteisEntre(it.solEm, asOf), 'dia útil', 'dias úteis')}`, act: 'abrirND', id: n.id });
  }
  for (const { t, n, it } of tarefasAbertas()) {
    if (!t.data || t.data > asOf) continue;
    out.push({ sev: t.data < asOf ? 'red' : 'am', o: 4, txt: t.txt, sub: `${t.data < asOf ? 'Atrasada desde ' + dm(t.data) : 'Para hoje' + (t.hora ? ' às ' + t.hora : '')} · ${ndTitulo(n)}${it ? ' · ' + it.nome : ''}`, act: 'abrirND', id: n.id });
  }
  out.push(...alertasRec(asOf));
  const umaSo = new Set();
  for (const n of [...S.nds].sort((a, b) => (a.criada || '').localeCompare(b.criada || ''))) {
    const k = n.obra + '|' + n.comp;
    if (umaSo.has(k)) out.push({ sev: 'red', o: 0, txt: `${obraNome(obra(n.obra))}: ND de ${mesCurto(n.comp)} em dobro`, sub: `Foi criada duas vezes (ND ${n.num}). Confira e exclua a que sobrou.`, act: 'abrirND', id: n.id });
    else umaSo.add(k);
  }
  if (souAdm()) for (const u of pendentes()) out.push({ sev: 'info', o: -1, txt: `${u.nome} pediu acesso`, sub: `Aprove em Usuários e cargos`, act: 'tab', id: 'usuarios' });
  const pr = { red: 0, am: 1, info: 2 };
  return out.sort((a, b) => (a.o === -1 ? -1 : b.o === -1 ? 1 : 0) || pr[a.sev] - pr[b.sev] || a.o - b.o);
}

/* =========================================================
   CRIPTOGRAFIA
   ========================================================= */
const enc = new TextEncoder(), dec = new TextDecoder();
const junta = (a, b) => { const o = new Uint8Array(a.length + b.length); o.set(a); o.set(b, a.length); return o; };
function b64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
const unb64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
const hexDe = async (u8, tag) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', junta(u8, enc.encode(tag))))].map(b => b.toString(16).padStart(2, '0')).join('');
async function derivar(senha, salt = SALT) {
  const base = await crypto.subtle.importKey('raw', enc.encode(senha), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 310000 }, base, 512));
  const aux = bits.slice(32);
  return { id: (await hexDe(aux, 'id')).slice(0, 32), tok: await hexDe(aux, 'tok'), k: b64(bits.slice(0, 32)) };
}
const chaveDe = sy => crypto.subtle.importKey('raw', unb64(sy.k), 'AES-GCM', false, ['encrypt', 'decrypt']);
async function comprimir(u8, sim) {
  if (typeof CompressionStream === 'undefined') return null;
  const st = new Blob([u8]).stream().pipeThrough(sim ? new CompressionStream('gzip') : new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(st).arrayBuffer());
}
async function cifrar(obj, sy = SY) {
  let dados = enc.encode(JSON.stringify(obj)), pre = 'v1.';
  const gz = await comprimir(dados, true); if (gz) { dados = gz; pre = 'g1.'; }
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await chaveDe(sy), dados));
  return pre + b64(junta(iv, ct));
}
async function decifrar(txt, sy = SY) {
  const pre = txt.slice(0, 3), bruto = unb64(txt.slice(3));
  let dados = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bruto.slice(0, 12) }, await chaveDe(sy), bruto.slice(12)));
  if (pre === 'g1.') dados = await comprimir(dados, false);
  return JSON.parse(dec.decode(dados));
}
async function aesDeSenha(senha, saltB64) {
  const base = await crypto.subtle.importKey('raw', enc.encode(senha), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: unb64(saltB64), iterations: 310000 }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

/* ---------- assinatura do administrador (ECDSA P-256) ---------- */
const ECDSA = { name: 'ECDSA', namedCurve: 'P-256' }, ASSIN = { name: 'ECDSA', hash: 'SHA-256' };
let ADMK = null; // chave privada do administrador, só no aparelho dele depois de desbloquear
let DIR_INVALIDO = false;
async function chavePublica() {
  const rec = S.sis.find(x => x.id === 'adm');
  let pub = ADM_PUB || localStorage.getItem(KEY_PIN);
  if (!pub && rec && rec.pub) { pub = rec.pub; localStorage.setItem(KEY_PIN, pub); }
  if (!pub) return null;
  return crypto.subtle.importKey('raw', unb64(pub), ECDSA, false, ['verify']);
}
async function verificarDir(r) {
  try {
    const k = await chavePublica(); if (!k || !r || !r.sig) return false;
    return await crypto.subtle.verify(ASSIN, k, unb64(r.sig), enc.encode(JSON.stringify(r.data)));
  } catch (e) { return false; }
}
// Confere a lista de usuários. Se alguém mexeu sem a chave do administrador, volta para a última válida.
async function validarDir() {
  const r = dirRec();
  if (r && await verificarDir(r)) { const { u, ...lim } = r; localStorage.setItem(KEY_DIR, JSON.stringify(lim)); DIR_INVALIDO = false; return; }
  let bom = null; try { bom = JSON.parse(localStorage.getItem(KEY_DIR)); } catch (e) {}
  S.sis = S.sis.filter(x => x.id !== 'dir');
  if (bom && await verificarDir(bom)) S.sis.push(bom);
  DIR_INVALIDO = !!r;
}
async function assinarDir(data) {
  if (!ADMK) throw new Error('adm bloqueado');
  data.ver = (data.ver || 0) + 1; data.em = nowStr();
  const sig = b64(new Uint8Array(await crypto.subtle.sign(ASSIN, ADMK, enc.encode(JSON.stringify(data)))));
  const rec = { id: 'dir', data, sig };
  S.sis = S.sis.filter(x => x.id !== 'dir'); S.sis.push(rec);
  localStorage.setItem(KEY_DIR, JSON.stringify(rec)); DIR_INVALIDO = false;
}
async function mudarDir(fn) { const d = structuredClone(DIR()); d.users ??= []; d.cargos ??= []; fn(d); await assinarDir(d); }

/* guarda a chave do administrador no próprio aparelho (IndexedDB), sem poder ser exportada */
const idb = (modo, fn) => new Promise((ok, erro) => {
  const rq = indexedDB.open('nds2', 1);
  rq.onupgradeneeded = () => rq.result.createObjectStore('k');
  rq.onerror = () => erro(rq.error);
  rq.onsuccess = () => { const tx = rq.result.transaction('k', modo), st = tx.objectStore('k'), r = fn(st); tx.oncomplete = () => ok(r && r.result); tx.onerror = () => erro(tx.error); };
});
async function lembrarAdm() { try { await idb('readwrite', st => st.put(ADMK, 'adm')); } catch (e) {} }
async function recuperarAdm() { try { ADMK = (await idb('readonly', st => st.get('adm'))) || null; } catch (e) { ADMK = null; } try { PK = (await idb('readonly', st => st.get('pk'))) || null; } catch (e) { PK = null; } }
async function esquecerAdm() { ADMK = null; PK = null; try { await idb('readwrite', st => st.delete('adm')); await idb('readwrite', st => st.delete('pk')); } catch (e) {} }
async function desbloquearAdm(senha) {
  const rec = S.sis.find(x => x.id === 'adm'); if (!rec) throw new Error('sem adm');
  const k = await aesDeSenha(senha, rec.priv.salt);
  const jwk = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(rec.priv.iv) }, k, unb64(rec.priv.ct))));
  const priv = await crypto.subtle.importKey('jwk', jwk, ECDSA, false, ['sign']);
  // confere se é mesmo o par da chave pública fixada
  const teste = enc.encode('nds2'), sig = await crypto.subtle.sign(ASSIN, priv, teste), pub = await chavePublica();
  if (!pub || !(await crypto.subtle.verify(ASSIN, pub, sig, teste))) throw new Error('par inválido');
  ADMK = priv; await lembrarAdm();
  try { await abrirPortas(senha); } catch (e) {}
}
async function novaChaveAdm(senha) {
  const kp = await crypto.subtle.generateKey(ECDSA, true, ['sign', 'verify']);
  const pub = b64(new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey)));
  const jwk = await crypto.subtle.exportKey('jwk', kp.privateKey);
  const salt = b64(crypto.getRandomValues(new Uint8Array(16))), iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aesDeSenha(senha, salt), enc.encode(JSON.stringify(jwk))));
  ADMK = await crypto.subtle.importKey('jwk', jwk, ECDSA, false, ['sign']);
  return { id: 'adm', pub, priv: { salt, iv: b64(iv), ct: b64(ct) } };
}

/* ---------- senhas por cargo ----------
   Cada cargo tem uma "porta": um cofre pequeno no servidor, aberto pela senha do cargo, que guarda a chave dos dados.
   A chave dos dados é aleatória (não sai de nenhuma senha). As chaves das portas ficam num registro cifrado
   com a senha de administrador, para que só ele consiga regravar as portas quando a chave dos dados muda.
   Trocar a senha de um cargo troca também a chave dos dados: quem tinha a senha antiga perde o acesso,
   e os outros cargos seguem pela própria porta sem perceber. */
let PK = null; // { k: CryptoKey, salt } — abre o registro das portas, só no aparelho do administrador
const portasRec = () => S.sis.find(x => x.id === 'portas');
const portasInfo = () => (portasRec() || {}).info || {};
const portasAtivas = () => !!(portasRec() || {}).ativo;
const chaves = c => ({ id: c.id, tok: c.tok, k: c.k });
async function credsNovas() {
  const bits = crypto.getRandomValues(new Uint8Array(64)), aux = bits.slice(32);
  return { id: (await hexDe(aux, 'id')).slice(0, 32), tok: await hexDe(aux, 'tok'), k: b64(bits.slice(0, 32)) };
}
async function abrirPortas(senhaAdm) {
  const adm = S.sis.find(x => x.id === 'adm'); if (!adm) throw new Error('sem adm');
  await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(adm.priv.iv) }, await aesDeSenha(senhaAdm, adm.priv.salt), unb64(adm.priv.ct));
  const r = portasRec(), salt = r && r.salt ? r.salt : b64(crypto.getRandomValues(new Uint8Array(16)));
  const k = await aesDeSenha(senhaAdm, salt);
  if (r && r.ct) await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(r.iv) }, k, unb64(r.ct));
  PK = { k, salt };
  try { await idb('readwrite', st => st.put(PK, 'pk')); } catch (e) {}
}
async function lerPortas() {
  const r = portasRec();
  if (!PK || (r && r.salt && PK.salt !== r.salt)) { PK = null; throw new Error('pk'); }
  if (!r || !r.ct) return {};
  try { return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(r.iv) }, PK.k, unb64(r.ct)))); }
  catch (e) { PK = null; throw new Error('pk'); }
}
function gravarPortasCom(mapa, k, salt, extra = {}) {
  return (async () => {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, enc.encode(JSON.stringify(mapa))));
    const ant = portasRec() || {};
    const info = Object.fromEntries(Object.entries(mapa).map(([c, p]) => [c, p.em]));
    S.sis = S.sis.filter(x => x.id !== 'portas');
    S.sis.push({ id: 'portas', salt, iv: b64(iv), ct: b64(ct), info, ...(ant.ativo ? { ativo: true } : {}), ...extra });
  })();
}
const gravarPortas = (mapa, extra) => gravarPortasCom(mapa, PK.k, PK.salt, extra);
/* grava um cofre pequeno (porta ou aviso de "migrado"), pegando a versão atual antes */
async function gravarCofre(cred, obj) {
  for (let t = 0; t < 4; t++) {
    const g = await api('GET', null, cred);
    if (g.status !== 200 && g.status !== 404) throw new Error('O servidor não respondeu.');
    const r = await api('PUT', { baseVer: g.status === 200 ? g.j.ver : 0, blob: await cifrar(obj, cred) }, cred);
    if (r.status === 200) return r.j.ver;
  }
  throw new Error('Não consegui gravar no servidor.');
}
async function senhaLivre(nova, mapa, cid) {
  if (SY && nova.id === SY.id) throw new Error('Essa senha já está em uso. Escolha outra.');
  for (const [c, p] of Object.entries(mapa)) if (p.id === nova.id) throw new Error(c === cid ? 'A senha nova é igual à atual.' : 'Essa senha já é de outro cargo. Escolha outra.');
  const g = await api('GET', null, nova);
  if (g.status === 200) {
    // porta deste mesmo cargo que ficou pela metade numa tentativa anterior: pode reaproveitar
    let x = null; try { x = await decifrar(g.j.blob, nova); } catch (e) {}
    if (x && x.porta && !x.migrado && x.cargo === cid && !mapa[cid]) return;
    throw new Error('Essa senha já foi usada. Escolha outra.');
  }
  if (g.status !== 404) throw new Error('O servidor não respondeu.');
}
/* nova chave dos dados: regrava tudo, aponta as portas para ela e desativa a chave antiga */
async function rotacionar(mapa, revogar = [], txt) {
  await sincronizar();
  if (!SY) throw new Error('Sem conexão.');
  const novo = await credsNovas();
  if (txt) reg(txt);
  await gravarPortas(mapa, { ativo: true }); carimbar(); persistir();
  const p = await api('PUT', { baseVer: 0, blob: await cifrar(dadosSync(S), novo) }, novo);
  if (p.status !== 200) throw new Error('Não consegui gravar os dados com a chave nova.');
  for (const [cid, pc] of Object.entries(mapa)) await gravarCofre(pc, { porta: 1, cargo: cid, sy: chaves(novo) });
  for (const pc of revogar) await gravarCofre(pc, { porta: 1, migrado: nowStr() }).catch(() => {});
  const antigo = SY;
  await gravarCofre(antigo, { migrado: nowStr() }).catch(() => {});
  try { await api('PUT', { items: [] }, antigo, 'a'); } catch (e) {}
  const meu = (eu() || {}).cargo, minha = mapa[meu];
  SY = { ...novo, ver: p.j.ver, ult: nowStr(), ...(minha ? { porta: chaves(minha), cargo: meu, pchk: Date.now() } : {}) }; saveSync();
  localStorage.removeItem(KEY_FILA);
  await enviarFila(true).catch(() => {});
}
async function definirSenhaCargo(cid, senha) {
  await sincronizar();
  if (!SY) throw new Error('Sem conexão.');
  const mapa = await lerPortas(), nova = await derivar(senha);
  await senhaLivre(nova, mapa, cid);
  const antiga = mapa[cid], nome = (cargo(cid) || {}).nome || 'cargo';
  mapa[cid] = { ...chaves(nova), em: nowStr() };
  if (portasAtivas() && antiga) return rotacionar(mapa, [antiga], `trocou a senha do cargo ${nome}`);
  await gravarCofre(nova, { porta: 1, cargo: cid, sy: chaves(SY) });
  if (antiga) await gravarCofre(antiga, { porta: 1, migrado: nowStr() }).catch(() => {});
  await gravarPortas(mapa);
  if (SY.porta && SY.cargo === cid) { SY.porta = chaves(nova); saveSync(); }
  reg(`${antiga ? 'trocou' : 'definiu'} a senha do cargo ${nome}`);
  save(); await sincronizar();
}
const faltamSenha = () => cargos().filter(c => !portasInfo()[c.id] && ativos().some(u => u.cargo === c.id));
async function ativarSenhas() {
  const mapa = await lerPortas();
  if (faltamSenha().length) throw new Error('Defina a senha de todos os cargos com pessoas antes.');
  await rotacionar(mapa, [], 'ativou as senhas por cargo');
}
async function apagarPortaCargo(cid) {
  if (!portasInfo()[cid]) return;
  const mapa = await lerPortas(), p = mapa[cid];
  if (p) await gravarCofre(p, { porta: 1, migrado: nowStr() }).catch(() => {});
  delete mapa[cid]; await gravarPortas(mapa); save();
}
/* confere a porta deste aparelho: senha do cargo trocada, cargo mudado ou chave dos dados nova */
async function checarPorta(forcar) {
  if (!SY || !SY.porta) return true;
  if (!forcar && Date.now() - (SY.pchk || 0) < 5 * 60e3) return true;
  let g; try { g = await api('GET', null, SY.porta); } catch (e) { return true; }
  if (g.status !== 200 && g.status !== 404) return true;
  let p = null; if (g.status === 200) { try { p = await decifrar(g.j.blob, SY.porta); } catch (e) {} }
  if (!p || !p.porta || p.migrado || p.cargo !== SY.cargo) { senhaTrocada('cargo'); return false; }
  SY.pchk = Date.now();
  if (p.sy.id !== SY.id) Object.assign(SY, chaves(p.sy), { ver: 0 });
  saveSync(); return true;
}

/* =========================================================
   SINCRONIZAÇÃO
   ========================================================= */
let SY = null;
try { SY = JSON.parse(localStorage.getItem(KEY_SYNC)); } catch (e) { SY = null; }
const saveSync = () => { try { SY ? localStorage.setItem(KEY_SYNC, JSON.stringify(SY)) : localStorage.removeItem(KEY_SYNC); } catch (e) {} };
const dadosSync = st => { const { ultimoBackup, ...r } = st; return r; };
function canon(st) {
  const d = dadosSync(st), o = {};
  for (const k of Object.keys(d).sort()) {
    const v = d[k];
    if (Array.isArray(v)) o[k] = [...v].sort((a, b) => String(a.id).localeCompare(String(b.id))).map(x => JSON.stringify(x));
    else if (k === 'del') o[k] = Object.keys(v).sort().map(x => x + '=' + v[x]);
    else o[k] = JSON.stringify(v);
  }
  return JSON.stringify(o);
}
function mesclar(loc, rem) {
  const del = { ...(rem.del || {}) };
  for (const [k, t] of Object.entries(loc.del || {})) del[k] = Math.max(del[k] || 0, t);
  const escolhe = (c, a, b) => !a ? b : !b ? a : COLS_CAMPO.has(c) ? mesclarReg(a, b) : ((b.u || 0) > (a.u || 0) ? b : a);
  const junta2 = (pre, A, B) => {
    const m = new Map(), c = pre.slice(0, -1);
    for (const x of A || []) m.set(x.id, x);
    for (const x of B || []) m.set(x.id, escolhe(c, m.get(x.id), x));
    return [...m.values()].filter(x => !(del[pre + x.id] !== undefined && del[pre + x.id] >= (x.u || 0)));
  };
  const out = { ...loc };
  for (const c of COLS) out[c] = junta2(c + ':', loc[c], rem[c]);
  out.del = del;
  return out;
}
async function api(method, body, sy = SY, rota = 'v') {
  const r = await fetch(`${SYNC_URL}/${rota}/${sy.id}`, { method, cache: 'no-store',
    headers: { Authorization: 'Bearer ' + sy.tok, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  let j = {}; try { j = await r.json(); } catch (e) {}
  return { status: r.status, j };
}
let syncando = false, syncDeNovo = false, syncTimer = null;
function agendarSync(ms = 2000) { if (!SY) return; clearTimeout(syncTimer); syncTimer = setTimeout(() => sincronizar(), ms); }
async function sincronizar(manual) {
  if (!SY) return;
  if (syncando) { syncDeNovo = true; return; }
  syncando = true; clearTimeout(syncTimer); desenharSync('…');
  let mudouAqui = false, ok = false;
  const n0 = SAVES;
  try {
    if (!(await checarPorta())) return;
    for (let t = 0; t < 5; t++) {
      const g = await api('GET');
      let base = 0, remoto = null;
      if (g.status === 200) { base = g.j.ver; remoto = await decifrar(g.j.blob); }
      else if (g.status !== 404) throw new Error('GET ' + g.status);
      if (remoto && remoto.migrado) {
        const antes = SY.id;
        if (SY.porta && !(await checarPorta(true))) return;
        if (SY.id !== antes) continue;
        senhaTrocada(); return;
      }
      if (remoto) {
        const antes = canon(S), m = mesclar(S, remoto);
        m.ultimoBackup = S.ultimoBackup;
        S = m; normalizar(); await validarDir();
        if (canon(S) !== antes) { mudouAqui = true; persistir(); tirarFoto(); }
        if (canon(S) === canon(remoto)) { SY.ver = base; ok = true; break; }
      }
      const p = await api('PUT', { baseVer: base, blob: await cifrar(dadosSync(S)) });
      if (p.status === 200) { SY.ver = p.j.ver; ok = true; break; }
      if (p.status !== 409) throw new Error('PUT ' + p.status);
    }
    if (!ok) throw new Error('conflito');
    if (SAVES === n0) SY.pend = false;
    SY.ult = nowStr(); SY.erro = null;
    agendarFila(1500);
    if (manual) toast('Sincronizado');
  } catch (e) {
    SY && (SY.erro = navigator.onLine === false ? 'Sem internet' : 'Sem conexão');
    if (manual) toast('Não consegui sincronizar agora');
  } finally {
    syncando = false; saveSync(); desenharSync();
    if (mudouAqui && !$('.sheet.show')) renderSuave();
    if (syncDeNovo) { syncDeNovo = false; agendarSync(400); }
  }
}
function desenharSync(estado) {
  const b = $('#syncBox'); if (!b || !SY) return;
  const cl = estado === '…' ? 'am' : SY.erro ? 'bad' : '';
  const txt = estado === '…' ? 'Sincronizando' : SY.erro ? (SY.pend ? `${SY.erro} · alterações não enviadas` : SY.erro) : SY.ult ? 'Sincronizado' : 'Aguardando';
  b.innerHTML = `<i class="dot ${cl}"></i><span>${txt}</span>`;
  b.title = (SY.pend && SY.erro ? 'Há alterações feitas neste aparelho que ainda não foram para a nuvem. Elas vão quando a conexão voltar. ' : '') + (SY.ult ? `Última sincronização: ${dmh(SY.ult)}` : '');
}
/* guarda as alterações ainda não enviadas, para não perder trabalho quando a senha da equipe muda */
const KEY_PEND = 'nds2.pendente';
function guardarPendente() { try { if (SY && SY.pend) localStorage.setItem(KEY_PEND, JSON.stringify(S)); } catch (e) {} }
function lerPendente() { try { return JSON.parse(localStorage.getItem(KEY_PEND)); } catch (e) { return null; } }
const pubAdm = st => ((st && st.sis || []).find(x => x.id === 'adm') || {}).pub;
function senhaTrocada(motivo) {
  guardarPendente();
  const guardou = !!lerPendente(), login = (eu() || {}).login || '';
  sairLocal();
  AUTH = { tela: 'login', login, msg: (motivo === 'cargo' ? 'A senha do seu cargo mudou. Entre com a senha nova.' : 'A senha de acesso mudou. Entre com a senha do seu cargo.') + (guardou ? ' O que você fez neste aparelho e ainda não tinha sido enviado foi guardado e entra quando você entrar.' : '') };
  render();
}

/* =========================================================
   ENTRAR, CONFIGURAR E SAIR
   ========================================================= */
let AUTH = { tela: 'login' };
async function entrar(login, senha) {
  login = login.trim();
  if (!login || !senha) throw new Error('Preencha usuário e senha.');
  const cand = await derivar(senha);
  let g;
  try { g = await api('GET', null, cand); } catch (e) { throw new Error('Sem conexão. O primeiro acesso em cada aparelho precisa de internet.'); }
  if (g.status === 429) throw new Error('Muitas tentativas erradas a partir desta rede. Aguarde 15 minutos e tente de novo.');
  if (g.status === 404) throw new Error('Usuário ou senha incorretos.');
  if (g.status !== 200) throw new Error('O servidor não respondeu. Tente de novo.');
  let remoto = await decifrar(g.j.blob, cand), mestre = cand, ver = g.j.ver, porta = null, cargoP = null;
  if (remoto.porta) {
    if (remoto.migrado) throw new Error('Essa senha não vale mais. Peça a senha nova ao administrador.');
    porta = chaves(cand); cargoP = remoto.cargo; mestre = remoto.sy;
    try { g = await api('GET', null, mestre); } catch (e) { throw new Error('Sem conexão. O primeiro acesso em cada aparelho precisa de internet.'); }
    if (g.status !== 200) throw new Error('O servidor não respondeu. Tente de novo.');
    remoto = await decifrar(g.j.blob, mestre); ver = g.j.ver;
    if (remoto.migrado) throw new Error('O administrador está atualizando as senhas. Tente de novo em instantes.');
  } else if (remoto.migrado) throw new Error('Essa senha não vale mais. Entre com a senha do seu cargo.');
  const mesmo = SY && SY.id === mestre.id;
  S = mesmo ? mesclar(S, remoto) : remoto; normalizar();
  await validarDir();
  const u = usuarioLogin(login);
  if (!u) { if (!mesmo) S = vazio(); normalizar(); throw new Error('Usuário ou senha incorretos.'); }
  if (u.removido) { if (!mesmo) S = vazio(); normalizar(); throw new Error('Seu acesso foi removido. Fale com o administrador.'); }
  if (porta && u.cargo !== cargoP) { if (!mesmo) S = vazio(); normalizar(); throw new Error('Usuário ou senha incorretos.'); }
  SY = { ...chaves(mestre), ver, ...(porta ? { porta, cargo: cargoP, pchk: Date.now() } : {}) }; saveSync();
  EU = { uid: u.id }; saveEu();
  // alterações que ficaram guardadas quando a senha da equipe mudou: entram agora
  const pend = lerPendente(), usouPend = !!(pend && pubAdm(pend) && pubAdm(pend) === pubAdm(S));
  if (usouPend) { SNAP = new Map(); S = mesclar(S, pend); normalizar(); await validarDir(); }
  tirarFoto();
  if (!u.aprovado && !pedido(u.id)) S.pedidos.push({ id: u.id, em: nowStr(), aparelho: nomeAparelho() });
  localStorage.removeItem(KEY_DEV);
  marcarAcesso(true); regAcesso(`entrou no app (${nomeAparelho()})`);
  save(); if (usouPend) SY.pend = true; await sincronizar();
  if (usouPend && !SY.pend) localStorage.removeItem(KEY_PEND);
  if (u.admin) await recuperarAdm();
  agendarChat(800);
}
async function configurar({ nome, login, senha, senhaAdm }) {
  const cand = await derivar(senha);
  let g;
  try { g = await api('GET', null, cand); } catch (e) { throw new Error('Sem conexão com o servidor.'); }
  if (g.status === 200) throw new Error('Já existe uma equipe com essa senha. Use a tela de entrar.');
  if (g.status !== 404) throw new Error('O servidor não respondeu. Tente de novo.');
  S = vazio(); normalizar(); SNAP = new Map();
  const adm = await novaChaveAdm(senhaAdm);
  localStorage.setItem(KEY_PIN, adm.pub);
  S.sis.push(adm);
  const id = uid();
  await assinarDir({ users: [{ id, nome, login, cargo: 'adm', admin: true, aprovado: true, criado: nowStr() }],
    cargos: [{ id: 'adm', nome: 'Administrador', avisos: todosAvisos(true) }] });
  await lembrarAdm();
  SY = { ...cand, ver: 0 }; saveSync();
  EU = { uid: id }; saveEu();
  reg('Configurou o app');
  marcarAcesso(true); save(); await sincronizar();
}
const KEY_DEV = 'nds2.aparelho';
function meuAparelho() { let d = localStorage.getItem(KEY_DEV); if (!d) { d = uid() + uid(); localStorage.setItem(KEY_DEV, d); } return d; }
function regAcesso(txt) { if (EU) S.log.push({ id: uid(), em: nowStr(), por: EU.uid, txt, ac: 1 }); }
function marcarAparelho() {
  if (!EU) return false;
  const id = meuAparelho(), agora = nowStr(); let a = S.aparelhos.find(x => x.id === id);
  if (a && a.em && a.em.slice(0, 13) === agora.slice(0, 13) && a.uid === EU.uid) return false;
  if (!a) { a = { id, uid: EU.uid, nome: nomeAparelho(), desde: agora }; S.aparelhos.push(a); }
  a.uid = EU.uid; a.em = agora; return true;
}
const aparelhoFora = () => { const a = EU && S.aparelhos.find(x => x.id === localStorage.getItem(KEY_DEV)); return !!(a && a.fora); };
function marcarAcesso(forcar) {
  if (!EU) return;
  if (marcarAparelho()) forcar = true;
  const a = acesso(EU.uid), agora = nowStr();
  if (!forcar && a && a.em.slice(0, 13) === agora.slice(0, 13)) return false;
  if (a) a.em = agora; else S.acessos.push({ id: EU.uid, em: agora });
  return true;
}
function sairLocal() {
  const meu = localStorage.getItem(MEU_EP);
  if (meu && S && S.subs.some(x => x.ep === meu)) { S.subs = S.subs.filter(x => x.ep !== meu); }
  SY = null; EU = null; ADMK = null; saveSync(); saveEu();
  localStorage.removeItem(KEY); localStorage.removeItem(KEY_FILA); localStorage.removeItem(MEU_EP); localStorage.removeItem(KEY_DEV);
  esquecerAdm(); S = vazio(); normalizar(); tirarFoto();
  try { localStorage.removeItem('nds2.chatLido'); } catch (e) {}
  if (typeof CH !== 'undefined') { LIDO = {}; CH.resumo = null; CH.rver = -1; CH.msgs.clear(); CH.vistos = {}; CH.desde = {}; CH.aberto = null; CH.pend = []; CH.credC.clear(); }
}
async function sair() {
  const meu = localStorage.getItem(MEU_EP);
  if (meu && S.subs.some(x => x.ep === meu)) { S.subs = S.subs.filter(x => x.ep !== meu); save(); try { await sincronizar(); await enviarFila(true); } catch (e) {} }
  sairLocal(); AUTH = { tela: 'login' }; closeSheet(); render();
}
const nomeAparelho = () => /iPhone/.test(navigator.userAgent) ? 'iPhone' : /iPad/.test(navigator.userAgent) ? 'iPad' : /Android/.test(navigator.userAgent) ? 'Android' : /Mac/.test(navigator.userAgent) ? 'Mac' : 'Computador';

/* ---------- trocar a senha da equipe (só o administrador) ---------- */
async function trocarSenha(nova) {
  await sincronizar();
  const novo = await derivar(nova);
  if (novo.id === SY.id) throw new Error('A senha nova é igual à atual.');
  const g = await api('GET', null, novo);
  if (g.status === 200) throw new Error('Essa senha já está em uso. Escolha outra.');
  if (g.status !== 404) throw new Error('O servidor não respondeu.');
  reg('Trocou a senha da equipe'); carimbar(); persistir();
  const mapa = await lerPortas();
  const p = await api('PUT', { baseVer: 0, blob: await cifrar(dadosSync(S), novo) }, novo);
  if (p.status !== 200) throw new Error('Não consegui gravar com a senha nova.');
  for (const [cid, pc] of Object.entries(mapa)) await gravarCofre(pc, { porta: 1, cargo: cid, sy: chaves(novo) });
  // apaga os dados do cofre antigo e deixa só o aviso de que a senha mudou
  const antigo = SY;
  for (let t = 0; t < 4; t++) {
    const ga = await api('GET', null, antigo);
    const r = await api('PUT', { baseVer: ga.status === 200 ? ga.j.ver : 0, blob: await cifrar({ migrado: nowStr() }, antigo) }, antigo);
    if (r.status === 200) break;
  }
  try { await api('PUT', { items: [] }, antigo, 'a'); } catch (e) {}
  SY = { ...novo, ver: p.j.ver, ult: nowStr() }; saveSync();
  localStorage.removeItem(KEY_FILA);
  await enviarFila(true).catch(() => {});
}

/* ---------- trazer os dados da v1 ---------- */
async function lerV1(senha) {
  const v1 = await derivar(senha, SALT_V1);
  const g = await api('GET', null, v1);
  if (g.status === 404) throw new Error('Não encontrei dados da v1 com essa senha.');
  if (g.status !== 200) throw new Error('O servidor não respondeu.');
  return decifrar(g.j.blob, v1);
}
/* Traz dados de um backup (ou da v1). O backup da v2 também traz o histórico da Status, os PDFs anexados e o registro de atividade. */
function importarDados(d, substituir) {
  const resp = (usuarios().find(u => u.admin) || {}).id;
  const limpa = arr => (arr || []).filter(x => x && x.id != null).map(x => { const { u, uf, u0, ...r } = x; return r; });
  const obras = limpa(d.obras), nds = limpa(d.nds).map(n => ({ resp, ...n })), recs = limpa(d.recs);
  const grade = limpa(d.grade), anexos = limpa(d.anexos), log = limpa(d.log);
  const cols = { obras, nds, recs, ...(Array.isArray(d.grade) ? { grade } : {}), ...(Array.isArray(d.anexos) ? { anexos } : {}), ...(Array.isArray(d.chats) ? { chats: limpa(d.chats) } : {}), ...(Array.isArray(d.lixeira) ? { lixeira: limpa(d.lixeira) } : {}) };
  if (d.chatMsgs && typeof d.chatMsgs === 'object') restaurarChat(d.chatMsgs).then(n => n && toast(`Chat: ${plural(n, 'mensagem restaurada', 'mensagens restauradas')}`)).catch(() => toast('Não consegui restaurar as mensagens do chat'));
  const add = (col, arr) => { for (const x of arr) if (!S[col].some(y => y.id === x.id)) S[col].push(x); };
  if (substituir) { for (const c in cols) S[c] = cols[c]; if (d.etapas && d.etapas.length) S.etapas = limpa(d.etapas); }
  else for (const c in cols) add(c, cols[c]);
  add('log', log);
  const c1 = (d.prefs || []).find(p => p.id === 'cfg');
  if (c1) { const c = cfgRef(); for (const k of ['prazoDia', 'avisoDias', 'respDias', 'docDias', 'recDias', 'diarioHora', 'semDia', 'semHora', 'alertaHora', 'carnaval', 'extras']) if (c1[k] !== undefined) c[k] = structuredClone(c1[k]); }
  normalizar();
  reg(`Importou dados (${plural(obras.length, 'obra')}, ${plural(nds.length, 'ND')}, ${plural(grade.length, 'mês do histórico', 'meses do histórico')}, ${plural(anexos.length, 'PDF')})`);
  save();
  return { obras: obras.length, nds: nds.length, recs: recs.length, grade: grade.length, anexos: anexos.length };
}

/* =========================================================
   TELAS
   ========================================================= */
const ui = { tab: 'painel', view: null, comp: null, filtro: 'todas', ndTab: 'check', ndsF: 'abertas', ndsObra: '', recF: 'abertas', admTab: 'usuarios', verFeitas: false, verFer: false, indPer: 6, bq: '' };
const NAV = [
  ['painel', 'Painel', 'home'], ['status', 'Status', 'grid'], ['nds', 'NDs emitidas', 'doc'], ['recebidas', 'NDs recebidas', 'in'], ['obras', 'Obras', 'build'],
  ['tarefas', 'Tarefas', 'check'], ['ind', 'Indicadores', 'chart'],
];
const logado = () => !!(SY && EU);

function render() {
  if (!logado()) return renderAuth();
  const u = eu();
  if (!u) { if (!usuarios().length) { AUTH = { tela: 'carregando', txt: 'Carregando dados…', sair: true }; return renderAuth(); } sairLocal(); AUTH = { tela: 'login', msg: 'Seu usuário não existe mais. Fale com o administrador.' }; return renderAuth(); }
  if (u.removido) { sairLocal(); AUTH = { tela: 'login', msg: 'Seu acesso foi removido pelo administrador.' }; return renderAuth(); }
  if (SY.cargo && u.cargo !== SY.cargo) return senhaTrocada('cargo');
  if (aparelhoFora()) { sairLocal(); AUTH = { tela: 'login', msg: 'Este aparelho foi desconectado pelo administrador.' }; return renderAuth(); }
  if (!u.aprovado) return renderEspera(u);
  $('#auth').hidden = true; $('#app').hidden = false;
  ui.comp ||= compPadrao();
  desenharNav();
  let html, crumb;
  if (ui.view && !pode({ nd: 'nds', obra: 'obras', busca: 'busca' }[ui.view.t])) ui.view = null;
  if (NAV.some(x => x[0] === ui.tab) && !pode(ui.tab)) ui.tab = abasVisiveis()[0] || 'ajustes';
  const v = ui.view;
  if (v && v.t === 'nd' && nd(v.id)) { const n = nd(v.id); html = vND(n); crumb = `<button data-act="tab" data-id="nds">NDs emitidas</button> / <b>${esc(ndTitulo(n))}</b>`; }
  else if (v && v.t === 'obra' && obra(v.id)) { const o = obra(v.id); html = vObra(o); crumb = `<button data-act="tab" data-id="obras">Obras</button> / <b>${esc(obraNome(o))}</b>`; }
  else if (v && v.t === 'busca') { html = vBusca(); crumb = '<b>Buscar</b>'; }
  else {
    ui.view = null;
    if (ui.tab === 'usuarios' && !souAdm()) ui.tab = 'painel';
    html = ({ painel: vPainel, status: vStatus, nds: vNDs, recebidas: vRecebidas, obras: vObras, tarefas: vTarefas, ind: vIndicadores, usuarios: vUsuarios, ajustes: vAjustes, chat: vChat })[ui.tab]();
    crumb = `<b>${({ usuarios: 'Usuários e cargos', ajustes: 'Ajustes', chat: 'Chat' })[ui.tab] || NAV.find(x => x[0] === ui.tab)[1]}</b>`;
  }
  const cb = $('#chatMsgs'), cpos = cb ? { top: cb.scrollTop, fim: cb.scrollHeight - cb.scrollTop - cb.clientHeight < 60 } : null;
  $('#crumb').innerHTML = crumb;
  $('#view').innerHTML = `<div class="page ${ui.tab === 'chat' && !ui.view ? 'pchat' : ''}">${html}</div>`;
  document.body.classList.toggle('em-chat', ui.tab === 'chat' && !ui.view && !!CH.aberto);
  { const nb = $('#chatMsgs'); if (nb) nb.scrollTop = !cpos || cpos.fim ? nb.scrollHeight : cpos.top; const t = $('#chatTxt'); if (t) ajustarTxt(t); }
  desenharSync();
}
/* redesenha depois de uma sincronização sem apagar o que a pessoa está digitando */
function renderSuave() {
  const ae = document.activeElement, guard = [];
  for (const e of document.querySelectorAll('#view input, #view textarea')) {
    if (!e.id || e.type === 'file') continue;
    const mexeu = e.type === 'checkbox' || e.type === 'radio' ? e.checked !== e.defaultChecked : e.value !== e.defaultValue;
    if (mexeu || e === ae) guard.push({ id: e.id, mexeu, v: e.value, c: e.checked, f: e === ae, s: e.selectionStart, t: e.selectionEnd });
  }
  const y = scrollY;
  render();
  for (const g of guard) {
    const e = document.getElementById(g.id); if (!e) continue;
    if (g.mexeu) {
      if (e.type === 'checkbox' || e.type === 'radio') e.checked = g.c; else e.value = g.v;
      if (e.dataset.tg) { const d = document.getElementById('nData-' + e.dataset.tg); if (d) d.hidden = !e.checked; }
    }
    if (g.f) { e.focus({ preventScroll: true }); try { if (g.s != null) e.setSelectionRange(g.s, g.t); } catch (x) {} }
  }
  if (Math.abs(scrollY - y) > 2) scrollTo(0, y);
}
function desenharNav() {
  const ativo = ui.view && ui.view.t === 'busca' ? '' : ui.view && ui.view.t === 'nd' ? 'nds' : ui.view && ui.view.t === 'obra' ? 'obras' : ui.tab;
  const h = todayStr(), nt = tarefasAbertas().filter(x => x.t.data && x.t.data <= h).length, nr = recsAbertas().length;
  const nAbertas = S.nds.filter(n => !concluida(n)).length, np = souAdm() ? pendentes().length : 0;
  const ct = { nds: nAbertas, recebidas: nr, tarefas: nt };
  const link = (id, nome, ic, extra = '') => `<a data-act="tab" data-id="${id}" class="${ativo === id ? 'on' : ''}">${ico(ic)}${nome}${extra}</a>`;
  document.body.classList.toggle('sem-busca', !pode('busca'));
  $('#nav').innerHTML = NAV.filter(([id]) => pode(id)).map(([id, nome, ic]) => link(id, nome, ic, ct[id] ? `<span class="ct ${id === 'tarefas' ? 'al' : ''}">${ct[id]}</span>` : '')).join('')
    + link('chat', 'Chat', 'chat', nNaoLidas() ? `<span class="ct al">${nNaoLidas()}</span>` : '')
    + `<div class="sec">${souAdm() ? 'Administração' : 'Conta'}</div>`
    + (souAdm() ? link('usuarios', 'Usuários e cargos', 'users', np ? `<span class="ct al">${np}</span>` : '') : '')
    + link('ajustes', 'Ajustes', 'cog');
  const u = eu(), c = cargo(u.cargo);
  $('#meBox').innerHTML = `${avatar(u.id)}<div style="min-width:0;flex:1"><div class="n">${esc(u.nome)}</div><div class="c">${esc(c ? c.nome : '')}</div></div><button class="btn ghost sm" data-act="sair" title="Sair">${ico('out')}</button>`;
  const bnItem = (id, nome, ic, n) => `<a data-act="tab" data-id="${id}" class="${ativo === id ? 'on' : ''}">${ico(ic)}${nome}${n ? `<span class="ct">${n}</span>` : ''}</a>`;
  const base = [['painel', 'Painel', 'home'], ['nds', 'NDs', 'doc'], ['tarefas', 'Tarefas', 'check', nt]].filter(([id]) => pode(id));
  const bnl = [...(base.length ? base : [['status', 'Status', 'grid']].filter(([id]) => pode(id))), ['chat', 'Chat', 'chat', nNaoLidas()]];
  const outros = !bnl.some(x => x[0] === ativo) && ativo;
  $('#bn').innerHTML = bnl.map(([id, nome, ic, n]) => bnItem(id, nome, ic, n)).join('')
    + `<a data-act="maisMenu" class="${outros ? 'on' : ''}">${ico('more')}Mais${np ? `<span class="ct">${np}</span>` : ''}</a>`;
}

/* ---------- entrar ---------- */
function renderAuth() {
  $('#app').hidden = true; const a = $('#auth'); a.hidden = false;
  const t = AUTH.tela, msg = AUTH.msg ? `<div class="${AUTH.ok ? 'lok' : 'lerr'}">${esc(AUTH.msg)}</div>` : '';
  let corpo;
  if (t === 'carregando') corpo = `<div class="lcard" style="text-align:center"><div class="spin"></div><h1>${esc(AUTH.txt || 'Entrando…')}</h1>${AUTH.sair ? `<div class="actions" style="margin-top:16px"><button class="btn" data-act="sair">Sair</button></div>` : ''}</div>`;
  else if (t === 'config') corpo = `<form class="lcard" data-form="config">
      <h1>Configurar o app</h1>${msg}
      <div class="field"><label for="cfNome">Seu nome</label><input id="cfNome" autocomplete="name" placeholder="Lucca"></div>
      <div class="field"><label for="cfLogin">Seu usuário</label><input id="cfLogin" autocapitalize="off" autocomplete="username" placeholder="lucca"></div>
      <div class="field"><label for="cfSenha">Senha da equipe</label><input id="cfSenha" type="password" autocomplete="new-password"></div>
      <div class="field"><label for="cfSenha2">Repita a senha da equipe</label><input id="cfSenha2" type="password" autocomplete="new-password"></div>
      <div class="field"><label for="cfAdm">Senha de administrador</label><input id="cfAdm" type="password" autocomplete="new-password"></div>
      <div class="field"><label for="cfAdm2">Repita a senha de administrador</label><input id="cfAdm2" type="password" autocomplete="new-password"></div>
      <p class="hint" style="margin-top:-6px">Só sua. Protege a lista de usuários e não pode ser recuperada se você esquecer.</p>
      <button class="btn pri lg full" type="submit">Criar e entrar</button>
    </form>
    <p class="lfoot"><button type="button" data-act="authTela" data-id="login">Voltar para entrar</button></p>`;
  else corpo = `<form class="lcard" data-form="login">
      <h1>Notas de Débito</h1>${msg}
      <div class="field"><label for="lgUser">Usuário</label><input id="lgUser" autocapitalize="off" autocomplete="username" value="${esc(AUTH.login || '')}"></div>
      <div class="field"><label for="lgSenha">Senha</label><input id="lgSenha" type="password" autocomplete="current-password"></div>
      <button class="btn pri lg full" type="submit">Entrar</button>
    </form>
    <p class="lfoot"><button type="button" data-act="authTela" data-id="config">Primeira configuração do administrador</button></p>`;
  a.innerHTML = `<div class="auth"><div class="lbox"><img class="logo" src="logo-claro.png" alt="Versátil Engenharia">${corpo}</div></div>`;
  const f = a.querySelector('input'); if (f && innerWidth > 860) setTimeout(() => (a.querySelector('#lgUser')?.value ? a.querySelector('#lgSenha') : f).focus(), 30);
}
function renderEspera(u) {
  if (!pedido(u.id)) { S.pedidos.push({ id: u.id, em: nowStr(), aparelho: nomeAparelho() }); save(); }
  $('#app').hidden = true; const a = $('#auth'); a.hidden = false;
  a.innerHTML = `<div class="auth"><div class="lbox"><img class="logo" src="logo-claro.png" alt="Versátil Engenharia">
    <div class="lcard"><h1>Aguardando aprovação</h1>
    <div class="actions"><button class="btn" data-act="sair">Sair</button><button class="btn pri" data-act="syncAgora">Verificar agora</button></div></div>
    </div></div>`;
}

/* ---------- Painel ---------- */
function vPainel() {
  const comp = ui.comp, obras = obrasOrd();
  const cabec = `<div class="ph"><div><h1>Painel</h1><p>Competência de ${MESES[+comp.slice(5) - 1]} · prazo de envio ${dm(prazoData(comp))}</p></div><div class="sp"></div>
    <div class="acts">${compSel()}<button class="btn pri" data-act="novaND" data-id="|${comp}">${ico('plus')}Nova ND</button></div></div>`;
  if (!obras.length) return cabec + `<div class="card"><div class="empty">Nenhuma obra cadastrada ainda.<br><button class="btn pri" data-act="novaObra">Cadastrar obra</button></div></div>`;
  const lista = obras.map(o => ({ o, n: ndDe(o.id, comp) }));
  const env = lista.filter(x => x.n && foiEnviada(x.n)).length, fim = lista.filter(x => x.n && concluida(x.n)).length;
  const corr = lista.filter(x => x.n && papel(x.n.etapa) === 'correcao');
  const semR = lista.filter(x => x.n && semResposta(x.n));
  const D = prazoData(comp), dif = difUteis(todayStr(), D);
  const prazoV = env === lista.length ? `<div class="v">OK</div><div class="h">Todas enviadas</div>`
    : dif < 0 ? `<div class="v num late">${-dif} <small>${-dif === 1 ? 'dia útil' : 'dias úteis'}</small></div><div class="h late">Venceu ${dm(D)}</div>`
    : `<div class="v num">${dif} <small>${dif === 1 ? 'dia útil' : 'dias úteis'}</small></div><div class="h">${dif === 0 ? 'É hoje' : `${SEMANA[dow(D)]}, ${dmy(D)}`}</div>`;
  const al = alertas(), prox = tarefasAbertas().sort(ordTar).slice(0, 6);
  let filtrada = lista;
  if (ui.filtro === 'pend') filtrada = lista.filter(x => !x.n || !concluida(x.n));
  if (ui.filtro === 'minhas') filtrada = lista.filter(x => x.n && respND(x.n) === EU.uid);
  const ub = ultBackup(), lembrarBackup = souAdm() && (!ub || diasEntre(ub, todayStr()) > 30);
  return cabec + `${ui.backupPerm ? `<div class="note warn" style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:16px"><span style="flex:1">O backup automático precisa da sua permissão para gravar na pasta.</span><button class="btn sm" data-act="backupPermitir">Permitir</button></div>` : ''}${lembrarBackup ? `<div class="note warn" style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:16px"><span style="flex:1">${ub ? `Último backup em ${dmy(ub)}.` : 'Nenhum backup feito ainda.'}</span><button class="btn sm" data-act="exportar">Exportar backup</button></div>` : ''}
  <div class="kpis">
    <div class="kpi"><div class="l">Enviadas à consorciada</div><div class="v num">${env} <small>de ${lista.length}</small></div><div class="bar"><i style="width:${lista.length ? env / lista.length * 100 : 0}%"></i></div></div>
    <div class="kpi"><div class="l">Prazo de envio</div>${prazoV}</div>
    <div class="kpi"><div class="l">Em correção</div><div class="v num">${corr.length}</div><div class="h">${corr.length ? corr.map(x => 'Obra ' + esc(x.o.num)).join(', ') : `${plural(fim, 'concluída')}`}</div></div>
    <div class="kpi"><div class="l">Sem resposta</div><div class="v num ${semR.length ? 'late' : ''}">${semR.length}</div><div class="h">há mais de ${plural(cfg().respDias, 'dia útil', 'dias úteis')}</div></div>
  </div>
  <div class="grid2">
    <div class="card">
      <div class="ch"><h2>Obras</h2><span class="c">${plural(lista.length, 'obra ativa', 'obras ativas')}</span><div class="sp"></div>
        <div class="seg">${[['todas', 'Todas'], ['pend', 'Pendentes'], ['minhas', 'Minhas']].map(([k, t]) => `<button class="${ui.filtro === k ? 'on' : ''}" data-act="filtro" data-id="${k}">${t}</button>`).join('')}</div></div>
      ${filtrada.length ? `<div class="tw"><table>
        <thead><tr><th>Obra</th><th>ND</th><th>Etapa</th><th class="hide-m">Checklist</th><th class="hide-m">Resp.</th></tr></thead>
        <tbody>${filtrada.map(({ o, n }) => linhaObraPainel(o, n, comp)).join('')}</tbody></table></div>` : `<div class="empty">Nada neste filtro.</div>`}
    </div>
    <div class="stack">
      <div class="card"><div class="ch"><h2>Atenção</h2><span class="c">${al.length || ''}</span></div>
        ${al.length ? `<div class="alist">${al.slice(0, 10).map(rowAlerta).join('')}</div>${al.length > 10 ? `<div class="cb muted" style="font-size:12px">e mais ${al.length - 10}…</div>` : ''}` : `<div class="empty">Nenhuma pendência urgente.</div>`}</div>
      <div class="card"><div class="ch"><h2>Próximas tarefas</h2><div class="sp"></div><button class="btn ghost sm" data-act="tab" data-id="tarefas">Ver todas</button></div>
        ${prox.length ? `<div class="tasks">${prox.map(rowTarefa).join('')}</div>` : `<div class="empty">Nenhuma tarefa em aberto.</div>`}</div>
    </div>
  </div>`;
}
const compSel = () => `<div class="comp"><button data-act="compMv" data-id="-1" aria-label="Mês anterior">${ico('left')}</button><b>${mesAno(ui.comp)}</b><button data-act="compMv" data-id="1" aria-label="Próximo mês">${ico('right')}</button></div>`;
function barraCheck(n) {
  const tot = n.itens.length; if (!tot) return `<span class="muted" style="font-size:12px">Sem itens</span>`;
  const c = k => n.itens.filter(i => i.st === k).length, w = k => c(k) / tot * 100 + '%';
  const ok = c('lan') + c('na');
  return `<div class="prog"><div class="t">${['lan', 'na', 'rec', 'sol'].map(k => c(k) ? `<i style="width:${w(k)};background:${ST_COR[k]}"></i>` : '').join('')}</div><small class="num">${ok}/${tot}</small></div>`;
}
/* valor fora do padrão: compara com a média dos últimos 6 meses com valor da mesma obra (NDs do app e histórico da Status) */
function mediaValor(oid, comp) {
  const l = [];
  for (let i = 1; i <= 24 && l.length < 6; i++) {
    const ym = addM(comp, -i), n = ndDe(oid, ym), g = gradeDe(oid, 'v', ym), v = n && n.valor != null ? n.valor : g && g.valor != null ? g.valor : null;
    if (v != null && v > 0) l.push(v);
  }
  return l.length >= 3 ? { media: l.reduce((a, b) => a + b, 0) / l.length, n: l.length } : null;
}
function desvioValor(n) {
  if (!n || n.valor == null) return null;
  const m = mediaValor(n.obra, n.comp); if (!m) return null;
  const pct = Math.round((n.valor - m.media) / m.media * 100);
  return Math.abs(pct) >= 25 ? { pct, ...m } : null;
}
const txtDesvio = d => `${Math.abs(d.pct)}% ${d.pct > 0 ? 'acima' : 'abaixo'} da média`;
function flagsND(n) {
  const f = [], sr = semResposta(n), at = docsAtrasados(n).length, rod = n.rodadas.filter(r => r.res === 'correcao').length;
  const dv = !foiEnviada(n) && desvioValor(n); if (dv) f.push(['', `Valor ${txtDesvio(dv)}`]);
  if (!foiEnviada(n) && difUteis(todayStr(), prazoData(n.comp)) < 0) f.push(['bad', 'Prazo vencido']);
  if (sr) f.push(['bad', `Sem resposta · ${plural(sr, 'dia útil', 'dias úteis')}`]);
  if (papel(n.etapa) === 'correcao' && rod) f.push(['', `${rod}ª rodada`]);
  if (at) f.push(['', plural(at, 'documento atrasado', 'documentos atrasados')]);
  return f.map(([c, t]) => `<div class="flag ${c}">${t}</div>`).join('');
}
function linhaObraPainel(o, n, comp) {
  if (!n) return `<tr><td class="ob"><b>${esc(obraNome(o))}</b><span>${esc(o.consorcio || o.consorciada || '')}</span></td>
    <td class="muted nw">—</td><td colspan="3"><button class="btn sm" data-act="novaND" data-id="${o.id}|${comp}">${ico('plus')}Criar ND ${proxNum(o)}</button></td></tr>`;
  return `<tr class="cl" data-act="abrirND" data-id="${n.id}"><td class="ob"><b>${esc(obraNome(o))}</b><span>${esc(o.consorcio || o.consorciada || '')}</span></td>
    <td class="mono">ND ${esc(n.num)}</td>
    <td>${pillEt(n.etapa)}${flagsND(n)}</td>
    <td class="hide-m">${barraCheck(n)}</td>
    <td class="hide-m">${avatar(respND(n))}</td></tr>`;
}
const rowAlerta = a => `<button class="a" data-act="${a.act}" data-id="${a.id}"><i class="k ${a.sev === 'red' ? 'bad' : a.sev === 'info' ? 'info' : ''}"></i><div style="min-width:0"><b>${esc(a.txt)}</b><span>${esc(a.sub)}</span></div></button>`;
function rowTarefa({ t, n, it }) {
  const h = todayStr(), late = !t.feito && t.data && t.data < h, ctx = n.id + (it ? '_' + it.id : '');
  return `<div class="t"><button class="ck ${t.feito ? 'on' : ''}" data-act="notaFeito" data-id="${ctx}|${t.id}" aria-label="Concluir"></button>
    <div class="tx" data-act="abrirND" data-id="${n.id}"><b class="${t.feito ? 'feito' : ''}">${esc(t.txt)}</b>
    <span>${t.data ? `<span class="${late ? 'late' : ''}">${late ? 'Atrasada · ' : ''}${quando(t.data)}${t.hora ? ' às ' + t.hora : ''}</span> · ` : ''}${esc(ndTitulo(n))}${it ? ' · ' + esc(it.nome) : ''}${t.por ? ' · ' + esc(primeiro(t.por)) : ''}</span></div></div>`;
}

/* ---------- NDs emitidas ---------- */
function vNDs() {
  let l = [...S.nds];
  if (ui.ndsF === 'abertas') l = l.filter(n => !concluida(n));
  if (ui.ndsF === 'concl') l = l.filter(n => concluida(n));
  if (ui.ndsF === 'minhas') l = l.filter(n => respND(n) === EU.uid && !concluida(n));
  if (ui.ndsObra) l = l.filter(n => n.obra === ui.ndsObra);
  l.sort((a, b) => b.comp.localeCompare(a.comp) || String(obra(a.obra)?.num).localeCompare(String(obra(b.obra)?.num), 'pt-BR', { numeric: true }));
  const lim = ui.ndsF === 'todas' || ui.ndsF === 'concl' ? 200 : 500;
  return `<div class="ph"><div><h1>NDs emitidas</h1></div><div class="sp"></div>
    <div class="acts"><button class="btn pri" data-act="novaND" data-id="">${ico('plus')}Nova ND</button></div></div>
  <div class="card">
    <div class="ch"><div class="seg">${[['abertas', 'Em andamento'], ['minhas', 'Minhas'], ['concl', 'Concluídas'], ['todas', 'Todas']].map(([k, t]) => `<button class="${ui.ndsF === k ? 'on' : ''}" data-act="ndsF" data-id="${k}">${t}</button>`).join('')}</div>
      <div class="sp"></div><select data-sel="ndsObra" style="width:auto;height:30px"><option value="">Todas as obras</option>${obrasOrd().map(o => `<option value="${o.id}" ${ui.ndsObra === o.id ? 'selected' : ''}>${esc(obraNome(o))}</option>`).join('')}</select></div>
    ${l.length ? `<div class="tw"><table><thead><tr><th>Obra</th><th>ND</th><th>Competência</th><th>Etapa</th><th class="hide-m">Valor</th><th class="hide-m">Enviada</th><th class="hide-m">Correções</th><th class="hide-m">Checklist</th><th class="hide-m">Resp.</th></tr></thead>
    <tbody>${l.slice(0, lim).map(n => { const o = obra(n.obra), env = dataEnvio(n), corr = n.rodadas.filter(r => r.res === 'correcao').length;
      return `<tr class="cl" data-act="abrirND" data-id="${n.id}"><td class="ob"><b>${esc(obraNome(o))}</b><span>${esc(o ? o.consorcio || o.consorciada || '' : '')}</span></td><td class="mono">ND ${esc(n.num)}</td><td class="nw">${mesCurto(n.comp)}</td>
      <td>${pillEt(n.etapa)}${n.paga ? ' <span class="pill stp paga"><i></i>Paga</span>' : ''}${flagsND(n)}</td><td class="hide-m num nw">${n.valor != null ? brl(n.valor) : '—'}</td><td class="hide-m nw muted">${env ? dm(env) : '—'}</td><td class="hide-m num">${corr || '—'}</td><td class="hide-m">${barraCheck(n)}</td><td class="hide-m">${avatar(respND(n))}</td></tr>`; }).join('')}</tbody></table></div>`
      : `<div class="empty">Nenhuma ND neste filtro.</div>`}
  </div>`;
}

/* ---------- ND ---------- */
function proximas(n) {
  const ord = etapas(), i = etIdx(n.etapa), p = papel(n.etapa), b = [];
  const corrE = ord.find(e => e.papel === 'correcao'), respE = ord.find(e => e.papel === 'resposta');
  const depois = ord.slice(i + 1).find(e => e.papel !== 'correcao');
  if (p === 'resposta') {
    if (corrE) b.push({ id: corrE.id, nome: 'Pediram correção', cls: '' });
    const ok = ord.slice(Math.max(i, ord.indexOf(corrE)) + 1).find(e => e.papel !== 'correcao' && e.papel !== 'resposta');
    if (ok) b.push({ id: ok.id, nome: `Aprovada → ${ok.nome}`, cls: 'pri' });
  } else if (p === 'correcao') {
    if (respE) b.push({ id: respE.id, nome: `Reenviar → ${respE.nome}`, cls: 'pri' });
  } else if (depois) b.push({ id: depois.id, nome: `Avançar → ${depois.nome}`, cls: 'pri' });
  return b;
}
function vND(n) {
  const o = obra(n.obra) || {}, ord = etapas(), iA = etIdx(n.etapa);
  const ultDe = eid => [...n.hist].reverse().find(h => h.etapa === eid);
  const passos = ord.map((e, i) => {
    const h = ultDe(e.id), cls = e.id === n.etapa ? 'cur' : (i < iA ? 'done' : '');
    const extra = e.id === n.etapa && e.papel === 'correcao' ? ` · ${n.rodadas.filter(r => r.res === 'correcao').length}ª rodada` : '';
    return `<button class="st ${cls}" data-act="irEtapa" data-id="${n.id}|${e.id}" title="Mover para esta etapa">${esc(e.nome)}<small>${h && i <= iA ? dm(h.em) + extra : '&nbsp;'}</small></button>`;
  }).join('');
  const prox = proximas(n), tot = n.itens.length, ok = n.itens.filter(i => i.st === 'lan' || i.st === 'na').length;
  const D = prazoData(n.comp), sr = semResposta(n), env = foiEnviada(n), dif = difUteis(todayStr(), D);
  const nNotas = n.notas.length, t = ui.ndTab;
  const situacao = env ? `Enviada à consorciada ${dm(dataEnvio(n) || '')}` : `<span class="${dif < 0 ? 'late' : ''}">Prazo de envio ${dm(D)}${dif < 0 ? `, vencido há ${nUteis(-dif)}` : dif <= 7 ? `, faltam ${nUteis(dif)}` : ''}</span>`;
  let corpo;
  if (t === 'envios') corpo = `<div class="card"><div class="ch"><h2>Envios à consorciada</h2><span class="c">${plural(n.rodadas.length, 'rodada')}</span></div>
      ${n.rodadas.length ? n.rodadas.map((r, i) => rowRodada(n, r, i)).join('') : `<div class="empty">Nenhum envio.</div>`}</div>`;
  else if (t === 'notas') corpo = `<div class="card"><div class="ch"><h2>Anotações</h2><span class="c">${nNotas || ''}</span></div>${boxNota(n.id)}${listaNotas(n.notas, n.id) || ''}</div>`;
  else if (t === 'hist') corpo = `<div class="card"><div class="ch"><h2>Histórico de etapas</h2></div>
      ${n.hist.length ? `<div class="tw"><table><tbody>${[...n.hist].reverse().map(h => `<tr class="cl" data-act="editHist" data-id="${n.id}|${h.id}"><td class="nw num muted">${dmh(h.em)}</td><td>${esc(etNome(h.etapa))}${h.obs ? `<div class="muted" style="font-size:12px">${esc(h.obs)}</div>` : ''}</td><td class="nw muted hide-m" style="text-align:right">${h.por ? esc(primeiro(h.por)) : ''}</td></tr>`).join('')}</tbody></table></div>` : `<div class="empty">Sem registros.</div>`}</div>`;
  else corpo = `<div class="card"><div class="ch"><h2>Checklist</h2><span class="c">${tot ? `${ok} de ${tot} concluídos` : ''}</span><div class="sp"></div><button class="btn sm" data-act="addItem" data-id="${n.id}">${ico('plus')}Item</button></div>
      ${tot ? `<div class="tw"><table><thead><tr><th>Item</th><th>Status</th><th class="hide-m">Atualizado</th><th class="hide-m">Observação</th></tr></thead><tbody>${n.itens.map(it => rowItem(n, it)).join('')}</tbody></table></div>`
        : `<div class="empty">Nenhum item.</div>`}</div>`;
  const logND = S.log.filter(x => x.ref === n.id).sort((a, b) => b.em.localeCompare(a.em)).slice(0, 30);
  return `<button class="back" data-act="voltar">${ico('left')}Voltar</button>
  <div class="ph"><div><h1>${esc(ndTitulo(n))}</h1><p>${esc(o.consorcio || o.consorciada || '')}${o.consorcio || o.consorciada ? ' · ' : ''}competência ${nomeMes(n.comp)} · ${situacao}${sr ? ` · <span class="late">sem resposta há ${plural(sr, 'dia útil', 'dias úteis')}</span>` : ''}</p></div><div class="sp"></div>
    <div class="acts">${chatAtivo() ? `<button class="btn" data-act="ndNoChat" data-id="${n.id}">${ico('chat')}Chat</button>` : ''}<button class="btn" data-act="editND" data-id="${n.id}">Editar</button>${prox.map(b => `<button class="btn ${b.cls}" data-act="irEtapa" data-id="${n.id}|${b.id}">${esc(b.nome)}</button>`).join('')}</div></div>
  <div class="steps">${passos}</div>
  <div class="tabs">${[['check', 'Checklist', tot ? `${ok}/${tot}` : ''], ['envios', 'Envios e correções', n.rodadas.length || ''], ['notas', 'Anotações', nNotas || ''], ['hist', 'Histórico', '']].map(([k, nome, c]) => `<button class="${t === k ? 'on' : ''}" data-act="ndTab" data-id="${k}">${nome} <span class="muted">${c}</span></button>`).join('')}</div>
  <div class="grid2">
    <div class="stack">${corpo}</div>
    <div class="stack">
      <div class="card"><div class="ch"><h2>Detalhes</h2><div class="sp"></div><button class="btn ghost sm" data-act="editND" data-id="${n.id}">Editar</button></div>
        <dl class="meta">
          <div><dt>Responsável</dt><dd style="display:flex;align-items:center;gap:6px">${avatar(respND(n), 'sm')}${esc(nomeU(respND(n)))}</dd></div>
          <div><dt>Prazo de envio</dt><dd class="num">${dmy(D)}</dd></div>
          <div><dt>Valor</dt><dd class="num">${n.valor != null ? brl(n.valor) : '<span class="muted">—</span>'}</dd></div>
          <div><dt>Pagamento</dt><dd>${n.paga ? `<span class="pill stp paga"><i></i>${pagaTxt(n.paga)}</span>` : '<span class="muted">Não paga</span>'}</dd></div>
          <div><dt>Consorciada</dt><dd>${esc(o.consorciada || '—')}</dd></div>
          <div><dt>Participação Versátil</dt><dd class="num">${o.pct ? esc(o.pct) + '%' : '—'}</dd></div>
          ${o.contato && (o.contato.nome || o.contato.email || o.contato.tel) ? `<div class="w"><dt>Contato</dt><dd>${esc(o.contato.nome || '')}${o.contato.email ? ` · <a href="mailto:${esc(o.contato.email)}">${esc(o.contato.email)}</a>` : ''}${o.contato.tel ? ` · <a href="tel:${esc(o.contato.tel.replace(/[^\d+]/g, ''))}">${esc(o.contato.tel)}</a>` : ''}</dd></div>` : ''}
        </dl></div>
      <div class="card"><div class="ch"><h2>Arquivos</h2><span class="c">${anexosDe('nd:' + n.id).length || ''}</span></div><div class="cb">${blocoArquivos('nd:' + n.id)}</div></div>
      <div class="card"><div class="ch"><h2>Atividade</h2></div>
        ${logND.length ? `<div class="tl">${logND.map(x => `<div class="e"><i class="d"></i><div><b>${esc(primeiro(x.por))}</b> ${esc(x.txt)}<br><span>${dmh(x.em)}</span></div></div>`).join('')}</div>` : `<div class="empty">Nada registrado ainda.</div>`}</div>
    </div>
  </div>`;
}
function rowItem(n, it) {
  const h = todayStr(), late = itemAtrasado(it, h);
  let quandoTxt = '—', obs = '';
  if (it.st === 'sol' && it.solEm) quandoTxt = dm(it.solEm);
  if (it.st === 'rec' && it.recEm) quandoTxt = dm(it.recEm);
  if (it.st === 'lan' && it.lanEm) quandoTxt = dm(it.lanEm);
  if (it.st === 'sol') obs = `<span class="${late ? 'late' : ''}">Solicitado${it.solPara ? ' a ' + esc(it.solPara) : ''}${late ? ` · há ${plural(uteisEntre(it.solEm, h), 'dia útil', 'dias úteis')}` : ''}</span>`;
  const nn = (it.notas || []).length, nt = (it.notas || []).filter(x => x.tarefa && !x.feito).length;
  const ult = (it.notas || []).slice(-1)[0];
  if (!obs && ult) obs = esc(ult.txt.length > 60 ? ult.txt.slice(0, 58) + '…' : ult.txt);
  if (nn > 1 || nt) obs += `<span class="muted"> ${obs ? '· ' : ''}${plural(nn, 'anotação', 'anotações')}${nt ? ` · ${plural(nt, 'tarefa')}` : ''}</span>`;
  return `<tr class="cl" data-act="abrirItem" data-id="${n.id}|${it.id}"><td>${esc(it.nome)}</td><td>${pillSt(it.st)}</td><td class="hide-m muted num nw">${quandoTxt}</td><td class="hide-m muted" style="font-size:12.5px">${obs || '—'}</td></tr>`;
}
function rowRodada(n, r, i) {
  const res = r.res === 'correcao' ? `<span class="pill bad"><i></i>Correção pedida ${dm(r.resp)}</span>` : r.res === 'ok' ? `<span class="pill ok"><i></i>Aprovada ${dm(r.resp)}</span>` : `<span class="pill info"><i></i>Aguardando resposta</span>`;
  return `<button class="rod" data-act="editRodada" data-id="${n.id}|${r.id}"><div class="rh"><b>${i + 1}º envio</b>${res}</div>
    <div class="rs">${r.env ? `Enviada ${dmh(r.env)}` : 'Data de envio não registrada'}${r.env && r.resp ? ` · resposta em ${plural(uteisEntre(r.env.slice(0, 10), r.resp.slice(0, 10)), 'dia útil', 'dias úteis')}` : ''}</div>
    ${r.pedido ? `<div class="rq">${esc(r.pedido)}</div>` : ''}</button>`;
}
function boxNota(ctx) {
  return `<div class="addnota"><textarea id="nTxt-${ctx}" placeholder="Escreva uma anotação. Ex.: falar com o Fulano sobre a massa"></textarea>
    <div class="ar"><label><input type="checkbox" class="tg" id="nTar-${ctx}" data-tg="${ctx}">É tarefa</label><input type="date" id="nData-${ctx}" aria-label="Data da tarefa" hidden><span class="sp"></span><button class="btn sm pri" data-act="addNota" data-id="${ctx}">Salvar</button></div></div>`;
}
function listaNotas(arr, ctx) {
  if (!arr || !arr.length) return '';
  const h = todayStr();
  const ord = [...arr].sort((a, b) => (a.tarefa && !a.feito ? 0 : 1) - (b.tarefa && !b.feito ? 0 : 1) || (b.em || '').localeCompare(a.em || ''));
  return `<div class="tasks">${ord.map(x => {
    const late = x.tarefa && !x.feito && x.data && x.data < h;
    return `<div class="t">${x.tarefa ? `<button class="ck ${x.feito ? 'on' : ''}" data-act="notaFeito" data-id="${ctx}|${x.id}" aria-label="Concluir"></button>` : `<span style="width:16px;display:grid;place-items:center;margin-top:7px"><i style="width:5px;height:5px;border-radius:50%;background:var(--mute)"></i></span>`}
      <div class="tx" data-act="editNota" data-id="${ctx}|${x.id}"><b class="${x.feito ? 'feito' : ''}" style="font-weight:400">${esc(x.txt)}</b>
      <span>${x.por ? esc(primeiro(x.por)) + ' · ' : ''}${dmh(x.em)}${x.tarefa && x.data ? ` · <span class="${late ? 'late' : ''}">${late ? 'atrasada, ' : ''}para ${quando(x.data)}${x.hora ? ' às ' + x.hora : ''}</span>` : ''}${x.feito && x.feitoEm ? ` · feita ${dm(x.feitoEm)}` : ''}</span></div></div>`;
  }).join('')}</div>`;
}

/* ---------- NDs recebidas ---------- */
function vRecebidas() {
  let l = [...S.recs];
  if (ui.recF === 'abertas') l = recsAbertas();
  else if (ui.recF === 'fin') l = l.filter(r => r.st === 'fin');
  l.sort((a, b) => ui.recF === 'abertas' ? recData(a).localeCompare(recData(b)) : recData(b).localeCompare(recData(a)));
  return `<div class="ph"><div><h1>NDs recebidas</h1></div><div class="sp"></div>
    <div class="acts"><button class="btn pri" data-act="novaRec">${ico('plus')}Registrar recebida</button></div></div>
  <div class="card"><div class="ch"><div class="seg">${[['abertas', 'Em andamento'], ['fin', 'Enviadas ao financeiro'], ['todas', 'Todas']].map(([k, t]) => `<button class="${ui.recF === k ? 'on' : ''}" data-act="recF" data-id="${k}">${t}</button>`).join('')}</div></div>
    ${l.length ? tabelaRecs(l.slice(0, 300)) : `<div class="empty">${S.recs.length ? 'Nada neste filtro.' : 'Nenhuma ND recebida registrada.'}</div>`}</div>`;
}
function tabelaRecs(l) {
  return `<div class="tw"><table><thead><tr><th>Obra</th><th>ND</th><th>Competência</th><th>Situação</th><th class="hide-m">Valor</th><th class="hide-m">Recebida</th><th class="hide-m">Revisões</th><th class="hide-m">Última mudança</th></tr></thead>
  <tbody>${l.map(r => { const o = obra(r.obra), u = recUlt(r), p = recParada(r), rev = r.hist.filter(h => h.st === 'revisao').length;
    return `<tr class="cl" data-act="abrirRec" data-id="${r.id}"><td class="ob"><b>${esc(obraNome(o))}</b><span>${esc(o ? empNome(o, empRec(r)) : '')}</span></td><td class="mono">${r.num ? 'ND ' + esc(r.num) : '—'}</td><td class="nw">${mesCurto(r.comp)}</td>
    <td>${pillRec(r.st)}${r.paga ? ' <span class="pill stp paga"><i></i>Paga</span>' : ''}${p && p.dias ? `<div class="flag">Parada há ${plural(p.dias, 'dia útil', 'dias úteis')}</div>` : ''}</td><td class="hide-m num nw">${r.valor != null ? brl(r.valor) : '—'}</td><td class="hide-m muted nw">${dm(r.receb)}</td><td class="hide-m num">${rev || '—'}</td><td class="hide-m muted nw">${u ? dm(u.em) : '—'}${u && u.por ? ' · ' + esc(primeiro(u.por)) : ''}</td></tr>`; }).join('')}</tbody></table></div>`;
}

/* ---------- Obras ---------- */
function vObras() {
  const obras = obrasOrd(), comp = compPadrao();
  return `<div class="ph"><div><h1>Obras</h1></div><div class="sp"></div>
    <div class="acts"><button class="btn pri" data-act="novaObra">${ico('plus')}Nova obra</button></div></div>
  <div class="card">${obras.length ? `<div class="tw"><table><thead><tr><th>Obra</th><th class="hide-m">Consorciada</th><th class="hide-m">Participação</th><th>ND de ${MESES[+comp.slice(5) - 1]}</th><th class="hide-m">Categorias</th></tr></thead>
    <tbody>${obras.map(o => { const n = ndDe(o.id, comp), ult = ndsObra(o.id)[0];
      return `<tr class="cl" data-act="abrirObra" data-id="${o.id}"><td class="ob"><b>${esc(obraNome(o))}</b><span>${esc(o.consorcio || '')}</span></td><td class="hide-m">${esc(o.consorciada || '—')}</td><td class="hide-m num">${o.pct ? esc(o.pct) + '%' : '—'}</td>
      <td>${n ? `<span class="mono">ND ${esc(n.num)}</span> ${pillEt(n.etapa)}` : `<span class="muted">${ult ? `Última: ND ${esc(ult.num)} (${mesCurto(ult.comp)})` : 'Nenhuma ND'}</span>`}</td><td class="hide-m num">${o.cats.length}</td></tr>`; }).join('')}</tbody></table></div>`
    : `<div class="empty">Nenhuma obra cadastrada.<br><button class="btn pri" data-act="novaObra">Cadastrar obra</button></div>`}</div>`;
}
function vObra(o) {
  const lista = ndsObra(o.id), ct = o.contato || {}, recs = S.recs.filter(r => r.obra === o.id).sort((a, b) => b.comp.localeCompare(a.comp));
  return `<button class="back" data-act="voltar">${ico('left')}Voltar</button>
  <div class="ph"><div><h1>${esc(obraNome(o))}</h1><p>${esc(o.consorcio || '')}</p></div><div class="sp"></div>
    <div class="acts"><button class="btn" data-act="editObra" data-id="${o.id}">Editar</button><button class="btn pri" data-act="novaND" data-id="${o.id}">${ico('plus')}Nova ND</button></div></div>
  <div class="grid2">
    <div class="stack">
      <div class="card"><div class="ch"><h2>Notas de débito</h2><span class="c">${lista.length || ''}</span></div>
        ${lista.length ? `<div class="tw"><table><thead><tr><th>ND</th><th>Competência</th><th>Etapa</th><th class="hide-m">Enviada</th><th class="hide-m">Financeiro</th><th class="hide-m">Correções</th></tr></thead><tbody>${lista.map(n => {
          const env = dataEnvio(n), fimH = [...n.hist].reverse().find(h => papel(h.etapa) === 'fim'), corr = n.rodadas.filter(r => r.res === 'correcao').length;
          return `<tr class="cl" data-act="abrirND" data-id="${n.id}"><td class="mono">ND ${esc(n.num)}</td><td class="nw">${mesCurto(n.comp)}</td><td>${pillEt(n.etapa)}</td><td class="hide-m muted nw">${env ? dm(env) : '—'}</td><td class="hide-m muted nw">${fimH ? dm(fimH.em) : '—'}</td><td class="hide-m num">${corr || '—'}</td></tr>`; }).join('')}</tbody></table></div>`
          : `<div class="empty">Nenhuma ND desta obra ainda.</div>`}</div>
      ${recs.length ? `<div class="card"><div class="ch"><h2>Recebidas da consorciada</h2><span class="c">${recs.length}</span></div>${tabelaRecs(recs)}</div>` : ''}
    </div>
    <div class="stack">
      <div class="card"><div class="ch"><h2>Dados da obra</h2></div><dl class="meta">
        <div class="w"><dt>Consórcio</dt><dd>${esc(o.consorcio || '—')}</dd></div>
        <div><dt>Consorciada</dt><dd>${esc(o.consorciada || '—')}</dd></div>
        <div><dt>Participação Versátil</dt><dd>${o.pct ? esc(o.pct) + '%' : '—'}</dd></div>
        <div><dt>Contato</dt><dd>${esc(ct.nome || '—')}</dd></div>
        <div><dt>Próxima ND</dt><dd class="num">nº ${proxNum(o)}</dd></div>
        ${ct.email ? `<div class="w"><dt>E-mail</dt><dd><a href="mailto:${esc(ct.email)}">${esc(ct.email)}</a></dd></div>` : ''}
        ${ct.tel ? `<div class="w"><dt>Telefone</dt><dd><a href="tel:${esc(ct.tel.replace(/[^\d+]/g, ''))}">${esc(ct.tel)}</a></dd></div>` : ''}
      </dl></div>
      <div class="card"><div class="ch"><h2>Categorias</h2></div>
        ${o.cats.length ? `<div class="tags">${o.cats.map(c => `<span class="tag">${esc(c.nome)}</span>`).join('')}</div>` : `<div class="empty">Nenhuma categoria.</div>`}</div>
    </div>
  </div>`;
}
function proxNum(o) {
  const nums = ndsObra(o.id).map(n => +n.num).filter(x => x > 0);
  const m = nums.length ? Math.max(...nums) + 1 : 1;
  return Math.max(m, +o.prox || 0) || 1;
}

/* ---------- Tarefas ---------- */
function vTarefas() {
  const h = todayStr(), todas = todasTarefas().sort(ordTar), ab = todas.filter(x => !x.t.feito);
  const grupos = [['Atrasadas', ab.filter(x => x.t.data && x.t.data < h)], ['Hoje', ab.filter(x => x.t.data === h)], ['Próximos dias', ab.filter(x => x.t.data && x.t.data > h)], ['Sem data', ab.filter(x => !x.t.data)]];
  const feitas = todas.filter(x => x.t.feito).sort((a, b) => (b.t.feitoEm || '').localeCompare(a.t.feitoEm || ''));
  return `<div class="ph"><div><h1>Tarefas</h1></div><div class="sp"></div>
    <div class="acts"><button class="btn pri" data-act="novaNota">${ico('plus')}Nova tarefa</button></div></div>
  <div style="max-width:820px">
  ${!ab.length ? `<div class="card"><div class="empty">Nenhuma tarefa em aberto.</div></div>` : ''}
  ${grupos.filter(g => g[1].length).map(([t, l]) => `<div class="secT">${t} · ${l.length}</div><div class="card tasks">${l.map(rowTarefa).join('')}</div>`).join('')}
  ${feitas.length ? `<div class="secT" style="display:flex;align-items:center;gap:10px">Concluídas · ${feitas.length}<button class="btn ghost sm" data-act="verFeitas">${ui.verFeitas ? 'Ocultar' : 'Mostrar'}</button></div>${ui.verFeitas ? `<div class="card tasks">${feitas.slice(0, 80).map(rowTarefa).join('')}</div>` : ''}` : ''}
  </div>`;
}

/* ---------- Busca ---------- */
function buscar(q) {
  const t = norm(q).trim(); if (t.length < 2) return [];
  const has = s => norm(s).includes(t), out = [];
  for (const o of obrasOrd()) if (has(`obra ${o.num} ${o.consorcio} ${o.consorciada} ${(o.contato || {}).nome} ${(o.contato || {}).email}`))
    out.push({ g: 'Obras', txt: obraNome(o) + (o.consorcio ? ' · ' + o.consorcio : ''), sub: o.consorciada || '', act: 'abrirObra', id: o.id });
  const nds = [...S.nds].sort((a, b) => b.comp.localeCompare(a.comp));
  for (const n of nds) {
    const ctx = `${ndTitulo(n)} · ${mesCurto(n.comp)}`;
    if (norm(`nd ${n.num}`) === t || t === norm(n.num)) out.push({ g: 'NDs emitidas', txt: ndTitulo(n), sub: `${nomeMes(n.comp)} · ${etNome(n.etapa)}`, act: 'abrirND', id: n.id });
    for (const x of n.notas) if (has(x.txt)) out.push({ g: 'Anotações e tarefas', txt: x.txt, sub: `${ctx} · ${dmh(x.em)}${x.tarefa ? (x.feito ? ' · tarefa feita' : ' · tarefa') : ''}`, act: 'abrirND', id: n.id });
    for (const it of n.itens) {
      for (const x of it.notas || []) if (has(x.txt)) out.push({ g: 'Anotações e tarefas', txt: x.txt, sub: `${ctx} · ${it.nome} · ${dmh(x.em)}`, act: 'abrirND', id: n.id });
      if (it.solPara && has(it.solPara)) out.push({ g: 'Documentos solicitados', txt: `${it.nome} solicitado a ${it.solPara}`, sub: `${ctx} · ${dm(it.solEm)}`, act: 'abrirND', id: n.id });
    }
    for (const r of n.rodadas) if (r.pedido && has(r.pedido)) out.push({ g: 'Correções pedidas', txt: r.pedido, sub: `${ctx} · ${dm(r.resp)}`, act: 'abrirND', id: n.id });
  }
  for (const r of S.recs) {
    const o = obra(r.obra), ctx = `${obraNome(o)}${r.num ? ' · ND ' + r.num : ''} · ${mesCurto(r.comp)}`;
    if (r.num && t === norm(r.num)) out.push({ g: 'NDs recebidas', txt: ctx, sub: REC_ST[r.st].nome, act: 'abrirRec', id: r.id });
    for (const h of r.hist) if (h.obs && has(h.obs)) out.push({ g: 'Revisões pedidas (recebidas)', txt: h.obs, sub: `${ctx} · ${dm(h.em)}`, act: 'abrirRec', id: r.id });
  }
  return out;
}
function marcar(txt, q) {
  const t = norm(q).trim(), n = norm(txt), i = n.indexOf(t);
  if (i < 0 || !t) return esc(txt);
  return esc(txt.slice(0, i)) + `<mark>${esc(txt.slice(i, i + t.length))}</mark>` + esc(txt.slice(i + t.length));
}
function resultadosBusca() {
  const q = ui.bq || '', res = buscar(q);
  if (norm(q).trim().length < 2) return ``;
  if (!res.length) return `<div class="card"><div class="empty">Nada encontrado para "${esc(q)}".</div></div>`;
  const grupos = [...new Set(res.map(r => r.g))];
  return grupos.map(g => {
    const l = res.filter(r => r.g === g);
    return `<div class="secT">${g} · ${l.length}</div><div class="card alist">${l.slice(0, 50).map(r => `<button class="a" data-act="${r.act}" data-id="${r.id}"><div style="min-width:0"><b>${marcar(r.txt, q)}</b><span>${esc(r.sub)}</span></div></button>`).join('')}</div>`;
  }).join('');
}
function vBusca() {
  return `<button class="back" data-act="voltar">${ico('left')}Voltar</button>
  <div style="max-width:820px"><div class="bigsearch">${ico('search')}<input id="bq" type="search" placeholder="Ex.: massa, Mariana, horas de equipamento, 188" value="${esc(ui.bq || '')}" autocomplete="off"></div>
  <div id="bres">${resultadosBusca()}</div></div>`;
}

/* ---------- Indicadores ---------- */
const media = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const f1 = v => v == null ? '–' : (Math.round(v * 10) / 10).toLocaleString('pt-BR');
const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '–';
const primEnvio = n => { const r = n.rodadas.find(r => r.env); return r ? r.env.slice(0, 10) : null; };
const dataFim = n => { const h = n.hist.find(h => papel(h.etapa) === 'fim'); return h ? h.em.slice(0, 10) : null; };
const recEm = (r, st) => { const h = r.hist.find(h => h.st === st); return h ? h.em.slice(0, 10) : null; };
function statsND(lista) {
  const env = lista.map(n => ({ n, e: primEnvio(n) })).filter(x => x.e);
  const rods = lista.flatMap(n => n.rodadas.filter(r => r.env && r.resp));
  const resolvidas = lista.filter(n => n.rodadas.some(r => r.res));
  return {
    qtd: lista.length,
    diaEnvio: media(env.map(x => diasEntre(addM(x.n.comp, 1) + '-01', x.e) + 1)),
    noPrazo: env.filter(x => x.e <= prazoData(x.n.comp)).length, nEnv: env.length,
    resposta: media(rods.map(r => uteisEntre(r.env.slice(0, 10), r.resp.slice(0, 10)))),
    correcoes: lista.length ? media(lista.map(n => n.rodadas.filter(r => r.res === 'correcao').length)) : null,
    primeira: resolvidas.filter(n => (n.rodadas.find(r => r.res) || {}).res === 'ok').length, nRes: resolvidas.length,
    ateFin: media(lista.map(n => [primEnvio(n), dataFim(n)]).filter(([a, b]) => a && b).map(([a, b]) => uteisEntre(a, b))),
  };
}
function statsRec(lista) {
  return {
    qtd: lista.length,
    analise: media(lista.map(r => [r.receb, recEm(r, 'aprovada')]).filter(([a, b]) => a && b).map(([a, b]) => uteisEntre(a, b))),
    revisoes: lista.length ? media(lista.map(r => r.hist.filter(h => h.st === 'revisao').length)) : null,
    fin: media(lista.map(r => [recEm(r, 'aprovada'), recEm(r, 'fin')]).filter(([a, b]) => a && b).map(([a, b]) => uteisEntre(a, b))),
  };
}
function vIndicadores() {
  const per = ui.indPer, de = per ? addM(compPadrao(), -(per - 1)) : '0000-00';
  const nds = S.nds.filter(n => n.comp >= de), recs = S.recs.filter(r => r.comp >= de);
  const g = statsND(nds), gr = statsRec(recs);
  const kpi = (v, l, s = '') => `<div class="kpi"><div class="l">${l}</div><div class="v num">${v}</div>${s ? `<div class="h">${s}</div>` : ''}</div>`;
  const obras = obrasOrd();
  const lND = obras.map(o => ({ o, s: statsND(nds.filter(n => n.obra === o.id)) })).filter(x => x.s.qtd);
  const lRec = obras.map(o => ({ o, s: statsRec(recs.filter(r => r.obra === o.id)) })).filter(x => x.s.qtd);
  return `<div class="ph"><div><h1>Indicadores</h1></div><div class="sp"></div>
    <div class="acts"><div class="seg">${[[3, '3 meses'], [6, '6 meses'], [12, '12 meses'], [0, 'Tudo']].map(([v, t]) => `<button class="${per === v ? 'on' : ''}" data-act="indPer" data-id="${v}">${t}</button>`).join('')}</div>
    <button class="btn" data-act="exportarXlsx">Exportar Excel</button></div></div>
  <div class="secT">NDs emitidas · ${plural(g.qtd, 'ND')}</div>
  <div class="kpis k5">
    ${kpi(g.diaEnvio == null ? '–' : 'dia ' + Math.round(g.diaEnvio), 'Dia médio de envio', 'do mês seguinte')}
    ${kpi(pct(g.noPrazo, g.nEnv), 'Enviadas no prazo', `${g.noPrazo} de ${g.nEnv} até o dia ${cfg().prazoDia}`)}
    ${kpi(f1(g.resposta), 'Resposta da consorciada', 'd.u. em média')}
    ${kpi(f1(g.correcoes), 'Correções por ND', `${pct(g.primeira, g.nRes)} aprovadas de primeira`)}
    ${kpi(f1(g.ateFin), 'Do envio ao financeiro', 'd.u. em média')}
  </div>
  ${lND.length ? `<div class="card" style="margin-bottom:20px"><div class="tw"><table><thead><tr><th>Obra</th><th>NDs</th><th>Dia de envio</th><th>No prazo</th><th>Resposta</th><th>Correções/ND</th><th>Envio → financeiro</th></tr></thead><tbody>
    ${lND.map(({ o, s }) => `<tr class="cl" data-act="abrirObra" data-id="${o.id}"><td class="ob"><b>${esc(obraNome(o))}</b><span>${esc(o.consorciada || '')}</span></td><td class="num">${s.qtd}</td><td class="num">${s.diaEnvio == null ? '–' : Math.round(s.diaEnvio)}</td><td class="num">${pct(s.noPrazo, s.nEnv)}</td><td class="num">${f1(s.resposta)} d.u.</td><td class="num">${f1(s.correcoes)}</td><td class="num">${f1(s.ateFin)} d.u.</td></tr>`).join('')}
  </tbody></table></div></div>` : ''}
  <div class="secT">NDs recebidas · ${plural(gr.qtd, 'ND')}</div>
  <div class="kpis k3">
    ${kpi(f1(gr.analise), 'Da chegada à aprovação', 'd.u. em média')}
    ${kpi(f1(gr.revisoes), 'Revisões por ND', 'pedidas pela Versátil')}
    ${kpi(f1(gr.fin), 'Da aprovação ao financeiro', 'd.u. em média')}
  </div>
  ${lRec.length ? `<div class="card"><div class="tw"><table><thead><tr><th>Obra</th><th>NDs</th><th>Até aprovar</th><th>Revisões/ND</th><th>Até o financeiro</th></tr></thead><tbody>
    ${lRec.map(({ o, s }) => `<tr class="cl" data-act="abrirObra" data-id="${o.id}"><td class="ob"><b>${esc(obraNome(o))}</b><span>${esc(o.consorciada || '')}</span></td><td class="num">${s.qtd}</td><td class="num">${f1(s.analise)} d.u.</td><td class="num">${f1(s.revisoes)}</td><td class="num">${f1(s.fin)} d.u.</td></tr>`).join('')}
  </tbody></table></div></div>` : ''}`;
}

/* ---------- Usuários e cargos (administrador) ---------- */
const notifsDe = uid => { const l = (S.subs || []).filter(x => x.uid === uid).map(x => esc(String(x.nome || 'Aparelho').split(' de ')[0])); return l.length ? l.join(', ') : '<span class="late">desativadas</span>'; };
function vUsuarios() {
  const cab = `<div class="ph"><div><h1>Usuários e cargos <span class="badge">ADM</span></h1></div><div class="sp"></div>
    <div class="acts">${ADMK ? `<button class="btn" data-act="travarAdm">${ico('lock')}Travar</button>${ui.admTab === 'usuarios' ? `<button class="btn pri" data-act="novoUser">${ico('plus')}Novo usuário</button>` : ui.admTab === 'cargos' ? `<button class="btn pri" data-act="novoCargo">${ico('plus')}Novo cargo</button>` : ''}` : ''}</div></div>`;
  if (!ADMK) return cab + `<div class="card" style="max-width:460px"><div class="cb">
    <h2 style="font-size:14px;font-weight:600;margin-bottom:4px">Desbloquear administração</h2>
    <form data-form="adm"><div class="field"><input id="admSenha" type="password" autocomplete="current-password" placeholder="Senha de administrador"></div><button class="btn pri full" type="submit">Desbloquear</button></form></div></div>`;
  const tabs = `<div class="tabs">${[['usuarios', 'Usuários', usuarios().length], ['cargos', 'Cargos e avisos', cargos().length], ['ativ', 'Atividade', ''], ['adm', 'Painel', ''], ['lixo', 'Lixeira', S.lixeira.length || ''], ['seg', 'Segurança e dados', '']].map(([k, t, c]) => `<button class="${ui.admTab === k ? 'on' : ''}" data-act="admTab" data-id="${k}">${t} <span class="muted">${c}</span></button>`).join('')}</div>`;
  const aviso = DIR_INVALIDO ? `<div class="note bad">Alguém tentou alterar a lista de usuários sem a sua senha de administrador. A alteração foi ignorada. <br><button class="btn sm" data-act="reassinar">Regravar a lista válida</button></div>` : '';
  let corpo = '';
  if (ui.admTab === 'cargos') {
    const cs = cargos();
    const vê = (c, k) => !Array.isArray(c.abas) || c.abas.includes(k);
    const inf = portasInfo(), atv = portasAtivas(), falta = faltamSenha();
    corpo = `<div class="card" style="margin-bottom:16px"><div class="ch"><h2>Senhas de acesso</h2></div>
      <div class="rows">${cs.map(c => { const n = ativos().filter(u => u.cargo === c.id).length;
        return `<div class="r"><span>${esc(c.nome)}<small>${plural(n, 'pessoa')} · ${inf[c.id] ? `senha definida em ${dmy(inf[c.id])}` : `<span class="${n && atv ? 'late' : ''}">sem senha</span>`} · responsável: ${c.resp && usuario(c.resp) ? esc(nomeU(c.resp)) : 'ninguém'}</small></span>${c.id !== 'adm' ? `<button class="btn sm" data-act="editCargo" data-id="${c.id}">${ico('users')}Responsável</button>` : ''}<button class="btn sm" data-act="senhaCargo" data-id="${c.id}">${ico('key')}${inf[c.id] ? 'Trocar' : 'Definir'}</button></div>`; }).join('')}
      ${atv ? '' : `<div class="r"><span>${falta.length ? `Falta definir: ${esc(falta.map(c => c.nome).join(', '))}` : 'Todos os cargos com pessoas têm senha'}</span><button class="btn sm pri" data-act="ativarSenhas" ${falta.length ? 'disabled' : ''}>Ativar senhas por cargo</button></div>`}</div></div>
      <div class="card" style="margin-bottom:16px"><div class="ch"><h2>O que cada cargo vê</h2></div>
      <div class="tw"><table class="mx"><thead><tr><th>Parte do app</th>${cs.map(c => `<th><button data-act="editCargo" data-id="${c.id}" title="Renomear ou excluir" style="color:var(--ink2);font-weight:500">${esc(c.nome)}</button></th>`).join('')}</tr></thead>
      <tbody>${PERMS.map(([k, t, sub]) => `<tr><td>${t}${sub ? `<small class="muted" style="display:block">${sub}</small>` : ''}</td>${cs.map(c => c.id === 'adm' ? `<td><input type="checkbox" class="tg" checked disabled title="O administrador vê tudo"></td>` : `<td><input type="checkbox" class="tg" data-aba="${c.id}|${k}" ${vê(c, k) ? 'checked' : ''}></td>`).join('')}</tr>`).join('')}</tbody></table></div></div>
      <div class="card"><div class="ch"><h2>Avisos por cargo</h2></div>
      <div class="tw"><table class="mx"><thead><tr><th>Aviso</th>${cs.map(c => `<th><button data-act="editCargo" data-id="${c.id}" title="Renomear ou excluir" style="color:var(--ink2);font-weight:500">${esc(c.nome)}</button></th>`).join('')}</tr></thead>
      <tbody>${AVISOS.map(([k, t]) => `<tr><td>${t}</td>${cs.map(c => `<td><input type="checkbox" class="tg" data-aviso="${c.id}|${k}" ${c.avisos && c.avisos[k] ? 'checked' : ''}></td>`).join('')}</tr>`).join('')}
      <tr><td class="muted">Pessoas no cargo</td>${cs.map(c => `<td class="muted num">${ativos().filter(u => u.cargo === c.id).length}</td>`).join('')}</tr></tbody></table></div></div>`;
  } else if (ui.admTab === 'adm') {
    corpo = vPainelAdm();
  } else if (ui.admTab === 'lixo') {
    const l = [...S.lixeira].sort((a, b) => b.em - a.em);
    corpo = `<div class="card">${l.length ? `<div class="tw"><table><thead><tr><th>O quê</th><th>Quem excluiu</th><th>Quando</th><th class="hide-m">Some em</th><th></th></tr></thead><tbody>${l.map(x => `<tr><td>${esc(x.nome)}</td><td class="nw">${esc(primeiro(x.por))}</td><td class="nw muted">${dmh(nowDe(x.em))}</td><td class="hide-m nw muted">${Math.max(0, 30 - Math.floor((Date.now() - x.em) / 864e5))} dias</td><td style="text-align:right"><button class="btn sm" data-act="restaurarLixo" data-id="${x.id}">Restaurar</button></td></tr>`).join('')}</tbody></table></div>` : `<div class="empty">A lixeira está vazia.</div>`}</div>`;
  } else if (ui.admTab === 'ativ') {
    const l = [...S.log].filter(x => !ui.soAcessos || x.ac).sort((a, b) => b.em.localeCompare(a.em)).slice(0, 300);
    corpo = `<div class="card"><div class="ch"><h2>Atividade recente</h2><div class="sp"></div><div class="seg"><button class="${ui.soAcessos ? '' : 'on'}" data-act="ativFiltro" data-id="">Tudo</button><button class="${ui.soAcessos ? 'on' : ''}" data-act="ativFiltro" data-id="1">Acessos</button></div></div>
      ${l.length ? `<div class="tw"><table><thead><tr><th>Quando</th><th>Quem</th><th>O quê</th></tr></thead><tbody>${l.map(x => { const n = x.ref && nd(x.ref);
        return `<tr ${n ? `class="cl" data-act="abrirND" data-id="${n.id}"` : ''}><td class="nw muted num">${dmh(x.em)}</td><td class="nw"><span style="display:inline-flex;align-items:center;gap:6px">${avatar(x.por, 'sm')}${esc(primeiro(x.por))}</span></td><td>${n ? `<b style="font-weight:500">${esc(ndTitulo(n))}</b> · ` : ''}${esc(x.txt)}</td></tr>`; }).join('')}</tbody></table></div>` : `<div class="empty">Nada registrado.</div>`}</div>`;
  } else if (ui.admTab === 'seg') {
    corpo = `<div style="max-width:820px">
      ${portasAtivas() ? '' : `<div class="dz"><div style="flex:1"><h3>Trocar senha da equipe</h3></div><button class="btn red" data-act="formTrocarSenha">${ico('key')}Trocar senha</button></div>`}
      <div class="dz neu"><div style="flex:1"><h3>Restaurar backup</h3></div><button class="btn" data-act="importar">Escolher arquivo</button></div>
      <div class="dz neu"><div style="flex:1"><h3>Senha de administrador</h3></div><button class="btn" data-act="formSenhaAdm">Trocar</button></div>
    </div>`;
  } else {
    const l = [...usuarios()].sort((a, b) => (a.removido ? 1 : 0) - (b.removido ? 1 : 0) || (b.admin ? 1 : 0) - (a.admin ? 1 : 0) || a.nome.localeCompare(b.nome));
    const pend = pendentes();
    corpo = `${pend.length ? `<div class="note warn">${pend.map(u => `<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:2px 0"><span style="flex:1"><b>${esc(u.nome)}</b> entrou pela primeira vez (${esc((pedido(u.id) || {}).aparelho || 'aparelho')}, ${relativo((pedido(u.id) || {}).em)}) e aguarda aprovação.</span><button class="btn sm" data-act="recusar" data-id="${u.id}">Recusar</button><button class="btn sm pri" data-act="aprovar" data-id="${u.id}">Aprovar</button></div>`).join('')}</div>` : ''}
      <div class="card"><div class="tw"><table><thead><tr><th>Usuário</th><th>Cargo</th><th class="hide-m">Notificações</th><th class="hide-m">Último acesso</th><th>Status</th><th></th></tr></thead><tbody>
      ${l.map(u => { const s = statusU(u), c = cargo(u.cargo);
        return `<tr><td><div style="display:flex;gap:10px;align-items:center">${avatar(u.id)}<div class="ob"><b>${esc(u.nome)}</b><span class="mono">${esc(u.login)}</span></div></div></td><td>${esc(c ? c.nome : '—')}${portasAtivas() && c && !portasInfo()[c.id] ? ' <small class="late">· sem senha</small>' : ''}</td>
        <td class="hide-m muted">${notifsDe(u.id)}</td>
        <td class="hide-m muted nw">${u.id === EU.uid ? 'agora' : relativo((acesso(u.id) || {}).em)}</td><td><span class="pill ${s.c}"><i></i>${s.t}</span></td>
        <td style="text-align:right">${s.t === 'Pediu acesso' ? `<button class="btn sm pri" data-act="aprovar" data-id="${u.id}">Aprovar</button> ` : ''}<button class="btn ghost sm" data-act="editUser" data-id="${u.id}">Editar</button></td></tr>`; }).join('')}
      </tbody></table></div></div>`;
  }
  return cab + tabs + aviso + corpo;
}

/* ---------- backup automático semanal: no computador do administrador (Chrome ou Edge), grava os dados numa pasta escolhida uma vez ---------- */
const temPasta = () => 'showDirectoryPicker' in window;
async function pastaBackup() { try { return (await idb('readonly', st => st.get('pastaBackup'))) || null; } catch (e) { return null; } }
async function montarBackup() {
  const { del, subs, sis, pedidos, acessos, aparelhos, ...limpo } = S;
  try { limpo.chatMsgs = await coletarChat(); } catch (e) {}
  return JSON.stringify(limpo, null, 2);
}
async function backupAutomatico(forcar) {
  if (!souAdm() || !temPasta()) return false;
  const h = await pastaBackup(); if (!h) return false;
  const ult = cfg().ultAuto || ''; if (!forcar && ult && diasEntre(ult, todayStr()) < 7) return false;
  if ((await h.queryPermission({ mode: 'readwrite' })) !== 'granted') { if (!ui.backupPerm) { ui.backupPerm = true; render(); } return false; }
  ui.backupPerm = false;
  const nome = `nds-backup-${todayStr()}.json`;
  const f = await h.getFileHandle(nome, { create: true }), w = await f.createWritable();
  await w.write(await montarBackup()); await w.close();
  // guarda só os 4 mais recentes
  const lista = []; for await (const [n, e] of h.entries()) if (e.kind === 'file' && /^nds-backup-\d{4}-\d{2}-\d{2}\.json$/.test(n)) lista.push(n);
  lista.sort(); for (const n of lista.slice(0, -4)) { try { await h.removeEntry(n); } catch (e) {} }
  const c = cfgRef(); c.ultAuto = todayStr(); c.ultBackup = todayStr(); S.ultimoBackup = todayStr(); save(); render();
  return true;
}

/* ---------- painel do administrador ---------- */
function vPainelAdm() {
  if (!ui.filaInfo) setTimeout(() => A.admFila(), 50);
  const tamDados = new Blob([JSON.stringify(dadosSync(S))]).size, pdfs = S.anexos.reduce((t, a) => t + (a.tam || 0), 0);
  const lixoPdf = S.lixeira.flatMap(x => x.dados.anexos || []).reduce((t, a) => t + (a.tam || 0), 0);
  const semNotif = ativos().filter(u => u.aprovado && !S.subs.some(x => x.uid === u.id));
  const ub = ultBackup(), fi = ui.filaInfo || {};
  const kpi = (l, v, h) => `<div class="kpi"><div class="l">${l}</div><div class="v num">${v}</div><div class="h">${h}</div></div>`;
  return `<div class="kpis k5">
      ${kpi('Dados do app', tamTxt(tamDados), 'sem compressão')}
      ${kpi('PDFs anexados', plural(S.anexos.length, 'arquivo'), pdfs ? tamTxt(pdfs) : '—')}
      ${kpi('Lixeira', plural(S.lixeira.length, 'item', 'itens'), lixoPdf ? tamTxt(lixoPdf) + ' de PDF' : 'sem PDF')}
      ${kpi('Último backup', ub ? dm(ub) : '—', ub ? `há ${plural(diasEntre(ub, todayStr()), 'dia')}` : 'nunca')}
      ${kpi('Aparelhos', S.aparelhos.filter(a => !a.fora).length, `${S.subs.length} com notificação`)}
    </div>
    <div class="grid2 eq" style="margin-top:16px">
      <div class="card"><div class="ch"><h2>Sem notificação</h2><span class="c">${semNotif.length || ''}</span></div>${semNotif.length ? `<div class="rows">${semNotif.map(u => `<div class="r"><span style="display:flex;gap:10px;align-items:center">${avatar(u.id)}<span>${esc(u.nome)}<small>${esc((cargo(u.cargo) || {}).nome || '')}</small></span></span></div>`).join('')}</div>` : `<div class="empty">Todos ativaram.</div>`}</div>
      <div class="card"><div class="ch"><h2>Envio de avisos</h2><div class="sp"></div><button class="btn sm ghost" data-act="admFila">Atualizar</button></div><div class="rows">
        ${fi.erro ? `<div class="r"><span class="late">Não consegui consultar o servidor</span></div>` : `
        <div class="r"><span>Avisos agendados</span><b class="num">${fi.n ?? '…'}</b></div>
        <div class="r"><span>Último entregue</span><span class="muted">${fi.ultimo ? dmh(nowDe(fi.ultimo)) : '—'}</span></div>
        <div class="r"><span>Aparelhos que deixaram de aceitar</span><span class="muted">${(fi.gone || []).length}</span></div>
        ${(fi.erros || []).slice(-5).reverse().map(e => `<div class="r"><span class="late">Erro ${esc(e[1])}<small>${dmh(nowDe(e[0]))} · ${esc(String(e[2] || '').slice(0, 80))}</small></span></div>`).join('')}`}
      </div></div>
    </div>`;
}

/* ---------- Ajustes ---------- */
function vAjustes() {
  const c = cfg(), ord = etapas(), ano = +todayStr().slice(0, 4), u = eu(), cg = cargo(u.cargo);
  const fer = [...feriados(ano).entries(), ...feriados(ano + 1).entries()].filter(([d]) => d >= todayStr()).sort((a, b) => a[0].localeCompare(b[0]));
  const num = (k, min, max) => `<input type="number" inputmode="numeric" min="${min}" max="${max}" data-cfg="${k}" value="${c[k]}">`;
  const meus = S.subs.filter(x => x.uid === EU.uid), aqui = localStorage.getItem(MEU_EP), temAqui = meus.some(x => x.ep === aqui);
  let estado = '';
  if (!pushOk()) estado = ehIOS && !standalone() ? 'No iPhone, abra o app pelo ícone na Tela de Início para ativar as notificações (Compartilhar › Adicionar à Tela de Início).' : 'Este navegador não aceita notificações.';
  else if (Notification.permission === 'denied') estado = 'Notificações bloqueadas neste aparelho. Libere nos ajustes do sistema.';
  const recebe = cg ? AVISOS.filter(([k]) => cg.avisos && cg.avisos[k]).map(([, t]) => t.replace(/^\S+/, w => w === 'ND' ? w : w.toLowerCase())) : [];
  return `<div class="ph"><div><h1>Ajustes</h1></div></div>
  <div class="grid2 eq">
    ${pode('equipe') ? `    <div class="stack">
      <div class="card"><div class="ch"><h2>Etapas da ND</h2><div class="sp"></div><button class="btn sm" data-act="novaEtapa">${ico('plus')}Etapa</button></div>
        <div class="rows">${ord.map((e, i) => `<div class="r"><span style="cursor:pointer" data-act="editEtapa" data-id="${e.id}">${i + 1}. ${esc(e.nome)}<small>${PAPEIS.find(p => p.id === (e.papel || '')).nome}</small></span>
          <button class="mv" data-act="etMv" data-id="${e.id}|-1" ${i === 0 ? 'disabled' : ''} aria-label="Subir">↑</button><button class="mv" data-act="etMv" data-id="${e.id}|1" ${i === ord.length - 1 ? 'disabled' : ''} aria-label="Descer">↓</button></div>`).join('')}</div></div>
      <div class="card"><div class="ch"><h2>Prazos e avisos</h2></div><div class="rows">
        <div class="r"><span>Enviar à consorciada até o dia</span>${num('prazoDia', 1, 28)}</div>
        <div class="r"><span>Avisar quantos dias úteis antes do prazo</span>${num('avisoDias', 0, 20)}</div>
        <div class="r"><span>Consorciada sem resposta após<small>dias úteis</small></span>${num('respDias', 1, 30)}</div>
        <div class="r"><span>Documento não recebido após<small>dias úteis</small></span>${num('docDias', 1, 30)}</div>
        <div class="r"><span>ND recebida parada após<small>dias úteis</small></span>${num('recDias', 1, 30)}</div>
        <div class="r"><span>Mostrar valores nas notificações</span><input type="checkbox" class="tg" data-cfgn="notifSemValor" ${c.notifSemValor ? '' : 'checked'}></div>
        <div class="r"><span>Horário dos avisos</span><input type="time" data-cfg="alertaHora" value="${c.alertaHora}"></div>
        <div class="r"><span>Resumo diário<small>dias úteis</small></span><input type="time" data-cfg="diarioHora" value="${c.diarioHora}"></div>
        <div class="r"><span>Resumo semanal</span><select data-cfg="semDia">${SEMANA.map((s, i) => `<option value="${i}" ${+c.semDia === i ? 'selected' : ''}>${s}</option>`).join('')}</select><input type="time" data-cfg="semHora" value="${c.semHora}"></div>
      </div></div>
      <div class="card"><div class="ch"><h2>Dias úteis</h2></div><div class="rows">
        <div class="r"><span>Carnaval é folga</span><input type="checkbox" class="tg" data-cfgc="carnaval" ${c.carnaval ? 'checked' : ''}></div>
        <div class="r"><span>Próximos feriados e folgas</span><button class="btn sm" data-act="verFer">${ui.verFer ? 'Ocultar' : `Ver (${fer.length})`}</button><button class="btn sm" data-act="novaFolga">${ico('plus')}Folga extra</button></div>
        ${ui.verFer ? fer.map(([d, n]) => { const ex = (c.extras || []).find(x => x.data === d); return `<div class="r"><span>${esc(n)}<small>${SEMANA[dow(d)]}, ${dmy(d)}</small></span>${ex ? `<button class="btn sm danger" data-act="remFolga" data-id="${ex.id}">Remover</button>` : ''}</div>`; }).join('') : ''}
      </div></div>
    </div>
` : ''}
    <div class="stack">
      <div class="card"><div class="ch"><h2>Notificações neste aparelho</h2></div><div class="cb">
        ${estado ? `<div class="note">${estado}</div>` : ''}
        <p class="muted" style="margin-bottom:12px;font-size:12.5px">${cg ? `Pelo seu cargo (${esc(cg.nome)}), você recebe: ${recebe.length ? recebe.join(', ') : 'nenhum aviso'}.` : ''}</p>
        ${pushOk() && !temAqui && Notification.permission !== 'denied' ? `<button class="btn pri" data-act="notifAtivar">Ativar notificações aqui</button>` : ''}
        ${meus.length ? `<div class="rows" style="margin:10px -16px -14px;border-top:1px solid var(--line)">${meus.map(x => `<div class="r"><span>${esc(x.nome)}${x.ep === aqui ? ' (este)' : ''}<small>recebe desde ${dm(x.desde || nowStr())}</small></span>${x.ep === aqui ? `<button class="btn sm" data-act="notifTeste">Testar</button>` : ''}<button class="btn sm danger" data-act="notifRemover" data-id="${x.id}">Remover</button></div>`).join('')}</div>` : ''}
      </div></div>
      <div class="card"><div class="ch"><h2>Sincronização</h2></div><div class="rows">
        <div class="r"><span>${SY && SY.erro ? `<span class="late">${esc(SY.erro)}</span>` : 'Conectado'}<small>${SY && SY.ult ? `última vez ${dmh(SY.ult)}` : 'ainda não sincronizou'}</small></span><button class="btn sm" data-act="syncAgora">Sincronizar</button></div>
      </div></div>
      ${pode('dados') ? `      <div class="card"><div class="ch"><h2>Relatórios e backup</h2></div><div class="rows">
        <div class="r"><span>Planilha Excel<small>NDs emitidas, recebidas e tarefas</small></span><button class="btn sm" data-act="exportarXlsx">Exportar</button></div>
        ${souAdm() ? `<div class="r"><span>Backup em arquivo<small>${S.ultimoBackup ? `último neste aparelho em ${dmy(S.ultimoBackup)}` : 'cópia completa em JSON'}</small></span><button class="btn sm" data-act="exportar">Exportar</button></div>
        <div class="r"><span>Backup automático semanal<small>${temPasta() ? (cfg().ultAuto ? `último em ${dmy(cfg().ultAuto)}` : 'escolha a pasta neste computador') : 'só no Chrome ou Edge do computador'}</small></span>${temPasta() ? `<button class="btn sm" data-act="backupPasta">Escolher pasta</button>` : ''}</div>` : ''}
      </div></div>` : ''}
      <div class="card"><div class="ch"><h2>Sua conta</h2></div><div class="rows">
        <div class="r"><span style="display:flex;align-items:center;gap:10px">${avatar(u.id)}<span>${esc(u.nome)}<small>${esc(u.login)} · ${esc(cg ? cg.nome : '')}</small></span></span><button class="btn sm" data-act="sair">${ico('out')}Sair</button></div>
      </div></div>
      <p class="muted" style="font-size:12px">NDs · Versátil · versão ${VERSAO}</p>
    </div>
  </div>`;
}

/* =========================================================
   FOLHAS (formulários)
   ========================================================= */
let FECHANDO = null;
function openSheet(html, onMount) {
  clearTimeout(FECHANDO);
  const aberta = $('.sheet.show');
  if (aberta) { const y = aberta.scrollTop; aberta.innerHTML = html; aberta.scrollTop = y; onMount && onMount(aberta); return; }
  $('#layer').innerHTML = `<div class="backdrop" data-act="fechar"></div><div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
  requestAnimationFrame(() => { $('.backdrop')?.classList.add('show'); $('.sheet')?.classList.add('show'); });
  onMount && onMount($('.sheet'));
}
function closeSheet() {
  const b = $('.backdrop'), s = $('.sheet'); if (!s) return;
  if (typeof CH !== 'undefined' && !$('#chPessoas')) CH.ndPendente = null;
  b.classList.remove('show'); s.classList.remove('show');
  REDRAW = null;
  clearTimeout(FECHANDO); FECHANDO = setTimeout(() => { if (!$('.sheet.show')) $('#layer').innerHTML = ''; }, 230);
}
const val = id => ($('#' + id) || {}).value ?? '';
const cab = t => `<h3><span>${t}</span><button class="x" data-act="fechar" aria-label="Fechar">${ico('x')}</button></h3>`;
const foco = id => sh => { if (innerWidth > 860) setTimeout(() => sh.querySelector('#' + id)?.focus(), 80); };
let CF = null;
function confirmar(msg, ok, fn, perigo = true) {
  CF = fn;
  openSheet(`${cab('Confirmar')}<p style="margin-bottom:18px">${esc(msg)}</p><div class="actions"><button class="btn" data-act="fechar">Cancelar</button><button class="btn ${perigo ? 'red' : 'pri'}" data-act="cfOk">${esc(ok)}</button></div>`);
}
const selUser = (id, sel) => `<select id="${id}">${ativos().filter(u => u.aprovado || u.id === sel).map(u => `<option value="${u.id}" ${u.id === sel ? 'selected' : ''}>${esc(u.nome)}</option>`).join('')}</select>`;

/* ---------- menu "Mais" (celular) ---------- */
function menuMais() {
  const it = (act, id, ic, t, x = '') => `<div class="r" data-act="${act}" data-id="${id}" style="cursor:pointer">${ico(ic)}<span>${t}</span>${x}</div>`;
  const np = souAdm() ? pendentes().length : 0;
  openSheet(`${cab('Mais')}<div class="lst">
    ${[['status', 'grid', 'Status'], ['recebidas', 'in', 'NDs recebidas'], ['obras', 'build', 'Obras'], ['ind', 'chart', 'Indicadores']].filter(([k]) => pode(k)).map(([k, ic, t]) => it('tab', k, ic, t)).join('')}${pode('busca') ? it('abrirBusca', '', 'search', 'Buscar') : ''}
    ${souAdm() ? it('tab', 'usuarios', 'users', 'Usuários e cargos', np ? `<span class="pill warn"><i></i>${np}</span>` : '') : ''}${it('tab', 'ajustes', 'cog', 'Ajustes')}
  </div><div class="actions"><button class="btn" data-act="sair">${ico('out')}Sair</button></div>`);
}

/* ---------- obra ---------- */
let O = null, O0 = null;
function formObra(id) {
  const o = id ? obra(id) : null;
  O = o ? structuredClone(o) : { id: uid(), num: '', consorcio: '', consorciada: '', empresas: [], pct: '', contato: {}, cats: [], prox: '', novo: true };
  O0 = o ? structuredClone(o) : null;
  drawObra();
}
function lerObra() {
  if (!$('#oNum')) return;
  Object.assign(O, { num: val('oNum').trim(), consorcio: val('oCons').trim(), pct: val('oPct').trim(), prox: val('oProx').trim() });
  O.contato = { nome: val('oCNome').trim(), email: val('oCEmail').trim(), tel: val('oCTel').trim() };
}
function drawObra() {
  const o = obra(O.id);
  openSheet(`${cab(O.novo ? 'Nova obra' : 'Editar obra')}
    <div class="two"><div class="field"><label for="oNum">Número da obra</label><input id="oNum" inputmode="numeric" value="${esc(O.num)}" placeholder="188"></div>
    <div class="field"><label for="oPct">% da Versátil</label><input id="oPct" inputmode="decimal" value="${esc(O.pct)}" placeholder="50"></div></div>
    <div class="field"><label for="oCons">Nome do consórcio</label><input id="oCons" value="${esc(O.consorcio)}"></div>
    <div class="field"><span class="flabel">Consorciadas</span>
      ${O.empresas.length ? `<div class="lst">${O.empresas.map(e => `<div class="r"><span>${esc(e.nome)}</span><button type="button" class="btn sm danger" data-act="oRemEmp" data-id="${e.id}">Remover</button></div>`).join('')}</div>` : ''}
      <div style="display:flex;gap:8px"><input id="oEmp" placeholder="Ex.: Paulista"><button type="button" class="btn" data-act="oAddEmp">Adicionar</button></div></div>
    <div class="field"><label for="oCNome">Contato na consorciada</label><input id="oCNome" value="${esc(O.contato.nome || '')}" placeholder="Nome"></div>
    <div class="two"><div class="field"><label for="oCEmail">E-mail</label><input id="oCEmail" type="email" autocapitalize="off" value="${esc(O.contato.email || '')}"></div>
    <div class="field"><label for="oCTel">Telefone</label><input id="oCTel" type="tel" value="${esc(O.contato.tel || '')}"></div></div>
    <div class="field"><span class="flabel">Categorias cobradas nesta obra</span>
      ${O.cats.length ? `<div class="lst">${O.cats.map((c, i) => `<div class="r"><span>${esc(c.nome)}</span>
        <button type="button" class="mv" data-act="oCatMv" data-id="${c.id}" ${i === 0 ? 'disabled' : ''} aria-label="Subir">↑</button><button type="button" class="btn sm danger" data-act="oRemCat" data-id="${c.id}">Remover</button></div>`).join('')}</div>` : ''}
      <div style="display:flex;gap:8px"><input id="oCat" placeholder="Ex.: Mão de obra, Equipamento, Combustível"><button type="button" class="btn" data-act="oAddCat">Adicionar</button></div></div>
    <div class="field"><label for="oProx">Número da próxima ND</label><input id="oProx" inputmode="numeric" value="${esc(O.prox || (o ? proxNum(o) : ''))}" placeholder="Ex.: 28"></div>
    <button class="btn pri full lg" data-act="salvarObra">Salvar</button>
    ${!O.novo ? `<div style="margin-top:8px"><button class="btn danger full" data-act="excluirObra">Excluir obra</button></div>` : ''}`, O.novo ? foco('oNum') : null);
}
function addEmpsObra() { val('oEmp').split(',').map(x => x.trim()).filter(Boolean).forEach(x => { if (!O.empresas.some(e => norm(e.nome) === norm(x))) { let id = empId(x); while (O.empresas.some(e => e.id === id)) id += 'x'; O.empresas.push({ id, nome: x }); } }); }
function addCatsObra() { val('oCat').split(',').map(x => x.trim()).filter(Boolean).forEach(x => { if (!O.cats.some(c => norm(c.nome) === norm(x))) O.cats.push({ id: uid(), nome: x }); }); }

/* ---------- ND ---------- */
let N = null;
/* itens da ND do mês anterior que não chegaram (pendente ou solicitado) */
function pendAnteriores(oid, comp) { const a = oid && comp && ndDe(oid, addM(comp, -1)); return a ? a.itens.filter(i => i.st === 'pend' || i.st === 'sol') : []; }
function formND(oid, comp, ndId) {
  const n = ndId ? nd(ndId) : null;
  if (n) {
    N = { id: n.id, obra: n.obra, comp: n.comp, num: n.num, resp: respND(n), valor: n.valor, paga: n.paga, edit: true };
    N.base = { comp: n.comp, num: String(n.num ?? ''), resp: respND(n), valor: n.valor ?? null, paga: n.paga ?? null };
  }
  else {
    const o = obra(oid) || obrasOrd().find(x => !ndDe(x.id, comp || compPadrao())) || obrasOrd()[0];
    if (!o) { toast('Cadastre uma obra primeiro'); return; }
    N = { obra: o.id, comp: comp || compPadrao(), num: proxNum(o), cats: o.cats.map(c => c.id), resp: (usuarios().find(u => u.admin) || {}).id || EU.uid, trazer: true };
  }
  drawND();
}
function lerND() {
  if (!$('#dComp')) return; N.comp = val('dComp') || N.comp; N.num = val('dNum').trim(); N.resp = val('dResp') || N.resp; if ($('#dObra')) N.obra = val('dObra');
  N.valorTxt = val('dValor'); const pe = val('dPaga'); N.paga = $('#dPagaOk').checked ? (pe || true) : null; if ($('#dTrazer')) N.trazer = $('#dTrazer').checked;
}
function drawND() {
  const o = obra(N.obra);
  openSheet(`${cab(N.edit ? 'Editar ND' : 'Nova ND')}
    ${N.edit ? `<p class="hint" style="margin-top:-8px">${esc(obraNome(o))}</p>` : `<div class="field"><label for="dObra">Obra</label><select id="dObra" data-redraw="nd">${obrasOrd().map(x => `<option value="${x.id}" ${x.id === N.obra ? 'selected' : ''}>${esc(obraNome(x))}${x.consorcio ? ' · ' + esc(x.consorcio) : ''}</option>`).join('')}</select></div>`}
    <div class="two"><div class="field"><label for="dComp">Competência</label><input id="dComp" type="month" value="${N.comp}" data-redraw="nd"></div>
    <div class="field"><label for="dNum">Número da ND</label><input id="dNum" inputmode="numeric" value="${esc(N.num)}"></div></div>
    <div class="field"><label for="dResp">Responsável</label>${selUser('dResp', N.resp)}</div>
    <div class="two"><div class="field"><label for="dValor">Valor (R$)</label><input id="dValor" inputmode="decimal" value="${esc(N.valorTxt ?? valorTxt(N.valor))}" placeholder="0,00"></div>
    <div class="field"><label for="dPaga">Paga em</label><input id="dPaga" type="date" value="${typeof N.paga === 'string' ? N.paga : ''}"></div></div>
    <label class="switch" style="margin:-6px 0 8px"><span>Paga pela consorciada</span><input type="checkbox" id="dPagaOk" ${N.paga ? 'checked' : ''}></label>
    ${!N.edit ? `<div class="field"><span class="flabel">Itens do checklist</span>
      ${o && o.cats.length ? `<div class="chips">${o.cats.map(c => `<button type="button" class="chip ${N.cats.includes(c.id) ? 'on' : ''}" data-act="dCat" data-id="${c.id}">${esc(c.nome)}</button>`).join('')}</div>
      ` : `<p class="hint" style="margin:0">Esta obra não tem categorias.</p>`}</div>
      ${(() => { const pp = pendAnteriores(N.obra, N.comp); return pp.length ? `<label class="switch" style="margin:-4px 0 12px"><span>Trazer ${plural(pp.length, 'pendência', 'pendências')} de ${mesCurto(addM(N.comp, -1))}<small class="muted" style="display:block;font-size:12px">${esc(pp.map(i => i.nome).join(', '))}</small></span><input type="checkbox" id="dTrazer" ${N.trazer ? 'checked' : ''}></label>` : ''; })()}` : ''}
    <button class="btn pri full lg" data-act="salvarND">${N.edit ? 'Salvar' : 'Criar ND'}</button>
    ${N.edit ? `<div style="margin-top:8px"><button class="btn danger full" data-act="excluirND">Excluir ND</button></div>` : ''}`);
}

/* ---------- etapas ---------- */
function aplicarEtapa(n, eid, em, pedido) {
  const pAnt = papel(n.etapa), pNovo = papel(eid), r = ultRodada(n);
  if (pAnt === 'resposta' && r && !r.resp) { r.resp = em; r.res = pNovo === 'correcao' ? 'correcao' : (etIdx(eid) > etIdx(n.etapa) ? 'ok' : null); if (!r.res) { delete r.resp; delete r.res; } }
  if (pNovo === 'correcao') {
    const ab = ultRodada(n);
    if (ab && ab.res === 'correcao' && ab.resp === em) ab.pedido = pedido || '';
    else n.rodadas.push({ id: uid(), env: null, resp: em, res: 'correcao', pedido: pedido || '' });
  }
  if (pNovo === 'resposta') n.rodadas.push({ id: uid(), env: em });
  if (pNovo === 'fim') { n.finAviso = Date.now() + 60e3; delete n.finOk; }
  n.hist.push({ id: uid(), etapa: eid, em, por: EU.uid, ...(pedido ? { obs: pedido } : {}) });
  n.etapa = eid;
  reg(`moveu para "${etNome(eid)}"${pedido ? ': ' + pedido : ''}`, n.id);
}
function irEtapa(nid, eid, conferido) {
  const n = nd(nid); if (!n || n.etapa === eid) return;
  const dv = !conferido && papel(eid) === 'resposta' && !foiEnviada(n) && desvioValor(n);
  if (dv) { confirmar(`O valor desta ND (${brl(n.valor)}) está ${txtDesvio(dv)} dos últimos ${dv.n} meses (${brl(dv.media)}). Avançar mesmo assim?`, 'Avançar', () => { closeSheet(); irEtapa(nid, eid, true); }, false); return; }
  if (papel(eid) === 'correcao') { formCorrecao(nid, eid); return; }
  const antes = structuredClone(n), nLog = S.log.length;
  aplicarEtapa(n, eid, nowStr());
  save(); render();
  toastAcao(etNome(eid), 'Desfazer', () => { Object.assign(n, antes); S.log.splice(nLog); save(); render(); });
}
function formCorrecao(nid, eid) {
  openSheet(`${cab('Correção solicitada')}
    <p class="hint" style="margin-top:-8px">${esc(ndTitulo(nd(nid)))}</p>
    <div class="field"><label for="cPed">O que pediram para corrigir?</label><textarea id="cPed" placeholder="Ex.: ajustar horas de equipamento do dia 12"></textarea></div>
    <div class="field"><label for="cEm">Quando</label><input id="cEm" type="datetime-local" value="${nowStr()}"></div>
    <button class="btn pri full lg" data-act="salvarCorrecao" data-id="${nid}|${eid}">Registrar correção</button>`, foco('cPed'));
}
function formHist(nid, hid) {
  const n = nd(nid), h = n && n.hist.find(x => x.id === hid); if (!h) return;
  openSheet(`${cab(esc(etNome(h.etapa)))}
    ${h.por ? `<p class="hint" style="margin-top:-8px">Registrado por ${esc(nomeU(h.por))}</p>` : ''}
    <div class="field"><label for="hEm">Data e hora</label><input id="hEm" type="datetime-local" value="${h.em}"></div>
    ${h.obs != null ? `<div class="field"><label for="hObs">Observação</label><textarea id="hObs">${esc(h.obs)}</textarea></div>` : ''}
    <button class="btn pri full lg" data-act="salvarHist" data-id="${nid}|${hid}">Salvar</button>
    <div style="margin-top:8px"><button class="btn danger full" data-act="excluirHist" data-id="${nid}|${hid}">Apagar registro</button></div>`);
}
function formRodada(nid, rid) {
  const n = nd(nid), r = n && n.rodadas.find(x => x.id === rid); if (!r) return;
  openSheet(`${cab(`${n.rodadas.indexOf(r) + 1}º envio`)}
    <div class="field"><label for="rEnv">Enviada à consorciada em</label><input id="rEnv" type="datetime-local" value="${r.env || ''}"></div>
    <div class="field"><span class="flabel">Resposta</span><div class="seg">${[['', 'Aguardando'], ['correcao', 'Pediu correção'], ['ok', 'Aprovou']].map(([k, t]) => `<button type="button" class="${(r.res || '') === k ? 'on' : ''}" data-act="rRes" data-id="${nid}|${rid}|${k}">${t}</button>`).join('')}</div></div>
    ${r.res ? `<div class="field"><label for="rResp">Data da resposta</label><input id="rResp" type="datetime-local" value="${r.resp || ''}"></div>` : ''}
    ${r.res === 'correcao' ? `<div class="field"><label for="rPed">O que pediram</label><textarea id="rPed">${esc(r.pedido || '')}</textarea></div>` : ''}
    <button class="btn pri full lg" data-act="salvarRodada" data-id="${nid}|${rid}">Salvar</button>
    <div style="margin-top:8px"><button class="btn danger full" data-act="excluirRodada" data-id="${nid}|${rid}">Apagar este envio</button></div>`);
}
let E = null;
function formEtapa(id) {
  const e = id ? etapa(id) : null;
  E = e ? { ...e } : { id: uid(), nome: '', papel: '', ord: Math.max(0, ...S.etapas.map(x => x.ord)) + 1, novo: true };
  drawEtapa();
}
function drawEtapa() {
  const uso = S.nds.filter(n => n.etapa === E.id).length;
  openSheet(`${cab(E.novo ? 'Nova etapa' : 'Editar etapa')}
    <div class="field"><label for="eNome">Nome</label><input id="eNome" value="${esc(E.nome)}" placeholder="Ex.: Conferência com o engenheiro"></div>
    <div class="field"><span class="flabel">Tipo</span><div class="seg">${PAPEIS.map(p => `<button type="button" class="${(E.papel || '') === p.id ? 'on' : ''}" data-act="ePapel" data-id="${p.id}">${p.nome}</button>`).join('')}</div></div>
    
    <button class="btn pri full lg" data-act="salvarEtapa">Salvar</button>
    ${!E.novo ? `<div style="margin-top:8px"><button class="btn danger full" data-act="excluirEtapa" ${uso ? 'disabled' : ''}>Excluir etapa</button></div>${uso ? `<p class="hint" style="margin-top:8px">Não dá para excluir: ${plural(uso, 'ND está', 'NDs estão')} nesta etapa agora.</p>` : ''}` : ''}`, foco('eNome'));
}

/* ---------- itens do checklist ---------- */
function formItem(nid, iid) {
  const n = nd(nid), it = n && n.itens.find(x => x.id === iid); if (!it) return;
  const nomes = [...new Set(S.nds.flatMap(x => x.itens.map(i => i.solPara)).filter(Boolean))];
  const ctx = nid + '_' + iid;
  openSheet(`${cab(esc(it.nome))}
    <p class="hint" style="margin-top:-8px">${esc(ndTitulo(n))} · ${nomeMes(n.comp)}</p>
    <div class="field"><span class="flabel">Situação</span><div class="seg">${ST.map(s => `<button type="button" class="${it.st === s.id ? 'on' : ''}" data-act="itSt" data-id="${nid}|${iid}|${s.id}">${s.nome}</button>`).join('')}</div></div>
    ${it.st === 'sol' ? `<div class="two"><div class="field"><label for="itPara">Solicitado a</label><input id="itPara" list="dlPara" value="${esc(it.solPara || '')}" placeholder="Nome" data-it="${nid}|${iid}"><datalist id="dlPara">${nomes.map(x => `<option value="${esc(x)}">`).join('')}</datalist></div>
      <div class="field"><label for="itSolEm">Em</label><input id="itSolEm" type="date" value="${it.solEm || todayStr()}" data-it="${nid}|${iid}"></div></div>` : ''}
    ${it.st === 'rec' ? `<div class="field"><label for="itRecEm">Recebido em</label><input id="itRecEm" type="date" value="${it.recEm || todayStr()}" data-it="${nid}|${iid}"></div>` : ''}
    ${it.st === 'lan' ? `<div class="field"><label for="itLanEm">Lançado em</label><input id="itLanEm" type="date" value="${it.lanEm || todayStr()}" data-it="${nid}|${iid}"></div>` : ''}
    <h4>Anotações deste item</h4>
    ${boxNota(ctx)}
    ${listaNotas(it.notas, ctx)}
    <div class="actions" style="margin-top:16px"><button class="btn" data-act="renItem" data-id="${nid}|${iid}">Renomear</button><button class="btn danger" data-act="remItem" data-id="${nid}|${iid}">Remover deste mês</button></div>`);
}
function formAddItem(nid) {
  const n = nd(nid), o = obra(n.obra), falta = (o ? o.cats : []).filter(c => !n.itens.some(i => i.cat === c.id));
  openSheet(`${cab('Adicionar item')}
    ${falta.length ? `<div class="field"><span class="flabel">Categorias da obra</span><div class="chips">${falta.map(c => `<button type="button" class="chip" data-act="addItemCat" data-id="${nid}|${c.id}">+ ${esc(c.nome)}</button>`).join('')}</div></div>` : ''}
    <div class="field"><label for="aiNome">Item avulso (só nesta ND)</label><input id="aiNome" placeholder="Ex.: Reembolso de pedágio"></div>
    <button class="btn pri full lg" data-act="addItemAvulso" data-id="${nid}">Adicionar</button>`);
}

/* ---------- anotações ---------- */
function alvoNotas(ctx) {
  const [nid, iid] = ctx.split('_'), n = nd(nid); if (!n) return null;
  if (!iid) return { n, arr: n.notas };
  const it = n.itens.find(x => x.id === iid); if (!it) return null;
  it.notas ??= []; return { n, it, arr: it.notas };
}
let NT0 = null;
function formNota(ctx, id) {
  const a = alvoNotas(ctx), x = a && a.arr.find(y => y.id === id); if (!x) return;
  NT0 = { txt: x.txt, tarefa: !!x.tarefa, data: x.data ?? null, hora: x.hora ?? null };
  openSheet(`${cab(x.tarefa ? 'Tarefa' : 'Anotação')}
    <p class="hint" style="margin-top:-8px">${esc(ndTitulo(a.n))}${a.it ? ' · ' + esc(a.it.nome) : ''}</p>
    <div class="field"><textarea id="ntTxt">${esc(x.txt)}</textarea></div>
    <label class="switch"><span>É tarefa</span><input type="checkbox" id="ntTar" ${x.tarefa ? 'checked' : ''}></label>
    <div class="two" id="ntQuando" ${x.tarefa ? '' : 'hidden'}><div class="field"><label for="ntData">Data</label><input id="ntData" type="date" value="${x.data || ''}"></div>
    <div class="field"><label for="ntHora">Hora (opcional)</label><input id="ntHora" type="time" value="${x.hora || ''}"></div></div>
    <p class="hint">${x.por ? `Criada por ${esc(nomeU(x.por))} em ` : 'Criada em '}${dmy(x.em)} às ${(x.em || '').slice(11, 16)}${x.feitoEm ? ` · concluída ${dmy(x.feitoEm)}${x.feitoPor ? ' por ' + esc(primeiro(x.feitoPor)) : ''}` : ''}</p>
    <button class="btn pri full lg" data-act="salvarNota" data-id="${ctx}|${id}">Salvar</button>
    <div style="margin-top:8px"><button class="btn danger full" data-act="excluirNota" data-id="${ctx}|${id}">Excluir</button></div>`);
}
function formNotaRapida() {
  const comp = compPadrao(), obras = obrasOrd();
  const nds = obras.map(o => ndDe(o.id, comp) || ndsObra(o.id)[0]).filter(Boolean);
  if (!nds.length) { toast('Crie uma ND primeiro'); return; }
  const atual = ui.view && ui.view.t === 'nd' ? ui.view.id : nds[0].id;
  if (!nds.some(n => n.id === atual) && nd(atual)) nds.unshift(nd(atual));
  openSheet(`${cab('Nova anotação')}
    <div class="field"><label for="qNd">Em qual ND</label><select id="qNd">${nds.map(n => `<option value="${n.id}" ${n.id === atual ? 'selected' : ''}>${esc(ndTitulo(n))} · ${mesCurto(n.comp)}</option>`).join('')}</select></div>
    <div class="field"><textarea id="qTxt" placeholder="Ex.: falar com o Fulano sobre a massa"></textarea></div>
    <label class="switch"><span>É tarefa</span><input type="checkbox" id="qTar" checked></label>
    <div class="two" id="qQuando"><div class="field"><label for="qData">Data</label><input id="qData" type="date" value="${todayStr()}"></div>
    <div class="field"><label for="qHora">Hora (opcional)</label><input id="qHora" type="time"></div></div>
    <button class="btn pri full lg" data-act="salvarNotaRapida">Salvar</button>`, foco('qTxt'));
}
function novaNota(arr, txt, tarefa, data, hora) {
  const x = { id: uid(), txt, em: nowStr(), por: EU.uid };
  if (tarefa) { x.tarefa = true; if (data) x.data = data; if (hora) x.hora = hora; }
  arr.push(x); return x;
}

/* ---------- ND recebida ---------- */
let RC = null;
const baseRec = r => ({ obra: r.obra, comp: r.comp, num: String(r.num ?? ''), receb: r.receb, emp: empRec(r), valor: r.valor ?? null, paga: r.paga ?? null });
function formRec(id, pre) {
  const r = id ? S.recs.find(x => x.id === id) : null;
  if (r) RC = { id: r.id, existe: true, base: baseRec(r) };
  else {
    const o = (pre && obra(pre.obra)) || obrasOrd()[0]; if (!o) { toast('Cadastre uma obra primeiro'); return; }
    RC = { id: uid(), existe: false, obra: o.id, emp: (pre && pre.emp) || (empresas(o)[0] || {}).id || '', comp: (pre && pre.comp) || compPadrao(), num: '', receb: todayStr(), hist: [] };
  }
  drawRec();
}
function lerRec() {
  if (!$('#rcObra')) return null;
  const pe = val('rcPaga');
  return { obra: val('rcObra'), comp: val('rcComp'), num: val('rcNum').trim(), receb: val('rcReceb'), emp: $('#rcEmp') ? val('rcEmp') : null,
    valorTxt: val('rcValor'), paga: $('#rcPagaOk').checked ? (pe || true) : null };
}
function drawRec() {
  const r = RC.existe ? S.recs.find(x => x.id === RC.id) : RC; if (!r) return;
  REDRAW = drawRec;
  const t = RC.tmp || {}, o = obra(t.obra || r.obra), emps = empresas(o);
  const empAt = t.emp && emps.some(e => e.id === t.emp) ? t.emp : (r.obra === o.id && (r.emp || empRec(r))) || (emps[0] || {}).id;
  const vTxt = t.valorTxt ?? valorTxt(r.valor), pg = 'paga' in t ? t.paga : r.paga;
  const prox = !RC.existe ? [] : ({ analise: ['revisao', 'aprovada'], revisao: ['analise'], aprovada: ['fin'], fin: [] })[r.st];
  const rot = { revisao: 'Pedi revisão', aprovada: 'Aprovei', analise: 'Recebi corrigida', fin: 'Enviei ao financeiro' };
  openSheet(`${cab(RC.existe ? 'ND recebida' : 'Registrar ND recebida')}
    ${RC.existe ? `<div style="margin:-6px 0 14px">${pillRec(r.st)}</div>` : ''}
    <div class="field"><label for="rcObra">Obra</label><select id="rcObra" data-redraw="rec">${obrasOrd().map(x => `<option value="${x.id}" ${x.id === o.id ? 'selected' : ''}>${esc(obraNome(x))}${x.consorciada ? ' · ' + esc(x.consorciada) : ''}</option>`).join('')}</select></div>
    <div class="two"><div class="field"><label for="rcComp">Competência</label><input id="rcComp" type="month" value="${t.comp || r.comp}"></div>
    <div class="field"><label for="rcNum">Número (opcional)</label><input id="rcNum" inputmode="numeric" value="${esc(t.num ?? r.num ?? '')}"></div></div>
    ${emps.length > 1 ? `<div class="field"><label for="rcEmp">Consorciada</label><select id="rcEmp">${emps.map(e => `<option value="${e.id}" ${e.id === empAt ? 'selected' : ''}>${esc(e.nome)}</option>`).join('')}</select></div>` : ''}
    <div class="field"><label for="rcReceb">Recebida em</label><input id="rcReceb" type="date" value="${t.receb || r.receb || todayStr()}"></div>
    <div class="two"><div class="field"><label for="rcValor">Valor (R$)</label><input id="rcValor" inputmode="decimal" value="${esc(vTxt)}" placeholder="0,00"></div>
    <div class="field"><label for="rcPaga">Paga em</label><input id="rcPaga" type="date" value="${typeof pg === 'string' ? pg : ''}"></div></div>
    <label class="switch" style="margin:-6px 0 8px"><span>Paga pela Versátil</span><input type="checkbox" id="rcPagaOk" ${pg ? 'checked' : ''}></label>
    ${RC.existe ? `<button class="btn full" data-act="salvarRec">Salvar dados</button>` : `<button class="btn pri full lg" data-act="salvarRec">Registrar</button>`}
    ${prox.length ? `<h4>Próximo passo</h4>
      <div class="two"><div class="field"><label for="rcData">Data</label><input id="rcData" type="date" value="${todayStr()}"></div><div></div></div>
      ${prox.includes('revisao') ? `<div class="field"><label for="rcObs">O que foi pedido para revisar (opcional)</label><textarea id="rcObs" style="min-height:60px"></textarea></div>` : ''}
      <div class="actions">${prox.map(st => `<button class="btn ${st === 'revisao' ? '' : 'pri'}" data-act="recPasso" data-id="${st}">${rot[st]}</button>`).join('')}</div>` : ''}
    ${RC.existe && r.hist.length ? `<h4>Histórico</h4><div class="lst">${[...r.hist].reverse().map(h => `<div class="r"><span>${h.st === 'analise' && h !== r.hist[0] ? 'Recebida corrigida' : esc(REC_ST[h.st].acao)}<small>${dmy(h.em)}${h.por ? ' · ' + esc(primeiro(h.por)) : ''}${h.obs ? ' · ' + esc(h.obs) : ''}</small></span>${h === recUlt(r) && r.hist.length > 1 ? `<button class="btn sm" data-act="recDesfazer" data-id="${h.id}">Desfazer</button>` : ''}</div>`).join('')}</div>` : ''}
    ${RC.existe ? `<h4>Arquivos</h4>${blocoArquivos('rec:' + r.id)}<div style="margin-top:12px"><button class="btn danger full" data-act="excluirRec">Excluir</button></div>` : ''}`);
  delete RC.tmp;
}

/* ---------- folga extra ---------- */
function formFolga() {
  openSheet(`${cab('Folga extra')}
    <div class="two"><div class="field"><label for="fgDe">De</label><input id="fgDe" type="date" value="${todayStr()}"></div><div class="field"><label for="fgAte">Até</label><input id="fgAte" type="date" value="${todayStr()}"></div></div>
    <div class="field"><label for="fgNome">Motivo</label><input id="fgNome" placeholder="Ex.: Recesso"></div>
    <button class="btn pri full lg" data-act="salvarFolga">Adicionar</button>`);
}

/* ---------- administração ---------- */
let UF = null;
function formUser(id) {
  const u = id ? usuario(id) : null;
  UF = u ? { ...u } : { id: uid(), nome: '', login: '', cargo: (cargos().find(c => c.id !== 'adm') || cargos()[0] || {}).id, novo: true };
  const souEu = UF.id === EU.uid;
  openSheet(`${cab(UF.novo ? 'Novo usuário' : 'Editar usuário')}
    <div class="field"><label for="ufNome">Nome</label><input id="ufNome" value="${esc(UF.nome)}" placeholder="Nome e sobrenome"></div>
    <div class="field"><label for="ufLogin">Usuário (login)</label><input id="ufLogin" autocapitalize="off" value="${esc(UF.login)}" placeholder="ex.: ana.souza"></div>
    <div class="field"><label for="ufCargo">Cargo</label><select id="ufCargo" ${souEu ? 'disabled' : ''}>${cargos().map(c => `<option value="${c.id}" ${c.id === UF.cargo ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}</select></div>
    
    <button class="btn pri full lg" data-act="salvarUser">${UF.novo ? 'Criar usuário' : 'Salvar'}</button>
    ${!UF.novo && !souEu ? `<div class="actions" style="margin-top:8px">
      ${UF.removido ? `<button class="btn" data-act="reativarUser" data-id="${UF.id}">Reativar</button>` : `<button class="btn danger" data-act="removerUser" data-id="${UF.id}">Remover acesso</button>`}
      ${UF.aprovado && !UF.removido ? `<button class="btn" data-act="reaprovar" data-id="${UF.id}">Exigir nova aprovação</button>` : ''}</div>` : ''}
    ${!UF.novo ? (() => { const l = S.aparelhos.filter(a => a.uid === UF.id && !a.fora).sort((a, b) => (b.em || '').localeCompare(a.em || ''));
      return l.length ? `<h4>Aparelhos conectados</h4><div class="lst">${l.map(a => `<div class="r"><span>${esc(a.nome)}${a.id === localStorage.getItem(KEY_DEV) ? ' (este)' : ''}<small>último uso ${relativo(a.em)}</small></span>${a.id !== localStorage.getItem(KEY_DEV) ? `<button class="btn sm danger" data-act="desconectar" data-id="${a.id}">Desconectar</button>` : ''}</div>`).join('')}</div>` : ''; })() : ''}
    ${!UF.novo ? `<p class="hint" style="margin-top:12px">Criado em ${dmy(UF.criado)}${UF.removido ? ' · acesso removido' : ''}</p>` : ''}`, UF.novo ? foco('ufNome') : null);
}
let CG = null;
function formCargo(id) {
  const c = id ? cargo(id) : null;
  CG = c ? structuredClone(c) : { id: uid(), nome: '', avisos: todosAvisos(false), novo: true };
  const uso = ativos().filter(u => u.cargo === CG.id).length;
  openSheet(`${cab(CG.novo ? 'Novo cargo' : 'Editar cargo')}
    <div class="field"><label for="cgNome">Nome do cargo</label><input id="cgNome" value="${esc(CG.nome)}" placeholder="Ex.: Financeiro"></div>
    ${CG.novo ? '' : `<div class="field"><label for="cgResp">Responsável do cargo</label><select id="cgResp"><option value="">Ninguém</option>${ativos().filter(u => u.cargo === CG.id).map(u => `<option value="${u.id}" ${CG.resp === u.id ? 'selected' : ''}>${esc(u.nome)}</option>`).join('')}</select></div>`}
    
    <button class="btn pri full lg" data-act="salvarCargo">Salvar</button>
    ${!CG.novo && CG.id !== 'adm' ? `<div style="margin-top:8px"><button class="btn danger full" data-act="excluirCargo" ${uso ? 'disabled' : ''}>Excluir cargo</button></div>${uso ? `<p class="hint" style="margin-top:8px">Não dá para excluir: ${plural(uso, 'pessoa está', 'pessoas estão')} neste cargo.</p>` : ''}` : ''}`, foco('cgNome'));
}
function formTrocarSenha() {
  openSheet(`${cab('Trocar senha da equipe')}
    <div class="note warn">Depois da troca, todos precisam entrar de novo com a senha nova. Quem estiver sem internet só vê a mudança quando reconectar.</div>
    <div class="field"><label for="tsNova">Senha nova</label><input id="tsNova" type="password" autocomplete="new-password"></div>
    <div class="field"><label for="tsNova2">Repita a senha nova</label><input id="tsNova2" type="password" autocomplete="new-password"></div>
    <button class="btn red full lg" data-act="trocarSenha" id="tsBtn">Trocar senha</button>`, foco('tsNova'));
}
let SC = null;
function formSenhaCargo(cid) {
  const c = cargo(cid); if (!c) return;
  SC = cid;
  const tem = !!portasInfo()[cid];
  openSheet(`${cab(`${tem ? 'Trocar' : 'Definir'} senha · ${esc(c.nome)}`)}
    ${tem && portasAtivas() ? `<div class="note warn">Quem entrou com a senha atual deste cargo sai do app e precisa entrar com a nova.</div>` : ''}
    <div class="field"><label for="scNova">Senha nova</label><input id="scNova" type="password" autocomplete="new-password"></div>
    <div class="field"><label for="scNova2">Repita a senha nova</label><input id="scNova2" type="password" autocomplete="new-password"></div>
    ${PK ? '' : `<div class="field"><label for="scAdm">Sua senha de administrador</label><input id="scAdm" type="password" autocomplete="current-password"></div>`}
    <button class="btn pri full lg" data-act="salvarSenhaCargo" id="scBtn">${tem ? 'Trocar senha' : 'Definir senha'}</button>`, foco('scNova'));
}
let PKFN = null;
function formPK(fn) {
  PKFN = fn;
  openSheet(`${cab('Senha de administrador')}
    <div class="field"><input id="pkSenha" type="password" autocomplete="current-password" placeholder="Senha de administrador"></div>
    <button class="btn pri full lg" data-act="pkOk" id="pkBtn">Continuar</button>`, foco('pkSenha'));
}
/* roda uma ação que precisa das chaves das portas; se faltarem neste aparelho, pede a senha de administrador antes */
async function comPK(fn) {
  try { return await fn(); }
  catch (e) { if (e.message === 'pk') { formPK(fn); return; } throw e; }
}
function formSenhaAdm() {
  openSheet(`${cab('Senha de administrador')}
    <div class="field"><label for="saAtual">Senha atual</label><input id="saAtual" type="password" autocomplete="current-password"></div>
    <div class="field"><label for="saNova">Senha nova</label><input id="saNova" type="password" autocomplete="new-password"></div>
    <div class="field"><label for="saNova2">Repita a senha nova</label><input id="saNova2" type="password" autocomplete="new-password"></div>
    <button class="btn pri full lg" data-act="trocarSenhaAdm" id="saBtn">Trocar</button>`, foco('saAtual'));
}
function formV1() {
  openSheet(`${cab('Trazer dados da v1')}
    <div class="field"><label for="v1Senha">Senha de sincronização da v1</label><input id="v1Senha" type="password" autocomplete="off"></div>
    <div class="field"><span class="flabel">Se já houver dados aqui</span><div class="seg" id="v1Modo"><button type="button" class="on" data-act="v1Modo" data-id="juntar">Juntar</button><button type="button" data-act="v1Modo" data-id="subst">Substituir</button></div></div>
    <button class="btn pri full lg" data-act="importarV1" id="v1Btn">Importar</button>
    <button class="btn full" data-act="importar">Escolher arquivo de backup</button>`, foco('v1Senha'));
}

/* ---------- Excel ---------- */
function formExcel() {
  const ate = compPadrao(), de = addM(ate, -5);
  openSheet(`${cab('Exportar para Excel')}
    <div class="two"><div class="field"><label for="xDe">Competência de</label><input id="xDe" type="month" value="${de}"></div><div class="field"><label for="xAte">até</label><input id="xAte" type="month" value="${ate}"></div></div>
    <button class="btn pri full lg" data-act="gerarExcel">Gerar planilha</button>`);
}

/* =========================================================
   NOTIFICAÇÕES (lacradas no aparelho, enviadas pelo servidor na hora marcada)
   ========================================================= */
const VAPID_PUB = 'BOyEVqV-CpRG9EPJ8v5ztO2SIZLvh2jnF3mk7hZrt515v3u_tRjsx_3dKdvjdHrrmeuvWwZ-dLd8wTIt1Gg79vs';
const MEU_EP = 'nds2.meuEndpoint', KEY_FILA = 'nds2.fila';
const pushOk = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ehIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
const b64uDec = t => { t = t.replace(/-/g, '+').replace(/_/g, '/'); return Uint8Array.from(atob(t + '='.repeat((4 - t.length % 4) % 4)), c => c.charCodeAt(0)); };
async function inscrever(pedir) {
  if (!pushOk() || !EU) return false;
  if (pedir) { if ((await Notification.requestPermission()) !== 'granted') return false; }
  else if (Notification.permission !== 'granted') return false;
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uDec(VAPID_PUB) });
  const j = sub.toJSON(), antigo = localStorage.getItem(MEU_EP);
  let mudou = false;
  if (antigo && antigo !== j.endpoint) { S.subs = S.subs.filter(x => x.ep !== antigo); mudou = true; }
  const ex = S.subs.find(x => x.ep === j.endpoint);
  if (ex && ex.uid !== EU.uid) { ex.uid = EU.uid; mudou = true; }
  if (!ex) {
    S.subs.push({ id: uid(), uid: EU.uid, ep: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, nome: `${nomeAparelho()} de ${primeiro(EU.uid)}`, desde: nowStr(), dev: meuAparelho() });
    mudou = true;
  }
  localStorage.setItem(MEU_EP, j.endpoint);
  if (mudou) save();
  return true;
}
async function selar(sub, msg) {
  const ua = b64uDec(sub.p256dh), auth = b64uDec(sub.auth);
  const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
  const hmac = async (k, d) => new Uint8Array(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', k, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), d));
  const kp = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, kp.privateKey, 256));
  const um = new Uint8Array([1]);
  const ikm = await hmac(await hmac(auth, ecdh), cat(enc.encode('WebPush: info\0'), ua, asPub, um));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, cat(enc.encode('Content-Encoding: aes128gcm\0'), um))).slice(0, 16);
  const nonce = (await hmac(prk, cat(enc.encode('Content-Encoding: nonce\0'), um))).slice(0, 12);
  const pt = cat(enc.encode(JSON.stringify(msg)), new Uint8Array([2]));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']), pt));
  const hdr = new Uint8Array(86); hdr.set(salt, 0); new DataView(hdr.buffer).setUint32(16, 4096); hdr[20] = 65; hdr.set(asPub, 21);
  return b64(cat(hdr, ct));
}
const quandoTs = (ds, hhmm) => new Date(`${ds}T${hhmm}`).getTime();
function resumoDia(d) {
  const comp = addM(d.slice(0, 7), -1), D = prazoData(comp), ob = obrasOrd();
  const falta = ob.filter(o => { const n = ndDe(o.id, comp); return !n || !foiEnviada(n); });
  const abertas = S.nds.filter(n => !concluida(n));
  const aguard = abertas.filter(n => papel(n.etapa) === 'resposta').length, corr = abertas.filter(n => papel(n.etapa) === 'correcao').length;
  const docs = abertas.reduce((a, n) => a + docsAtrasados(n, d).length, 0);
  const tar = tarefasAbertas(), atr = tar.filter(x => x.t.data && x.t.data <= d).length, amanha = tar.filter(x => x.t.data === addUteis(d, 1)).length;
  const p = [];
  if (falta.length) p.push(`${plural(falta.length, 'ND a enviar', 'NDs a enviar')} até ${dm(D)} (${falta.map(o => o.num).join(', ')})`);
  if (aguard) p.push(`${aguard} aguardando consorciada`);
  if (corr) p.push(`${corr} em correção`);
  if (docs) p.push(plural(docs, 'documento atrasado', 'documentos atrasados'));
  const recP = S.recs.filter(r => { const x = recParada(r, d); return x && x.dias; }).length;
  if (recP) p.push(plural(recP, 'ND recebida parada', 'NDs recebidas paradas'));
  if (atr) p.push(plural(atr, 'tarefa pendente', 'tarefas pendentes'));
  if (amanha) p.push(`${amanha} para o próximo dia útil`);
  return { title: 'Resumo do dia', body: p.length ? p.join(' · ') : 'Tudo em dia. Nenhuma pendência.', tag: 'resumo', url: './' };
}
function resumoSemana(d) {
  const comp = addM(d.slice(0, 7), -1), l = obrasOrd().map(o => ({ o, n: ndDe(o.id, comp) }));
  const env = l.filter(x => x.n && foiEnviada(x.n)), fim = l.filter(x => x.n && concluida(x.n)), falta = l.filter(x => !x.n || !foiEnviada(x.n));
  const corr = l.filter(x => x.n && papel(x.n.etapa) === 'correcao');
  let body = `Enviadas ${env.length} de ${l.length} · concluídas ${fim.length}`;
  if (corr.length) body += ` · em correção: ${corr.map(x => x.o.num).join(', ')}`;
  if (falta.length) body += ` · faltam: ${falta.map(x => x.o.num).join(', ')}`;
  return { title: `Semana: NDs de ${MESES[+comp.slice(5) - 1]}`, body, tag: 'semana', url: './' };
}
/* Avisos de acontecimento (enviada ao financeiro, ND aprovada, PDF anexado) ficam na fila até o servidor
   confirmar que recebeu. Se o aparelho estava sem internet, saem assim que a conexão volta. */
const KEY_DESDE = 'nds2.filaDesde';
let FILA_DESDE = 0; try { FILA_DESDE = +localStorage.getItem(KEY_DESDE) || 0; if (!FILA_DESDE) { FILA_DESDE = Date.now(); localStorage.setItem(KEY_DESDE, FILA_DESDE); } } catch (e) { FILA_DESDE = Date.now(); }
function horaEvento(at, ok, agora) {
  if (ok) return ok >= agora - 60e3 ? ok : null;
  if (at >= agora - 60e3) return at;
  if (at >= FILA_DESDE && at >= agora - 3 * 864e5) return agora;
  return null;
}
function filaPlana() {
  const c = cfg(), out = [], agora = Date.now(), hoje = todayStr(), fim = addD(hoje, 14);
  const add = (tipo, k, ds, hhmm, msg) => { const at = quandoTs(ds, hhmm); if (at >= agora - 60e3 && ds <= fim) out.push({ tipo, k, at, msg }); };
  for (let i = 0; i <= 14; i++) {
    const d = addD(hoje, i);
    if (util(d)) add('diario', 'r-' + d, d, c.diarioHora, resumoDia(d));
    if (dow(d) === +c.semDia) add('semanal', 's-' + d, d, c.semHora, resumoSemana(d));
  }
  for (const comp of [addM(hoje.slice(0, 7), -1), hoje.slice(0, 7)]) {
    const D = prazoData(comp), falta = obrasOrd().filter(o => { const n = ndDe(o.id, comp); return !n || !foiEnviada(n); });
    if (!falta.length) continue;
    const lista = falta.map(o => o.num).join(', ');
    if (c.avisoDias > 0) add('prazo', `p-${comp}-a`, subUteis(D, c.avisoDias), c.alertaHora, { title: `Prazo das NDs: dia ${dm(D)}`, body: `Faltam ${nUteis(c.avisoDias)}. Ainda não enviadas: obras ${lista}.`, tag: 'prazo', url: './' });
    add('prazo', `p-${comp}-d`, D, c.alertaHora, { title: 'Prazo das NDs é hoje', body: `Ainda não enviadas: obras ${lista}.`, tag: 'prazo', url: './' });
  }
  for (const n of S.nds) {
    const url = `./?nd=${n.id}`;
    if (concluida(n)) {
      const at = n.finAviso && horaEvento(n.finAviso, n.finOk, agora);
      if (at) out.push({ tipo: 'fin', k: `f-${n.id}-${n.finAviso}`, at, ev: [['nds', n.id, 'finOk']], msg: { title: `${ndTitulo(n)} enviada ao financeiro`, body: `Competência ${nomeMes(n.comp)}.`, tag: 'fin-' + n.id, url } });
      continue;
    }
    if (papel(n.etapa) === 'resposta') {
      const r = ultRodada(n);
      if (r && r.env && !r.resp) add('resp', `r-${n.id}-${r.id}`, addUteis(r.env.slice(0, 10), c.respDias), c.alertaHora, { title: ndTitulo(n), body: `Consorciada sem resposta há ${plural(c.respDias, 'dia útil', 'dias úteis')}.`, tag: 'resp-' + n.id, url });
    }
    for (const it of n.itens) if (it.st === 'sol' && it.solEm)
      add('doc', `d-${it.id}-${it.solEm}`, addUteis(it.solEm, c.docDias), c.alertaHora, { title: `${obraNome(obra(n.obra))} · ${it.nome}`, body: `Solicitado${it.solPara ? ' a ' + it.solPara : ''} há ${plural(c.docDias, 'dia útil', 'dias úteis')} e ainda não recebido.`, tag: 'doc-' + it.id, url });
  }
  for (const r of S.recs) {
    const p = recParada(r); if (!p) continue;
    const o = obra(r.obra), txt = { analise: 'em análise', revisao: 'aguardando a revisão da consorciada', aprovada: 'aprovada e ainda não enviada ao financeiro' }[r.st];
    add('rec', `rc-${r.id}-${r.st}-${p.desde}`, p.lim, c.alertaHora, { title: `${obraNome(o)} · ND recebida${r.num ? ' ' + r.num : ''}`, body: `Está ${txt} há ${plural(c.recDias, 'dia útil', 'dias úteis')}.`, tag: 'rec-' + r.id, url: `./?rec=${r.id}` });
  }
  const apv = new Map();
  const poe = (ref, orig, quando, troca, ev) => { const p = apv.get(ref); if (!p) apv.set(ref, { orig, at: quando, troca, ev: [ev] }); else { p.ev.push(ev); if (orig > p.orig) Object.assign(p, { orig, at: quando, troca }); } };
  for (const a of S.anexos) if (a.aviso) { const q = horaEvento(a.aviso, a.avisoOk, agora); if (q) poe(a.ref, a.aviso, q, !!a.troca, ['anexos', a.id, 'avisoOk']); }
  for (const [pre, col] of [['nd:', 'nds'], ['rec:', 'recs'], ['g:', 'grade']]) for (const x of S[col])
    if (x.aprovAviso) { const q = horaEvento(x.aprovAviso, x.aprovOk, agora); if (q) poe(pre + x.id, x.aprovAviso, q, false, [col, x.id, 'aprovOk']); }
  for (const [ref, { orig, at, troca, ev }] of apv) {
    const al = alvoDoRef(ref), o = al && obra(al.oid); if (!o || stRef(ref, al.x) !== 'aprov' || !anexosDe(ref).length) continue;
    const x = al.x, num = x.num || '';
    out.push({ tipo: 'aprov', k: `ap-${ref}-${orig}`, at, ev, msg: {
      title: `${troca ? 'ND aprovada corrigida' : 'Nova ND aprovada'} · ${obraNome(o)}`,
      body: `Empresa: ${empNome(o, al.emp)} · ${num ? 'ND ' + num + ' · ' : ''}competência ${mesCurto(al.comp)}${x.valor != null && !cfg().notifSemValor ? ' · ' + brl(x.valor) : ''}. PDF na Status.`,
      tag: 'aprov-' + ref, url: ref.startsWith('nd:') ? `./?nd=${ref.slice(3)}` : ref.startsWith('rec:') ? `./?rec=${ref.slice(4)}` : './' } });
  }
  for (const { t, n, it } of tarefasAbertas()) if (t.data)
    add('tarefa', `t-${t.id}-${t.data}-${t.hora || ''}`, t.data, t.hora || c.alertaHora, { title: t.txt.length > 70 ? t.txt.slice(0, 68) + '…' : t.txt, body: `Tarefa${t.hora ? ' às ' + t.hora : ' para hoje'} · ${ndTitulo(n)}${it ? ' · ' + it.nome : ''}`, tag: 'tar-' + t.id, url: `./?nd=${n.id}` });
  return out.sort((a, b) => a.at - b.at).slice(0, 80);
}
// Para quem vai cada aviso: depende do cargo de quem é dono do aparelho.
function recebe(sub, tipo) {
  const u = usuario(sub.uid); if (!u || u.removido || !u.aprovado) return false;
  if (tipo === 'teste') return true;
  const c = cargo(u.cargo); return !!(c && c.avisos && c.avisos[tipo]);
}
let filaTimer = null;
function agendarFila(ms = 3000) { if (!SY || !EU) return; clearTimeout(filaTimer); filaTimer = setTimeout(() => enviarFila().catch(() => {}), ms); }
async function enviarFila(forcar, extra) {
  if (!SY || !EU) return;
  const plano = filaPlana(); if (extra) plano.push(...extra);
  const subs = S.subs || [];
  const assin = await hexDe(enc.encode(JSON.stringify([plano, subs.map(x => x.ep + x.uid), usuarios(), cargos()])), 'fila');
  let ant = {}; try { ant = JSON.parse(localStorage.getItem(KEY_FILA)) || {}; } catch (e) {}
  if (!forcar && ant.h === assin && Date.now() - (ant.t || 0) < 6 * 3600e3) return;
  const items = [];
  for (const it of plano) for (const x of subs) if ((!it.so || it.so === x.uid) && recebe(x, it.tipo)) items.push({ k: it.k + '|' + x.id, at: it.at, ep: x.ep, b: await selar(x, it.msg) });
  const r = await fetch(`${SYNC_URL}/a/${SY.id}`, { method: 'PUT', cache: 'no-store', headers: { Authorization: 'Bearer ' + SY.tok, 'Content-Type': 'application/json' }, body: JSON.stringify({ items }) });
  if (!r.ok) throw new Error('fila ' + r.status);
  const j = await r.json();
  // o servidor confirmou: marca os avisos de acontecimento como entregues (com a hora combinada)
  let marcou = false;
  for (const it of plano) for (const [col, id, campo] of it.ev || []) { const x = S[col].find(y => y.id === id); if (x && x[campo] !== it.at) { x[campo] = it.at; marcou = true; } }
  if (marcou) save();
  if (j.gone && j.gone.length) { const n = S.subs.length; S.subs = S.subs.filter(x => !j.gone.includes(x.ep)); if (S.subs.length !== n) save(); }
  localStorage.setItem(KEY_FILA, JSON.stringify({ h: assin, t: Date.now() }));
}

/* =========================================================
   EXCEL (.xlsx gerado no próprio aparelho)
   ========================================================= */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = u8 => { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function zipar(arquivos) {
  const partes = [], central = []; let off = 0;
  for (const { nome, dados } of arquivos) {
    const nb = enc.encode(nome), crc = crc32(dados), h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint32(14, crc, true);
    h.setUint32(18, dados.length, true); h.setUint32(22, dados.length, true); h.setUint16(26, nb.length, true);
    partes.push(new Uint8Array(h.buffer), nb, dados);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint32(16, crc, true);
    c.setUint32(20, dados.length, true); c.setUint32(24, dados.length, true); c.setUint16(28, nb.length, true); c.setUint32(42, off, true);
    central.push(new Uint8Array(c.buffer), nb);
    off += 30 + nb.length + dados.length;
  }
  const tam = central.reduce((a, x) => a + x.length, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, arquivos.length, true); e.setUint16(10, arquivos.length, true); e.setUint32(12, tam, true); e.setUint32(16, off, true);
  return new Blob([...partes, ...central, new Uint8Array(e.buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
const xesc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
const colL = i => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
const serial = ds => (Date.UTC(+ds.slice(0, 4), +ds.slice(5, 7) - 1, +ds.slice(8, 10)) - Date.UTC(1899, 11, 30)) / 864e5;
function planilha(cabs, linhas, larg) {
  const cel = (v, r, c) => {
    const ref = colL(c) + r;
    if (v == null || v === '') return '';
    if (typeof v === 'object' && v.d) return `<c r="${ref}" s="1"><v>${serial(v.d)}</v></c>`;
    if (typeof v === 'number' && isFinite(v)) return `<c r="${ref}"><v>${v}</v></c>`;
    return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xesc(v)}</t></is></c>`;
  };
  const rows = [`<row r="1">${cabs.map((h, c) => `<c r="${colL(c)}1" s="2" t="inlineStr"><is><t>${xesc(h)}</t></is></c>`).join('')}</row>`,
    ...linhas.map((l, i) => `<row r="${i + 2}">${l.map((v, c) => cel(v, i + 2, c)).join('')}</row>`)];
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${larg.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.join('')}</sheetData></worksheet>`;
}
function gerarXlsx(abas) {
  const ct = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${abas.map((a, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`;
  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
  const wb = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${abas.map((a, i) => `<sheet name="${xesc(a.nome)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`;
  const wbr = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${abas.map((a, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${abas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
  const st = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts><fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><i/><sz val="10"/><color rgb="FF6B6E76"/><name val="Calibri"/></font></fonts><fills count="7"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE3262B"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDCE6F7"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDDF1E4"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFDE7CC"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF9D3D3"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="15"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="4" fontId="0" fillId="3" borderId="0" xfId="0" applyNumberFormat="1" applyFill="1"/><xf numFmtId="4" fontId="0" fillId="4" borderId="0" xfId="0" applyNumberFormat="1" applyFill="1"/><xf numFmtId="4" fontId="0" fillId="5" borderId="0" xfId="0" applyNumberFormat="1" applyFill="1"/><xf numFmtId="4" fontId="0" fillId="6" borderId="0" xfId="0" applyNumberFormat="1" applyFill="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="0" fillId="3" borderId="0" xfId="0" applyFill="1"/><xf numFmtId="0" fontId="0" fillId="4" borderId="0" xfId="0" applyFill="1"/><xf numFmtId="0" fontId="0" fillId="5" borderId="0" xfId="0" applyFill="1"/><xf numFmtId="0" fontId="0" fillId="6" borderId="0" xfId="0" applyFill="1"/><xf numFmtId="4" fontId="2" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/><xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  return zipar([
    { nome: '[Content_Types].xml', dados: enc.encode(ct) }, { nome: '_rels/.rels', dados: enc.encode(rels) },
    { nome: 'xl/workbook.xml', dados: enc.encode(wb) }, { nome: 'xl/_rels/workbook.xml.rels', dados: enc.encode(wbr) },
    { nome: 'xl/styles.xml', dados: enc.encode(st) },
    ...abas.map((a, i) => ({ nome: `xl/worksheets/sheet${i + 1}.xml`, dados: enc.encode(a.xml || planilha(a.cab, a.linhas, a.larg)) })),
  ]);
}
const dt = ts => ts ? { d: ts.slice(0, 10) } : '';
function dadosExcel(de, ate) {
  const nds = S.nds.filter(n => n.comp >= de && n.comp <= ate).sort((a, b) => a.comp.localeCompare(b.comp) || String(obra(a.obra)?.num).localeCompare(String(obra(b.obra)?.num), 'pt-BR', { numeric: true }));
  const recs = S.recs.filter(r => r.comp >= de && r.comp <= ate).sort((a, b) => a.comp.localeCompare(b.comp) || (a.receb || '').localeCompare(b.receb || ''));
  const emit = nds.map(n => {
    const o = obra(n.obra) || {}, env = primEnvio(n), apr = (n.rodadas.filter(r => r.res === 'ok').pop() || {}).resp, fim = dataFim(n);
    const ult = n.rodadas.filter(r => r.res === 'correcao').map(r => r.pedido).filter(Boolean).join(' | ');
    return [o.num, o.consorcio, o.consorciada, n.num, mesCurto(n.comp), etNome(n.etapa), nomeU(respND(n)), dt(n.criada || (n.hist[0] || {}).em), { d: prazoData(n.comp) }, dt(env),
      env ? (env <= prazoData(n.comp) ? 'Sim' : 'Não') : '', n.rodadas.filter(r => r.res === 'correcao').length, dt(apr), dt(fim), env && fim ? uteisEntre(env, fim) : '',
      `${n.itens.filter(i => i.st === 'lan' || i.st === 'na').length}/${n.itens.length}`, ult, n.valor ?? '', ST_CEL[stND(n)].nome, typeof n.paga === 'string' ? { d: n.paga } : ''];
  });
  const rec = recs.map(r => {
    const o = obra(r.obra) || {}, apr = recEm(r, 'aprovada'), fin = recEm(r, 'fin');
    return [o.num, o.consorcio, o.consorciada, r.num, mesCurto(r.comp), REC_ST[r.st].nome, dt(r.receb), r.hist.filter(h => h.st === 'revisao').length, dt(apr), dt(fin),
      r.receb && apr ? uteisEntre(r.receb, apr) : '', r.hist.filter(h => h.obs).map(h => h.obs).join(' | '), empNome(o, empRec(r)), r.valor ?? '', ST_CEL[stRec(r)].nome, typeof r.paga === 'string' ? { d: r.paga } : ''];
  });
  const tar = todasTarefas().filter(x => x.n.comp >= de && x.n.comp <= ate).sort(ordTar).map(({ t, n, it }) => [obra(n.obra)?.num, n.num, mesCurto(n.comp), it ? it.nome : '', t.txt, t.por ? nomeU(t.por) : '', dt(t.data), t.feito ? 'Sim' : 'Não', dt(t.feitoEm)]);
  return [
    { nome: 'NDs emitidas', cab: ['Obra', 'Consórcio', 'Consorciada', 'ND', 'Competência', 'Etapa atual', 'Responsável', 'Criada em', 'Prazo de envio', '1º envio à consorciada', 'Enviada no prazo', 'Correções', 'Aprovada em', 'Enviada ao financeiro', 'Dias úteis envio→financeiro', 'Checklist', 'Correções pedidas', 'Valor (R$)', 'Status', 'Paga em'], linhas: emit, larg: [8, 24, 24, 7, 11, 24, 18, 12, 13, 13, 10, 10, 12, 13, 12, 10, 50, 15, 22, 12] },
    { nome: 'NDs recebidas', cab: ['Obra', 'Consórcio', 'Consorciada', 'ND', 'Competência', 'Situação', 'Recebida em', 'Revisões', 'Aprovada em', 'Enviada ao financeiro', 'Dias úteis até aprovar', 'Revisões pedidas', 'Consorciada da ND', 'Valor (R$)', 'Status', 'Paga em'], linhas: rec, larg: [8, 24, 24, 7, 11, 20, 12, 9, 12, 13, 12, 50, 18, 15, 22, 12] },
    { nome: 'Tarefas', cab: ['Obra', 'ND', 'Competência', 'Item', 'Tarefa', 'Criada por', 'Data', 'Feita', 'Feita em'], linhas: tar, larg: [8, 7, 11, 18, 60, 16, 12, 7, 12] },
  ];
}
function baixar(blob, nome) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
async function baixarExcel() {
  const de = val('xDe'), ate = val('xAte');
  if (!de || !ate || de > ate) { toast('Confira o período'); return; }
  const abas = dadosExcel(de, ate);
  if (!abas[0].linhas.length && !abas[1].linhas.length) { toast('Nenhuma ND nesse período'); return; }
  const blob = gerarXlsx(abas), nome = `NDs Versatil ${de}${de !== ate ? ' a ' + ate : ''}.xlsx`;
  const file = new File([blob], nome, { type: blob.type });
  try { if (ehIOS && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); closeSheet(); return; } }
  catch (e) { if (e.name === 'AbortError') return; }
  baixar(blob, nome); closeSheet(); toast('Planilha gerada');
}

/* ---------- backup ---------- */
async function exportar() {
  if (!souAdm()) { toast('Só o administrador faz backup'); return; }
  const { del, subs, sis, pedidos, acessos, aparelhos, ...limpo } = S;
  try { toast('Juntando as mensagens do chat…'); limpo.chatMsgs = await coletarChat(); } catch (e) { toast('Backup sem as mensagens do chat (sem conexão)'); }
  const nome = `nds-backup-${todayStr()}.json`;
  const blob = new Blob([JSON.stringify(limpo, null, 2)], { type: 'application/json' });
  const file = new File([blob], nome, { type: 'application/json' });
  try { if (ehIOS && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Backup NDs' }); backupFeito(); return; } }
  catch (e) { if (e.name === 'AbortError') return; }
  baixar(blob, nome); backupFeito();
}
function backupFeito() { S.ultimoBackup = todayStr(); if (souAdm()) { cfgRef().ultBackup = todayStr(); save(); } else persistir(); render(); toast('Backup exportado'); }
const ultBackup = () => [S.ultimoBackup || '', cfg().ultBackup || ''].sort().pop();
function importarArquivo(file) {
  if (!souAdm()) { toast('Só o administrador importa dados'); return; }
  const rd = new FileReader();
  rd.onload = () => {
    try {
      const d = JSON.parse(rd.result);
      if (!d || !Array.isArray(d.nds) || !Array.isArray(d.obras)) throw 0;
      const subst = (UI_V1 || 'juntar') === 'subst';
      confirmar(`${subst ? 'Substituir os dados atuais pelos' : 'Juntar aos dados atuais os'} do arquivo (${plural(d.obras.length, 'obra')}, ${plural(d.nds.length, 'ND')}, ${plural((d.recs || []).length, 'recebida')}, ${plural((d.grade || []).length, 'mês do histórico', 'meses do histórico')}, ${plural((d.anexos || []).length, 'PDF')})?`, subst ? 'Substituir' : 'Juntar', () => {
        const r = importarDados(d, subst); closeSheet(); render(); toast(`Importado: ${plural(r.obras, 'obra')}, ${plural(r.nds, 'ND')}, ${plural(r.recs, 'recebida')}, ${plural(r.grade, 'mês do histórico', 'meses do histórico')}, ${plural(r.anexos, 'PDF')}`);
      }, subst);
    } catch (e) { toast('Este arquivo não é um backup do app de NDs'); }
  };
  rd.readAsText(file);
}

let tT, ACAO = null;
function toastAcao(msg, label, fn) {
  const t = $('#toast'); ACAO = fn; t.innerHTML = `<span>${esc(msg)}</span><button data-act="toastAcao">${esc(label)}</button>`;
  t.classList.add('show', 'acao'); clearTimeout(tT); tT = setTimeout(() => { t.classList.remove('show', 'acao'); ACAO = null; }, 5000);
}
function toast(msg) { const t = $('#toast'); t.classList.remove('acao'); ACAO = null; t.textContent = msg; t.classList.add('show'); clearTimeout(tT); tT = setTimeout(() => t.classList.remove('show'), 2400); }

/* =========================================================
   STATUS (grade de valores e situação por obra, empresa e mês)
   ========================================================= */
const ST_CEL = {
  aguard: { nome: 'Aguardando envio', curto: 'Aguardando' },
  env: { nome: 'Enviada, não aprovada', curto: 'Enviada' },
  aprov: { nome: 'Aprovada, não paga', curto: 'Aprovada' },
  paga: { nome: 'Aprovada e paga', curto: 'Paga' },
};
const ORD_CEL = ['aguard', 'env', 'aprov', 'paga'];
const brl = v => (v == null || isNaN(v)) ? '—' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
function compacto(v) {
  if (v == null || isNaN(v)) return '';
  const a = Math.abs(v);
  if (a < 0.01) return '0';
  if (a >= 1e6) return (v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' mi';
  if (a >= 1e3) return (v / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: a >= 1e5 ? 0 : 1 }) + ' mil';
  return Math.round(v).toLocaleString('pt-BR');
}
/* Lê o valor digitado. Aceita 1.500 / 1.500,00 / 1500,5 / 1,500.00. Ponto seguido de 3 dígitos é milhar.
   Valor negativo, mais de 2 casas decimais ou formato estranho viram NaN (o app mostra "Valor inválido"). */
function lerValor(s) {
  s = String(s ?? '').replace(/R\$|\s| /g, '');
  if (!s) return null;
  if (!/^[\d.,]+$/.test(s) || !/\d/.test(s)) return NaN;
  const nP = (s.match(/\./g) || []).length, nV = (s.match(/,/g) || []).length;
  let dec = null;
  if (nP && nV) dec = s.lastIndexOf(',') > s.lastIndexOf('.') ? ',' : '.';
  else if (nV) dec = nV === 1 ? ',' : null;
  else if (nP) dec = nP === 1 && !/^\d{1,3}\.\d{3}$/.test(s) ? '.' : null;
  const mil = dec === ',' ? '.' : dec === '.' ? ',' : (nV ? ',' : '.');
  const i = dec ? s.lastIndexOf(dec) : s.length, int = s.slice(0, i), frac = dec ? s.slice(i + 1) : '';
  if (!/^\d{0,2}$/.test(frac)) return NaN;
  const m = mil === '.' ? /^(\d{1,3}(\.\d{3})+|\d*)$/ : /^(\d{1,3}(,\d{3})+|\d*)$/;
  if (!m.test(int) || (!int && !frac)) return NaN;
  const v = Number((int.split(mil).join('') || '0') + '.' + (frac || '0'));
  return isFinite(v) ? Math.round(v * 100) / 100 : NaN;
}
const PRECISOES = [['exato', 'Exato'], ['inteiro', 'Sem centavos'], ['resumido', 'Resumido']];
let PREC = (() => { try { return localStorage.getItem('nds2.stPrec') || 'exato'; } catch (e) { return 'exato'; } })();
function valorCel(v) {
  if (v == null || isNaN(v)) return '';
  if (PREC === 'resumido') return compacto(v);
  if (PREC === 'inteiro') return Math.round(v).toLocaleString('pt-BR');
  return Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
const valorTxt = v => v == null ? '' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pagaTxt = p => p === true ? 'Paga' : p ? `Paga em ${dmy(p)}` : '';

/* consorciadas de cada obra (uma obra pode ter várias) */
const empId = nome => 'c-' + norm(nome).replace(/[^a-z0-9]+/g, '');
const empresas = o => (o && o.empresas) || [];
const empNome = (o, id) => id === 'v' ? 'Versátil' : ((empresas(o).find(e => e.id === id) || {}).nome || 'Consorciada');
const empRec = r => r.emp || ((empresas(obra(r.obra))[0]) || {}).id || '';

/* situação de cada ND, sempre calculada a partir do andamento dela */
function stND(n) {
  if (n.paga) return 'paga';
  const p = papel(n.etapa);
  if (p === 'fim') return 'aprov';
  if (p === 'resposta' || p === 'correcao') return 'env';
  const iR = etapas().findIndex(e => e.papel === 'resposta');
  if (iR >= 0 && etIdx(n.etapa) > iR) return 'aprov';
  return foiEnviada(n) ? 'env' : 'aguard';
}
const stRec = r => r.paga ? 'paga' : (r.st === 'aprovada' || r.st === 'fin') ? 'aprov' : 'env';
const gradeId = (oid, emp, comp) => `${oid}~${emp}~${comp}`;
const gradeDe = (oid, emp, comp) => S.grade.find(g => g.id === gradeId(oid, emp, comp));
const recDe = (oid, emp, comp) => S.recs.find(r => r.obra === oid && r.comp === comp && empRec(r) === emp);
function celula(oid, emp, comp) {
  if (emp === 'v') {
    const n = ndDe(oid, comp);
    if (n) return { tipo: 'nd', obj: n, st: stND(n), valor: n.valor, ref: 'nd:' + n.id };
  } else {
    const r = recDe(oid, emp, comp);
    if (r) return { tipo: 'rec', obj: r, st: stRec(r), valor: r.valor, ref: 'rec:' + r.id };
  }
  const g = gradeDe(oid, emp, comp);
  if (g) return { tipo: 'grade', obj: g, st: g.st, valor: g.valor, ref: 'g:' + g.id };
  if (emp === 'v' && comp === compPadrao()) return { tipo: 'vazio', st: 'aguard', valor: null, ref: null };
  return { tipo: 'vazio', st: null, valor: null, ref: null };
}
const linhasStatus = () => obrasOrd().map(o => ({ o, emps: ['v', ...empresas(o).map(e => e.id)] }));
/* ---------- filtros da aba Status ---------- */
const FILTRO_ST = [['aguard', 'Aguardando envio'], ['env', 'Enviada'], ['aprov', 'Aprovada, não paga'], ['paga', 'Paga']];
function limitesComp() {
  let min = compPadrao(), max = compPadrao();
  for (const x of [...S.nds, ...S.recs, ...S.grade]) if (x.comp) { if (x.comp < min) min = x.comp; if (x.comp > max) max = x.comp; }
  return { min, max };
}
function periodoStatus() {
  let de = ui.stDe || addM(compPadrao(), -11), ate = ui.stAte || compPadrao();
  if (de > ate) [de, ate] = [ate, de];
  return { de, ate };
}
function mesesStatus() {
  const { de, ate } = periodoStatus(), out = [];
  for (let m = de, g = 0; m <= ate && g < 240; m = addM(m, 1), g++) out.push(m);
  return out;
}
const stSel = () => ui.stSts || [];
const passaSt = st => !!st && (!stSel().length || stSel().includes(st));
const linhasFiltradas = () => linhasStatus().filter(({ o }) => !ui.stObra || o.id === ui.stObra)
  .map(({ o, emps }) => ({ o, emps: ui.stEmp ? emps.filter(e => e === ui.stEmp) : emps })).filter(x => x.emps.length);
/* empresas para o filtro: Versátil e as consorciadas (das obras filtradas), sem repetir nome */
function empresasFiltro() {
  const m = new Map();
  for (const o of obrasOrd()) if (!ui.stObra || o.id === ui.stObra) for (const e of empresas(o)) if (!m.has(e.id)) m.set(e.id, e.nome);
  return [['v', 'Versátil'], ...[...m].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'))];
}
const nomeEmpFiltro = id => (empresasFiltro().find(e => e[0] === id) || [, ''])[1];
/* parte do nome dos arquivos baixados com os filtros de obra e empresa */
const nomeFiltros = () => `${ui.stObra ? obraNome(obra(ui.stObra)) + ' ' : ''}${ui.stEmp ? nomeEmpFiltro(ui.stEmp).replace(/[\\/:*?"<>|]/g, '-') + ' ' : ''}`;
function somaStatus() {
  const t = { receber: 0, nReceber: 0, pagar: 0, nPagar: 0, env: 0, aguard: 0, totV: 0, nTotV: 0, totC: 0, nTotC: 0 };
  for (const { o, emps } of linhasFiltradas()) for (const emp of emps) for (const comp of mesesStatus()) {
    const c = celula(o.id, emp, comp);
    if (!passaSt(c.st)) continue;
    if (c.valor != null) { if (emp === 'v') { t.totV += c.valor; t.nTotV++; } else { t.totC += c.valor; t.nTotC++; } }
    if (c.st === 'aprov') { if (emp === 'v') { t.receber += c.valor || 0; t.nReceber++; } else { t.pagar += c.valor || 0; t.nPagar++; } }
    if (c.st === 'env') t.env++;
    if (c.st === 'aguard') t.aguard++;
  }
  return t;
}
function anosStatus() {
  const a = new Set([+compPadrao().slice(0, 4)]);
  for (const x of [...S.nds, ...S.recs, ...S.grade]) if (x.comp) a.add(+x.comp.slice(0, 4));
  return [...a].sort((x, y) => y - x);
}
function presetAtivo() {
  const { de, ate } = periodoStatus(), lim = limitesComp(), ano = compPadrao().slice(0, 4);
  if (de === addM(compPadrao(), -11) && ate === compPadrao()) return '12';
  if (de === lim.min && ate === lim.max) return 'tudo';
  if (de === ano + '-01' && ate === ano + '-12') return 'ano';
  return '';
}
function anosFaixa() {
  const l = limitesComp(), a0 = Math.min(+l.min.slice(0, 4), +compPadrao().slice(0, 4) - 1), a1 = Math.max(+l.max.slice(0, 4), +compPadrao().slice(0, 4) + 1), out = [];
  for (let a = a0; a <= a1; a++) out.push(a);
  return out;
}
const modoPer = () => ui.stModo || 'mes';
function campoPeriodo(de, ate) {
  const anos = anosFaixa();
  const selAno = (sel, v) => `<select data-sel="${sel}" aria-label="Ano">${anos.map(a => `<option value="${a}" ${+v === a ? 'selected' : ''}>${a}</option>`).join('')}</select>`;
  const selMes = (sel, v) => `<select data-sel="${sel}" aria-label="Mês">${MES_CURTO.map((m, i) => `<option value="${String(i + 1).padStart(2, '0')}" ${+v === i + 1 ? 'selected' : ''}>${m}</option>`).join('')}</select>`;
  if (modoPer() === 'ano') return `<div class="per"><span>de</span>${selAno('stAnoDe', de.slice(0, 4))}<span>até</span>${selAno('stAnoAte', ate.slice(0, 4))}</div>`;
  return `<div class="per"><span class="grp2">${selMes('stDeM', de.slice(5))}${selAno('stDeA', de.slice(0, 4))}</span><span>até</span><span class="grp2">${selMes('stAteM', ate.slice(5))}${selAno('stAteA', ate.slice(0, 4))}</span></div>`;
}
const filtrosAtivos = () => !!(ui.stObra || ui.stEmp || stSel().length || ui.stDe || ui.stAte);
function descFiltros() {
  const { de, ate } = periodoStatus(), p = [];
  p.push(ui.stObra ? obraNome(obra(ui.stObra)) : 'Todas as obras');
  p.push(ui.stEmp ? nomeEmpFiltro(ui.stEmp) : 'Todas as empresas');
  p.push(`${mesCurto(de)} a ${mesCurto(ate)}`);
  p.push(stSel().length ? stSel().map(k => ST_CEL[k].nome).join(', ') : 'Todas as situações');
  return p.join(' · ');
}
function vStatus() {
  if (ui.stObra && !obra(ui.stObra)) ui.stObra = '';
  if (ui.stEmp && !empresasFiltro().some(e => e[0] === ui.stEmp)) ui.stEmp = '';
  const meses = mesesStatus(), t = somaStatus(), atual = compPadrao(), linhas = linhasFiltradas(), { de, ate } = periodoStatus(), pa = presetAtivo();
  if (!linhasStatus().length) return `<div class="ph"><div><h1>Status</h1></div></div><div class="card"><div class="empty">Nenhuma obra cadastrada.</div></div>`;
  const legenda = ORD_CEL.map(k => `<span class="lg"><i class="sw ${k}"></i>${ST_CEL[k].nome}</span>`).join('');
  const presets = [['12', 'Últimos 12 meses'], ['ano', 'Este ano'], ['tudo', 'Tudo']];
  const filtros = `<div class="card stfil">
    <div class="fg"><label for="stObraSel">Obra</label><select id="stObraSel" data-sel="stObra"><option value="">Todas as obras</option>${obrasOrd().map(o => `<option value="${o.id}" ${ui.stObra === o.id ? 'selected' : ''}>${esc(obraNome(o))}${o.consorcio ? ' · ' + esc(o.consorcio) : ''}</option>`).join('')}</select></div>
    <div class="fg"><label for="stEmpSel">Empresa</label><select id="stEmpSel" data-sel="stEmp"><option value="">Todas as empresas</option>${empresasFiltro().map(([id, nome]) => `<option value="${id}" ${ui.stEmp === id ? 'selected' : ''}>${esc(nome)}</option>`).join('')}</select></div>
    <div class="fg"><label>Período <span class="seg mini modo">${[['mes', 'Por mês'], ['ano', 'Por ano']].map(([k, tx]) => `<button class="${modoPer() === k ? 'on' : ''}" data-act="stModo" data-id="${k}">${tx}</button>`).join('')}</span></label>${campoPeriodo(de, ate)}
      <div class="seg mini">${presets.map(([k, tx]) => `<button class="${pa === k ? 'on' : ''}" data-act="stPer" data-id="${k}">${tx}</button>`).join('')}</div></div>
    <div class="fg"><label>Situação</label><div class="chips">${FILTRO_ST.map(([k, tx]) => `<button class="chip stc ${k} ${stSel().includes(k) ? 'on' : ''}" data-act="stSt" data-id="${k}"><i class="sw ${k}"></i>${tx}</button>`).join('')}</div></div>
    ${filtrosAtivos() ? `<button class="btn ghost sm limpar" data-act="stLimpar">${ico('x')}Limpar filtros</button>` : ''}
  </div>`;
  const corpo = linhas.map(({ o, emps }) => {
    const cab = `<tr class="grp"><th class="stk" scope="rowgroup"><button ${pode('obras') ? `data-act="abrirObra" data-id="${o.id}"` : 'style="cursor:default"'}><b>${esc(obraNome(o))}</b><span>${esc(o.consorcio || '')}</span></button></th>${meses.map(m => `<td class="${m === atual ? 'cur' : ''}"></td>`).join('')}<td class="tot"></td></tr>`;
    return cab + emps.map(emp => {
      let soma = 0, temValor = false;
      const tds = meses.map(m => {
        const c = celula(o.id, emp, m), ok = passaSt(c.st), na = c.ref ? anexosDe(c.ref).length : 0;
        if (ok && c.valor != null) { soma += c.valor; temValor = true; }
        const tit = c.st ? `${empNome(o, emp)} · ${mesCurto(m)} · ${ST_CEL[c.st].nome}${c.valor != null ? ' · ' + brl(c.valor) : ''}${na ? ` · ${plural(na, 'arquivo')}` : ''}` : `${empNome(o, emp)} · ${mesCurto(m)}`;
        const cls = !c.st ? 'nada' : ok ? c.st : 'fora';
        return `<td class="${m === atual ? 'cur' : ''}"><button class="cel ${cls}" data-act="cel" data-id="${o.id}|${emp}|${m}" title="${esc(tit)}">${ok ? (c.valor != null ? valorCel(c.valor) : ST_CEL[c.st].curto) : ''}${ok && na ? `<i class="clip"></i>` : ''}</button></td>`;
      }).join('');
      return `<tr><th class="stk emp" scope="row">${esc(empNome(o, emp))}</th>${tds}<td class="tot num">${temValor ? valorCel(soma) : ''}</td></tr>`;
    }).join('');
  }).join('');
  return `<div class="ph"><div><h1>Status</h1></div><div class="sp"></div>
    <div class="acts"><select data-sel="stPrec" aria-label="Precisão dos valores" style="width:auto;height:32px">${PRECISOES.map(([k, tx]) => `<option value="${k}" ${PREC === k ? 'selected' : ''}>Valores: ${tx}</option>`).join('')}</select>
    <button class="btn" data-act="stExcel">Exportar Excel</button></div></div>
  ${filtros}
  <div class="kpis">
    <div class="kpi"><div class="l">Valor total das NDs</div><div class="v num">${brl(t.totV)}</div><div class="h">${plural(t.nTotV, 'ND', 'NDs')} da Versátil · consorciadas: ${brl(t.totC)}</div></div>
    <div class="kpi"><div class="l">A receber das consorciadas</div><div class="v num">${brl(t.receber)}</div><div class="h">${plural(t.nReceber, 'ND aprovada', 'NDs aprovadas')} da Versátil, não pagas</div></div>
    <div class="kpi"><div class="l">A pagar às consorciadas</div><div class="v num">${brl(t.pagar)}</div><div class="h">${plural(t.nPagar, 'ND aprovada', 'NDs aprovadas')} das consorciadas, não pagas</div></div>
    <div class="kpi"><div class="l">Em andamento</div><div class="v num">${t.env + t.aguard}</div><div class="h">${t.env} aguardando aprovação · ${t.aguard} aguardando envio</div></div>
  </div>
  <div class="card stcard">
    <div class="ch"><div class="legenda">${legenda}</div><div class="sp"></div><span class="c">${esc(descFiltros())}</span></div>
    <div class="tw stw"><table class="stt p-${PREC}"><thead><tr><th class="stk"></th>${meses.map(m => `<th class="${m === atual ? 'cur' : ''}">${mesCurto(m)}</th>`).join('')}<th class="tot">Total</th></tr></thead><tbody>${corpo}</tbody></table></div>
  </div>
  ${vPdfsStatus()}`;
}

/* ---------- PDFs anexados (respeita os filtros) ---------- */
function pdfsFiltrados() {
  const out = [];
  for (const { o, emps } of linhasFiltradas()) for (const emp of emps) for (const m of mesesStatus()) {
    const c = celula(o.id, emp, m);
    if (!c.ref || !passaSt(c.st)) continue;
    for (const a of anexosDe(c.ref)) out.push({ a, o, emp, m });
  }
  return out.sort((x, y) => y.m.localeCompare(x.m) || obraNome(x.o).localeCompare(obraNome(y.o)) || (x.emp === 'v' ? -1 : y.emp === 'v' ? 1 : 0));
}
function vPdfsStatus() {
  const l = pdfsFiltrados();
  return `<div class="card" style="margin-top:16px"><div class="ch"><h3>PDFs anexados</h3><span class="c">${plural(l.length, 'arquivo')} nos filtros atuais</span><div class="sp"></div>
    ${l.length > 1 ? `<button class="btn sm" data-act="baixTodos" ${BAIXANDO ? 'disabled' : ''}>${ico('download')}${BAIXANDO ? `Preparando ${BAIXANDO}…` : 'Baixar todos (.zip)'}</button>` : ''}</div>
    ${l.length ? `<div class="tw"><table><thead><tr><th>Mês</th><th>Obra</th><th>Empresa</th><th>Arquivo</th><th></th></tr></thead><tbody>
      ${l.map(({ a, o, emp, m }) => `<tr><td>${mesCurto(m)}</td><td>${esc(obraNome(o))}</td><td>${esc(empNome(o, emp))}</td><td class="hide-m">${esc(a.nome)} <span class="muted">· ${tamTxt(a.tam)}</span></td>
        <td style="text-align:right;white-space:nowrap"><button class="btn sm ghost" data-act="abrirArq" data-id="${a.id}">Abrir</button> <button class="btn sm" data-act="baixArq" data-id="${a.id}">${ico('download')}Baixar</button></td></tr>`).join('')}
    </tbody></table></div>` : `<div class="empty">Nenhum PDF anexado com os filtros atuais.</div>`}</div>`;
}
let BAIXANDO = '';
async function baixarTodosPdfs() {
  const l = pdfsFiltrados(); if (!l.length || BAIXANDO) return;
  const arqs = [], usados = new Set();
  try {
    for (let i = 0; i < l.length; i++) {
      BAIXANDO = `${i + 1} de ${l.length}`; render();
      const { a, o, emp, m } = l[i];
      const dados = new Uint8Array(await (await baixarArquivo(a)).arrayBuffer());
      let nome = `${obraNome(o)} - ${empNome(o, emp)} - ${mesCurto(m).replace('/', '-')} - ${a.nome}`.replace(/[\\/:*?"<>|]/g, '-');
      if (!/\.pdf$/i.test(nome)) nome += '.pdf';
      let n = nome, k = 2; while (usados.has(n)) n = nome.replace(/\.pdf$/i, ` (${k++}).pdf`); usados.add(n);
      arqs.push({ nome: n, dados });
    }
    const { de, ate } = periodoStatus();
    const blob = new Blob([zipar(arqs)], { type: 'application/zip' }), nome = `PDFs NDs ${nomeFiltros()}${de}${de !== ate ? ' a ' + ate : ''}.zip`;
    BAIXANDO = ''; render();
    const file = new File([blob], nome, { type: 'application/zip' });
    if (ehIOS && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch (e) {} return; }
    baixar(blob, nome); toast(`${plural(arqs.length, 'PDF')} baixados`);
  } catch (e) { BAIXANDO = ''; render(); toast('Não consegui baixar os arquivos'); }
}

/* ---------- Excel da aba Status (respeita os filtros) ---------- */
function xlsxStatus() {
  const meses = mesesStatus(), linhas = linhasFiltradas(), sNum = { paga: 3, aprov: 4, env: 5, aguard: 6 }, sTxt = { paga: 9, aprov: 10, env: 11, aguard: 12 };
  const rows = [];
  rows.push([{ t: 'Status das NDs · Versátil', s: 8 }]);
  rows.push([{ t: 'Filtros: ' + descFiltros(), s: 14 }]);
  rows.push([{ t: `Gerado em ${dmy(todayStr())} às ${nowStr().slice(11, 16)}`, s: 14 }]);
  rows.push([]);
  const cab = ['Obra', 'Empresa', ...meses.map(mesCurto), 'Total'].map(t => ({ t, s: 2 }));
  rows.push(cab);
  const lista = [];
  const totMes = meses.map(() => 0);
  for (const { o, emps } of linhas) for (const emp of emps) {
    let soma = 0;
    const r = [{ t: obraNome(o) + (o.consorcio ? ' · ' + o.consorcio : '') }, { t: empNome(o, emp) }];
    meses.forEach((m, i) => {
      const c = celula(o.id, emp, m);
      if (!passaSt(c.st)) { r.push(null); return; }
      if (c.valor != null) { r.push({ n: c.valor, s: sNum[c.st] }); soma += c.valor; totMes[i] += c.valor; }
      else r.push({ t: ST_CEL[c.st].curto, s: sTxt[c.st] });
      const x = c.obj || {};
      lista.push([{ t: String(o.num) }, { t: o.consorcio || '' }, { t: empNome(o, emp) }, { t: mesCurto(m) }, { t: c.tipo === 'nd' || c.tipo === 'rec' ? (x.num ? String(x.num) : '') : '' },
        { t: ST_CEL[c.st].nome, s: sTxt[c.st] }, c.valor != null ? { n: c.valor, s: 7 } : null, typeof x.paga === 'string' ? { d: x.paga } : null,
        { t: c.tipo === 'nd' ? 'ND emitida (app)' : c.tipo === 'rec' ? 'ND recebida (app)' : c.tipo === 'grade' ? 'Registro manual / histórico' : 'Sem ND criada' },
        { t: c.ref ? anexosDe(c.ref).map(a => a.nome).join(', ') : '' }]);
    });
    r.push(soma ? { n: Math.round(soma * 100) / 100, s: 13 } : null);
    rows.push(r);
  }
  rows.push([{ t: 'Total do mês', s: 8 }, null, ...totMes.map(v => v ? { n: Math.round(v * 100) / 100, s: 13 } : null), { n: Math.round(totMes.reduce((a, b) => a + b, 0) * 100) / 100, s: 13 }]);
  rows.push([]);
  rows.push([{ t: 'Legenda', s: 8 }]);
  for (const k of ORD_CEL) rows.push([{ t: ST_CEL[k].nome, s: sTxt[k] }]);
  const t = somaStatus();
  const res = [
    [{ t: 'Resumo', s: 8 }], [{ t: 'Filtros' }, { t: descFiltros() }], [],
    [{ t: 'Valor total das NDs da Versátil' }, { n: Math.round(t.totV * 100) / 100, s: 13 }], [{ t: 'Valor total das NDs das consorciadas' }, { n: Math.round(t.totC * 100) / 100, s: 13 }],
    [{ t: 'A receber das consorciadas (aprovadas, não pagas)' }, { n: Math.round(t.receber * 100) / 100, s: 13 }], [{ t: 'A pagar às consorciadas (aprovadas, não pagas)' }, { n: Math.round(t.pagar * 100) / 100, s: 13 }],
    [{ t: 'Aguardando aprovação' }, { n: t.env }], [{ t: 'Aguardando envio' }, { n: t.aguard }],
  ];
  const listaRows = [['Obra', 'Consórcio', 'Empresa', 'Competência', 'Nº ND', 'Situação', 'Valor (R$)', 'Paga em', 'Origem', 'Arquivos'].map(t => ({ t, s: 2 })), ...lista];
  return gerarXlsx([
    { nome: 'Status', xml: planilhaLivre(rows, [34, 18, ...meses.map(() => 14), 16], 5, 2) },
    { nome: 'Lista', xml: planilhaLivre(listaRows, [8, 30, 18, 12, 8, 24, 16, 12, 26, 40], 1, 0) },
    { nome: 'Resumo', xml: planilhaLivre(res, [48, 60], 0, 0) },
  ]);
}
function planilhaLivre(rows, larg, freezeRow, freezeCol) {
  const cel = (v, r, c) => {
    if (!v) return '';
    const ref = colL(c) + r, s = v.s != null ? ` s="${v.s}"` : '';
    if (v.d) return `<c r="${ref}" s="1"><v>${serial(v.d)}</v></c>`;
    if (v.n != null) return `<c r="${ref}"${v.s != null ? s : ' s="7"'}><v>${v.n}</v></c>`;
    return `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${xesc(v.t)}</t></is></c>`;
  };
  const pane = freezeRow || freezeCol ? `<pane${freezeCol ? ` xSplit="${freezeCol}"` : ''}${freezeRow ? ` ySplit="${freezeRow}"` : ''} topLeftCell="${colL(freezeCol)}${freezeRow + 1}" activePane="${freezeRow && freezeCol ? 'bottomRight' : freezeRow ? 'bottomLeft' : 'topRight'}" state="frozen"/>` : '';
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0">${pane}</sheetView></sheetViews><cols>${larg.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.map((l, i) => `<row r="${i + 1}">${(l || []).map((v, c) => cel(v, i + 1, c)).join('')}</row>`).join('')}</sheetData></worksheet>`;
}
async function exportarStatus() {
  const { de, ate } = periodoStatus();
  const blob = xlsxStatus(), nome = `Status NDs ${nomeFiltros()}${de}${de !== ate ? ' a ' + ate : ''}.xlsx`;
  const file = new File([blob], nome, { type: blob.type });
  try { if (ehIOS && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return; } }
  catch (e) { if (e.name === 'AbortError') return; }
  baixar(blob, nome); toast('Planilha gerada com os filtros atuais');
}

/* ---------- folha da célula ---------- */
let CEL = null, REDRAW = null;
function formCelula(oid, emp, comp) {
  const o = obra(oid); if (!o) return;
  const c = celula(oid, emp, comp);
  CEL = { oid, emp, comp, base: c.obj ? { st: c.obj.st, valor: c.obj.valor ?? null, paga: c.obj.paga ?? null } : {} };
  REDRAW = () => formCelula(oid, emp, comp);
  const tit = `${esc(obraNome(o))} · ${esc(empNome(o, emp))} · ${mesCurto(comp)}`;
  const pill = st => st ? `<span class="pill stp ${st}"><i></i>${ST_CEL[st].nome}</span>` : `<span class="pill dim"><i></i>Sem ND</span>`;
  const camposValor = obj => `<div class="two"><div class="field"><label for="ceValor">Valor (R$)</label><input id="ceValor" inputmode="decimal" value="${esc(valorTxt(obj && obj.valor))}" placeholder="0,00"></div>
    <div class="field"><label for="cePaga">Paga em</label><input id="cePaga" type="date" value="${obj && typeof obj.paga === 'string' ? obj.paga : ''}"></div></div>
    <label class="switch" style="margin-top:-6px"><span>Paga</span><input type="checkbox" id="cePagaOk" ${obj && obj.paga ? 'checked' : ''}></label>`;
  let html = `${cab(tit)}<div style="margin:-6px 0 16px;display:flex;gap:8px;flex-wrap:wrap;align-items:center">${pill(c.st)}${c.tipo === 'nd' ? `<span class="muted" style="font-size:12.5px">ND ${esc(c.obj.num)} · ${esc(etNome(c.obj.etapa))}</span>` : c.tipo === 'rec' ? `<span class="muted" style="font-size:12.5px">${c.obj.num ? 'ND ' + esc(c.obj.num) + ' · ' : ''}${esc(REC_ST[c.obj.st].nome)}</span>` : c.tipo === 'grade' ? `<span class="muted" style="font-size:12.5px">Registro manual</span>` : ''}</div>`;
  if (c.tipo === 'nd' || c.tipo === 'rec') {
    html += camposValor(c.obj) + `
      <div class="actions">${pode(c.tipo === 'nd' ? 'nds' : 'recebidas') ? `<button class="btn" data-act="${c.tipo === 'nd' ? 'abrirND' : 'abrirRec'}" data-id="${c.obj.id}">Abrir ND</button>` : ''}<button class="btn pri" data-act="salvarCel">Salvar</button></div>`;
  } else {
    const g = c.tipo === 'grade' ? c.obj : null, st = g ? g.st : (emp === 'v' ? 'aguard' : 'env');
    html += `<div class="field"><span class="flabel">Situação</span><div class="seg" id="ceSt">${ORD_CEL.map(k => `<button type="button" class="${st === k ? 'on' : ''}" data-act="ceSt" data-id="${k}">${ST_CEL[k].curto}</button>`).join('')}</div></div>
      ${camposValor(g)}
      <div class="actions"><button class="btn pri" data-act="salvarCel">Salvar</button></div>
      ${!g && pode(emp === 'v' ? 'nds' : 'recebidas') ? `<div style="margin-top:8px"><button class="btn full" data-act="${emp === 'v' ? 'celCriarND' : 'celCriarRec'}">${emp === 'v' ? 'Criar a ND no app' : 'Registrar a ND recebida'}</button></div>` : !g ? '' : `<div style="margin-top:8px"><button class="btn danger full" data-act="excluirCel">Apagar registro</button></div>`}`;
  }
  html += c.ref ? `<h4>Arquivos</h4>${blocoArquivos(c.ref)}` : `<p class="hint" style="margin-top:16px">Salve a situação para poder anexar o PDF.</p>`;
  openSheet(html);
}

/* =========================================================
   ARQUIVOS (PDF cifrado no aparelho, guardado em partes no servidor)
   ========================================================= */
const ARQ_MAX = 25 * 1024 * 1024, ARQ_PARTE = 5 * 1024 * 1024;
const hexAl = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');
const anexosDe = ref => S.anexos.filter(a => a.ref === ref).sort((a, b) => (a.em || '').localeCompare(b.em || ''));
const tamTxt = b => b >= 1048576 ? (b / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
let ENVIANDO = null;
function blocoArquivos(ref) {
  const l = anexosDe(ref);
  return `<div class="arqs">${l.map(a => `<div class="arq"><span class="ai">PDF</span><span class="an"><b>${esc(a.nome)}</b><small>${tamTxt(a.tam)} · ${esc(primeiro(a.por))} · ${dmh(a.em)}</small></span>
      <button class="btn sm ghost" data-act="abrirArq" data-id="${a.id}">Abrir</button><button class="btn sm" data-act="baixArq" data-id="${a.id}">${ico('download')}Baixar</button><button class="btn sm ghost" data-act="remArq" data-id="${a.id}" aria-label="Remover">${ico('x')}</button></div>`).join('')}
    ${ENVIANDO && ENVIANDO.ref === ref ? `<div class="arq"><span class="ai">…</span><span class="an"><b>${esc(ENVIANDO.nome)}</b><small>Enviando ${ENVIANDO.pct}%</small></span></div>` : ''}
    <button class="btn full" data-act="anexar" data-id="${ref}" ${ENVIANDO ? 'disabled' : ''}>${ico('plus')}Anexar PDF</button></div>`;
}
async function subirArquivo(file, ref) {
  if (!ref) return;
  if (file.size > ARQ_MAX) { toast('Arquivo maior que 25 MB'); return; }
  if (!/pdf$/i.test(file.type) && !/\.pdf$/i.test(file.name)) { toast('Escolha um arquivo PDF'); return; }
  const buf = new Uint8Array(await file.arrayBuffer()), kRaw = crypto.getRandomValues(new Uint8Array(32));
  if (!buf.length) { toast('O arquivo está vazio'); return; }
  if (!dec.decode(buf.subarray(0, 1024)).includes('%PDF-')) { toast('Este arquivo não é um PDF válido'); return; }
  const anteriores = anexosDe(ref).map(x => x.id); let novo = null;
  const key = await crypto.subtle.importKey('raw', kRaw, 'AES-GCM', false, ['encrypt']);
  const partes = [], total = Math.max(1, Math.ceil(buf.length / ARQ_PARTE));
  ENVIANDO = { ref, nome: file.name, pct: 0 }; REDRAW && REDRAW(); if ($('.page')) render();
  try {
    for (let i = 0; i < total; i++) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, buf.subarray(i * ARQ_PARTE, (i + 1) * ARQ_PARTE)));
      const p = { id: hexAl(16), tok: hexAl(32) };
      const r = await api('PUT', { baseVer: 0, blob: 'p1.' + b64(junta(iv, ct)) }, p);
      if (r.status !== 200) throw new Error('parte ' + r.status);
      partes.push(p);
      ENVIANDO.pct = Math.round((i + 1) / total * 100); REDRAW && REDRAW();
    }
    const a = { id: uid(), ref, nome: file.name, tam: buf.length, em: nowStr(), por: EU.uid, k: b64(kRaw), partes, ...(anteriores.length ? { troca: 1 } : {}) };
    { const al = alvoDoRef(ref); if (al && stRef(ref, al.x) === 'aprov') a.aviso = Date.now() + 60e3; }
    S.anexos.push(a);
    const [tipo, rid] = ref.split(':');
    reg(`anexou o arquivo ${file.name}`, tipo === 'nd' ? rid : undefined);
    save(); toast('Arquivo anexado');
    novo = a;
  } catch (e) { console.error('anexo', e); toast('Não consegui enviar o arquivo. Tente de novo.'); }
  finally { ENVIANDO = null; REDRAW && $('.sheet.show') && REDRAW(); render(); }
  if (novo) sugerirValor(novo, buf, anteriores);
}

/* ---------- leitura do PDF da ND (valor, competência, obra) ---------- */
const PDFJS = new URL('./', location.href).href; // leitor de PDF guardado no próprio site (pdf.js 4.10.38)
let _pdfjs = null;
async function carregarPdfjs() {
  if (!_pdfjs) { const lib = await import(PDFJS + 'pdf.min.mjs'); lib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.mjs'; _pdfjs = lib; }
  return _pdfjs;
}
const semAcento = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
async function lerPdfND(buf, nome) {
  const lib = await carregarPdfjs(), doc = await lib.getDocument({ data: buf.slice() }).promise, pags = [];
  for (let p = 1; p <= Math.min(doc.numPages, 5); p++) pags.push((await (await doc.getPage(p)).getTextContent()).items.map(i => i.str).join(' '));
  const tudo = pags.join(' ').replace(/\s+/g, ' '), T = semAcento(tudo), r = { valor: null, conf: false, comp: null, obra: null, num: null };
  const i = T.search(/DEBITAMOS A IMPORTANCIA/);
  if (i >= 0) {
    const m = tudo.slice(i, i + 500).match(/R\$\s*(\d{1,3}(?:\.\d{3})*,\d{2})/);
    if (m) { r.valor = lerValor(m[1]); r.conf = tudo.split(m[1]).length > 2; }
  }
  const mm = T.match(/NOTA DE DEBITO\s+(JANEIRO|FEVEREIRO|MARCO|ABRIL|MAIO|JUNHO|JULHO|AGOSTO|SETEMBRO|OUTUBRO|NOVEMBRO|DEZEMBRO)\s*\/\s*(\d{4})/);
  if (mm) r.comp = `${mm[2]}-${pad(MESES.map(semAcento).indexOf(mm[1]) + 1)}`;
  else { const pp = T.replace(/(\d)\s+(?=[\d\/])/g, '$1').replace(/\/\s+/g, '/').match(/PERIODO:?\s*\d{2}\/(\d{2})\/(\d{4})/); if (pp) r.comp = `${pp[2]}-${pp[1]}`; }
  const ob = T.match(/OBRA:\s*(\d{2,4})(?![\d.,])/); if (ob) r.obra = ob[1];
  const nd = semAcento(nome || '').match(/\bND[\s_-]*(\d{1,4})\b/); if (nd) r.num = nd[1];
  return r;
}
function alvoDoRef(ref) {
  const [tipo, id] = ref.split(':');
  const x = tipo === 'nd' ? S.nds.find(n => n.id === id) : tipo === 'rec' ? S.recs.find(n => n.id === id) : S.grade.find(g => g.id === id);
  if (!x) return null;
  return { x, oid: x.obra, emp: tipo === 'nd' ? 'v' : x.emp, comp: x.comp };
}
const stRef = (ref, x) => ref.startsWith('nd:') ? stND(x) : ref.startsWith('rec:') ? stRec(x) : x.st;
let SUG = null;
async function sugerirValor(a, buf, anteriores) {
  let L; try { L = await lerPdfND(buf, a.nome); } catch (e) { console.warn('leitura do PDF', e); if (anteriores.length) L = { valor: null }; else return; }
  const al = alvoDoRef(a.ref); if (!al) return;
  if (L.valor != null) { a.lido = { valor: L.valor, comp: L.comp, obra: L.obra }; save(); }
  const atual = al.x.valor ?? null, o = obra(al.oid);
  const avisos = [];
  if (L.comp && L.comp !== al.comp) avisos.push(`O PDF é de ${mesCurto(L.comp)}, mas foi anexado em ${mesCurto(al.comp)}.`);
  if (L.obra && o && String(o.num) !== L.obra) avisos.push(`O PDF é da Obra ${L.obra}, mas foi anexado na ${obraNome(o)}.`);
  if (L.valor != null && !L.conf) avisos.push('O total apareceu só uma vez no PDF. Confira antes de usar.');
  // só dispensa a conferência quando valor, mês e obra batem
  if (!anteriores.length && !avisos.length && (L.valor == null || L.valor === atual)) { toast(L.valor != null ? 'O valor do PDF confere com a Status' : 'Não encontrei o valor neste PDF. Confira à mão.'); return; }
  SUG = { aid: a.id, ref: a.ref, valor: L.valor, ant: anteriores, volta: REDRAW };
  REDRAW = null;
  const antNomes = anteriores.map(id => (S.anexos.find(x => x.id === id) || {}).nome).filter(Boolean);
  openSheet(`${cab('Conferir o PDF')}
    <p class="muted" style="margin:-6px 0 14px">${esc(obraNome(o))} · ${esc(empNome(o, al.emp))} · ${mesCurto(al.comp)}</p>
    ${L.valor != null ? `<div class="lido"><div><small>Valor total lido no PDF</small><b class="num">${brl(L.valor)}</b></div><div><small>Valor atual na Status</small><b class="num ${atual == null ? 'muted' : ''}">${atual == null ? 'sem valor' : brl(atual)}</b></div></div>
      <p class="hint">${esc(a.nome)}${L.comp ? ` · competência ${mesCurto(L.comp)}` : ''}${L.obra ? ` · Obra ${esc(L.obra)}` : ''}</p>`
      : `<p style="margin-bottom:12px">Não encontrei o valor total neste PDF. O valor da Status não muda.</p>`}
    ${avisos.map(t => `<div class="aviso">${esc(t)}</div>`).join('')}
    ${antNomes.length ? `<label class="switch" style="margin-top:6px"><span>Substituir o PDF anterior<small class="muted" style="display:block;font-weight:400">${esc(antNomes.join(', '))} será apagado. Ligue só quando este for a versão corrigida.</small></span><input type="checkbox" id="sgTroca"></label>` : ''}
    <div class="actions">${L.valor != null && L.valor !== atual
      ? `<button class="btn" data-act="sgOk" data-id="0">Manter ${atual == null ? 'sem valor' : 'o valor atual'}</button><button class="btn pri" data-act="sgOk" data-id="1">Usar ${brl(L.valor)}</button>`
      : `<button class="btn pri" data-act="sgOk" data-id="0">Concluir</button>`}</div>`);
}
function aplicarSugestao(usar) {
  if (!SUG) return closeSheet();
  const s = SUG, al = alvoDoRef(s.ref), troca = $('#sgTroca') ? $('#sgTroca').checked : false; SUG = null;
  if (usar && al && s.valor != null) {
    al.x.valor = s.valor; const o = obra(al.oid);
    reg(`${obraNome(o)} · ${empNome(o, al.emp)} · ${mesCurto(al.comp)}: valor ${brl(s.valor)} lido do PDF`, s.ref.startsWith('nd:') ? s.ref.slice(3) : undefined);
  }
  save();
  if (troca) for (const id of s.ant) removerArquivo(id);
  toast(usar ? 'Valor atualizado pelo PDF' : troca ? 'PDF substituído' : 'Pronto');
  if (s.volta && $('.sheet.show')) { REDRAW = s.volta; s.volta(); } else closeSheet();
  render();
}
const CACHE_ARQ = new Map();
async function baixarArquivo(a) {
  if (CACHE_ARQ.has(a.id)) return CACHE_ARQ.get(a.id);
  const key = await crypto.subtle.importKey('raw', unb64(a.k), 'AES-GCM', false, ['decrypt']);
  const pedacos = [];
  for (const p of a.partes) {
    const g = await api('GET', null, p);
    if (g.status !== 200) throw new Error('GET ' + g.status);
    const bruto = unb64(g.j.blob.slice(3));
    pedacos.push(new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bruto.slice(0, 12) }, key, bruto.slice(12))));
  }
  const blob = new Blob(pedacos, { type: a.tipo || 'application/pdf' });
  CACHE_ARQ.set(a.id, blob); return blob;
}
async function abrirArquivo(id) {
  const a = S.anexos.find(x => x.id === id); if (!a) return;
  const janela = !ehIOS ? window.open('', '_blank') : null;
  if (janela) janela.document.write('<p style="font:14px system-ui;padding:24px;color:#555">Abrindo o PDF…</p>');
  toast('Abrindo…');
  try {
    const blob = await baixarArquivo(a);
    const file = new File([blob], a.nome, { type: 'application/pdf' });
    if (ehIOS && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch (e) {} return; }
    const url = URL.createObjectURL(blob);
    if (janela) janela.location.href = url; else baixar(blob, a.nome);
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (e) { if (janela) janela.close(); toast('Não consegui abrir o arquivo'); }
}
async function salvarArquivo(id) {
  const a = S.anexos.find(x => x.id === id); if (!a) return;
  toast('Baixando…');
  try {
    const blob = await baixarArquivo(a), file = new File([blob], a.nome, { type: 'application/pdf' });
    if (ehIOS && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch (e) {} return; }
    baixar(blob, a.nome); toast('PDF baixado');
  } catch (e) { toast('Não consegui baixar o arquivo'); }
}
async function removerArquivo(id) {
  const a = S.anexos.find(x => x.id === id); if (!a) return;
  S.anexos = S.anexos.filter(x => x.id !== id); CACHE_ARQ.delete(id);
  const [tipo, rid] = a.ref.split(':');
  paraLixeira(`PDF ${a.nome}`, { anexos: [a] });
  reg(`removeu o arquivo ${a.nome}`, tipo === 'nd' ? rid : undefined);
  save(); render();
}
/* lixeira: o que foi excluído fica 30 dias e pode voltar. Os PDFs só saem do servidor quando a lixeira esvazia. */
const nowDe = ms => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
function paraLixeira(nome, dados) { S.lixeira.push({ id: uid(), nome, em: Date.now(), por: EU ? EU.uid : '', dados: structuredClone(dados) }); }
async function liberarPartesPdf(a) { for (const p of a.partes || []) { try { const g = await api('GET', null, p); await api('PUT', { baseVer: g.status === 200 ? g.j.ver : 0, blob: 'p1.' }, p); } catch (e) {} } }
function podarLixeira() {
  const lim = Date.now() - 30 * 864e5, velhos = S.lixeira.filter(x => x.em < lim); if (!velhos.length) return;
  S.lixeira = S.lixeira.filter(x => x.em >= lim);
  for (const v of velhos) for (const a of (v.dados.anexos || [])) if (!S.anexos.some(x => x.id === a.id)) liberarPartesPdf(a);
  save();
}
function restaurarLixo(id) {
  const x = S.lixeira.find(y => y.id === id); if (!x) return;
  const add = (col, arr) => { for (const it of arr || []) if (!S[col].some(y => y.id === it.id)) S[col].push(structuredClone(it)); };
  for (const col of ['obras', 'nds', 'recs', 'grade', 'anexos']) add(col, x.dados[col]);
  S.lixeira = S.lixeira.filter(y => y.id !== id);
  reg(`restaurou da lixeira: ${x.nome}`); save(); render(); toast('Restaurado');
}
/* quando a ND passa a existir no app, o registro manual daquele mês vira parte dela */
function adotarGrade(oid, emp, comp, alvo, ref) {
  const g = gradeDe(oid, emp, comp); if (!g) return;
  if (alvo.valor == null && g.valor != null) alvo.valor = g.valor;
  if (!alvo.paga && g.st === 'paga') alvo.paga = g.paga || true;
  for (const a of S.anexos) if (a.ref === 'g:' + g.id) a.ref = ref;
  S.grade = S.grade.filter(x => x.id !== g.id);
}

/* ---------- histórico vindo do Excel ---------- */
const tituloEmp = t => String(t).trim().toLowerCase().split(/\s+/).map(w => w.length <= 2 ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)).join(' ');
function importarStatus(d) {
  let novos = 0, atualiz = 0, sem = 0;
  const faltam = new Set();
  for (const it of d.itens || []) {
    const o = S.obras.find(x => String(x.num) === String(it.obra));
    if (!o) { sem++; faltam.add(it.obra); continue; }
    let emp = 'v';
    if (norm(it.emp) !== 'versatil') {
      o.empresas ??= [];
      let e = o.empresas.find(x => norm(x.nome) === norm(it.emp));
      if (!e) { e = { id: empId(it.emp), nome: tituloEmp(it.emp) }; o.empresas.push(e); o.consorciada = o.empresas.map(x => x.nome).join(', '); }
      emp = e.id;
    }
    const alvo = emp === 'v' ? ndDe(o.id, it.comp) : recDe(o.id, emp, it.comp);
    if (alvo) {
      if (alvo.valor == null && it.valor != null) alvo.valor = it.valor;
      if (it.st === 'paga' && !alvo.paga) alvo.paga = true;
      atualiz++; continue;
    }
    const id = gradeId(o.id, emp, it.comp), g = S.grade.find(x => x.id === id);
    if (g) { g.st = it.st; g.valor = it.valor; if (it.st === 'paga') g.paga ||= true; atualiz++; }
    else { S.grade.push({ id, obra: o.id, emp, comp: it.comp, st: it.st, valor: it.valor, ...(it.st === 'paga' ? { paga: true } : {}) }); novos++; }
  }
  reg(`importou o histórico do Status (${novos + atualiz} meses)`);
  save();
  return { novos, atualiz, sem, faltam: [...faltam] };
}

/* ---------- ações da aba Status ---------- */
const A2 = {
  stPer: k => {
    if (k === '12') { ui.stDe = ''; ui.stAte = ''; }
    else if (k === 'tudo') { const l = limitesComp(); ui.stDe = l.min; ui.stAte = l.max; }
    else if (k === 'ano') { const a = compPadrao().slice(0, 4); ui.stDe = a + '-01'; ui.stAte = a + '-12'; }
    render();
  },
  stModo: k => {
    ui.stModo = k;
    if (k === 'ano') { const { de, ate } = periodoStatus(); ui.stDe = de.slice(0, 4) + '-01'; ui.stAte = ate.slice(0, 4) + '-12'; }
    render();
  },
  stSt: k => { const l = stSel(); ui.stSts = l.includes(k) ? l.filter(x => x !== k) : [...l, k]; render(); },
  stLimpar: () => { ui.stObra = ''; ui.stEmp = ''; ui.stSts = []; ui.stDe = ''; ui.stAte = ''; ui.stModo = 'mes'; render(); },
  stExcel: () => exportarStatus(),
  cel: id => { const [oid, emp, comp] = partes(id); formCelula(oid, emp, comp); },
  ceSt: k => { document.querySelectorAll('#ceSt button').forEach(b => b.classList.toggle('on', b.dataset.id === k)); const p = $('#cePagaOk'); if (p) p.checked = k === 'paga'; if (k !== 'paga' && $('#cePaga')) $('#cePaga').value = ''; },
  salvarCel: () => {
    const { oid, emp, comp } = CEL, c = celula(oid, emp, comp), o = obra(oid);
    const v = lerValor(val('ceValor')); if (Number.isNaN(v)) { toast('Valor inválido'); return; }
    const pagaOk = $('#cePagaOk').checked, pagaEm = val('cePaga');
    const paga = pagaOk ? (pagaEm || true) : null;
    const base = CEL.base || {};
    if (c.tipo === 'nd' || c.tipo === 'rec') {
      const x = c.obj, mud = aplicarMud(x, base, { valor: v, paga }, ['valor', 'paga']);
      if (mud.length) reg(`${obraNome(o)} · ${empNome(o, emp)} · ${mesCurto(comp)}: valor ${brl(x.valor)}${x.paga ? ', paga' : ''}`, c.tipo === 'nd' ? x.id : undefined);
    } else {
      let st = ($('#ceSt .on') || {}).dataset?.id || 'env';
      if (paga) st = 'paga'; else if (st === 'paga') st = 'aprov';
      const id = gradeId(oid, emp, comp); let g = S.grade.find(x => x.id === id);
      if (!g) { g = { id, obra: oid, emp, comp }; S.grade.push(g); }
      aplicarMud(g, g.st ? base : {}, { st, valor: v, paga }, ['st', 'valor', 'paga']);
      reg(`${obraNome(o)} · ${empNome(o, emp)} · ${mesCurto(comp)}: ${ST_CEL[g.st].nome.toLowerCase()}${g.valor != null ? ' ' + brl(g.valor) : ''}`);
    }
    save(); render(); REDRAW && REDRAW(); toast('Salvo');
  },
  excluirCel: () => confirmar('Apagar este registro manual? Os arquivos anexados a ele também saem.', 'Apagar', () => {
    const { oid, emp, comp } = CEL, id = gradeId(oid, emp, comp);
    const g = S.grade.find(x => x.id === id), anx = S.anexos.filter(x => x.ref === 'g:' + id), o = obra(oid);
    if (g) paraLixeira(`${obraNome(o)} · ${empNome(o, emp)} · ${mesCurto(comp)} (registro manual)`, { grade: [g], anexos: anx });
    S.anexos = S.anexos.filter(x => x.ref !== 'g:' + id);
    S.grade = S.grade.filter(x => x.id !== id); save(); closeSheet(); render();
  }),
  celCriarND: () => { const { oid, comp } = CEL; formND(oid, comp); },
  celCriarRec: () => { const { oid, emp, comp } = CEL; formRec(null, { obra: oid, emp, comp }); },
  anexar: ref => { const f = $('#fileAnexo'); f.dataset.ref = ref; f.click(); },
  abrirArq: id => abrirArquivo(id),
  baixArq: id => salvarArquivo(id),
  baixTodos: () => baixarTodosPdfs(),
  sgOk: k => aplicarSugestao(k === '1'),
  remArq: id => { const a = S.anexos.find(x => x.id === id); if (!a) return; const R = REDRAW; confirmar(`Remover o arquivo ${a.nome}?`, 'Remover', () => { removerArquivo(id); if (R) { REDRAW = R; R(); } else closeSheet(); }); },
  importarStatusArq: () => $('#fileStatus').click(),
};

/* =========================================================
   AÇÕES
   ========================================================= */
const partes = id => String(id).split('|');
function abrir(view) { ui.view = view; closeSheet(); render(); scrollTo(0, 0); }
let UI_V1 = 'juntar';
async function admFaz(fn, ok) {
  if (!ADMK) { toast('Desbloqueie a administração primeiro'); return false; }
  try { await fn(); save(); render(); if (ok) toast(ok); return true; }
  catch (e) { toast('Não consegui salvar a alteração'); return false; }
}
function ocupado(id, txt) { const b = $('#' + id); if (b) { b.disabled = !!txt; if (txt) { b.dataset.t ??= b.textContent; b.textContent = txt; } else if (b.dataset.t) b.textContent = b.dataset.t; } }
const A = {
  tab: id => { ui.tab = id; ui.view = null; closeSheet(); render(); scrollTo(0, 0); },
  voltar: () => { if (ui.view && ui.view.de) ui.view = ui.view.de; else ui.view = null; render(); scrollTo(0, 0); },
  fechar: closeSheet,
  cfOk: () => { const f = CF; CF = null; f && f(); },
  toastAcao: () => { const f = ACAO; ACAO = null; $('#toast').classList.remove('show', 'acao'); f && f(); },
  compMv: d => { ui.comp = addM(ui.comp, +d); render(); },
  filtro: k => { ui.filtro = k; render(); },
  ndsF: k => { ui.ndsF = k; render(); },
  recF: k => { ui.recF = k; render(); },
  ndTab: k => { ui.ndTab = k; render(); },
  admTab: k => { ui.admTab = k; render(); },
  verFeitas: () => { ui.verFeitas = !ui.verFeitas; render(); },
  verFer: () => { ui.verFer = !ui.verFer; render(); },
  abrirND: id => { ui.ndTab = ui.view && ui.view.t === 'nd' && ui.view.id === id ? ui.ndTab : 'check'; abrir({ t: 'nd', id, de: ui.view && ['obra', 'busca'].includes(ui.view.t) ? ui.view : null }); },
  abrirObra: id => abrir({ t: 'obra', id, de: ui.view && ['busca'].includes(ui.view.t) ? ui.view : null }),
  abrirBusca: () => { abrir({ t: 'busca', de: ui.view && ui.view.t !== 'busca' ? ui.view : null }); setTimeout(() => $('#bq')?.focus(), 40); },
  maisMenu: () => menuMais(),
  sair: async () => {
    if (SY && SY.pend) { toast('Enviando alterações…'); await sincronizar(); }
    if (SY && SY.pend) confirmar('Há alterações feitas neste aparelho que ainda não foram para a nuvem, porque não há conexão. Se sair agora, elas se perdem. Conecte-se e espere aparecer "Sincronizado" antes de sair.', 'Sair e perder', () => sair(), true);
    else confirmar('Sair deste aparelho? Os dados ficam guardados na nuvem.', 'Sair', () => sair(), false);
  },
  authTela: t => { AUTH = { tela: t }; render(); },
  syncAgora: () => sincronizar(true),

  /* obras */
  novaObra: () => formObra(null),
  editObra: id => formObra(id),
  oAddCat: () => { lerObra(); addCatsObra(); drawObra(); setTimeout(() => $('#oCat')?.focus(), 50); },
  oRemCat: id => { lerObra(); O.cats = O.cats.filter(c => c.id !== id); drawObra(); },
  oCatMv: id => { lerObra(); const i = O.cats.findIndex(c => c.id === id); if (i > 0) [O.cats[i - 1], O.cats[i]] = [O.cats[i], O.cats[i - 1]]; drawObra(); },
  salvarObra: () => {
    lerObra(); addCatsObra(); addEmpsObra();
    if (!O.num) { toast('Informe o número da obra'); return; }
    if (S.obras.some(o => o.id !== O.id && String(o.num) === String(O.num))) { toast(`Já existe a obra ${O.num}`); return; }
    const { novo, ...d } = O; d.prox = d.prox ? +d.prox : ''; d.consorciada = d.empresas.map(e => e.nome).join(', ');
    const atual = obra(d.id);
    if (atual && O0) {
      const b = { ...O0, prox: O0.prox ? +O0.prox : '', consorciada: (O0.empresas || []).map(e => e.nome).join(', ') };
      aplicarMud(atual, b, d, ['num', 'consorcio', 'pct', 'prox', 'contato', 'cats', 'empresas', 'consorciada']);
    } else if (!atual) S.obras.push(d);
    reg(`${novo ? 'cadastrou' : 'editou'} a obra ${d.num}`);
    save(); closeSheet(); render(); toast(novo ? 'Obra cadastrada' : 'Obra atualizada');
  },
  excluirObra: () => {
    const oid = O.id, nds = S.nds.filter(n => n.obra === oid), recs = S.recs.filter(r => r.obra === oid), gr = S.grade.filter(g => g.obra === oid);
    const refs = new Set([...nds.map(n => 'nd:' + n.id), ...recs.map(r => 'rec:' + r.id), ...gr.map(g => 'g:' + g.id)]), anx = S.anexos.filter(a => refs.has(a.ref));
    const junto = [nds.length && plural(nds.length, 'ND emitida', 'NDs emitidas'), recs.length && plural(recs.length, 'ND recebida', 'NDs recebidas'),
      gr.length && plural(gr.length, 'mês do histórico', 'meses do histórico'), anx.length && plural(anx.length, 'PDF anexado', 'PDFs anexados')].filter(Boolean);
    confirmar(`Excluir a ${obraNome(O)}?${junto.length ? ` Saem junto: ${junto.join(', ')}.` : ''} Fica 30 dias na lixeira.`, 'Excluir', () => {
      paraLixeira(`${obraNome(O)} com tudo dela`, { obras: S.obras.filter(o => o.id === oid), nds, recs, grade: gr, anexos: anx });
      S.obras = S.obras.filter(o => o.id !== oid); S.nds = S.nds.filter(n => n.obra !== oid); S.recs = S.recs.filter(r => r.obra !== oid);
      S.grade = S.grade.filter(g => g.obra !== oid); S.anexos = S.anexos.filter(a => !refs.has(a.ref));
      reg(`excluiu a obra ${O.num}${junto.length ? ' (' + junto.join(', ') + ')' : ''}`);
      save(); closeSheet(); ui.view = null; ui.tab = 'obras'; render(); toast('Obra excluída');
    });
  },

  /* NDs */
  novaND: id => { const [oid, comp] = partes(id || ''); formND(oid, comp); },
  editND: id => formND(null, null, id),
  dCat: id => { lerND(); N.cats = N.cats.includes(id) ? N.cats.filter(x => x !== id) : [...N.cats, id]; drawND(); },
  salvarND: () => {
    lerND();
    if (!/^\d{4}-\d{2}$/.test(N.comp)) { toast('Escolha a competência'); return; }
    if (!N.num) { toast('Informe o número da ND'); return; }
    const dup = S.nds.find(n => n.obra === N.obra && n.comp === N.comp && n.id !== N.id);
    if (dup) { toast(`Já existe a ND ${dup.num} desta obra em ${mesCurto(N.comp)}`); return; }
    const o = obra(N.obra), valor = lerValor(N.valorTxt);
    if (Number.isNaN(valor)) { toast('Valor inválido'); return; }
    if (N.edit) {
      const n = nd(N.id); if (!n) { toast('Esta ND foi excluída por outra pessoa'); closeSheet(); render(); return; }
      const ks = aplicarMud(n, N.base, { comp: N.comp, num: String(N.num), resp: N.resp, valor, paga: N.paga }, ['comp', 'num', 'resp', 'valor', 'paga']);
      const txt = { comp: `competência para ${mesCurto(N.comp)}`, num: `número para ${N.num}`, resp: `responsável para ${nomeU(N.resp)}`, valor: `valor para ${brl(valor)}`, paga: N.paga ? 'como paga' : 'como não paga' };
      if (ks.length) reg(`alterou ${ks.map(k => txt[k]).join(', ')}`, n.id);
      save(); closeSheet(); render(); toast('ND atualizada'); return;
    }
    const e0 = etapas()[0], agora = nowStr();
    const n = { id: idFixo('nd', N.obra, N.comp), obra: N.obra, comp: N.comp, num: N.num, etapa: e0.id, criada: agora, resp: N.resp, por: EU.uid,
      hist: [{ id: uid(), etapa: e0.id, em: agora, por: EU.uid }], rodadas: [], notas: [],
      itens: o.cats.filter(c => N.cats.includes(c.id)).map(c => ({ id: uid(), cat: c.id, nome: c.nome, st: 'pend', notas: [] })) };
    if (N.trazer) { const ant = mesCurto(addM(N.comp, -1)); for (const i of pendAnteriores(N.obra, N.comp)) n.itens.push({ id: uid(), nome: `${i.nome} (${ant})`, st: i.st, ...(i.solPara ? { solPara: i.solPara } : {}), ...(i.solEm ? { solEm: i.solEm } : {}), notas: structuredClone(i.notas || []), de: i.id }); }
    if (valor != null) n.valor = valor; if (N.paga) n.paga = N.paga;
    adotarGrade(n.obra, 'v', n.comp, n, 'nd:' + n.id);
    S.nds.push(n);
    if (+N.num >= (+o.prox || 0)) o.prox = +N.num + 1;
    reg('criou a ND', n.id);
    save(); ui.ndTab = 'check'; abrir({ t: 'nd', id: n.id }); toast(`ND ${n.num} criada`);
  },
  excluirND: () => {
    const n = nd(N.id); if (!n) return;
    confirmar(`Excluir a ${ndTitulo(n)} (${mesCurto(n.comp)}) com todo o histórico e anotações?`, 'Excluir', () => {
      const anx = S.anexos.filter(a => a.ref === 'nd:' + n.id);
      paraLixeira(`${ndTitulo(n)} (${mesCurto(n.comp)})`, { nds: [n], anexos: anx });
      S.nds = S.nds.filter(x => x.id !== n.id); S.anexos = S.anexos.filter(a => a.ref !== 'nd:' + n.id); reg(`excluiu a ${ndTitulo(n)} (${mesCurto(n.comp)})`);
      save(); closeSheet(); ui.view = null; render();
      toastAcao('ND excluída', 'Desfazer', () => { const x = S.lixeira.find(y => y.dados.nds && y.dados.nds[0] && y.dados.nds[0].id === n.id); if (x) restaurarLixo(x.id); });
    });
  },
  irEtapa: id => { const [nid, eid] = partes(id); irEtapa(nid, eid); },
  salvarCorrecao: id => {
    const [nid, eid] = partes(id), n = nd(nid); if (!n) return;
    aplicarEtapa(n, eid, val('cEm') || nowStr(), val('cPed').trim());
    save(); closeSheet(); render(); toast('Correção registrada');
  },
  editHist: id => { const [nid, hid] = partes(id); formHist(nid, hid); },
  salvarHist: id => {
    const [nid, hid] = partes(id), n = nd(nid), h = n && n.hist.find(x => x.id === hid); if (!h) return;
    const novo = val('hEm'); if (!novo) { toast('Informe a data'); return; }
    for (const r of n.rodadas) { if (r.env === h.em) r.env = novo; if (r.resp === h.em) r.resp = novo; }
    if (h.em !== novo) reg(`corrigiu a data de "${etNome(h.etapa)}" para ${dmh(novo)}`, n.id);
    h.em = novo; if ($('#hObs')) h.obs = val('hObs');
    n.hist.sort((a, b) => a.em.localeCompare(b.em));
    save(); closeSheet(); render(); toast('Registro corrigido');
  },
  excluirHist: id => {
    const [nid, hid] = partes(id), n = nd(nid); if (!n) return;
    confirmar('Apagar este registro do histórico?', 'Apagar', () => { const h = n.hist.find(x => x.id === hid); n.hist = n.hist.filter(x => x.id !== hid); if (h) reg(`apagou o registro "${etNome(h.etapa)}" de ${dm(h.em)}`, n.id); save(); closeSheet(); render(); });
  },
  editRodada: id => { const [nid, rid] = partes(id); formRodada(nid, rid); },
  rRes: id => {
    const [nid, rid, k] = partes(id), n = nd(nid), r = n && n.rodadas.find(x => x.id === rid); if (!r) return;
    if ($('#rEnv')) r.env = val('rEnv') || null; if ($('#rResp')) r.resp = val('rResp') || null; if ($('#rPed')) r.pedido = val('rPed');
    if (k) { r.res = k; r.resp ||= nowStr(); } else { delete r.res; delete r.resp; }
    formRodada(nid, rid);
  },
  salvarRodada: id => {
    const [nid, rid] = partes(id), n = nd(nid), r = n && n.rodadas.find(x => x.id === rid); if (!r) return;
    r.env = val('rEnv') || null; if ($('#rResp')) r.resp = val('rResp') || null; if ($('#rPed')) r.pedido = val('rPed').trim();
    reg(`editou o ${n.rodadas.indexOf(r) + 1}º envio`, n.id);
    save(); closeSheet(); render(); toast('Envio atualizado');
  },
  excluirRodada: id => {
    const [nid, rid] = partes(id), n = nd(nid); if (!n) return;
    confirmar('Apagar este envio do histórico?', 'Apagar', () => { n.rodadas = n.rodadas.filter(x => x.id !== rid); reg('apagou um envio do histórico', n.id); save(); closeSheet(); render(); });
  },

  /* checklist */
  abrirItem: id => { const [nid, iid] = partes(id); formItem(nid, iid); },
  itSt: id => {
    const [nid, iid, st] = partes(id), n = nd(nid), it = n && n.itens.find(x => x.id === iid); if (!it || it.st === st) return;
    it.st = st; const h = todayStr();
    if (st === 'sol') it.solEm ||= h;
    if (st === 'rec') it.recEm = it.recEm && it.recEm >= (it.solEm || '') ? it.recEm : h;
    if (st === 'lan') { it.lanEm = h; it.recEm ||= h; }
    it.por = EU.uid;
    reg(`marcou ${it.nome} como ${ST.find(s => s.id === st).nome}`, n.id);
    save(); render(); formItem(nid, iid);
  },
  renItem: id => {
    const [nid, iid] = partes(id), it = nd(nid).itens.find(x => x.id === iid);
    openSheet(`${cab('Renomear item')}<div class="field"><input id="rnNome" value="${esc(it.nome)}"></div><button class="btn pri full lg" data-act="salvarRen" data-id="${id}">Salvar</button>`, foco('rnNome'));
  },
  salvarRen: id => { const [nid, iid] = partes(id), it = nd(nid).itens.find(x => x.id === iid), t = val('rnNome').trim(); if (!t) return; reg(`renomeou ${it.nome} para ${t}`, nid); it.nome = t; save(); render(); formItem(nid, iid); },
  remItem: id => {
    const [nid, iid] = partes(id), n = nd(nid), i = n.itens.findIndex(x => x.id === iid); if (i < 0) return;
    const [rem] = n.itens.splice(i, 1); reg(`removeu o item ${rem.nome}`, n.id); save(); closeSheet(); render();
    toastAcao(`${rem.nome} removido`, 'Desfazer', () => { n.itens.splice(i, 0, rem); save(); render(); });
  },
  addItem: id => formAddItem(id),
  addItemCat: id => {
    const [nid, cid] = partes(id), n = nd(nid), c = obra(n.obra).cats.find(x => x.id === cid); if (!c) return;
    n.itens.push({ id: uid(), cat: c.id, nome: c.nome, st: 'pend', notas: [] }); reg(`adicionou o item ${c.nome}`, n.id); save(); render(); formAddItem(nid); toast(`${c.nome} adicionado`);
  },
  addItemAvulso: nid => {
    const t = val('aiNome').trim(); if (!t) { toast('Escreva o nome do item'); return; }
    nd(nid).itens.push({ id: uid(), cat: null, nome: t, st: 'pend', notas: [] }); reg(`adicionou o item ${t}`, nid); save(); closeSheet(); render(); toast(`${t} adicionado`);
  },

  /* anotações e tarefas */
  addNota: ctx => {
    const a = alvoNotas(ctx), txt = val('nTxt-' + ctx).trim(); if (!a) return;
    if (!txt) { toast('Escreva a anotação'); return; }
    const tar = $('#nTar-' + ctx).checked;
    novaNota(a.arr, txt, tar, tar ? val('nData-' + ctx) : null);
    reg(`${tar ? 'criou a tarefa' : 'anotou'}: ${txt.length > 80 ? txt.slice(0, 78) + '…' : txt}`, a.n.id);
    save(); render(); if (a.it) formItem(a.n.id, a.it.id);
    toast(tar ? 'Tarefa salva' : 'Anotação salva');
  },
  notaFeito: id => {
    const [ctx, xid] = partes(id), a = alvoNotas(ctx), x = a && a.arr.find(y => y.id === xid); if (!x) return;
    x.feito = !x.feito; if (x.feito) { x.feitoEm = nowStr(); x.feitoPor = EU.uid; reg(`concluiu a tarefa: ${x.txt.slice(0, 80)}`, a.n.id); } else { delete x.feitoEm; delete x.feitoPor; }
    save(); render(); if ($('.sheet.show') && a.it && $('#nTxt-' + ctx)) formItem(a.n.id, a.it.id);
    if (x.feito) toastAcao('Tarefa concluída', 'Desfazer', () => { x.feito = false; delete x.feitoEm; delete x.feitoPor; save(); render(); });
  },
  editNota: id => { const [ctx, xid] = partes(id); formNota(ctx, xid); },
  salvarNota: id => {
    const [ctx, xid] = partes(id), a = alvoNotas(ctx), x = a && a.arr.find(y => y.id === xid); if (!x) return;
    const t = val('ntTxt').trim(); if (!t) { toast('A anotação está vazia'); return; }
    const tar = $('#ntTar').checked;
    aplicarMud(x, NT0 || {}, { txt: t, tarefa: tar, data: tar ? val('ntData') || null : null, hora: tar ? val('ntHora') || null : null }, ['txt', 'tarefa', 'data', 'hora']);
    if (!x.tarefa) { delete x.tarefa; delete x.data; delete x.hora; delete x.feito; delete x.feitoEm; }
    reg('editou uma anotação', a.n.id);
    save(); render(); if (a.it) formItem(a.n.id, a.it.id); else closeSheet(); toast('Salvo');
  },
  excluirNota: id => {
    const [ctx, xid] = partes(id), a = alvoNotas(ctx); if (!a) return;
    const i = a.arr.findIndex(y => y.id === xid); if (i < 0) return;
    const [rem] = a.arr.splice(i, 1); reg(`excluiu a anotação: ${rem.txt.slice(0, 80)}`, a.n.id);
    save(); render(); if (a.it) formItem(a.n.id, a.it.id); else closeSheet();
    toastAcao('Excluída', 'Desfazer', () => { a.arr.splice(i, 0, rem); save(); render(); });
  },
  novaNota: () => formNotaRapida(),
  salvarNotaRapida: () => {
    const n = nd(val('qNd')), txt = val('qTxt').trim(); if (!n) return;
    if (!txt) { toast('Escreva a anotação'); return; }
    const tar = $('#qTar').checked;
    novaNota(n.notas, txt, tar, tar ? val('qData') : null, tar ? val('qHora') : null);
    reg(`${tar ? 'criou a tarefa' : 'anotou'}: ${txt.length > 80 ? txt.slice(0, 78) + '…' : txt}`, n.id);
    save(); closeSheet(); render(); toast(tar ? 'Tarefa salva' : 'Anotação salva');
  },

  indPer: v => { ui.indPer = +v; render(); },
  exportarXlsx: () => formExcel(),
  gerarExcel: () => baixarExcel(),

  /* NDs recebidas */
  novaRec: () => formRec(null),
  abrirRec: id => {
    const r = S.recs.find(x => x.id === id); if (!r) return;
    if (!obra(r.obra)) { RC = { id, existe: true }; confirmar('Esta ND recebida é de uma obra que foi excluída. Excluir o registro também?', 'Excluir', () => A.excluirRec.cf()); return; }
    formRec(id);
  },
  salvarRec: () => {
    const f = lerRec(), valor = lerValor(f.valorTxt);
    const o = obra(f.obra), emp = f.emp || (empresas(o)[0] || {}).id || '';
    const d = { obra: f.obra, comp: f.comp, num: f.num, receb: f.receb, emp };
    if (!/^\d{4}-\d{2}$/.test(d.comp)) { toast('Escolha a competência'); return; }
    if (!d.receb) { toast('Informe a data de recebimento'); return; }
    if (Number.isNaN(valor)) { toast('Valor inválido'); return; }
    if (S.recs.some(x => x.id !== RC.id && x.obra === d.obra && x.comp === d.comp && empRec(x) === emp)) { toast(`Já existe ND recebida de ${empNome(o, emp)} em ${mesCurto(d.comp)}`); return; }
    if (RC.existe) {
      const r = S.recs.find(x => x.id === RC.id); if (!r) { toast('Este registro foi excluído por outra pessoa'); closeSheet(); render(); return; }
      const ks = aplicarMud(r, RC.base || {}, { ...d, valor, paga: f.paga }, ['obra', 'comp', 'num', 'receb', 'emp', 'valor', 'paga']);
      if (ks.includes('receb') && r.hist[0] && r.hist[0].st === 'analise') r.hist[0].em = d.receb;
      RC.base = baseRec(r);
      reg(`editou a ND recebida da ${obraNome(o)}${d.num ? ' (ND ' + d.num + ')' : ''}`);
      save(); render(); drawRec(); toast('Dados salvos'); return;
    }
    RC.id = idFixo('rc', d.obra, emp, d.comp);
    const nova = { id: RC.id, ...d, st: 'analise', por: EU.uid, hist: [{ id: uid(), st: 'analise', em: d.receb, por: EU.uid }] };
    if (valor != null) nova.valor = valor; if (f.paga) nova.paga = f.paga;
    adotarGrade(d.obra, emp, d.comp, nova, 'rec:' + nova.id);
    S.recs.push(nova);
    reg(`registrou ND recebida da ${obraNome(o)}${d.num ? ' (ND ' + d.num + ')' : ''}`);
    RC.existe = true; RC.base = baseRec(nova); save(); render(); drawRec(); toast('ND recebida registrada');
  },
  recPasso: st => {
    const r = S.recs.find(x => x.id === RC.id); if (!r) return;
    const em = val('rcData') || todayStr(), obs = st === 'revisao' ? val('rcObs').trim() : '';
    r.st = st; r.hist.push({ id: uid(), st, em, por: EU.uid, ...(obs ? { obs } : {}) });
    reg(`ND recebida da ${obraNome(obra(r.obra))}${r.num ? ' (ND ' + r.num + ')' : ''}: ${REC_ST[st].acao.toLowerCase()}`);
    save(); render(); drawRec(); toast(REC_ST[st].acao);
  },
  recDesfazer: hid => {
    const r = S.recs.find(x => x.id === RC.id); if (!r || r.hist.length < 2) return;
    r.hist = r.hist.filter(h => h.id !== hid); r.st = recUlt(r).st; save(); render(); drawRec();
  },
  excluirRec: () => confirmar('Excluir o registro desta ND recebida?', 'Excluir', () => A.excluirRec.cf()),

  /* etapas */
  novaEtapa: () => formEtapa(null),
  editEtapa: id => formEtapa(id),
  ePapel: p => { E.nome = val('eNome'); E.papel = p; drawEtapa(); },
  salvarEtapa: () => {
    E.nome = val('eNome').trim(); if (!E.nome) { toast('Dê um nome à etapa'); return; }
    const { novo, ...d } = E, i = S.etapas.findIndex(e => e.id === d.id);
    if (i >= 0) S.etapas[i] = { ...S.etapas[i], ...d }; else S.etapas.push(d);
    reg(`${novo ? 'criou' : 'editou'} a etapa "${d.nome}"`);
    save(); closeSheet(); render(); toast('Etapa salva');
  },
  excluirEtapa: () => {
    if (S.nds.some(n => n.etapa === E.id)) return;
    if (S.etapas.length <= 2) { toast('Mantenha ao menos duas etapas'); return; }
    confirmar(`Excluir a etapa "${E.nome}"? O histórico das NDs antigas mostrará "Etapa removida".`, 'Excluir', () => { S.etapas = S.etapas.filter(e => e.id !== E.id); reg(`excluiu a etapa "${E.nome}"`); save(); closeSheet(); render(); });
  },
  etMv: id => {
    const [eid, d] = partes(id), ord = etapas(), i = ord.findIndex(e => e.id === eid), j = i + +d; if (j < 0 || j >= ord.length) return;
    ord.forEach((e, k) => e.ord = k + 1); [ord[i].ord, ord[j].ord] = [ord[j].ord, ord[i].ord];
    save(); render();
  },

  /* folgas */
  novaFolga: formFolga,
  salvarFolga: () => {
    const de = val('fgDe'), ate = val('fgAte') || de, nome = val('fgNome').trim() || 'Folga';
    if (!de || ate < de) { toast('Confira as datas'); return; }
    const c = cfgRef(); let d = de, g = 0;
    while (d <= ate && g++ < 60) { if (!c.extras.some(x => x.data === d)) c.extras.push({ id: uid(), data: d, nome }); d = addD(d, 1); }
    reg(`adicionou folga: ${nome} (${dm(de)}${ate !== de ? ' a ' + dm(ate) : ''})`);
    save(); closeSheet(); ui.verFer = true; render(); toast('Folga adicionada');
  },
  remFolga: id => { const c = cfgRef(); c.extras = c.extras.filter(x => x.id !== id); save(); render(); },

  /* notificações */
  notifAtivar: async () => {
    try {
      const ok = await inscrever(true);
      if (!ok) { toast('Permissão não concedida'); render(); return; }
      await enviarFila(true); render(); toast('Notificações ativadas');
    } catch (e) { toast('Não consegui ativar as notificações'); }
  },
  notifRemover: id => confirmar('Parar de mandar notificações para este aparelho?', 'Remover', () => { S.subs = S.subs.filter(x => x.id !== id); save(); closeSheet(); render(); enviarFila(true).catch(() => {}); }),
  notifTeste: async () => {
    try { await enviarFila(true, [{ tipo: 'teste', so: EU.uid, k: 'teste-' + Date.now(), at: Date.now(), msg: { title: 'NDs · Versátil', body: 'Notificação de teste. Está funcionando!', tag: 'teste', url: './' } }]); toast('Enviada. Deve chegar em até 1 minuto.'); }
    catch (e) { toast('Não consegui enviar o teste'); }
  },
  exportar: () => exportar(),
  importar: () => $('#fileImp').click(),

  /* administração */
  travarAdm: async () => { await esquecerAdm(); render(); toast('Administração travada'); },
  novoUser: () => formUser(null),
  editUser: id => formUser(id),
  salvarUser: async () => {
    const nome = val('ufNome').trim(), login = val('ufLogin').trim().toLowerCase(), cg = val('ufCargo');
    if (!nome) { toast('Informe o nome'); return; }
    if (!/^[a-z0-9._-]{2,30}$/.test(login)) { toast('Usuário: só letras, números, ponto, hífen ou _'); return; }
    if (usuarios().some(u => u.id !== UF.id && norm(u.login) === norm(login))) { toast('Esse usuário já existe'); return; }
    const novo = UF.novo;
    if (await admFaz(() => mudarDir(d => {
      const i = d.users.findIndex(u => u.id === UF.id);
      if (i >= 0) Object.assign(d.users[i], { nome, login, cargo: cg });
      else d.users.push({ id: UF.id, nome, login, cargo: cg, aprovado: false, criado: nowStr() });
    }), novo ? 'Usuário criado' : 'Usuário atualizado')) {
      reg(`${novo ? 'criou' : 'editou'} o usuário ${nome} (${login})`); save(); closeSheet(); render();
      if (novo) openSheet(`${cab('Usuário criado')}<p style="margin-bottom:12px">Passe para <b>${esc(nome)}</b>:</p><div class="lst"><div class="r"><span>Endereço do app<small>${esc(location.href.split('?')[0].replace(/index\.html$/, ''))}</small></span></div><div class="r"><span>Usuário<small class="mono" style="font-size:13px;color:var(--ink)">${esc(login)}</small></span></div><div class="r"><span>Senha<small>${portasInfo()[cg] ? `a senha do cargo ${esc((cargo(cg) || {}).nome || '')}` : portasAtivas() ? `defina antes a senha do cargo ${esc((cargo(cg) || {}).nome || '')}` : 'a senha da equipe'}</small></span></div></div><button class="btn pri full" data-act="fechar">Ok</button>`);
    }
  },
  removerUser: id => confirmar(`Remover o acesso de ${nomeU(id)}? A pessoa sai do app no próximo uso. Para cortar de vez, troque também a senha ${portasAtivas() ? 'do cargo dela' : 'da equipe'}.`, 'Remover', async () => {
    if (await admFaz(() => mudarDir(d => { const u = d.users.find(x => x.id === id); u.removido = true; }), 'Acesso removido')) {
      S.pedidos = S.pedidos.filter(p => p.id !== id); S.subs = S.subs.filter(x => x.uid !== id); reg(`removeu o acesso de ${nomeU(id)}`); save(); closeSheet(); render();
    }
  }),
  reativarUser: async id => { if (await admFaz(() => mudarDir(d => { const u = d.users.find(x => x.id === id); delete u.removido; u.aprovado = false; }), 'Reativado. Aprove no próximo acesso.')) { reg(`reativou ${nomeU(id)}`); save(); closeSheet(); render(); } },
  reaprovar: async id => { if (await admFaz(() => mudarDir(d => { d.users.find(x => x.id === id).aprovado = false; }), 'Vai precisar de nova aprovação')) { S.pedidos = S.pedidos.filter(p => p.id !== id); save(); closeSheet(); render(); } },
  aprovar: async id => { if (await admFaz(() => mudarDir(d => { d.users.find(x => x.id === id).aprovado = true; }), `${nomeU(id)} aprovado`)) { S.pedidos = S.pedidos.filter(p => p.id !== id); reg(`aprovou o acesso de ${nomeU(id)}`); save(); render(); } },
  recusar: id => confirmar(`Recusar o acesso de ${nomeU(id)}? O usuário fica removido.`, 'Recusar', async () => {
    if (await admFaz(() => mudarDir(d => { d.users.find(x => x.id === id).removido = true; }), 'Acesso recusado')) { S.pedidos = S.pedidos.filter(p => p.id !== id); reg(`recusou o acesso de ${nomeU(id)}`); save(); closeSheet(); render(); }
  }),
  novoCargo: () => formCargo(null),
  editCargo: id => formCargo(id),
  salvarCargo: async () => {
    const nome = val('cgNome').trim(); if (!nome) { toast('Dê um nome ao cargo'); return; }
    if (cargos().some(c => c.id !== CG.id && norm(c.nome) === norm(nome))) { toast('Esse cargo já existe'); return; }
    const resp = $('#cgResp') ? val('cgResp') : null;
    if (await admFaz(() => mudarDir(d => { const c = d.cargos.find(x => x.id === CG.id); if (c) { c.nome = nome; if (resp != null) { if (resp) c.resp = resp; else delete c.resp; } } else d.cargos.push({ id: CG.id, nome, avisos: CG.avisos }); }), 'Cargo salvo')) { ui.admTab = 'cargos'; closeSheet(); render(); }
  },
  excluirCargo: () => confirmar(`Excluir o cargo "${CG.nome}"?`, 'Excluir', () => comPK(async () => { const cid = CG.id; await apagarPortaCargo(cid); if (await admFaz(() => mudarDir(d => { d.cargos = d.cargos.filter(c => c.id !== cid); }), 'Cargo excluído')) closeSheet(); })),
  reassinar: () => admFaz(() => mudarDir(() => {}), 'Lista regravada'),
  formTrocarSenha: () => { if (!ADMK) { toast('Desbloqueie a administração primeiro'); return; } formTrocarSenha(); },
  trocarSenha: async () => {
    const a = val('tsNova'), b = val('tsNova2');
    if (a.length < 10) { toast('Use pelo menos 10 caracteres'); return; }
    if (a !== b) { toast('As senhas não são iguais'); return; }
    ocupado('tsBtn', 'Trocando…');
    const fim = () => { closeSheet(); render(); toast('Senha da equipe trocada'); };
    try { await trocarSenha(a); fim(); }
    catch (e) { ocupado('tsBtn'); if (e.message === 'pk') formPK(async () => { await trocarSenha(a); fim(); }); else toast(e.message || 'Não consegui trocar a senha'); }
  },
  formSenhaAdm: () => formSenhaAdm(),
  ativFiltro: v => { ui.soAcessos = !!v; render(); },
  backupPasta: async () => {
    try { const h = await showDirectoryPicker({ id: 'nds-backup', mode: 'readwrite' }); await idb('readwrite', st => st.put(h, 'pastaBackup')); toast('Fazendo o primeiro backup…'); if (await backupAutomatico(true)) toast(`Backup gravado na pasta ${h.name}`); }
    catch (e) { if (e.name !== 'AbortError') toast('Não consegui usar essa pasta'); }
  },
  backupPermitir: async () => {
    const h = await pastaBackup(); if (!h) return;
    if ((await h.requestPermission({ mode: 'readwrite' })) === 'granted') { ui.backupPerm = false; if (await backupAutomatico(true)) toast('Backup gravado'); } else toast('Sem permissão, o backup não foi gravado');
  },
  restaurarLixo: id => restaurarLixo(id),
  desconectar: id => {
    const a = S.aparelhos.find(x => x.id === id); if (!a) return;
    confirmar(`Desconectar ${a.nome} de ${nomeU(a.uid)}? O aparelho sai do app na próxima vez que sincronizar. Para impedir que entre de novo, troque a senha do cargo.`, 'Desconectar', () => {
      a.fora = nowStr(); S.subs = S.subs.filter(x => x.dev !== id);
      regAcesso(`desconectou ${a.nome} de ${nomeU(a.uid)}`); save(); closeSheet(); render(); toast('Aparelho desconectado');
    });
  },
  admFila: async () => { try { const r = await fetch(`${SYNC_URL}/a/${SY.id}`, { cache: 'no-store', headers: { Authorization: 'Bearer ' + SY.tok } }); ui.filaInfo = await r.json(); } catch (e) { ui.filaInfo = { erro: 1 }; } render(); },
  senhaCargo: id => { if (!ADMK) { toast('Desbloqueie a administração primeiro'); return; } formSenhaCargo(id); },
  salvarSenhaCargo: async () => {
    const a = val('scNova'), b = val('scNova2'), adm = $('#scAdm') ? val('scAdm') : null;
    if (a.length < 8) { toast('Use pelo menos 8 caracteres'); return; }
    if (a !== b) { toast('As senhas não são iguais'); return; }
    if (adm != null && !adm) { toast('Digite sua senha de administrador'); return; }
    const nome = (cargo(SC) || {}).nome || '', tinha = !!portasInfo()[SC];
    ocupado('scBtn', 'Gravando…');
    try {
      if (adm != null) { try { await abrirPortas(adm); } catch (e) { throw new Error('Senha de administrador incorreta'); } }
      await definirSenhaCargo(SC, a);
      closeSheet(); render(); toast(`Senha de ${nome} ${tinha ? 'trocada' : 'definida'}`);
    } catch (e) { ocupado('scBtn'); toast(e.message === 'pk' ? 'Digite de novo sua senha de administrador' : (e.message || 'Não consegui gravar a senha')); if (e.message === 'pk') formSenhaCargo(SC); }
  },
  ativarSenhas: () => {
    if (!ADMK) { toast('Desbloqueie a administração primeiro'); return; }
    confirmar('Ativar as senhas por cargo? A senha da equipe deixa de funcionar e cada pessoa passa a entrar com a senha do seu cargo.', 'Ativar', () => comPK(async () => {
      toast('Ativando…');
      try { await ativarSenhas(); render(); toast('Senhas por cargo ativadas'); }
      catch (e) { if (e.message === 'pk') throw e; toast(e.message || 'Não consegui ativar'); }
    }), false);
  },
  pkOk: async () => {
    ocupado('pkBtn', 'Conferindo…');
    try { await abrirPortas(val('pkSenha')); } catch (e) { ocupado('pkBtn'); toast('Senha de administrador incorreta'); return; }
    const fn = PKFN; PKFN = null; closeSheet();
    if (fn) { try { await fn(); } catch (e) { toast(e.message === 'pk' ? 'Não consegui abrir as senhas' : (e.message || 'Não consegui concluir')); } }
  },
  trocarSenhaAdm: async () => {
    const atual = val('saAtual'), a = val('saNova'), b = val('saNova2');
    if (a.length < 8) { toast('Use pelo menos 8 caracteres'); return; }
    if (a !== b) { toast('As senhas novas não são iguais'); return; }
    ocupado('saBtn', 'Trocando…');
    try {
      const rec = S.sis.find(x => x.id === 'adm');
      const jwk = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(rec.priv.iv) }, await aesDeSenha(atual, rec.priv.salt), unb64(rec.priv.ct))));
      const salt = b64(crypto.getRandomValues(new Uint8Array(16))), iv = crypto.getRandomValues(new Uint8Array(12));
      const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aesDeSenha(a, salt), enc.encode(JSON.stringify(jwk))));
      const pr = portasRec();
      if (pr && pr.ct) {
        const mapa = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(pr.iv) }, await aesDeSenha(atual, pr.salt), unb64(pr.ct))));
        const ps = b64(crypto.getRandomValues(new Uint8Array(16))), pk = await aesDeSenha(a, ps);
        await gravarPortasCom(mapa, pk, ps);
        PK = { k: pk, salt: ps }; try { await idb('readwrite', st => st.put(PK, 'pk')); } catch (e) {}
      }
      rec.priv = { salt, iv: b64(iv), ct: b64(ct) };
      save(); closeSheet(); toast('Senha de administrador trocada');
    } catch (e) { ocupado('saBtn'); toast('Senha atual incorreta'); }
  },
  formV1: () => { UI_V1 = 'juntar'; formV1(); },
  v1Modo: m => { UI_V1 = m; document.querySelectorAll('#v1Modo button').forEach(b => b.classList.toggle('on', b.dataset.id === m)); },
  importarV1: async () => {
    const senha = val('v1Senha'); if (!senha) { toast('Digite a senha da v1'); return; }
    ocupado('v1Btn', 'Buscando…');
    try {
      const d = await lerV1(senha);
      const r = importarDados(d, UI_V1 === 'subst'); closeSheet(); render();
      toast(`Importado: ${plural(r.obras, 'obra')}, ${plural(r.nds, 'ND')}, ${plural(r.recs, 'recebida')}`);
    } catch (e) { ocupado('v1Btn'); toast(e.message && e.message.length < 80 ? e.message : 'Não consegui ler os dados da v1'); }
  },
};

A.excluirRec.cf = () => {
  const r = S.recs.find(x => x.id === RC.id); S.recs = S.recs.filter(x => x.id !== RC.id);
  if (r) { const anx = S.anexos.filter(a => a.ref === 'rec:' + r.id); paraLixeira(`ND recebida · ${obraNome(obra(r.obra))}${r.num ? ' · ND ' + r.num : ''} (${mesCurto(r.comp)})`, { recs: [r], anexos: anx }); S.anexos = S.anexos.filter(a => a.ref !== 'rec:' + r.id); }
  if (r) { reg(`excluiu a ND recebida da ${obraNome(obra(r.obra))}${r.num ? ' (ND ' + r.num + ')' : ''}`); }
  save(); closeSheet(); render(); toast('Excluída');
};
Object.assign(A, A2, {
  oAddEmp: () => { lerObra(); addEmpsObra(); drawObra(); setTimeout(() => $('#oEmp')?.focus(), 50); },
  oRemEmp: id => { lerObra(); O.empresas = O.empresas.filter(e => e.id !== id); drawObra(); },
});
/* =========================================================
   CHAT
   Conversas de setor (uma por cargo, automática), individuais e grupos entre setores.
   As mensagens ficam fora dos dados principais: um cofre por conversa e por mês, cifrado com a chave do chat.
   A chave do chat fica nos dados e não muda quando a chave dos dados muda (troca de senha de cargo).
   Um cofre de "resumo" guarda a última mensagem de cada conversa, para saber o que há de novo.
   Privacidade de tela: cada pessoa só vê as conversas de que participa. As individuais, nem o administrador.
   ========================================================= */
const CH = { resumo: null, rver: -1, msgs: new Map(), vistos: {}, desde: {}, aberto: null, timer: null, credC: new Map(), pend: [], fim: true, erro: false };
const KEY_LIDO = 'nds2.chatLido';
let LIDO = {}; try { LIDO = JSON.parse(localStorage.getItem(KEY_LIDO)) || {}; } catch (e) { LIDO = {}; }
const saveLido = () => { try { localStorage.setItem(KEY_LIDO, JSON.stringify(LIDO)); } catch (e) {} };
const chatAtivo = () => S.sis.some(x => x.id === 'chat');
const ymDe = ms => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const horaDe = ms => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const diaDe = ms => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
function quandoChat(ms) {
  if (!ms) return '';
  const d = diaDe(ms), h = todayStr();
  return d === h ? horaDe(ms) : d === addD(h, -1) ? 'ontem' : dm(d);
}
function chaveChat() {
  let r = S.sis.find(x => x.id === 'chat');
  if (!r && souAdm()) { r = { id: 'chat', k: b64(crypto.getRandomValues(new Uint8Array(32))), desde: ymNow() }; S.sis.push(r); save(); }
  return r ? r.k : null;
}
async function credChat(nome) {
  const k = chaveChat(); if (!k) throw new Error('sem chat');
  const ck = k + '|' + nome; if (CH.credC.has(ck)) return CH.credC.get(ck);
  const base = unb64(k), hx = u => [...u].map(b => b.toString(16).padStart(2, '0')).join('');
  const h = async tag => new Uint8Array(await crypto.subtle.digest('SHA-256', junta(base, enc.encode(tag + '|' + nome))));
  const c = { id: hx(await h('id')).slice(0, 32), tok: hx(await h('tok')), k: b64(await h('k')) };
  CH.credC.set(ck, c); return c;
}
/* lê, altera e grava um cofre do chat; repete se outra pessoa gravou no meio */
async function mexerCofre(cred, fn) {
  for (let t = 0; t < 8; t++) {
    const g = await api('GET', null, cred);
    let obj = null, ver = 0;
    if (g.status === 200) { obj = await decifrar(g.j.blob, cred); ver = g.j.ver; }
    else if (g.status !== 404) throw new Error('GET ' + g.status);
    const novo = fn(obj ? structuredClone(obj) : null);
    if (!novo) return { obj, ver, mudou: false };
    const p = await api('PUT', { baseVer: ver, blob: await cifrar(novo, cred) }, cred);
    if (p.status === 200) return { obj: novo, ver: p.j.ver, mudou: true };
    if (p.status !== 409) throw new Error('PUT ' + p.status);
    await new Promise(r => setTimeout(r, 120 + Math.random() * 500));
  }
  throw new Error('conflito');
}

/* ---------- quem participa ---------- */
const respDe = cid => (cargo(cid) || {}).resp || null;
const souResp = cid => !!EU && respDe(cid) === EU.uid;
const cargosQueRespondo = () => cargos().filter(c => souResp(c.id));
const podeCriarGrupo = () => souAdm() || cargosQueRespondo().length > 0;
const naEquipe = x => x && !x.removido && x.aprovado;
const membrosGrupo = g => (g.membros || []).filter(id => { const x = usuario(id); return naEquipe(x) && (g.setores || []).includes(x.cargo); });
const dmId = (a, b) => 'dm-' + [a, b].sort().join('-');
function conversas() {
  const u = eu(); if (!u) return [];
  const adm = !!u.admin, out = [];
  for (const c of cargos()) {
    const membros = usuarios().filter(x => naEquipe(x) && x.cargo === c.id).map(x => x.id);
    if (!membros.length) continue;
    if (u.cargo === c.id || adm) out.push({ id: 'set-' + c.id, tipo: 'setor', nome: c.nome, cargo: c.id, membros, minha: u.cargo === c.id });
  }
  for (const g of S.chats.filter(x => x.tipo === 'grupo')) {
    const membros = membrosGrupo(g), dentro = membros.includes(u.id);
    if (dentro || adm) out.push({ id: g.id, tipo: 'grupo', nome: g.nome, g, membros, minha: dentro });
  }
  for (const d of S.chats.filter(x => x.tipo === 'dm' && (x.membros || []).includes(u.id))) {
    const outro = d.membros.find(x => x !== u.id) || u.id;
    out.push({ id: d.id, tipo: 'dm', nome: nomeU(outro), outro, membros: d.membros, minha: true });
  }
  // conversa individual aberta que ainda não tem mensagem
  if (CH.aberto && CH.aberto.startsWith('dm-') && !out.some(c => c.id === CH.aberto)) {
    const ids = CH.aberto.slice(3).split('-');
    if (ids.includes(u.id)) { const outro = ids.find(x => x !== u.id) || u.id; out.push({ id: CH.aberto, tipo: 'dm', nome: nomeU(outro), outro, membros: ids, minha: true, nova: true }); }
  }
  const r = CH.resumo || {};
  return out.sort((a, b) => ((r[b.id] || {}).t || 0) - ((r[a.id] || {}).t || 0) || a.nome.localeCompare(b.nome, 'pt-BR'));
}
const conversa = id => conversas().find(c => c.id === id);
const lidoEm = conv => Math.max(LIDO[conv] || 0, (((CH.resumo || {})[conv] || {}).lidos || {})[EU && EU.uid] || 0);
const naoLida = c => { const r = (CH.resumo || {})[c.id]; return !!(c.minha && r && r.t > lidoEm(c.id) && r.por !== (EU && EU.uid)); };
const mencionado = c => { const r = (CH.resumo || {})[c.id]; return naoLida(c) && !!(r.men || []).includes(EU.uid); };
const nNaoLidas = () => conversas().filter(naoLida).length;
function podeApagar(c, m) {
  if (!EU || !c) return false;
  if (m.por === EU.uid) return true;
  if (c.tipo === 'dm') return false;
  if (souAdm()) return true;
  const autor = usuario(m.por);
  return c.tipo === 'grupo' && !!autor && souResp(autor.cargo);
}

/* ---------- leitura ---------- */
async function lerResumo() {
  const cred = await credChat('resumo');
  const g = await api('GET', null, cred);
  if (g.status === 404) { const m = CH.resumo === null; CH.resumo = {}; CH.rver = 0; return m; }
  if (g.status !== 200) throw new Error('GET ' + g.status);
  if (g.j.ver === CH.rver && CH.resumo) return false;
  CH.resumo = await decifrar(g.j.blob, cred); CH.rver = g.j.ver; return true;
}
async function lerMes(conv, ym) {
  const g = await api('GET', null, await credChat('m|' + conv + '|' + ym));
  if (g.status === 404) { CH.msgs.set(conv + '|' + ym, []); return; }
  if (g.status !== 200) throw new Error('GET ' + g.status);
  const o = await decifrar(g.j.blob, await credChat('m|' + conv + '|' + ym));
  CH.msgs.set(conv + '|' + ym, (o && o.l) || []);
}
const mesesConv = conv => [...CH.msgs.keys()].filter(k => k.startsWith(conv + '|')).map(k => k.slice(conv.length + 1)).sort();
function msgsDe(conv) {
  const l = mesesConv(conv).flatMap(ym => CH.msgs.get(conv + '|' + ym).map(m => ({ ...m, ym })));
  const ids = new Set(l.map(m => m.id));
  for (const p of CH.pend) if (p.conv === conv && !ids.has(p.m.id)) l.push({ ...p.m, ym: ymDe(p.m.em), pend: true });
  return l.sort((a, b) => a.em - b.em);
}
/* carrega o mês atual (e o da última mensagem, se for mais antigo) da conversa aberta */
/* meses que têm mensagem na conversa (o resumo guarda a lista; assim o app não procura meses vazios) */
const msDe = conv => { const r = (CH.resumo || {})[conv] || {}; return Array.isArray(r.ms) ? [...r.ms].sort() : r.t ? mesesDesde(inicioChat()) : []; };
const mesAnterior = conv => { const d = CH.desde[conv]; return d ? msDe(conv).filter(ym => ym < d).pop() || null : null; };
async function carregarConversa(conv, forcar) {
  const r = (CH.resumo || {})[conv] || {}, marca = (r.v || 0) + '|' + (r.t || 0);
  if (!forcar && CH.vistos[conv] === marca) return false;
  const ms = msDe(conv), alvo = new Set(ms.slice(-2));
  for (const ym of mesesConv(conv)) if (ms.includes(ym) && ym >= (ms.slice(-2)[0] || '9')) alvo.add(ym);
  for (const ym of alvo) await lerMes(conv, ym);
  if (!CH.desde[conv] || !alvo.has(CH.desde[conv])) CH.desde[conv] = [...alvo].sort()[0] || null;
  CH.vistos[conv] = marca;
  return true;
}
function marcarLida(conv) {
  const r = (CH.resumo || {})[conv]; if (!r || !r.t) return;
  if ((LIDO[conv] || 0) < r.t) { LIDO[conv] = r.t; saveLido(); }
  // grava no servidor para mostrar "visto" a quem enviou (só quando muda)
  const c = conversa(conv);
  if (c && c.minha && ((r.lidos || {})[EU.uid] || 0) < r.t) {
    const meu = EU.uid, t = r.t; r.lidos = { ...(r.lidos || {}), [meu]: t };
    credChat('resumo').then(cred => mexerCofre(cred, o => { o = o || {}; const x = o[conv] || {}; if (((x.lidos || {})[meu] || 0) >= t) return false; o[conv] = { ...x, lidos: { ...(x.lidos || {}), [meu]: t } }; return o; })).catch(() => {});
  }
}

/* ---------- ciclo: resumo a cada 4 s com o chat aberto, 30 s fora dele ---------- */
function agendarChat(ms) { clearTimeout(CH.timer); CH.timer = setTimeout(cicloChat, ms ?? (ui.tab === 'chat' && !document.hidden ? 4000 : 30000)); }
let CICLANDO = false;
async function cicloChat() {
  if (CICLANDO) return agendarChat();
  if (!logado() || !eu() || document.hidden) return agendarChat();
  if (!chatAtivo() && !(souAdm() && chaveChat())) return agendarChat();
  CICLANDO = true;
  try {
    const mudou = await lerResumo();
    let msgs = false;
    if (ui.tab === 'chat' && CH.aberto && conversa(CH.aberto)) { msgs = await carregarConversa(CH.aberto); marcarLida(CH.aberto); }
    CH.erro = false;
    if (mudou || msgs) redesenharChat(msgs);
    else desenharNav();
  } catch (e) { if (!CH.erro) { CH.erro = true; if (ui.tab === 'chat') redesenharChat(false); } }
  CICLANDO = false;
  agendarChat();
}

/* ---------- envio ---------- */
async function tocarResumo(conv, campos) {
  const { ym, ...resto } = campos;
  await mexerCofre(await credChat('resumo'), o => { o = o || {}; const x = o[conv] || {}; o[conv] = { ...x, ...resto, v: Date.now(), ...(ym ? { ms: [...new Set([...(x.ms || []), ym])].sort() } : {}) }; return o; });
}
const previa = m => m.txt ? m.txt.replace(/\s+/g, ' ').slice(0, 80) : m.arq ? 'Arquivo: ' + m.arq.nome : m.nd ? m.nd.t : '';
async function enviarMsg(c, txt, arq, extra = {}) {
  const m = { id: uid(), por: EU.uid, em: Date.now(), ...(txt ? { txt } : {}), ...(arq ? { arq } : {}), ...extra };
  if (txt) { const men = c.membros.filter(id => id !== EU.uid && txt.includes('@' + nomeU(id))); if (men.length) m.men = men; }
  CH.pend.push({ conv: c.id, m }); redesenharChat(true, true);
  try {
    if (c.tipo === 'dm' && !S.chats.some(x => x.id === c.id)) { S.chats.push({ id: c.id, tipo: 'dm', membros: [...c.membros].sort(), em: nowStr() }); save(); }
    const ym = ymDe(m.em);
    const r = await mexerCofre(await credChat('m|' + c.id + '|' + ym), o => { o = o || { l: [] }; if (!o.l.some(x => x.id === m.id)) o.l.push(m); return o; });
    CH.msgs.set(c.id + '|' + ym, r.obj.l);
    await tocarResumo(c.id, { t: m.em, por: m.por, p: previa(m), men: m.men || [], ym });
    LIDO[c.id] = m.em; saveLido();
    CH.pend = CH.pend.filter(p => p.m.id !== m.id);
    notificarChat(c, m).catch(() => {});
    lerResumo().then(() => { CH.vistos[c.id] = ((CH.resumo[c.id] || {}).v || 0) + '|' + ((CH.resumo[c.id] || {}).t || 0); redesenharChat(false); }).catch(() => {});
    redesenharChat(true);
  } catch (e) {
    const p = CH.pend.find(p => p.m.id === m.id); if (p) p.erro = true;
    redesenharChat(false); toast('Não consegui enviar. Toque na mensagem para tentar de novo.');
  }
}
async function reenviar(id) {
  const p = CH.pend.find(x => x.m.id === id); if (!p) return;
  CH.pend = CH.pend.filter(x => x !== p);
  const c = conversa(p.conv); if (c) enviarMsg(c, p.m.txt, p.m.arq);
}
async function notificarChat(c, m) {
  const dest = c.membros.filter(id => id !== EU.uid && naEquipe(usuario(id)));
  const subs = (S.subs || []).filter(x => dest.includes(x.uid));
  if (!subs.length) return;
  const titulo = c.tipo === 'dm' ? nomeU(EU.uid) : `${c.nome} · ${primeiro(EU.uid)}`;
  const corpo = m.txt ? m.txt.slice(0, 160) : m.arq ? 'Enviou o arquivo ' + m.arq.nome : m.nd ? 'Enviou ' + m.nd.t : '';
  const items = [];
  for (const x of subs) {
    const men = (m.men || []).includes(x.uid);
    const msg = { title: men ? `${nomeU(EU.uid)} mencionou você${c.tipo !== 'dm' ? ' · ' + c.nome : ''}` : titulo, body: corpo, tag: 'chat-' + c.id, url: './?chat=' + encodeURIComponent(c.id) };
    items.push({ k: 'chat|' + m.id + '|' + x.id, at: Date.now(), ep: x.ep, b: await selar(x, msg) });
  }
  await fetch(`${SYNC_URL}/a/${SY.id}`, { method: 'PUT', cache: 'no-store', headers: { Authorization: 'Bearer ' + SY.tok, 'Content-Type': 'application/json' }, body: JSON.stringify({ chat: true, items }) });
}
async function editarMsg(c, m, txt) {
  const r = await mexerCofre(await credChat('m|' + c.id + '|' + m.ym), o => { const x = o && o.l.find(y => y.id === m.id); if (!x || x.por !== EU.uid || x.txt === txt) return false; x.txt = txt; x.ed = Date.now(); return o; });
  if (r.obj) CH.msgs.set(c.id + '|' + m.ym, r.obj.l);
  if (r.mudou) { const ult = r.obj.l[r.obj.l.length - 1]; await tocarResumo(c.id, ult && ult.id === m.id ? { p: previa(ult) } : {}); }
}
async function apagarMsg(c, m) {
  const r = await mexerCofre(await credChat('m|' + c.id + '|' + m.ym), o => { if (!o) return false; const n = o.l.length; o.l = o.l.filter(y => y.id !== m.id); return o.l.length !== n ? o : false; });
  if (r.obj) CH.msgs.set(c.id + '|' + m.ym, r.obj.l);
  if (r.mudou) {
    const resto = msgsDe(c.id), ult = resto[resto.length - 1];
    await tocarResumo(c.id, ult ? { t: ult.em, por: ult.por, p: previa(ult) } : { t: 0, por: '', p: '' });
    // libera o espaço do arquivo no servidor
    if (m.arq) for (const p of m.arq.partes || []) liberarParte(p).catch(() => {});
  }
}
async function liberarParte(p) { const g = await api('GET', null, p); if (g.status === 200) await api('PUT', { baseVer: g.j.ver, blob: 'x' }, p); }
async function subirArqChat(file) {
  if (file.size > ARQ_MAX) throw new Error('Arquivo maior que 25 MB');
  const buf = new Uint8Array(await file.arrayBuffer()), kRaw = crypto.getRandomValues(new Uint8Array(32));
  if (!buf.length) throw new Error('O arquivo está vazio');
  const key = await crypto.subtle.importKey('raw', kRaw, 'AES-GCM', false, ['encrypt']);
  const partes = [], total = Math.max(1, Math.ceil(buf.length / ARQ_PARTE));
  for (let i = 0; i < total; i++) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, buf.subarray(i * ARQ_PARTE, (i + 1) * ARQ_PARTE)));
    const p = { id: hexAl(16), tok: hexAl(32) };
    const r = await api('PUT', { baseVer: 0, blob: 'p1.' + b64(junta(iv, ct)) }, p);
    if (r.status !== 200) throw new Error('Não consegui enviar o arquivo');
    partes.push(p);
    CH.subindo = Math.round((i + 1) / total * 100); desenharMsgs();
  }
  return { nome: file.name, tam: buf.length, tipo: file.type || '', k: b64(kRaw), partes };
}

/* ---------- telas ---------- */
const icoConv = c => c.tipo === 'dm' ? avatar(c.outro) : `<span class="av ${c.tipo === 'grupo' ? 'g' : 's'}">${esc(iniciais(c.nome))}</span>`;
function subConv(c) {
  if (c.tipo === 'dm') { const x = usuario(c.outro), cg = x && cargo(x.cargo); return cg ? cg.nome : ''; }
  if (c.tipo === 'setor') return `Setor · ${plural(c.membros.length, 'pessoa')}`;
  return `${(c.g.setores || []).map(s => (cargo(s) || {}).nome).filter(Boolean).join(' + ')} · ${plural(c.membros.length, 'pessoa')}`;
}
function htmlLista() {
  const l = conversas(), r = CH.resumo || {};
  const grupo = (t, arr) => arr.length ? `<div class="chsec">${t}</div>` + arr.map(c => { const x = r[c.id] || {}, nl = naoLida(c);
    return `<button class="chi ${CH.aberto === c.id ? 'on' : ''} ${nl ? 'nl' : ''}" data-act="chatAbrir" data-id="${esc(c.id)}">${icoConv(c)}<span class="cht"><b>${esc(c.nome)}</b><small>${x.p ? (x.por && x.por !== EU.uid && c.tipo !== 'dm' ? esc(primeiro(x.por)) + ': ' : x.por === EU.uid ? 'Você: ' : '') + esc(x.p) : esc(subConv(c))}</small></span><span class="chq">${quandoChat(x.t)}${mencionado(c) ? '<em>@</em>' : nl ? '<i></i>' : ''}</span></button>`; }).join('') : '';
  return `${grupo('Setores', l.filter(c => c.tipo === 'setor'))}${grupo('Grupos', l.filter(c => c.tipo === 'grupo'))}${grupo('Conversas', l.filter(c => c.tipo === 'dm'))}`;
}
const marcarMen = (txt, c) => { let h = esc(txt); for (const id of c.membros) { const nm = esc('@' + nomeU(id)); h = h.split(nm).join(`<b class="chmen">${nm}</b>`); } return h; };
function vistoPor(c, m) {
  const lidos = (((CH.resumo || {})[c.id] || {}).lidos) || {};
  const quem = c.membros.filter(id => id !== EU.uid && (lidos[id] || 0) >= m.em);
  if (!quem.length) return '';
  return c.tipo === 'dm' ? 'visto' : `<span title="${esc(quem.map(nomeU).join(', '))}">visto por ${quem.length}</span>`;
}
function htmlMsgs(c) {
  const q = CH.busca && CH.busca.conv === c.id ? norm(CH.busca.q) : '';
  let l = msgsDe(c.id);
  if (q) { l = l.filter(m => norm((m.txt || '') + ' ' + (m.arq ? m.arq.nome : '') + ' ' + (m.nd ? m.nd.t : '')).includes(q)); if (!l.length) return `<div class="empty">Nada encontrado.</div>`; }
  const minhaUlt = [...l].reverse().find(m => m.por === EU.uid && !m.pend);
  const antes = mesAnterior(c.id);
  let html = antes && !q ? `<div class="chmais"><button class="btn sm ghost" data-act="chatAntes">Mensagens de ${mesAno(antes)}</button></div>` : '';
  if (!l.length) return html + `<div class="empty">Nenhuma mensagem.</div>`;
  let dia = '', ant = null;
  for (const m of l) {
    const d = diaDe(m.em);
    if (d !== dia) { dia = d; ant = null; html += `<div class="chdia"><span>${d === todayStr() ? 'Hoje' : d === addD(todayStr(), -1) ? 'Ontem' : `${SEMANA[dow(d)]}, ${dmy(d)}`}</span></div>`; }
    const meu = m.por === EU.uid, junto = ant && ant.por === m.por && m.em - ant.em < 5 * 60e3;
    const acoes = [!m.pend ? `<button data-act="chatResponder" data-id="${m.id}">Responder</button>` : '', meu && m.txt && !m.pend ? `<button data-act="chatEditar" data-id="${m.id}">Editar</button>` : '', podeApagar(c, m) && !m.pend ? `<button data-act="chatApagar" data-id="${m.id}">Apagar</button>` : ''].join('');
    const img = m.arq && /^image\//.test(m.arq.tipo || '') && m.arq.tam < 15e6;
    const p = m.pend ? CH.pend.find(x => x.m.id === m.id) : null;
    html += `<div class="chm ${meu ? 'eu' : ''} ${junto ? 'junto' : ''} ${m.pend ? 'pend' : ''}" ${p && p.erro ? `data-act="chatReenviar" data-id="${m.id}"` : ''}>
      ${!meu && !junto ? `<div class="chau">${avatar(m.por, 'sm')}<b>${esc(nomeU(m.por))}</b></div>` : ''}
      <div class="chb" id="m-${m.id}">${m.re ? `<button class="chre" data-act="chatIrMsg" data-id="${m.re.id}"><b>${esc(nomeU(m.re.por))}</b>${esc(m.re.p)}</button>` : ''}${m.nd ? `<button class="chnd" data-act="chatAbrirND" data-id="${m.nd.id}">${ico('doc')}<span>${esc(m.nd.t)}</span></button>` : ''}${m.txt ? `<div class="chtx">${marcarMen(m.txt, c)}</div>` : ''}${img ? `<button class="chimg" data-act="chatArq" data-id="${m.id}"><img data-img="${m.id}" alt="${esc(m.arq.nome)}"></button>` : ''}${m.arq && !img ? `<button class="charq" data-act="chatArq" data-id="${m.id}"><span class="ai">${esc((m.arq.nome.split('.').pop() || 'arq').slice(0, 4).toUpperCase())}</span><span class="an"><b>${esc(m.arq.nome)}</b><small>${tamTxt(m.arq.tam)}</small></span>${ico('download')}</button>` : ''}
      <div class="chmeta">${m.ed ? 'editada · ' : ''}${p ? (p.erro ? 'não enviada · tocar para tentar de novo' : 'enviando…') : horaDe(m.em)}${minhaUlt && m.id === minhaUlt.id ? (v => v ? ' · ' + v : '')(vistoPor(c, m)) : ''}${acoes ? `<span class="chac">${acoes}</span>` : ''}</div></div></div>`;
    ant = m;
  }
  if (CH.subindo != null) html += `<div class="chm eu pend"><div class="chb"><div class="chmeta">Enviando arquivo ${CH.subindo}%</div></div></div>`;
  return html;
}
function vChat() {
  if (!chatAtivo()) return `<div class="ph"><div><h1>Chat</h1></div></div><div class="empty">O chat ainda não foi ativado pelo administrador.</div>`;
  const c = CH.aberto && conversa(CH.aberto);
  if (CH.aberto && !c) CH.aberto = null;
  const lista = `<div class="chl ${c ? 'tem' : ''}"><div class="chlh"><h1>Chat</h1><div class="sp"></div>
      ${podeCriarGrupo() ? `<button class="btn sm" data-act="chatNovoGrupo" title="Novo grupo">${ico('users')}Grupo</button>` : ''}<button class="btn sm pri" data-act="chatNova" title="Nova conversa">${ico('plus')}Conversa</button></div>
      <div class="chll" id="chatLista">${htmlLista()}</div></div>`;
  const conv = c ? `<div class="chc"><div class="chch"><button class="btn ghost sm chvolta" data-act="chatVoltar" aria-label="Voltar">${ico('left')}</button>${icoConv(c)}<div class="cht"><b>${esc(c.nome)}</b><small>${esc(subConv(c))}${!c.minha ? ' · você vê como administrador' : ''}</small></div><div class="sp"></div>
        <button class="btn sm ghost" data-act="chatBusca" aria-label="Buscar nesta conversa" title="Buscar nesta conversa">${ico('search')}</button>
        ${c.tipo === 'grupo' && (souAdm() || c.g.por === EU.uid) ? `<button class="btn sm ghost" data-act="chatEditGrupo" data-id="${esc(c.id)}">Editar grupo</button>` : ''}</div>
      ${CH.busca && CH.busca.conv === c.id ? `<div class="chbusca"><input id="chatBuscaTxt" placeholder="Buscar nesta conversa" value="${esc(CH.busca.q)}" autocomplete="off"><button class="btn sm ghost" data-act="chatBuscaFechar" aria-label="Fechar busca">${ico('x')}</button></div>` : ''}
      <div class="chms" id="chatMsgs">${htmlMsgs(c)}</div>
      ${CH.erro ? `<div class="cherr">Sem conexão com o chat. Tentando de novo…</div>` : ''}
      ${CH.resp && CH.resp.conv === c.id ? `<div class="chresp"><span><b>Respondendo a ${esc(nomeU(CH.resp.por))}</b>${esc(CH.resp.p)}</span><button class="btn sm ghost" data-act="chatRespCancelar" aria-label="Cancelar resposta">${ico('x')}</button></div>` : ''}
      <div class="chsug" id="chatSug" hidden></div>
      <div class="chcomp"><button class="btn ghost" data-act="chatAnexar" aria-label="Anexar arquivo" title="Anexar arquivo" ${CH.subindo != null ? 'disabled' : ''}>${ico('clip')}</button>
        <textarea id="chatTxt" rows="1" placeholder="Mensagem para ${esc(c.nome)}">${esc(ui.chatRasc && ui.chatRasc[c.id] || '')}</textarea>
        <button class="btn pri" data-act="chatEnviar" aria-label="Enviar">${ico('send')}</button><input type="file" id="fileChat" hidden></div></div>`
    : `<div class="chc vazio"><div class="empty">Escolha uma conversa.</div></div>`;
  return `<div class="chat">${lista}${conv}</div>`;
}
/* redesenha só a lista e as mensagens, sem mexer no que está sendo digitado */
function redesenharChat(msgs, rolar) {
  if (!logado() || !eu() || $('#app').hidden) return;
  desenharNav();
  if (ui.tab !== 'chat' || ui.view || !$('.chat')) return;
  const l = $('#chatLista'); if (l) l.innerHTML = htmlLista();
  if (msgs) desenharMsgs(rolar);
  const e = $('.cherr'); if (!CH.erro && e) e.remove();
}
function desenharMsgs(rolar) {
  const box = $('#chatMsgs'), c = CH.aberto && conversa(CH.aberto); if (!box || !c) return;
  const noFim = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
  box.innerHTML = htmlMsgs(c);
  if (rolar || noFim) box.scrollTop = box.scrollHeight;
  carregarImagens();
}
const URL_IMG = new Map();
async function carregarImagens() {
  const c = CH.aberto && conversa(CH.aberto); if (!c) return;
  for (const el of document.querySelectorAll('#chatMsgs img[data-img]')) {
    const id = el.dataset.img;
    if (URL_IMG.has(id)) { el.src = URL_IMG.get(id); continue; }
    const m = msgsDe(c.id).find(x => x.id === id); if (!m || !m.arq) continue;
    URL_IMG.set(id, '');
    try {
      const blob = await baixarArquivo({ id: 'chat-' + m.id, ...m.arq }), u = URL.createObjectURL(blob); URL_IMG.set(id, u);
      const box = $('#chatMsgs'), fim = box && box.scrollHeight - box.scrollTop - box.clientHeight < 60;
      for (const e of document.querySelectorAll(`#chatMsgs img[data-img="${id}"]`)) e.src = u;
      if (fim) setTimeout(() => { const b = $('#chatMsgs'); if (b) b.scrollTop = b.scrollHeight; }, 50);
    } catch (e) { URL_IMG.delete(id); }
  }
}
function posRenderChat() {
  const box = $('#chatMsgs'); if (box) box.scrollTop = box.scrollHeight;
  carregarImagens();
  const t = $('#chatTxt'); if (t) ajustarTxt(t);
}
function ajustarTxt(t) { t.style.height = 'auto'; t.style.height = Math.min(160, t.scrollHeight + 2) + 'px'; }
async function abrirConversa(id) {
  if (!logado() || !eu()) return;
  CH.aberto = id; ui.tab = 'chat'; ui.view = null; render(); posRenderChat();
  if (innerWidth > 860) $('#chatTxt')?.focus();
  try { if (await carregarConversa(id)) desenharMsgs(true); marcarLida(id); redesenharChat(false); CH.erro = false; }
  catch (e) { CH.erro = true; redesenharChat(false); }
}

/* ---------- backup do chat: conversas de setor e grupos (as individuais ficam de fora, ninguém além das duas pessoas vê) ---------- */
function mesesDesde(ym0) { const l = []; for (let ym = ym0; ym <= ymNow() && l.length < 240; ym = addM(ym, 1)) l.push(ym); return l; }
const inicioChat = () => ((S.sis.find(x => x.id === 'chat') || {}).desde) || '2026-12';
async function coletarChat() {
  if (!chatAtivo()) return null;
  const out = {};
  if (CH.resumo === null) await lerResumo();
  for (const c of conversas().filter(c => c.tipo !== 'dm')) for (const ym of msDe(c.id)) {
    const g = await api('GET', null, await credChat('m|' + c.id + '|' + ym));
    if (g.status !== 200) continue;
    const o = await decifrar(g.j.blob, await credChat('m|' + c.id + '|' + ym));
    if (o && o.l && o.l.length) out[c.id + '|' + ym] = o.l;
  }
  return out;
}
async function restaurarChat(dados) {
  if (!chaveChat()) return 0;
  let n = 0;
  for (const [k, l] of Object.entries(dados)) {
    if (!Array.isArray(l) || !l.length) continue;
    const i = k.lastIndexOf('|'), conv = k.slice(0, i), ym = k.slice(i + 1);
    const r = await mexerCofre(await credChat('m|' + conv + '|' + ym), o => { o = o || { l: [] }; const ids = new Set(o.l.map(x => x.id)); const novos = l.filter(x => x && x.id && !ids.has(x.id)); if (!novos.length) return false; n += novos.length; o.l = [...o.l, ...novos].sort((a, b) => a.em - b.em); return o; });
    if (r.mudou) { const ult = r.obj.l[r.obj.l.length - 1]; await tocarResumo(conv, { t: ult.em, por: ult.por, p: previa(ult), ym }); }
  }
  return n;
}

/* ---------- formulários ---------- */
function formNovaConversa() {
  const l = usuarios().filter(x => naEquipe(x) && x.id !== EU.uid).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  openSheet(`${cab('Nova conversa')}<div class="field"><input id="chBusca" placeholder="Procurar pessoa" autocomplete="off"></div>
    <div class="lst" id="chPessoas">${l.map(x => `<div class="r" data-act="chatDM" data-id="${x.id}" data-nome="${esc(norm(x.nome + ' ' + x.login))}" style="cursor:pointer">${avatar(x.id)}<span>${esc(x.nome)}<small>${esc((cargo(x.cargo) || {}).nome || '')}</small></span></div>`).join('') || '<div class="empty">Ninguém para conversar ainda.</div>'}</div>`, foco('chBusca'));
}
let GR = null;
function formGrupo(id) {
  const g = id ? S.chats.find(x => x.id === id) : null;
  const meus = souAdm() ? cargos().map(c => c.id) : cargosQueRespondo().map(c => c.id);
  GR = g ? { ...structuredClone(g) } : { id: 'g-' + uid(), tipo: 'grupo', nome: '', setores: souAdm() ? [] : meus.slice(0, 1), membros: [EU.uid], por: EU.uid, novo: true };
  drawGrupo();
}
function drawGrupo() {
  const fixos = souAdm() ? [] : cargosQueRespondo().map(c => c.id);
  const pessoas = usuarios().filter(x => naEquipe(x) && GR.setores.includes(x.cargo)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  openSheet(`${cab(GR.novo ? 'Novo grupo' : 'Editar grupo')}
    <div class="field"><label for="grNome">Nome do grupo</label><input id="grNome" value="${esc(GR.nome)}" placeholder="Ex.: Financeiro e Licitações"></div>
    <div class="field"><span class="flabel">Setores</span><div class="chips">${cargos().map(c => `<button type="button" class="chip ${GR.setores.includes(c.id) ? 'on' : ''}" data-act="grSetor" data-id="${c.id}" ${fixos.includes(c.id) && GR.setores.includes(c.id) && GR.setores.filter(s => fixos.includes(s)).length === 1 ? 'disabled' : ''}>${esc(c.nome)}</button>`).join('')}</div></div>
    <div class="field"><span class="flabel">Pessoas</span>${pessoas.length ? `<div class="lst">${pessoas.map(x => `<label class="r" style="cursor:pointer"><input type="checkbox" class="tg" data-grm="${x.id}" ${GR.membros.includes(x.id) ? 'checked' : ''}>${avatar(x.id, 'sm')}<span>${esc(x.nome)}<small>${esc((cargo(x.cargo) || {}).nome || '')}</small></span></label>`).join('')}</div>` : '<div class="empty">Escolha os setores.</div>'}</div>
    <button class="btn pri full lg" data-act="salvarGrupo">${GR.novo ? 'Criar grupo' : 'Salvar'}</button>
    ${!GR.novo ? `<div style="margin-top:8px"><button class="btn danger full" data-act="excluirGrupo">Excluir grupo</button></div>` : ''}`, GR.novo ? foco('grNome') : null);
}
function lerGrupo() { GR.nome = val('grNome').trim(); GR.membros = [...document.querySelectorAll('[data-grm]')].filter(e => e.checked).map(e => e.dataset.grm); }
let ED = null;
function formEditarMsg(m) {
  ED = m;
  openSheet(`${cab('Editar mensagem')}<div class="field"><textarea id="edTxt" rows="4">${esc(m.txt)}</textarea></div><button class="btn pri full lg" data-act="salvarEdMsg" id="edBtn">Salvar</button>`, foco('edTxt'));
}
const msgAberta = id => { const c = CH.aberto && conversa(CH.aberto); return c ? { c, m: msgsDe(c.id).find(x => x.id === id) } : {}; };

function formNdNoChat(nid) {
  const n = nd(nid); if (!n) return;
  const l = conversas().filter(c => c.minha);
  openSheet(`${cab('Enviar no chat')}<p class="hint" style="margin-top:-8px">${esc(ndTitulo(n))} · ${mesCurto(n.comp)}</p>
    <div class="lst">${l.map(c => `<div class="r" data-act="ndChatEnviar" data-id="${esc(nid + '~' + c.id)}" style="cursor:pointer">${icoConv(c)}<span>${esc(c.nome)}<small>${esc(subConv(c))}</small></span></div>`).join('') || '<div class="empty">Nenhuma conversa.</div>'}</div>
    <button class="btn full" data-act="chatNova">${ico('plus')}Outra pessoa</button>`);
  CH.ndPendente = nid;
}
const A_CHAT = {
  chatAbrir: id => abrirConversa(id),
  chatResponder: id => { const { c, m } = msgAberta(id); if (!m) return; CH.resp = { conv: c.id, id: m.id, por: m.por, p: previa(m).slice(0, 80) }; render(); posRenderChat(); $('#chatTxt')?.focus(); },
  chatRespCancelar: () => { CH.resp = null; render(); posRenderChat(); },
  chatIrMsg: id => { const e = document.getElementById('m-' + id); if (e) { e.scrollIntoView({ block: 'center', behavior: 'smooth' }); e.classList.add('pisca'); setTimeout(() => e.classList.remove('pisca'), 1400); } else toast('Mensagem de um mês que não está carregado'); },
  chatBusca: async () => {
    const c = CH.aberto; if (!c) return;
    if (CH.busca && CH.busca.conv === c) { CH.busca = null; render(); posRenderChat(); return; }
    CH.busca = { conv: c, q: '' }; render(); $('#chatBuscaTxt')?.focus();
    // traz todos os meses da conversa para a busca valer para o histórico inteiro
    try { const ms = msDe(c); for (const ym of ms) if (!CH.msgs.has(c + '|' + ym)) await lerMes(c, ym); if (ms.length) CH.desde[c] = ms[0]; desenharMsgs(); } catch (e) {}
  },
  chatBuscaFechar: () => { CH.busca = null; render(); posRenderChat(); },
  chatSug: id => {
    const t = $('#chatTxt'); if (!t) return;
    t.value = t.value.replace(/@([^\s@]*)$/, '@' + nomeU(id) + ' '); ui.chatRasc ??= {}; ui.chatRasc[CH.aberto] = t.value;
    $('#chatSug').hidden = true; t.focus(); ajustarTxt(t);
  },
  chatAbrirND: id => { if (!nd(id)) { toast('Esta ND não existe mais'); return; } if (!pode('nds')) { toast('Seu cargo não tem acesso às NDs'); return; } abrir({ t: 'nd', id }); },
  ndNoChat: id => formNdNoChat(id),
  ndChatEnviar: async id => {
    const [nid, conv] = id.split('~'), n = nd(nid), c = conversa(conv); if (!n || !c) return;
    closeSheet(); await enviarMsg(c, '', null, { nd: { id: n.id, t: `${ndTitulo(n)} · ${mesCurto(n.comp)}` } }); toast(`Enviada para ${c.nome}`);
  },
  chatVoltar: () => { CH.aberto = null; render(); },
  chatNova: () => formNovaConversa(),
  chatDM: async id => {
    closeSheet(); const conv = dmId(EU.uid, id); await abrirConversa(conv);
    if (CH.ndPendente) { const n = nd(CH.ndPendente), c = conversa(conv); CH.ndPendente = null; if (n && c) enviarMsg(c, '', null, { nd: { id: n.id, t: `${ndTitulo(n)} · ${mesCurto(n.comp)}` } }); }
  },
  chatEnviar: () => {
    const c = CH.aberto && conversa(CH.aberto), t = $('#chatTxt'); if (!c || !t) return;
    const txt = t.value.trim(); if (!txt) return;
    if (txt.length > 4000) { toast('Mensagem longa demais'); return; }
    t.value = ''; ajustarTxt(t); if (ui.chatRasc) delete ui.chatRasc[c.id]; t.focus();
    const re = CH.resp && CH.resp.conv === c.id ? { re: { id: CH.resp.id, por: CH.resp.por, p: CH.resp.p } } : {};
    if (CH.resp) { CH.resp = null; $('.chresp')?.remove(); }
    enviarMsg(c, txt, null, re);
  },
  chatReenviar: id => reenviar(id),
  chatAnexar: () => $('#fileChat')?.click(),
  chatArq: async id => {
    const { m } = msgAberta(id); if (!m || !m.arq) return;
    toast('Baixando…');
    try {
      const blob = await baixarArquivo({ id: 'chat-' + m.id, ...m.arq }), file = new File([blob], m.arq.nome, { type: m.arq.tipo || 'application/octet-stream' });
      if (ehIOS && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch (e) {} return; }
      baixar(blob, m.arq.nome);
    } catch (e) { toast('Não consegui baixar o arquivo'); }
  },
  chatEditar: id => { const { m } = msgAberta(id); if (m && m.por === EU.uid) formEditarMsg(m); },
  salvarEdMsg: async () => {
    const txt = val('edTxt').trim(), m = ED, c = CH.aberto && conversa(CH.aberto);
    if (!txt) { toast('A mensagem não pode ficar vazia'); return; }
    if (!m || !c) return closeSheet();
    ocupado('edBtn', 'Salvando…');
    try { await editarMsg(c, m, txt); closeSheet(); desenharMsgs(); }
    catch (e) { ocupado('edBtn'); toast('Não consegui editar'); }
  },
  chatApagar: id => {
    const { c, m } = msgAberta(id); if (!m || !podeApagar(c, m)) return;
    confirmar('Apagar esta mensagem?', 'Apagar', async () => {
      try { await apagarMsg(c, m); desenharMsgs(); redesenharChat(false); toast('Mensagem apagada'); }
      catch (e) { toast('Não consegui apagar'); }
    });
  },
  chatAntes: async () => {
    const c = CH.aberto, ym = c && mesAnterior(c); if (!ym) return;
    const box = $('#chatMsgs'), h0 = box ? box.scrollHeight : 0;
    try { await lerMes(c, ym); CH.desde[c] = ym; desenharMsgs(); if (box) box.scrollTop = box.scrollHeight - h0; }
    catch (e) { toast('Não consegui carregar'); }
  },
  chatNovoGrupo: () => { if (podeCriarGrupo()) formGrupo(null); },
  chatEditGrupo: id => { const g = S.chats.find(x => x.id === id); if (g && (souAdm() || g.por === EU.uid)) formGrupo(id); },
  grSetor: id => {
    lerGrupo();
    if (GR.setores.includes(id)) { GR.setores = GR.setores.filter(s => s !== id); GR.membros = GR.membros.filter(u => (usuario(u) || {}).cargo !== id); }
    else GR.setores.push(id);
    drawGrupo();
  },
  salvarGrupo: () => {
    lerGrupo();
    if (!GR.nome) { toast('Dê um nome ao grupo'); return; }
    if (GR.setores.length < 2) { toast('Escolha pelo menos dois setores'); return; }
    if (!souAdm() && !GR.setores.some(s => souResp(s))) { toast('O grupo precisa incluir o seu setor'); return; }
    if (GR.setores.includes(eu().cargo) && !GR.membros.includes(EU.uid)) GR.membros.push(EU.uid);
    if (membrosGrupo(GR).length < 2) { toast('Escolha pelo menos duas pessoas'); return; }
    const { novo, ...g } = GR;
    S.chats = S.chats.filter(x => x.id !== g.id); S.chats.push({ ...g, membros: membrosGrupo(g) });
    reg(`${novo ? 'criou' : 'editou'} o grupo de chat ${g.nome}`); save(); closeSheet();
    CH.aberto = g.id; ui.tab = 'chat'; render(); posRenderChat(); toast(novo ? 'Grupo criado' : 'Grupo salvo');
  },
  excluirGrupo: () => confirmar(`Excluir o grupo "${GR.nome}"? As mensagens deixam de aparecer para todos.`, 'Excluir', () => {
    const id = GR.id; S.chats = S.chats.filter(x => x.id !== id); reg(`excluiu o grupo de chat ${GR.nome}`); save();
    if (CH.aberto === id) CH.aberto = null; closeSheet(); render(); toast('Grupo excluído');
  }),
};

Object.assign(A, A_CHAT);
{ const _tab = A.tab; A.tab = id => { _tab(id); if (id === 'chat') { posRenderChat(); agendarChat(100); } }; }

/* ---------- eventos ---------- */
/* ações que dependem do que o cargo pode ver */
const ACT_PERM = { abrirND: 'nds', novaND: 'nds', celCriarND: 'nds', abrirObra: 'obras', novaObra: 'obras', editObra: 'obras', abrirRec: 'recebidas', novaRec: 'recebidas', celCriarRec: 'recebidas',
  abrirBusca: 'busca', novaNota: 'busca', exportarXlsx: 'dados', exportar: 'dados', novaEtapa: 'equipe', editEtapa: 'equipe', etMv: 'equipe', novaFolga: 'equipe', remFolga: 'equipe' };
function permAcao(act, id) { const k = act === 'tab' ? (NAV.some(x => x[0] === id) ? id : null) : ACT_PERM[act]; return !k || pode(k); }
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el || el.disabled) return;
  const fn = A[el.dataset.act]; if (!fn) return;
  e.preventDefault(); e.stopPropagation();
  if (logado() && !permAcao(el.dataset.act, el.dataset.id)) { toast('Seu cargo não tem acesso a esta parte'); return; }
  fn(el.dataset.id, el);
});
document.addEventListener('submit', async e => {
  const f = e.target.dataset.form; if (!f) return;
  e.preventDefault();
  if (f === 'login') {
    const login = val('lgUser'), senha = val('lgSenha');
    AUTH = { tela: 'carregando', txt: 'Entrando…', login }; renderAuth();
    try { await entrar(login, senha); AUTH = { tela: 'login' }; render(); }
    catch (err) { AUTH = { tela: 'login', msg: err.message || 'Não consegui entrar.', login }; renderAuth(); }
  }
  if (f === 'config') {
    const d = { nome: val('cfNome').trim(), login: val('cfLogin').trim().toLowerCase(), senha: val('cfSenha'), senhaAdm: val('cfAdm') };
    const erro = !d.nome ? 'Informe seu nome.' : !/^[a-z0-9._-]{2,30}$/.test(d.login) ? 'Usuário: só letras, números, ponto, hífen ou _.' : d.senha.length < 10 ? 'A senha da equipe precisa de pelo menos 10 caracteres.'
      : d.senha !== val('cfSenha2') ? 'As senhas da equipe não são iguais.' : d.senhaAdm.length < 8 ? 'A senha de administrador precisa de pelo menos 8 caracteres.'
      : d.senhaAdm !== val('cfAdm2') ? 'As senhas de administrador não são iguais.' : d.senhaAdm === d.senha ? 'Use uma senha de administrador diferente da senha da equipe.' : '';
    if (erro) { AUTH = { tela: 'config', msg: erro }; renderAuth(); return; }
    AUTH = { tela: 'carregando', txt: 'Configurando…' }; renderAuth();
    try { await configurar(d); AUTH = { tela: 'login' }; ui.tab = 'usuarios'; ui.admTab = 'seg'; render(); toast('Pronto. Agora traga os dados da v1.'); }
    catch (err) { AUTH = { tela: 'config', msg: err.message || 'Não consegui configurar.' }; renderAuth(); }
  }
  if (f === 'adm') {
    const b = e.target.querySelector('button'); b.disabled = true; b.textContent = 'Conferindo…';
    try { await desbloquearAdm(val('admSenha')); render(); toast('Administração desbloqueada'); }
    catch (err) { b.disabled = false; b.textContent = 'Desbloquear'; toast('Senha de administrador incorreta'); }
  }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'fileImp' && t.files[0]) { importarArquivo(t.files[0]); t.value = ''; return; }
  if (t.id === 'fileChat' && t.files[0]) {
    const f = t.files[0], c = CH.aberto && conversa(CH.aberto); t.value = ''; if (!c) return;
    CH.subindo = 0; desenharMsgs(true);
    try { const arq = await subirArqChat(f); CH.subindo = null; await enviarMsg(c, '', arq); }
    catch (err) { CH.subindo = null; desenharMsgs(); toast(err.message || 'Não consegui enviar o arquivo'); }
    return;
  }
  /* "Paga": preencher a data liga a chave; desligar a chave limpa a data */
  const PG = { dPaga: 'dPagaOk', rcPaga: 'rcPagaOk', cePaga: 'cePagaOk' }, PGd = { dPagaOk: 'dPaga', rcPagaOk: 'rcPaga', cePagaOk: 'cePaga' };
  if (PG[t.id]) { const c = $('#' + PG[t.id]); if (c && t.value) c.checked = true; return; }
  if (PGd[t.id]) { const d = $('#' + PGd[t.id]); if (d && !t.checked) d.value = ''; return; }
  if (t.id === 'fileAnexo' && t.files[0]) { const f = t.files[0], ref = t.dataset.ref; t.value = ''; subirArquivo(f, ref); return; }
  if (t.id === 'fileStatus' && t.files[0]) {
    const rd = new FileReader(), file = t.files[0]; t.value = '';
    rd.onload = () => { try { const d = JSON.parse(rd.result); if (d.tipo !== 'nds-status') throw 0; const r = importarStatus(d); render(); toast(`Histórico importado: ${r.novos + r.atualiz} meses${r.sem ? ` (${r.sem} de obras não cadastradas: ${r.faltam.join(', ')})` : ''}`); } catch (e) { toast('Este arquivo não é o histórico do Status'); } };
    rd.readAsText(file); return;
  }
  if (t.dataset.redraw === 'rec') { RC.tmp = lerRec(); RC.tmp.emp = null; drawRec(); return; }
  if (t.dataset.tg) { const d = $('#nData-' + t.dataset.tg); if (d) { d.hidden = !t.checked; if (t.checked && !d.value) d.value = todayStr(); } return; }
  if (t.id === 'ntTar') { $('#ntQuando').hidden = !t.checked; return; }
  if (t.id === 'qTar') { $('#qQuando').hidden = !t.checked; return; }
  if (t.dataset.sel === 'ndsObra') { ui.ndsObra = t.value; render(); return; }
  if (['stDeM', 'stDeA', 'stAteM', 'stAteA', 'stAnoDe', 'stAnoAte'].includes(t.dataset.sel)) {
    let { de, ate } = periodoStatus(); const v = t.value, k = t.dataset.sel;
    if (k === 'stDeM') de = de.slice(0, 4) + '-' + v; if (k === 'stDeA') de = v + de.slice(4);
    if (k === 'stAteM') ate = ate.slice(0, 4) + '-' + v; if (k === 'stAteA') ate = v + ate.slice(4);
    if (k === 'stAnoDe') de = v + '-01'; if (k === 'stAnoAte') ate = v + '-12';
    ui.stDe = de; ui.stAte = ate; render(); return;
  }
  if (t.dataset.sel === 'stObra') { ui.stObra = t.value; render(); return; }
  if (t.dataset.sel === 'stEmp') { ui.stEmp = t.value; render(); return; }
  if (t.dataset.sel === 'stPrec') { PREC = t.value; try { localStorage.setItem('nds2.stPrec', PREC); } catch (e) {} render(); return; }
  if (t.dataset.redraw === 'nd') { lerND(); if (t.id === 'dObra') { const o = obra(N.obra); N.num = proxNum(o); N.cats = o.cats.map(c => c.id); } drawND(); return; }
  if (t.dataset.aba) {
    const [cid, k] = partes(t.dataset.aba), v = t.checked;
    await admFaz(() => mudarDir(d => { const c = d.cargos.find(x => x.id === cid); const l = Array.isArray(c.abas) ? c.abas : PERMS.map(p => p[0]); c.abas = v ? [...new Set([...l, k])] : l.filter(x => x !== k); }));
    return;
  }
  if (t.dataset.aviso) {
    const [cid, k] = partes(t.dataset.aviso), v = t.checked;
    await admFaz(() => mudarDir(d => { const c = d.cargos.find(x => x.id === cid); c.avisos ??= {}; c.avisos[k] = v; }));
    return;
  }
  if (t.dataset.it) {
    const [nid, iid] = partes(t.dataset.it), it = nd(nid)?.itens.find(x => x.id === iid); if (!it) return;
    if (t.id === 'itPara') it.solPara = t.value.trim();
    if (t.id === 'itSolEm' && t.value) it.solEm = t.value;
    if (t.id === 'itRecEm' && t.value) it.recEm = t.value;
    if (t.id === 'itLanEm' && t.value) it.lanEm = t.value;
    save(); render(); if (t.id === 'itSolEm') formItem(nid, iid);
    return;
  }
  if (t.dataset.cfg) {
    const c = cfgRef(), k = t.dataset.cfg;
    if (t.type === 'number') { const v = Math.round(+t.value); const lim = { prazoDia: [1, 28], avisoDias: [0, 20], respDias: [1, 30], docDias: [1, 30], recDias: [1, 30] }[k]; if (!(v >= lim[0] && v <= lim[1])) { toast(`Use um número de ${lim[0]} a ${lim[1]}`); render(); return; } c[k] = v; }
    else if (k === 'semDia') c[k] = +t.value;
    else if (t.value) c[k] = t.value;
    reg('alterou os ajustes de prazos e avisos');
    save(); render(); toast('Ajuste salvo'); return;
  }
  if (t.dataset.cfgn) { const c = cfgRef(); c[t.dataset.cfgn] = !t.checked; reg('alterou os ajustes de notificações'); save(); render(); return; }
  if (t.dataset.cfgc) { const c = cfgRef(); c[t.dataset.cfgc] = t.checked; save(); render(); return; }
});
document.addEventListener('input', e => {
  if (e.target.id === 'bq') { ui.bq = e.target.value; $('#bres').innerHTML = resultadosBusca(); }
  if (e.target.id === 'chatTxt') {
    ui.chatRasc ??= {}; if (CH.aberto) ui.chatRasc[CH.aberto] = e.target.value; ajustarTxt(e.target);
    const sug = $('#chatSug'), c = CH.aberto && conversa(CH.aberto), mm = e.target.value.slice(0, e.target.selectionStart).match(/@([^\s@]*)$/);
    if (sug && c) {
      const q = mm ? norm(mm[1]) : null, l = q == null ? [] : c.membros.filter(id => id !== EU.uid && norm(nomeU(id)).includes(q)).slice(0, 6);
      sug.innerHTML = l.map(id => `<button data-act="chatSug" data-id="${id}">${avatar(id, 'sm')}${esc(nomeU(id))}</button>`).join(''); sug.hidden = !l.length;
    }
  }
  if (e.target.id === 'chatBuscaTxt' && CH.busca) { CH.busca.q = e.target.value; desenharMsgs(); }
  if (e.target.id === 'chBusca') { const q = norm(e.target.value); for (const r of document.querySelectorAll('#chPessoas [data-nome]')) r.hidden = !!q && !r.dataset.nome.includes(q); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('.sheet.show')) { closeSheet(); return; }
  if (e.key === 'Enter' && !e.shiftKey && e.target.id === 'chatTxt' && !e.isComposing) { e.preventDefault(); A.chatEnviar(); return; }
  if (!logado() || $('#app').hidden) return;
  if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); if (pode('busca')) A.abrirBusca(); return; }
  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && e.target.tagName === 'TEXTAREA') {
    const b = e.target.closest('.addnota')?.querySelector('[data-act=addNota]') || $('.sheet.show .btn.pri.full'); if (b) { e.preventDefault(); b.click(); }
    return;
  }
  if (e.key === 'Enter' && e.target.id === 'oCat') { e.preventDefault(); A.oAddCat(); return; }
  if (e.key === 'Enter' && e.target.id === 'oEmp') { e.preventDefault(); A.oAddEmp(); return; }
  const digitando = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
  if (digitando || e.metaKey || e.ctrlKey || e.altKey || $('.sheet.show')) return;
  if (e.key === 'n' || e.key === 'N') { e.preventDefault(); A.novaNota(); }
  if (e.key === '/') { e.preventDefault(); if (pode('busca')) A.abrirBusca(); }
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && logado()) { if (marcarAcesso()) save(); sincronizar(); agendarChat(300); } });
window.addEventListener('online', () => logado() && sincronizar());

/* =========================================================
   INÍCIO
   ========================================================= */
(async () => {
  load();
  if (logado()) {
    await validarDir();
    if (souAdm()) await recuperarAdm();
    if (eu() && marcarAcesso()) save();
  }
  const q = new URLSearchParams(location.search), qnd = q.get('nd'), qrec = q.get('rec'), qchat = q.get('chat');
  if (qnd || qrec || qchat) history.replaceState(null, '', location.pathname);
  if (qchat && logado()) { ui.tab = 'chat'; CH.aberto = qchat; }
  if (qnd && logado() && nd(qnd) && pode('nds')) ui.view = { t: 'nd', id: qnd };
  else if ((qnd || qrec) && logado() && pode('status')) ui.tab = 'status';
  render();
  if (qrec && logado() && pode('recebidas') && S.recs.some(r => r.id === qrec)) { ui.tab = 'recebidas'; render(); formRec(qrec); }
  if (logado()) {
    sincronizar().then(() => { if (souAdm()) { podarLixeira(); setTimeout(() => backupAutomatico().catch(() => {}), 8000); } }); agendarFila(4000); agendarChat(1500);
    if (pushOk() && Notification.permission === 'granted') inscrever(false).catch(() => {});
  }
  setInterval(() => { if (!document.hidden && logado()) sincronizar(); }, 45000);
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator && window.self === window.top && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
