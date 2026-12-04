// The letter bag: how often each letter bubbles up, and what it is worth.
// Weights follow rough English frequency so vowels show up and rare letters feel
// like a find; values follow the same idea in reverse.
import { weightedPick } from './random.js';

const LETTERS = 'AEIOULNSTRDHGBCMPFHVWYKJXQZ'.split('');
const WEIGHTS = [9, 9, 9, 8, 8, 7, 6, 6, 6, 6, 6, 5, 4, 4, 4, 3, 3, 3, 3, 2, 2, 2, 2, 2, 1, 1, 1, 1];

export const LETTER_VALUE = {
  A: 1, E: 1, I: 1, O: 1, U: 1, L: 1, N: 1, S: 1, T: 1, R: 1,
  D: 2, G: 2,
  B: 3, C: 3, M: 3, P: 3,
  F: 4, H: 4, V: 4, W: 4, Y: 4,
  K: 5,
  J: 8, X: 8,
  Q: 10, Z: 10,
};

export function drawLetter(random) {
  return weightedPick(random, LETTERS, WEIGHTS);
}

export function letterValue(letter) {
  return LETTER_VALUE[letter] ?? 1;
}
