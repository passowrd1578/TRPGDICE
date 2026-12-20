import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDice, rollDice, randomDie } from '../src/lib/dice.ts';
test('multiple dice groups and modifiers', () => {
  const rolls = [2, 5, 3];
  const result = rollDice('2d6 + d4 + STR - 1', { STR: 4 }, () => rolls.shift());
  assert.equal(result.total, 13);
  assert.deepEqual(result.groups.map(g => g.rolls), [[2, 5], [3]]);
});
test('precedence and parentheses', () => {
  assert.equal(rollDice('2 + 3 * 4').total, 14);
  assert.equal(rollDice('(2 + 3) * -4').total, -20);
  assert.equal(rollDice('10 / 4').total, 2.5);
});
test('comparison operators and variables', () => {
  assert.deepEqual(parseDice('d100 <= san + SAN').variables, ['SAN']);
  for (const [exp, result] of [['8 < 9',true],['8 <= 8',true],['8 > 7',true],['8 >= 9',false],['8 = 8',true],['8 == 7',false],['8 != 7',true],['d100 <= SAN',false]]) {
    assert.equal(rollDice(exp, { SAN: 59 }, () => 60).success, result, exp);
  }
});
test('invalid input rejects', () => {
  for (const exp of ['', 'd0', '0d6','1001d6','1000d6+d6','d1000001','2d6x','d6 +', '2 ** 3', '(2+3','1<2<3','1/0','UNKNOWN','1;alert(1)','d6 d6']) {
    assert.throws(() => rollDice(exp), undefined, exp);
  }
});
test('random dice are integers in range', () => {
  for (const sides of [2, 4, 6, 20, 100, 1000000]) for (let i=0;i<100;i++) {
    const n = randomDie(sides);
    assert.ok(Number.isInteger(n) && n >= 1 && n <= sides);
  }
});
