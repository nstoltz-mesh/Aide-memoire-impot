import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, cardPoints, handPoints, handIsEmpty, roundScores, evaluate } from '../score.js';

const hand = (...cards) => ({ cards, manual: null });
const total = (n) => ({ cards: [], manual: n });
const game = (over = {}) => ({
  players: ['a', 'b', 'c'].map((id) => ({ id, name: id.toUpperCase() })),
  mode: 'classic', target: 500, specialValue: 40, rounds: [], ...over,
});

test('valeur de chaque carte', () => {
  for (let n = 0; n <= 9; n++) assert.equal(cardPoints(String(n), 40), n);
  for (const id of ['plus2', 'inversion', 'passe']) assert.equal(cardPoints(id, 40), 20);
  for (const id of ['joker', 'joker4']) assert.equal(cardPoints(id, 40), 50);
  assert.equal(cardPoints('special', 40), 40);
  assert.equal(cardPoints('special', 50), 50);
  assert.equal(CARDS.length, 16);
  assert.throws(() => cardPoints('zzz', 40));
});

test('total d’une main : Joker + Passe + 6 = 76', () => {
  assert.equal(handPoints(hand('joker', 'passe', '6'), 40), 76);
  assert.equal(handPoints(hand('7', '7'), 40), 14);
  assert.equal(handPoints(undefined, 40), 0);
});

test('le total manuel remplace les cartes, même à 0', () => {
  assert.equal(handPoints({ cards: ['joker'], manual: 12 }, 40), 12);
  assert.equal(handPoints({ cards: ['joker'], manual: 0 }, 40), 0);
});

test('une main avec un 0 n’est pas une main vide', () => {
  assert.equal(handIsEmpty(hand()), true);
  assert.equal(handIsEmpty(hand('0')), false);
  assert.equal(handIsEmpty(total(0)), false);
});

test('classique : le gagnant encaisse les mains des autres', () => {
  const r = { winner: 'a', hands: { b: hand('joker', '6'), c: hand('plus2') } };
  assert.deepEqual(roundScores(game(), r), { a: 76, b: 0, c: 0 });
});

test('inversé : chacun accumule sa propre main', () => {
  const r = { winner: 'a', hands: { b: hand('joker', '6'), c: hand('plus2') } };
  assert.deepEqual(roundScores(game({ mode: 'inverse' }), r), { a: 0, b: 56, c: 20 });
});

test('une main saisie pour le gagnant est ignorée', () => {
  const r = { winner: 'a', hands: { a: total(99), b: total(10) } };
  assert.equal(roundScores(game(), r).a, 10);
  assert.equal(roundScores(game({ mode: 'inverse' }), r).a, 0);
});

test('classique : 499 continue, 500 termine', () => {
  const at = (n) => evaluate(game({ rounds: [{ winner: 'b', hands: { a: total(n) } }] }));
  assert.equal(at(499).finished, false);
  assert.equal(at(500).finished, true);
  assert.deepEqual(at(500).winners.map((w) => w.id), ['b']);
});

test('inversé : à la cible, le total le plus bas gagne', () => {
  const e = evaluate(game({ mode: 'inverse', rounds: [
    { winner: 'a', hands: { b: total(300), c: total(100) } },
    { winner: 'c', hands: { a: total(50), b: total(200) } },
  ] }));
  assert.equal(e.finished, true);
  assert.deepEqual(e.totals, { a: 50, b: 500, c: 100 });
  assert.deepEqual(e.winners.map((w) => w.id), ['a']);
});

test('inversé : égalité au plus bas, victoire partagée', () => {
  const e = evaluate(game({ mode: 'inverse', rounds: [
    { winner: 'a', hands: { b: total(500), c: total(0) } },
  ] }));
  assert.deepEqual(e.winners.map((w) => w.id), ['a', 'c']);
  assert.deepEqual(e.standings.map((s) => s.rank), [1, 1, 3]);
});

test('annuler la dernière manche rouvre la partie', () => {
  const g = game({ rounds: [
    { winner: 'a', hands: { b: total(450) } },
    { winner: 'a', hands: { b: total(60) } },
  ] });
  assert.equal(evaluate(g).finished, true);
  g.rounds.pop();
  assert.equal(evaluate(g).finished, false);
  assert.equal(evaluate(g).totals.a, 450);
});

test('une correction qui avance la fin exclut les manches suivantes', () => {
  const g = game({ rounds: [
    { winner: 'a', hands: { b: total(50) } },
    { winner: 'b', hands: { a: total(30) } },
  ] });
  g.rounds[0].hands.b = total(500);
  const e = evaluate(g);
  assert.equal(e.endIndex, 0);
  assert.deepEqual(e.totals, { a: 500, b: 0, c: 0 });
});

test('partie sans manche', () => {
  const e = evaluate(game());
  assert.equal(e.finished, false);
  assert.deepEqual(e.winners, []);
});
