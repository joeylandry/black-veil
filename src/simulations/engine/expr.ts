/**
 * The Restoration Bench expression runner.
 *
 * Code workspaces let participants rewrite specific expressions (a condition, a guard, a validator) inside a
 * larger Java or TypeScript method. This module parses and evaluates those expressions for real — it is not a
 * lookup of predefined answers — but it is deliberately small: it understands literals, identifiers, member
 * access, method calls on the objects a workspace provides, arithmetic, comparison, logical operators and the
 * conditional operator. It is not a Java compiler or a JavaScript engine, and the UI says so.
 *
 * Safety: only values placed in the environment are reachable. Property access is limited to own data
 * properties and an explicit method table; prototype names are rejected.
 */

export type Value = unknown;
type Node =
  | { t: "lit"; v: Value }
  | { t: "id"; name: string }
  | { t: "member"; obj: Node; name: string }
  | { t: "index"; obj: Node; index: Node }
  | { t: "call"; callee: Node; args: Node[] }
  | { t: "unary"; op: string; arg: Node }
  | { t: "bin"; op: string; l: Node; r: Node }
  | { t: "cond"; test: Node; a: Node; b: Node };

export class ExprError extends Error {
  constructor(
    message: string,
    public kind: "syntax" | "runtime",
  ) {
    super(message);
  }
}

const OPS = ["===", "!==", "&&", "||", "==", "!=", "<=", ">=", "<", ">", "+", "-", "*", "/", "%", "!", "?", ":", "(", ")", ".", ",", "[", "]"];
type Tok = { k: "num" | "str" | "id" | "op"; v: string; pos: number };

function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) {
      i++;
      continue;
    }
    if (/[0-9]/.test(c)) {
      const m = /^[0-9][0-9_]*(\.[0-9_]+)?([eE][+-]?[0-9]+)?[lLdDfF]?/.exec(src.slice(i))!;
      out.push({ k: "num", v: m[0], pos: i });
      i += m[0].length;
      continue;
    }
    if (c === "'" || c === '"') {
      let j = i + 1;
      let s = "";
      while (j < src.length && src[j] !== c) {
        if (src[j] === "\\" && j + 1 < src.length) {
          s += src[j + 1];
          j += 2;
        } else s += src[j++];
      }
      if (j >= src.length) throw new ExprError(`Unterminated string starting at column ${i + 1}.`, "syntax");
      out.push({ k: "str", v: s, pos: i });
      i = j + 1;
      continue;
    }
    if (/[A-Za-z_$]/.test(c)) {
      const m = /^[A-Za-z_$][A-Za-z0-9_$]*/.exec(src.slice(i))!;
      out.push({ k: "id", v: m[0], pos: i });
      i += m[0].length;
      continue;
    }
    const op = OPS.find((o) => src.startsWith(o, i));
    if (!op) throw new ExprError(`Unexpected character “${c}” at column ${i + 1}.`, "syntax");
    out.push({ k: "op", v: op, pos: i });
    i += op.length;
  }
  return out;
}

const BIN_LEVELS: string[][] = [["||"], ["&&"], ["==", "!=", "===", "!=="], ["<", "<=", ">", ">="], ["+", "-"], ["*", "/", "%"]];
const BLOCKED = new Set(["constructor", "prototype", "__proto__", "__defineGetter__", "__lookupGetter__", "eval", "Function", "globalThis", "window", "process", "require", "import"]);

