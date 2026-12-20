export type Comparison = "<" | "<=" | ">" | ">=" | "=" | "==" | "!=";
type Expr =
  | { kind: "number"; value: number }
  | { kind: "variable"; name: string }
  | { kind: "dice"; count: number; sides: number }
  | { kind: "unary"; op: "+" | "-"; child: Expr }
  | { kind: "binary"; op: "+" | "-" | "*" | "/"; left: Expr; right: Expr };
type Parsed = { left: Expr; comparison?: Comparison; right?: Expr; variables: string[] };
export type DiceGroup = { notation: string; rolls: number[]; total: number };
export type RollResult = { total: number; target?: number; success?: boolean; comparison?: Comparison; groups: DiceGroup[] };

const MAX_EXPRESSION = 500;
const MAX_DICE = 1000;
const MAX_SIDES = 1000000;

export function parseDice(source: string): Parsed {
  if (source.length > MAX_EXPRESSION) throw new Error("표현식이 너무 깁니다.");
  const tokens: string[] = [];
  const re = /\s+|\d*[dD]\d+(?![\w.])|\d+(?:\.\d+)?|[a-zA-Z_][a-zA-Z_0-9]*|<=|>=|==|!=|[()+*/<>=-]/y;
  for (let i = 0; i < source.length;) {
    re.lastIndex = i;
    const match = re.exec(source);
    if (!match) throw new Error(`${i + 1}번째 위치의 문자를 확인하세요.`);
    if (!/^\s+$/.test(match[0])) tokens.push(match[0]);
    i = re.lastIndex;
  }
  let pos = 0, diceCount = 0;
  const variables = new Set<string>();
  const peek = () => tokens[pos];
  const take = () => tokens[pos++];
  function atom(): Expr {
    const t = take();
    if (!t) throw new Error("숫자, 주사위 또는 능력치가 필요합니다.");
    if (t === "(") {
      const child = additive();
      if (take() !== ")") throw new Error("닫는 괄호가 필요합니다.");
      return child;
    }
    const dice = /^(\d*)d(\d+)$/i.exec(t);
    if (dice) {
      const count = Number(dice[1] || 1);
      const sides = Number(dice[2]);
      if (!Number.isSafeInteger(count) || count < 1 || count > MAX_DICE) throw new Error("주사위 개수는 1~1,000개여야 합니다.");
      if (!Number.isSafeInteger(sides) || sides < 2 || sides > MAX_SIDES) throw new Error("주사위 면 수는 2~1,000,000이어야 합니다.");
      diceCount += count;
      if (diceCount > MAX_DICE) throw new Error("한 표현식의 주사위는 최대 1,000개입니다.");
      return { kind: "dice", count, sides };
    }
    if (/^\d+(?:\.\d+)?$/.test(t)) {
      const value = Number(t);
      if (!Number.isFinite(value)) throw new Error("숫자 범위를 초과했습니다.");
      return { kind: "number", value };
    }
    if (/^[a-zA-Z_]/.test(t)) {
      const name = t.toUpperCase();
      variables.add(name);
      return { kind: "variable", name };
    }
    throw new Error(`예상하지 못한 토큰: ${t}`);
  }
  function unary(): Expr {
    const t = peek();
    if (t === "+" || t === "-") { take(); return { kind: "unary", op: t, child: unary() }; }
    return atom();
  }
  function multiplicative(): Expr {
    let left = unary();
    while (peek() === "*" || peek() === "/") {
      const op = take() as "*" | "/";
      left = { kind: "binary", op, left, right: unary() };
    }
    return left;
  }
  function additive(): Expr {
    let left = multiplicative();
    while (peek() === "+" || peek() === "-") {
      const op = take() as "+" | "-";
      left = { kind: "binary", op, left, right: multiplicative() };
    }
    return left;
  }
  const left = additive();
  const comparison = (["<", "<=", ">", ">=", "=", "==", "!="] as const).find(c => c === peek());
  let right: Expr | undefined;
  if (comparison) { take(); right = additive(); }
  if (pos !== tokens.length) throw new Error(`예상하지 못한 토큰: ${peek()}`);
  return { left, comparison, right, variables: [...variables] };
}

// Rejection sampling avoids modulo bias. The browser supplies the entropy.
export function randomDie(sides: number): number {
  const range = 2 ** 32;
  const limit = range - range % sides;
  const buffer = new Uint32Array(1);
  do { globalThis.crypto.getRandomValues(buffer); } while (buffer[0] >= limit);
  return buffer[0] % sides + 1;
}

export function rollDice(source: string, values: Record<string, number> = {}, draw: (sides: number) => number = randomDie): RollResult {
  const ast = parseDice(source);
  for (const name of ast.variables) {
    if (!Object.hasOwn(values, name) || !Number.isFinite(values[name])) throw new Error(`${name} 능력치 값을 입력하세요.`);
  }
  const groups: DiceGroup[] = [];
  function evaluate(expr: Expr): number {
    let result: number;
    switch (expr.kind) {
      case "number": return expr.value;
      case "variable": return values[expr.name];
      case "dice": {
        const rolls = Array.from({ length: expr.count }, () => {
          const value = draw(expr.sides);
          if (!Number.isInteger(value) || value < 1 || value > expr.sides) throw new Error("잘못된 주사위 결과입니다.");
          return value;
        });
        const total = rolls.reduce((a, b) => a + b, 0);
        groups.push({ notation: `${expr.count}d${expr.sides}`, rolls, total });
        return total;
      }
      case "unary": result = expr.op === "-" ? -evaluate(expr.child) : evaluate(expr.child); break;
      case "binary": {
        const a = evaluate(expr.left), b = evaluate(expr.right);
        if (expr.op === "/" && b === 0) throw new Error("0으로 나눌 수 없습니다.");
        result = expr.op === "+" ? a + b : expr.op === "-" ? a - b : expr.op === "*" ? a * b : a / b;
        break;
      }
    }
    if (!Number.isFinite(result)) throw new Error("계산 결과가 숫자 범위를 초과했습니다.");
    return result;
  }
  const total = evaluate(ast.left);
  if (!ast.comparison || !ast.right) return { total, groups };
  const target = evaluate(ast.right);
  const op = ast.comparison;
  const success = op === "<" ? total < target : op === "<=" ? total <= target : op === ">" ? total > target : op === ">=" ? total >= target : op === "!=" ? total !== target : total === target;
  return { total, target, success, comparison: op, groups };
}
