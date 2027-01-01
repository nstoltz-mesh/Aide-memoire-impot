import { CARDS, cardPoints, handPoints, handIsEmpty, roundScores, evaluate } from './score.js';

const KEY = 'compteur-uno:v1';
const MAX = 10;
const app = document.getElementById('app');
const toast = document.getElementById('toast');

// ---------- État et sauvegarde ----------
const freshSetup = () => ({ names: ['', ''], mode: 'classic', target: '500', special: '40' });
let state = { known: [], setup: freshSetup(), game: null, draft: null };
let storageOk = true;
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved) state = { ...state, ...saved };
} catch { storageOk = false; }

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); storageOk = true; } catch { storageOk = false; }
}

// Propre à l'écran, non sauvegardé
let screen = history.state?.s === 'round' && state.draft ? 'round' : 'main';
let error = '';
let warned = false;

// ---------- Outils ----------
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const pts = (n) => `${n} ${Math.abs(n) < 2 ? 'point' : 'points'}`;
const nameOf = (id) => state.game.players.find((p) => p.id === id).name;
const others = () => state.game.players.filter((p) => p.id !== state.draft.winner);
const handOf = (id) => (state.draft.hands[id] ??= { cards: [], manual: null });
// Chaque joueur garde sa couleur partout (classes c0 à c9 de style.css).
const colorOf = (id) => `c${state.game.players.findIndex((p) => p.id === id)}`;
const wholeNumber = (v) => (/^\d{1,5}$/.test(String(v).trim()) ? Number(v) : null);

let toastTimer;
function showToast(text, undo) {
  toast.innerHTML = `<span>${esc(text)}</span>${undo ? '<button>Annuler</button>' : ''}`;
  toast.hidden = false;
  if (undo) toast.querySelector('button').onclick = () => { toast.hidden = true; undo(); update(); };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 6000);
}

// ---------- Écrans ----------
function setupView() {
  const s = state.setup;
  const unused = state.known.filter((n) => !s.names.some((m) => m.trim().toLowerCase() === n.toLowerCase()));
  return `<header><h1>Nouvelle partie</h1></header>
  <div class="body">
    <section><h2>Joueurs</h2>
      ${s.names.map((n, i) => `<div class="field c${i}"><span class="dot" aria-hidden="true">${i + 1}</span>
        <input id="name${i}" data-name="${i}" value="${esc(n)}" maxlength="20" placeholder="Joueur ${i + 1}" aria-label="Nom du joueur ${i + 1}" autocomplete="off" autocapitalize="words" enterkeyhint="next">
        ${s.names.length > 2 ? `<button data-do="removeName" data-v="${i}" aria-label="Retirer le joueur ${i + 1}">×</button>` : ''}</div>`).join('')}
      ${s.names.length < MAX ? '<button class="link" id="add" data-do="addName">+ Ajouter un joueur</button>' : ''}
      ${unused.length ? `<p class="note" style="margin:6px 0 8px">Déjà venus jouer</p><div class="chips">${unused.map((n) => `<button class="chip" data-do="useName" data-v="${esc(n)}">${esc(n)}</button>`).join('')}</div>` : ''}
    </section>
    <section><h2>Pointage</h2><div class="seg">
      <button id="mc" data-do="mode" data-v="classic" aria-pressed="${s.mode === 'classic'}"><b>Classique</b><span class="note">Le gagnant de la manche prend les points des autres. Le premier à la cible gagne.</span></button>
      <button id="mi" data-do="mode" data-v="inverse" aria-pressed="${s.mode === 'inverse'}"><b>Inversé</b><span class="note">Chacun garde ses propres points. À la cible, le plus bas total gagne.</span></button>
    </div></section>
    <section class="two">
      <label>Cible<input id="target" data-set="target" inputmode="numeric" value="${esc(s.target)}"></label>
      <label>Carte spéciale<input id="special" data-set="special" inputmode="numeric" value="${esc(s.special)}"></label>
      <p class="note" style="grid-column:1/-1">Carte spéciale : joker personnalisable ou échange de mains. 40 points dans la plupart des éditions.</p>
    </section>
  </div>
  <div class="bar">${error ? `<p class="err" role="alert">${esc(error)}</p>` : ''}<button class="go" data-do="start">Commencer</button></div>`;
}