export function parseExpr(src: string): Node {
  if (src.length > 400) throw new ExprError("Expression is too long (400 characters maximum).", "syntax");
  const toks = tokenize(src);
  let p = 0;
  let depth = 0;
  const peek = () => toks[p];
  const isOp = (v: string) => toks[p]?.k === "op" && toks[p].v === v;
  const expect = (v: string) => {
    if (!isOp(v)) throw new ExprError(`Expected “${v}”${toks[p] ? ` near column ${toks[p].pos + 1}` : " at the end"}.`, "syntax");
    p++;
  };
  const guard = () => {
    if (++depth > 60) throw new ExprError("Expression is nested too deeply.", "syntax");
  };

  function cond(): Node {
    guard();
    const test = bin(0);
    if (isOp("?")) {
      p++;
      const a = cond();
      expect(":");
      const b = cond();
      depth--;
      return { t: "cond", test, a, b };
    }
    depth--;
    return test;
  }
  function bin(level: number): Node {
    if (level >= BIN_LEVELS.length) return unary();
    let l = bin(level + 1);
    while (toks[p]?.k === "op" && BIN_LEVELS[level].includes(toks[p].v)) {
      const op = toks[p++].v;
      l = { t: "bin", op, l, r: bin(level + 1) };
    }
    return l;
  }
  function unary(): Node {
    if (isOp("!") || isOp("-")) {
      const op = toks[p++].v;
      return { t: "unary", op, arg: unary() };
    }
    return postfix();
  }
  function postfix(): Node {
    let n = primary();
    for (;;) {
      if (isOp(".")) {
        p++;
        const t = peek();
        if (!t || t.k !== "id") throw new ExprError("Expected a name after “.”.", "syntax");
        if (BLOCKED.has(t.v)) throw new ExprError(`“${t.v}” is not available.`, "syntax");
        p++;
        n = { t: "member", obj: n, name: t.v };
      } else if (isOp("(")) {
        p++;
        const args: Node[] = [];
        if (!isOp(")")) {
          args.push(cond());
          while (isOp(",")) {
            p++;
            args.push(cond());
          }
        }
        expect(")");
        n = { t: "call", callee: n, args };
      } else if (isOp("[")) {
        p++;
        const index = cond();
        expect("]");
        n = { t: "index", obj: n, index };
      } else return n;
    }
  }
  function primary(): Node {
    const t = peek();
    if (!t) throw new ExprError("The expression is incomplete.", "syntax");
    p++;
    if (t.k === "num") return { t: "lit", v: Number(t.v.replace(/_/g, "").replace(/[lLdDfF]$/, "")) };
    if (t.k === "str") return { t: "lit", v: t.v };
    if (t.k === "id") {
      if (t.v === "true") return { t: "lit", v: true };
      if (t.v === "false") return { t: "lit", v: false };
      if (t.v === "null" || t.v === "undefined") return { t: "lit", v: null };
      if (BLOCKED.has(t.v)) throw new ExprError(`“${t.v}” is not available.`, "syntax");
      return { t: "id", name: t.v };
    }
    if (t.v === "(") {
      const e = cond();
      expect(")");
      return e;
    }
    throw new ExprError(`Unexpected “${t.v}” at column ${t.pos + 1}.`, "syntax");
  }

  if (!toks.length) throw new ExprError("Enter an expression.", "syntax");
  const node = cond();
  if (p < toks.length) throw new ExprError(`Unexpected “${toks[p].v}” at column ${toks[p].pos + 1}.`, "syntax");
  return node;
}

/** Methods available on strings and arrays (both Java and TypeScript spellings, where they differ). */
function builtinMethod(target: Value, name: string): ((...a: Value[]) => Value) | null {
  if (typeof target === "string") {
    const s = target;
    const table: Record<string, (...a: Value[]) => Value> = {
      equals: (o) => s === o,
      equalsIgnoreCase: (o) => typeof o === "string" && s.toLowerCase() === o.toLowerCase(),
      startsWith: (o) => s.startsWith(String(o)),
      endsWith: (o) => s.endsWith(String(o)),
      includes: (o) => s.includes(String(o)),
      contains: (o) => s.includes(String(o)),
      isEmpty: () => s.length === 0,
      isBlank: () => s.trim().length === 0,
      trim: () => s.trim(),
      toLowerCase: () => s.toLowerCase(),
      toUpperCase: () => s.toUpperCase(),
      length: () => s.length,
    };
    return table[name] ?? null;
  }
  if (Array.isArray(target)) {
    const a = target;
    const table: Record<string, (...x: Value[]) => Value> = {
      includes: (o) => a.includes(o),
      contains: (o) => a.includes(o),
      size: () => a.length,
      isEmpty: () => a.length === 0,
      indexOf: (o) => a.indexOf(o),
    };
    return table[name] ?? null;
  }
  if (target instanceof Set) {
    const s = target;
    const table: Record<string, (...x: Value[]) => Value> = { has: (o) => s.has(o), contains: (o) => s.has(o), size: () => s.size, isEmpty: () => s.size === 0 };
    return table[name] ?? null;
  }
  return null;
}

