// Logique de pointage, sans interface ni stockage. Testée dans tests/score.test.js.

export const CARDS = [
  ...Array.from({ length: 10 }, (_, n) => ({ id: String(n), label: String(n), points: n })),
  { id: 'plus2', label: '+2', points: 20 },
  { id: 'inversion', label: 'Inversion', points: 20 },
  { id: 'passe', label: 'Passe', points: 20 },
  { id: 'joker', label: 'Joker', points: 50 },
  { id: 'joker4', label: 'Joker +4', points: 50 },
  { id: 'special', label: 'Spécial', points: null }, // valeur choisie au début de la partie
];
const BY_ID = new Map(CARDS.map((c) => [c.id, c]));

export function cardPoints(id, specialValue) {
  const card = BY_ID.get(id);
  if (!card) throw new Error(`Carte inconnue : ${id}`);
  return card.points ?? specialValue;
}

// Une main : { cards: [ids], manual: null | nombre }. Le total manuel a priorité.
export function handPoints(hand, specialValue) {
  if (!hand) return 0;
  if (hand.manual != null) return hand.manual;
  return hand.cards.reduce((sum, id) => sum + cardPoints(id, specialValue), 0);
}

export const handIsEmpty = (hand) => !hand || (hand.manual == null && hand.cards.length === 0);

// Points marqués par chaque joueur dans une manche.
export function roundScores(game, round) {
  const scores = Object.fromEntries(game.players.map((p) => [p.id, 0]));
  for (const p of game.players) {
    if (p.id === round.winner) continue;
    const pts = handPoints(round.hands[p.id], game.specialValue);
    scores[game.mode === 'inverse' ? p.id : round.winner] += pts;
  }
  return scores;
}

// Rejoue toutes les manches. La partie s'arrête à la première qui atteint la cible :
// si une correction avance la fin, les manches suivantes ne comptent plus.
export function evaluate(game) {
  const totals = Object.fromEntries(game.players.map((p) => [p.id, 0]));
  let endIndex = -1;
  for (let i = 0; i < game.rounds.length; i++) {
    const s = roundScores(game, game.rounds[i]);
    for (const id in s) totals[id] += s[id];
    if (Object.values(totals).some((t) => t >= game.target)) {
      endIndex = i;
      break;
    }
  }
  const low = game.mode === 'inverse';
  const sorted = [...game.players].sort((a, b) =>
    low ? totals[a.id] - totals[b.id] : totals[b.id] - totals[a.id]);
  const standings = sorted.map((p) => ({
    ...p,
    total: totals[p.id],
    rank: 1 + sorted.findIndex((q) => totals[q.id] === totals[p.id]),
  }));
  const finished = endIndex >= 0;
  return {
    totals,
    standings,
    finished,
    endIndex,
    winners: finished ? standings.filter((p) => p.rank === 1) : [],
  };
}