function boardView() {
  const g = state.game;
  const e = evaluate(g);
  const names = e.winners.map((w) => w.name);
  return `<header><h1>${e.finished ? 'Partie terminée' : g.rounds.length ? `Manche ${g.rounds.length + 1}` : 'Première manche'}
      <p>${g.mode === 'inverse' ? 'Inversé' : 'Classique'} · ${pts(g.target)}</p></h1>
    <button data-do="quit">Nouvelle partie</button></header>
  <div class="body">
    ${storageOk ? '' : '<p class="err" role="alert">Sauvegarde impossible sur cet appareil. Garde cette page ouverte.</p>'}
    ${e.finished ? `<section class="win ${colorOf(e.winners[0].id)}">${confetti()}<strong>${esc(new Intl.ListFormat('fr').format(names))} ${names.length > 1 ? 'gagnent' : 'gagne'} !</strong><p>${pts(e.winners[0].total)} en ${e.endIndex + 1} ${e.endIndex ? 'manches' : 'manche'}</p></section>` : ''}
    <ol class="rows">${e.standings.map((p) => `<li class="row ${colorOf(p.id)} ${p.rank === 1 && g.rounds.length ? 'first' : ''}">
      <i class="fill" style="width:${Math.min(100, (p.total / g.target) * 100)}%"></i>
      <span class="rank">${p.rank}</span><span class="name">${esc(p.name)}</span><span class="pts">${p.total}</span></li>`).join('')}</ol>
    ${g.rounds.length ? `<section><h2>Manches</h2><ul class="hist">${g.rounds.map((r, i) => {
      const s = roundScores(g, r);
      const off = e.finished && i > e.endIndex;
      const gained = g.mode === 'inverse'
        ? g.players.filter((p) => p.id !== r.winner).map((p) => `${p.name} +${s[p.id]}`).join(', ')
        : `+${s[r.winner]}`;
      return `<li><button data-do="edit" data-v="${i}" class="${colorOf(r.winner)} ${off ? 'off' : ''}"><span class="dot">${i + 1}</span><span class="d"><b>${esc(nameOf(r.winner))}</b> <span class="note">${esc(gained)}${off ? ' (après la fin, non comptée)' : ''}</span></span><span class="link">Corriger</span></button></li>`;
    }).reverse().join('')}</ul></section>` : ''}
  </div>
  <div class="bar">${e.finished
    ? '<button class="go" data-do="rematch">Revanche</button>'
    : `<button class="go" data-do="round">${state.draft ? 'Reprendre la manche' : 'Entrer la manche'}</button>`}
    ${g.rounds.length ? '<button class="alt" data-do="undo">Annuler la dernière manche</button>' : ''}</div>`;
}

function roundView() {
  const g = state.game;
  const d = state.draft;
  const editing = d.index < g.rounds.length;
  const head = `<header><h1>${editing ? 'Corriger la manche' : 'Manche'} ${d.index + 1}${d.winner ? `<p>Gagnée par ${esc(nameOf(d.winner))}</p>` : ''}</h1>
    ${d.winner ? '<button data-do="rewinner">Changer</button>' : ''}<button data-do="cancel">Fermer</button></header>`;
  if (!d.winner) {
    return `${head}<div class="body"><section><h2>Qui a vidé sa main ?</h2><div class="pick">
      ${g.players.map((p) => `<button class="${colorOf(p.id)}" data-do="winner" data-v="${p.id}">${esc(p.name)}</button>`).join('')}</div></section></div>
      ${editing ? '<div class="bar"><button class="alt" data-do="remove">Supprimer cette manche</button></div>' : ''}`;
  }
  const list = others();
  const at = list.findIndex((p) => p.id === d.current);
  const p = list[at];
  const h = handOf(p.id);
  const manual = h.manual != null || d.typing;
  const next = list[at + 1];
  const button = (c) => {
    const v = cardPoints(c.id, g.specialValue);
    return `<button id="c-${c.id}" class="${keyClass(v, c)}" data-do="card" data-v="${c.id}">${c.label}${c.label.length > 1 ? `<small>${v}</small>` : ''}</button>`;
  };
  return `${head}<div class="body entry ${colorOf(p.id)}">
    <div class="tabs">${list.map((o) => `<button class="${colorOf(o.id)}" id="t-${o.id}" data-do="tab" data-v="${o.id}" aria-pressed="${o.id === p.id}"><span>${esc(o.name)}</span><small>${handIsEmpty(d.hands[o.id]) ? 'À compter' : pts(handPoints(d.hands[o.id], g.specialValue))}</small></button>`).join('')}</div>
    <div class="sum"><h2 style="margin:0">Main de ${esc(p.name)}</h2><output id="sum" aria-live="polite">${handPoints(h, g.specialValue)}</output></div>
    ${manual ? `<label><span class="note">Total des cartes restantes</span>
        <input id="manual" inputmode="numeric" maxlength="5" value="${h.manual ?? ''}" style="margin-top:8px"></label>
        <button class="link" data-do="useCards">Compter carte par carte</button>`
    : `<div class="hand">${h.cards.length ? h.cards.map((id, i) => {
        const c = CARDS.find((x) => x.id === id);
        return `<button data-do="uncard" data-v="${i}" aria-label="Retirer ${c.label}">${c.label} ×</button>`;
      }).join('') : '<p class="note">Touche chaque carte qui reste en main.</p>'}</div>
      <div><div class="nums">${CARDS.slice(0, 10).map(button).join('')}</div><div class="acts">${CARDS.slice(10).map(button).join('')}</div></div>
      <button class="link" data-do="useManual">Entrer le total à la main</button>`}
  </div>
  <div class="bar">${error ? `<p class="err" role="alert">${esc(error)}</p>` : ''}
    ${next ? `<button class="go" data-do="tab" data-v="${next.id}">Suivant : ${esc(next.name)}</button>` : ''}
    ${!next || editing ? `<button class="${next ? 'alt' : 'go'}" data-do="saveRound">${warned ? 'Enregistrer quand même' : editing ? 'Enregistrer la correction' : 'Enregistrer la manche'}</button>` : ''}
    ${editing ? '<button class="alt" data-do="remove">Supprimer cette manche</button>' : ''}</div>`;
}