function typeName(v: Value) {
  return v === null || v === undefined ? "null" : Array.isArray(v) ? "list" : typeof v;
}

export function evaluate(node: Node, env: Record<string, Value>): Value {
  let steps = 0;
  const ev = (n: Node): Value => {
    if (++steps > 5000) throw new ExprError("Evaluation took too many steps.", "runtime");
    switch (n.t) {
      case "lit":
        return n.v;
      case "id":
        if (!Object.prototype.hasOwnProperty.call(env, n.name)) throw new ExprError(`Unknown name “${n.name}”.`, "runtime");
        return env[n.name];
      case "member": {
        const obj = ev(n.obj);
        if (obj === null || obj === undefined) throw new ExprError(`Cannot read “${n.name}” of null (NullPointerException).`, "runtime");
        if (typeof obj === "string" && n.name === "length") return obj.length;
        if (Array.isArray(obj) && n.name === "length") return obj.length;
        if (typeof obj === "object" && Object.prototype.hasOwnProperty.call(obj, n.name)) return (obj as Record<string, Value>)[n.name];
        const m = builtinMethod(obj, n.name);
        if (m) return m;
        throw new ExprError(`${typeName(obj)} has no member “${n.name}”.`, "runtime");
      }
      case "index": {
        const obj = ev(n.obj);
        const i = ev(n.index);
        if (Array.isArray(obj) && typeof i === "number") return obj[i] ?? null;
        if (obj && typeof obj === "object" && typeof i === "string" && Object.prototype.hasOwnProperty.call(obj, i)) return (obj as Record<string, Value>)[i];
        return null;
      }
      case "call": {
        const fn = ev(n.callee);
        if (typeof fn !== "function") throw new ExprError("That is not a method that can be called.", "runtime");
        return (fn as (...a: Value[]) => Value)(...n.args.map(ev));
      }
      case "unary": {
        const v = ev(n.arg);
        if (n.op === "!") {
          if (typeof v !== "boolean") throw new ExprError(`“!” needs a boolean, got ${typeName(v)}.`, "runtime");
          return !v;
        }
        if (typeof v !== "number") throw new ExprError(`“-” needs a number, got ${typeName(v)}.`, "runtime");
        return -v;
      }
      case "cond": {
        const t = ev(n.test);
        if (typeof t !== "boolean") throw new ExprError("The condition before “?” must be a boolean.", "runtime");
        return t ? ev(n.a) : ev(n.b);
      }
      case "bin": {
        if (n.op === "&&" || n.op === "||") {
          const l = ev(n.l);
          if (typeof l !== "boolean") throw new ExprError(`“${n.op}” needs booleans, got ${typeName(l)}.`, "runtime");
          if (n.op === "&&" ? !l : l) return l;
          const r = ev(n.r);
          if (typeof r !== "boolean") throw new ExprError(`“${n.op}” needs booleans, got ${typeName(r)}.`, "runtime");
          return r;
        }
        const l = ev(n.l);
        const r = ev(n.r);
        switch (n.op) {
          case "==":
          case "===":
            return l === r || (l == null && r == null);
          case "!=":
          case "!==":
            return !(l === r || (l == null && r == null));
          case "+":
            if (typeof l === "string" || typeof r === "string") return `${l}${r}`;
            break;
        }
        if (typeof l !== "number" || typeof r !== "number") {
          if (l === null || r === null) throw new ExprError(`Cannot apply “${n.op}” to null (NullPointerException).`, "runtime");
          throw new ExprError(`“${n.op}” needs numbers, got ${typeName(l)} and ${typeName(r)}.`, "runtime");
        }
        switch (n.op) {
          case "<": return l < r;
          case "<=": return l <= r;
          case ">": return l > r;
          case ">=": return l >= r;
          case "+": return l + r;
          case "-": return l - r;
          case "*": return l * r;
          case "/":
            if (r === 0) throw new ExprError("Division by zero (ArithmeticException).", "runtime");
            return l / r;
          case "%": return l % r;
        }
        throw new ExprError(`Unsupported operator “${n.op}”.`, "runtime");
      }
    }
  };
  return ev(node);
}

/** Parse and evaluate in one step. */
export function run(src: string, env: Record<string, Value>): Value {
  return evaluate(parseExpr(src.trim()), env);
}