// Couleur des touches selon la valeur : 20, 50 ou carte spéciale.
const keyClass = (value, card) => (card.points == null ? 'kS' : value === 50 ? 'k50' : value === 20 ? 'k20' : 'k');
const confetti = () => `<span class="confetti" aria-hidden="true">${Array.from({ length: 28 }, (_, i) =>
  `<i class="c${i % 10}" style="left:${(i * 37) % 100}%;animation-delay:${(i % 9) * 0.12}s;rotate:${i * 47}deg"></i>`).join('')}</span>`;

let lastView = '';
function render() {
  const focused = document.activeElement?.id;
  const tabsAt = app.querySelector('.tabs')?.scrollLeft ?? 0;
  const view = !state.game ? 'setup' : screen === 'round' && state.draft ? `round${!!state.draft.winner}` : 'board';
  app.innerHTML = view === 'setup' ? setupView() : view === 'board' ? boardView() : roundView();
  if (view !== lastView) scrollTo(0, 0);
  else if (focused) document.getElementById(focused)?.focus({ preventScroll: true });
  lastView = view;
  const tabs = app.querySelector('.tabs');
  if (tabs) {
    tabs.scrollLeft = tabsAt;
    const on = tabs.querySelector('[aria-pressed=true]');
    if (on.offsetLeft < tabs.scrollLeft || on.offsetLeft + on.offsetWidth > tabs.scrollLeft + tabs.clientWidth) tabs.scrollLeft = on.offsetLeft - 18;
  }
}
function update() { save(); render(); }

// ---------- Navigation : le bouton Retour ferme la saisie sans la perdre ----------
function openRound() {
  screen = 'round';
  error = ''; warned = false;
  history.pushState({ s: 'round' }, '');
}
function closeRound() {
  screen = 'main';
  error = ''; warned = false;
  if (history.state?.s === 'round') history.back();
}
addEventListener('popstate', (e) => {
  screen = e.state?.s === 'round' && state.draft ? 'round' : 'main';
  error = ''; warned = false;
  render();
});

const newDraft = () => ({ index: state.game.rounds.length, winner: null, hands: {}, current: null });
const draftDirty = (d) => d.winner || Object.values(d.hands).some((h) => !handIsEmpty(h));

function removeRound(i) {
  const g = state.game;
  const [gone] = g.rounds.splice(i, 1);
  const draft = state.draft;
  state.draft = null;
  showToast(`Manche ${i + 1} supprimée`, () => {
    if (state.game !== g) return;
    g.rounds.splice(i, 0, gone);
    if (!state.draft && draft && draft.index === g.rounds.length) state.draft = draft;
  });
}

// ---------- Actions ----------
const actions = {
  addName() { state.setup.names.push(''); update(); document.getElementById(`name${state.setup.names.length - 1}`).focus(); return true; },
  removeName(v) { state.setup.names.splice(v, 1); },
  useName(v) {
    const { names } = state.setup;
    const free = names.findIndex((n) => !n.trim());
    if (free >= 0) names[free] = v;
    else if (names.length < MAX) names.push(v);
  },
  mode(v) { state.setup.mode = v; },
  start() {
    const s = state.setup;
    const names = s.names.map((n, i) => n.trim() || `Joueur ${i + 1}`);
    const target = wholeNumber(s.target);
    const special = wholeNumber(s.special);
    const dup = names.find((n, i) => names.findIndex((m) => m.toLowerCase() === n.toLowerCase()) !== i);
    error = dup ? `Deux joueurs s’appellent ${dup}. Change un des noms.`
      : !target ? 'Entre une cible d’au moins 1 point.'
      : special == null ? 'Entre la valeur de la carte spéciale.' : '';
    if (error) return;
    const typed = s.names.map((n) => n.trim()).filter(Boolean);
    const seen = new Set(typed.map((n) => n.toLowerCase()));
    state.known = [...typed, ...state.known.filter((n) => !seen.has(n.toLowerCase()))].slice(0, 20);
    state.game = { players: names.map((name, i) => ({ id: `p${i}`, name })), mode: s.mode, target, specialValue: special, rounds: [] };
    state.draft = null;
    navigator.storage?.persist?.().catch(() => {});
  },
  quit() {
    if (!evaluate(state.game).finished && (state.game.rounds.length || state.draft)
      && !confirm('Abandonner la partie en cours ? Les points seront effacés.')) return;
    state.game = null; state.draft = null; error = ''; toast.hidden = true;
  },
  rematch() { state.game = { ...state.game, rounds: [] }; state.draft = null; toast.hidden = true; },
  round() { state.draft ??= newDraft(); openRound(); },
  edit(v) {
    const index = Number(v);
    if (state.draft && state.draft.index !== index && draftDirty(state.draft)
      && !confirm('Une manche est en cours de saisie. L’effacer pour corriger celle-ci ?')) return;
    if (state.draft?.index !== index) {
      const r = structuredClone(state.game.rounds[index]);
      state.draft = { index, ...r, current: state.game.players.find((p) => p.id !== r.winner).id };
    }
    openRound();
  },
  undo() { removeRound(state.game.rounds.length - 1); },
  remove() { removeRound(state.draft.index); closeRound(); },
  cancel() {
    const d = state.draft;
    const before = state.game.rounds[d.index];
    const changed = before
      ? JSON.stringify([before.winner, before.hands]) !== JSON.stringify([d.winner, d.hands])
      : draftDirty(d);
    if (changed && !confirm('Fermer sans enregistrer cette saisie ?')) return;
    state.draft = null; closeRound();
  },
  winner(v) { const d = state.draft; d.winner = v; d.typing = false; d.current = others()[0].id; },
  rewinner() { state.draft.winner = null; error = ''; warned = false; },
  tab(v) { const d = state.draft; d.current = v; d.typing = false; error = ''; warned = false; },
  card(v) { handOf(state.draft.current).cards.push(v); error = ''; warned = false; },
  uncard(v) { handOf(state.draft.current).cards.splice(v, 1); },
  useManual() { state.draft.typing = true; error = ''; warned = false; update(); document.getElementById('manual').focus(); return true; },
  useCards() { state.draft.typing = false; handOf(state.draft.current).manual = null; },
  saveRound() {
    const d = state.draft;
    const empty = others().filter((p) => handIsEmpty(d.hands[p.id]));
    if (empty.length && !warned) {
      error = `Rien d’entré pour ${new Intl.ListFormat('fr').format(empty.map((p) => p.name))}. Ce sera compté 0.`;
      warned = true;
      return;
    }
    const hands = Object.fromEntries(others().map((p) => [p.id, handOf(p.id)]));
    state.game.rounds[d.index] = { winner: d.winner, hands };
    state.draft = null;
    toast.hidden = true;
    closeRound();
  },
};

app.addEventListener('click', (e) => {
  const b = e.target.closest('[data-do]');
  if (b && !actions[b.dataset.do](b.dataset.v)) update();
});
// La frappe ne redessine pas l'écran, pour garder le clavier ouvert.
app.addEventListener('input', ({ target: t }) => {
  if (t.dataset.name) state.setup.names[t.dataset.name] = t.value;
  else if (t.dataset.set) state.setup[t.dataset.set] = t.value;
  else if (t.id === 'manual') {
    t.value = t.value.replace(/\D/g, '');
    const h = handOf(state.draft.current);
    h.manual = wholeNumber(t.value);
    state.draft.typing = true;
    document.getElementById('sum').textContent = handPoints(h, state.game.specialValue);
    document.querySelector('.tabs [aria-pressed=true] small').textContent = h.manual == null ? 'À compter' : pts(h.manual);
    error = ''; warned = false;
  }
  save();
});
app.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
  const next = document.getElementById(`name${Number(e.target.dataset.name) + 1}`);
  if (next) next.focus(); else e.target.blur();
});

render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
