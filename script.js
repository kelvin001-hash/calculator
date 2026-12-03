/* =====================================================================
   Violet Calc — script.js
   Part 1: the maths engine  (a safe parser — no eval(), no Function())
   Part 2: the user interface (keypad, keyboard, history, memory, theme)
   ===================================================================== */

/* ---------------------------------------------------------------------
   PART 1 — MATHS ENGINE
   Grammar (lowest → highest precedence):
     expression :  term   (('+' | '-') term)*
     term       :  unary  (('×' | '÷' | 'mod' | implicit-multiply) unary)*
     unary      :  ('-' | '+') unary | power
     power      :  postfix ('^' unary)?            (right-associative)
     postfix    :  primary ('!' | '%')*
     primary    :  number | π | e | '(' expression ')' | function '(' expression ')'
   --------------------------------------------------------------------- */
(function (root) {
  'use strict';

  class CalcError extends Error {}

  const DIV_ZERO = 'Cannot divide by zero';
  const INVALID_INPUT = 'Invalid input';
  const INVALID_EXPR = 'Invalid expression';

  /** Remove floating-point noise (0.1+0.2 → 0.3, 1e-17 → 0). */
  function clean(n) {
    if (!isFinite(n)) return n;
    if (Math.abs(n) < 1e-15) return 0;
    return Number(n.toPrecision(15));
  }

  /* ---------- tokenizer ---------- */
  const FUNC_NAMES = ['sin⁻¹', 'cos⁻¹', 'tan⁻¹', 'sin', 'cos', 'tan', 'log', 'ln', 'abs'];
  const NUMBER_RE = /^(?:\d+\.?\d*|\.\d+)(?:E[+\-−]?\d+)?/;

  function tokenize(source) {
    const s = source.replace(/\s+/g, '');
    const tokens = [];
    let i = 0;
    while (i < s.length) {
      const rest = s.slice(i);

      const num = NUMBER_RE.exec(rest);
      if (num) {
        if (rest[num[0].length] === '.') throw new CalcError(INVALID_EXPR);   // "1.2.3"
        tokens.push({ t: 'num', v: Number(num[0].replace('−', '-')) });
        i += num[0].length;
        continue;
      }
      if (rest.startsWith('mod')) { tokens.push({ t: 'op', v: 'mod' }); i += 3; continue; }

      const fn = FUNC_NAMES.find((name) => rest.startsWith(name));
      if (fn) { tokens.push({ t: 'func', v: fn }); i += fn.length; continue; }

      const c = s[i++];
      switch (c) {
        case '+': tokens.push({ t: 'op', v: '+' }); break;
        case '-': case '−': tokens.push({ t: 'op', v: '-' }); break;
        case '*': case '×': tokens.push({ t: 'op', v: '*' }); break;
        case '/': case '÷': tokens.push({ t: 'op', v: '/' }); break;
        case '^': tokens.push({ t: 'op', v: '^' }); break;
        case '(': tokens.push({ t: 'lp' }); break;
        case ')': tokens.push({ t: 'rp' }); break;
        case '!': tokens.push({ t: 'fact' }); break;
        case '%': tokens.push({ t: 'pct' }); break;
        case 'π': tokens.push({ t: 'num', v: Math.PI }); break;
        case 'e': tokens.push({ t: 'num', v: Math.E }); break;
        case '√': tokens.push({ t: 'func', v: 'sqrt' }); break;
        case '∛': tokens.push({ t: 'func', v: 'cbrt' }); break;
        default: throw new CalcError(INVALID_EXPR);
      }
    }
    return tokens;
  }

  /* ---------- maths helpers ---------- */
  function factorial(x) {
    if (!Number.isInteger(x) || x < 0) throw new CalcError(INVALID_INPUT);
    if (x > 170) throw new CalcError('Result too large');
    let r = 1;
    for (let k = 2; k <= x; k++) r *= k;
    return r;
  }

  function power(a, b) {
    if (a === 0 && b < 0) throw new CalcError(DIV_ZERO);
    const r = Math.pow(a, b);
    if (Number.isNaN(r)) throw new CalcError(INVALID_INPUT);
    return r;
  }

  function applyFunction(name, x, deg) {
    const toRad = (v) => (deg ? (v * Math.PI) / 180 : v);
    const fromRad = (v) => (deg ? (v * 180) / Math.PI : v);
    let r;
    switch (name) {
      case 'sin':
        r = deg && x % 180 === 0 ? 0 : Math.sin(toRad(x));
        break;
      case 'cos':
        r = deg && (x - 90) % 180 === 0 ? 0 : Math.cos(toRad(x));
        break;
      case 'tan':
        if (deg && (x - 90) % 180 === 0) throw new CalcError('Undefined');
        r = deg && x % 180 === 0 ? 0 : Math.tan(toRad(x));
        if (Math.abs(r) > 1e15) throw new CalcError('Undefined');
        break;
      case 'sin⁻¹':
        if (x < -1 || x > 1) throw new CalcError(INVALID_INPUT);
        r = fromRad(Math.asin(x));
        break;
      case 'cos⁻¹':
        if (x < -1 || x > 1) throw new CalcError(INVALID_INPUT);
        r = fromRad(Math.acos(x));
        break;
      case 'tan⁻¹':
        r = fromRad(Math.atan(x));
        break;
      case 'sqrt':
        if (x < 0) throw new CalcError(INVALID_INPUT);
        r = Math.sqrt(x);
        break;
      case 'cbrt':
        r = Math.cbrt(x);
        break;
      case 'log':
        if (x <= 0) throw new CalcError(INVALID_INPUT);
        r = Math.log10(x);
        break;
      case 'ln':
        if (x <= 0) throw new CalcError(INVALID_INPUT);
        r = Math.log(x);
        break;
      case 'abs':
        r = Math.abs(x);
        break;
      default:
        throw new CalcError(INVALID_EXPR);
    }
    return clean(r);
  }

  /* ---------- parser / evaluator ---------- */
  function evaluate(source, options) {
    const deg = !options || options.deg !== false;
    const tokens = tokenize(source);
    if (!tokens.length) throw new CalcError(INVALID_EXPR);
    let p = 0;
    const peek = () => tokens[p];

    // Every parse function returns { v: value, pct: true if it was a bare "x%" }.
    // That flag lets "200 + 10%" mean "200 + 10% of 200" like a phone calculator.
    function parseExpression() {
      const first = parseTerm();
      let v = first.v;
      let pct = first.pct;
      for (;;) {
        const k = peek();
        if (!k || k.t !== 'op' || (k.v !== '+' && k.v !== '-')) break;
        p++;
        const r = parseTerm();
        const rhs = r.pct ? v * r.v : r.v;
        v = k.v === '+' ? v + rhs : v - rhs;
        pct = false;
      }
      return { v, pct };
    }

    function startsOperand(k) {
      return k.t === 'num' || k.t === 'func' || k.t === 'lp';
    }

    function parseTerm() {
      const first = parseUnary();
      let v = first.v;
      let count = 1;
      for (;;) {
        const k = peek();
        if (!k) break;
        if (k.t === 'op' && (k.v === '*' || k.v === '/' || k.v === 'mod')) {
          p++;
          const r = parseUnary();
          count++;
          if (k.v === '*') {
            v *= r.v;
          } else {
            if (r.v === 0) throw new CalcError(DIV_ZERO);
            v = k.v === '/' ? v / r.v : v % r.v;
          }
        } else if (startsOperand(k)) {          // implicit multiplication: 2π, 3(4+1), 2sin(30)
          const r = parseUnary();
          count++;
          v *= r.v;
        } else {
          break;
        }
      }
      return { v, pct: count === 1 && first.pct };
    }

    function parseUnary() {
      const k = peek();
      if (k && k.t === 'op' && (k.v === '-' || k.v === '+')) {
        p++;
        const r = parseUnary();
        return { v: k.v === '-' ? -r.v : r.v, pct: r.pct };
      }
      return parsePower();
    }

    function parsePower() {
      const base = parsePostfix();
      const k = peek();
      if (k && k.t === 'op' && k.v === '^') {
        p++;
        const exponent = parseUnary();         // right-associative, allows 2^-3
        return { v: power(base.v, exponent.v), pct: false };
      }
      return base;
    }

    function parsePostfix() {
      let v = parsePrimary().v;
      let pct = false;
      for (;;) {
        const k = peek();
        if (k && k.t === 'fact') { p++; v = factorial(v); pct = false; }
        else if (k && k.t === 'pct') { p++; v /= 100; pct = true; }
        else break;
      }
      return { v, pct };
    }

    function parsePrimary() {
      const k = tokens[p++];
      if (!k) throw new CalcError(INVALID_EXPR);
      if (k.t === 'num') return { v: k.v };
      if (k.t === 'lp') {
        const inner = parseExpression();
        if (peek() && peek().t === 'rp') p++;   // a missing ")" at the very end is closed for you
        return { v: inner.v };
      }
      if (k.t === 'func') {
        let arg;
        const n = peek();
        if (n && n.t === 'lp') {
          p++;
          arg = parseExpression().v;
          if (peek() && peek().t === 'rp') p++;
        } else {
          arg = parsePostfix().v;               // allows "√9" and "sin30"
        }
        return { v: applyFunction(k.v, arg, deg) };
      }
      throw new CalcError(INVALID_EXPR);
    }

    const result = parseExpression();
    if (p < tokens.length) throw new CalcError(INVALID_EXPR);   // e.g. a stray ")"
    const out = clean(result.v);
    if (!isFinite(out)) throw new CalcError(Number.isNaN(out) ? INVALID_INPUT : 'Result too large');
    return out;
  }

  /** Number → tidy string. Plain decimals normally, 1.5E-7 style for very big/small. */
  function format(n) {
    n = clean(n);
    if (!isFinite(n)) throw new CalcError(INVALID_INPUT);
    if (n === 0) return '0';
    const a = Math.abs(n);
    if (a >= 1e15 || a < 1e-6) {
      const parts = n.toExponential(14).split('e');
      let mant = parts[0];
      if (mant.includes('.')) mant = mant.replace(/0+$/, '').replace(/\.$/, '');
      const exp = parts[1].replace('+', '');
      return mant + 'E' + exp;
    }
    return String(n);
  }

  const api = { evaluate, format, CalcError };
  root.CalcEngine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);


/* ---------------------------------------------------------------------
   PART 2 — USER INTERFACE  (runs only in a browser)
   --------------------------------------------------------------------- */
(function () {
  'use strict';
  if (typeof document === 'undefined') return;

  const Engine = window.CalcEngine;
  const $ = (sel) => document.querySelector(sel);

  const els = {
    html: document.documentElement,
    calc: $('#calc'),
    sci: $('#sci'),
    modeStd: $('#modeStd'),
    modeSci: $('#modeSci'),
    display: $('#display'),
    expr: $('#expr'),
    main: $('#main'),
    mainText: $('#mainText'),
    memBadge: $('#memBadge'),
    angleBtn: $('#angleBtn'),
    copyBtn: $('#copyBtn'),
    themeBtn: $('#themeBtn'),
    historyBtn: $('#historyBtn'),
    closeHistory: $('#closeHistory'),
    clearHistory: $('#clearHistory'),
    history: $('#history'),
    historyList: $('#historyList'),
    historyEmpty: $('#historyEmpty'),
    toast: $('#toast'),
  };

  /* ---------- state ---------- */
  const state = {
    expr: '',             // what the user is typing (uses × ÷ − symbols)
    justEvaluated: false, // true right after "="
    resultStr: '',        // last result, plain text such as "-12.5" or "1.5E-7"
    prevExpr: '',         // the expression that produced resultStr
    error: null,          // error message, or null
    deg: true,
    sci: false,
    theme: 'dark',
    memory: 0,
    hasMemory: false,
    history: [],
  };

  /* ---------- tiny safe localStorage wrapper ---------- */
  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem('violetcalc.' + key); return v === null ? fallback : JSON.parse(v); }
      catch (e) { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem('violetcalc.' + key, JSON.stringify(value)); } catch (e) { /* storage unavailable */ }
    },
  };

  /* ---------- text helpers ---------- */
  const OPERATOR_END = /(?:[+−×÷^]| mod )$/;
  const OPERAND_END = /[\d.)!%πe]$/;
  const FUNC_END = /(?:sin⁻¹\(|cos⁻¹\(|tan⁻¹\(|sin\(|cos\(|tan\(|log\(|ln\(|abs\(|√\(|∛\(|10\^\(|e\^\(| mod )$/;

  const toExpr = (resultStr) => resultStr.replace(/-/g, '−');
  const toPlain = (str) => str.replace(/−/g, '-');

  function autoClose(s) {
    const open = (s.match(/\(/g) || []).length;
    const close = (s.match(/\)/g) || []).length;
    return s + ')'.repeat(Math.max(0, open - close));
  }

  /** 1234567.5 → 1,234,567.5 and friends; spaces around operators; x² for ^2 */
  function pretty(src) {
    let out = src.replace(/\d+(?:\.\d*)?(?:E[+\-−]?\d+)?|\.\d+/g, (tok) => {
      const [mant, exp] = tok.split('E');
      const [int, frac] = mant.split('.');
      let r = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      if (frac !== undefined) r += '.' + frac;
      return exp !== undefined ? r + 'E' + exp : r;
    });
    out = out.replace(/\^2(?![\d.,E])/g, '²');
    out = out.replace(/(?<=[\d)!%πe²])([+−×÷])/g, ' $1 ');
    return out;
  }

  const SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '−': '⁻' };

  /** Result text for the big display: 1.5E-7 becomes 1.5×10⁻⁷ */
  function displayResult(str) {
    const s = toExpr(str);
    const m = /^(−?[\d.]+)E([+−]?)(\d+)$/.exec(s);
    if (m) {
      const exp = (m[2] === '−' ? '−' : '') + m[3];
      return pretty(m[1]) + '×10' + exp.replace(/./g, (c) => SUP[c] || c);
    }
    return pretty(s);
  }

  /* ---------- rendering ---------- */
  function fitMain() {
    const base = window.innerWidth <= 640 ? 44 : 52;
    let size = base;
    els.main.style.fontSize = size + 'px';
    while (els.mainText.offsetWidth > els.main.clientWidth && size > 22) {
      size -= 2;
      els.main.style.fontSize = size + 'px';
    }
    els.main.scrollLeft = els.main.scrollWidth;
  }

  function previewText() {
    if (state.error || state.justEvaluated || !state.expr) return '';
    if (/^[−]?[\d.]*$/.test(state.expr)) return '';        // just a number: nothing to preview
    try {
      const v = Engine.evaluate(autoClose(state.expr), { deg: state.deg });
      return '= ' + displayResult(Engine.format(v));
    } catch (e) {
      return '';
    }
  }

  function render() {
    let main;
    let sub = '';
    if (state.error) {
      main = 'Error';
      sub = state.error;
    } else if (state.justEvaluated) {
      main = displayResult(state.resultStr);
      sub = pretty(state.prevExpr) + ' =';
    } else {
      main = state.expr ? pretty(state.expr) : '0';
      sub = previewText();
    }
    els.mainText.textContent = main;
    els.expr.textContent = sub || ' ';
    els.expr.classList.toggle('is-error', !!state.error);
    els.expr.classList.toggle('is-preview', !state.error && !state.justEvaluated && !!sub);
    els.main.classList.toggle('is-error', !!state.error);
    els.memBadge.hidden = !state.hasMemory;
    els.angleBtn.dataset.mode = state.deg ? 'deg' : 'rad';
    els.angleBtn.setAttribute('aria-label', 'Angle mode: ' + (state.deg ? 'degrees' : 'radians'));
    fitMain();
  }

  function pop(el, cls) {
    el.classList.remove(cls);
    void el.offsetWidth;            // restart the CSS animation
    el.classList.add(cls);
  }

  let toastTimer = 0;
  function toast(message) {
    els.toast.textContent = message;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('show'), 1600);
  }

  /* ---------- editing the expression ---------- */
  const resetEntry = () => { state.expr = ''; state.justEvaluated = false; state.error = null; };
  const continueFromResult = () => { state.expr = toExpr(state.resultStr); state.justEvaluated = false; };

  function insert(kind, val) {
    if (state.error && kind !== 'ac') resetEntry();
    let s = state.expr;

    switch (kind) {
      case 'num':
        if (state.justEvaluated) resetEntry();
        state.expr += val;
        break;

      case 'dot': {
        if (state.justEvaluated) resetEntry();
        s = state.expr;
        if (/E[+−]?\d*$/.test(s)) break;                         // no decimals inside an exponent
        const run = /[\d.]*$/.exec(s)[0];
        if (run.includes('.')) break;
        state.expr += run === '' ? '0.' : '.';
        break;
      }

      case 'op': {
        if (state.justEvaluated) continueFromResult();
        s = state.expr;
        if (s === '') { if (val === '−') state.expr = '−'; else if (val !== '^') state.expr = '0' + val; break; }
        if (s.endsWith('E')) { if (val === '+' || val === '−') state.expr += val; break; }   // 1E−5
        if (OPERATOR_END.test(s)) {
          if (val === '−' && /(?:[×÷^]| mod )$/.test(s)) { state.expr += val; break; }       // 5×−3
          const base = s.replace(/(?:[+−×÷^]| mod )+$/, '');
          if (base === '' || base.endsWith('(')) { if (val === '−') state.expr = base + '−'; }
          else state.expr = base + val;
          break;
        }
        if (s.endsWith('(')) { if (val === '−') state.expr += val; break; }
        state.expr += val;
        break;
      }

      case 'func':
        if (state.justEvaluated) resetEntry();
        s = state.expr;
        if (s.endsWith('E')) break;
        if (/^\d/.test(val) && /[\d.]$/.test(s)) state.expr += '×';  // "2" then 10ˣ → 2×10^(
        state.expr += val;
        break;

      case 'const':
      case 'open':
        if (state.justEvaluated) resetEntry();
        if (state.expr.endsWith('E')) break;
        state.expr += val;
        break;

      case 'close': {
        s = state.expr;
        const open = (s.match(/\(/g) || []).length;
        const close = (s.match(/\)/g) || []).length;
        if (open > close && OPERAND_END.test(s)) state.expr += ')';
        break;
      }

      case 'post':
        if (state.justEvaluated) continueFromResult();
        if (OPERAND_END.test(state.expr)) state.expr += val;
        break;

      case 'exp':
        if (state.justEvaluated) continueFromResult();
        s = state.expr;
        if (/\d$/.test(s) && !/E[+−]?\d*$/.test(s)) state.expr += 'E';
        break;
    }
    render();
  }

  function toggleSign() {
    if (state.error) resetEntry();
    if (state.justEvaluated) continueFromResult();
    const s = state.expr;
    const m = /(\d+\.?\d*(?:E[+−]?\d+)?|\.\d+)$/.exec(s);
    if (!m) return render();
    const before = s.slice(0, m.index);
    const unary = before.endsWith('−') && (before.length === 1 || /(?:[(+−×÷^]| mod )$/.test(before.slice(0, -1)));
    state.expr = unary ? before.slice(0, -1) + m[0] : before + '−' + m[0];
    render();
  }

  function backspace() {
    if (state.error || state.justEvaluated) { resetEntry(); return render(); }
    const m = FUNC_END.exec(state.expr);
    state.expr = m ? state.expr.slice(0, m.index) : state.expr.slice(0, -1);
    render();
  }

  function allClear() {
    resetEntry();
    render();
  }

  /* ---------- equals + history ---------- */
  function equals() {
    if (state.error) return;
    if (state.justEvaluated || !state.expr) return;
    const expr = autoClose(state.expr);
    try {
      const value = Engine.evaluate(expr, { deg: state.deg });
      const result = Engine.format(value);
      const isPlainNumber = /^[−]?[\d.]+$/.test(expr);
      state.prevExpr = expr;
      state.resultStr = result;
      state.justEvaluated = true;
      state.expr = expr;
      if (!isPlainNumber) addHistory(expr, result);
      render();
      pop(els.main, 'bump');
    } catch (e) {
      state.error = e instanceof Engine.CalcError ? e.message : 'Invalid expression';
      state.justEvaluated = false;
      render();
      pop(els.display, 'shake');
    }
  }

  function addHistory(expr, result) {
    state.history.unshift({ expr, result });
    if (state.history.length > 50) state.history.length = 50;
    store.set('history', state.history);
    renderHistory(true);
  }

  function renderHistory(animateNewest) {
    els.historyList.textContent = '';
    state.history.forEach((item, i) => {
      const li = document.createElement('li');
      li.className = 'h-item' + (animateNewest && i === 0 ? ' enter' : '');

      const exprBtn = document.createElement('button');
      exprBtn.type = 'button';
      exprBtn.className = 'h-expr';
      exprBtn.textContent = pretty(item.expr);
      exprBtn.title = 'Edit this expression';
      exprBtn.addEventListener('click', () => {
        resetEntry();
        state.expr = item.expr;
        render();
        closeHistoryDrawer();
      });

      const resBtn = document.createElement('button');
      resBtn.type = 'button';
      resBtn.className = 'h-res';
      resBtn.textContent = '= ' + displayResult(item.result);
      resBtn.title = 'Use this result';
      resBtn.addEventListener('click', () => {
        useNumber(item.result);
        closeHistoryDrawer();
      });

      li.append(exprBtn, resBtn);
      els.historyList.append(li);
    });
    els.historyEmpty.hidden = state.history.length > 0;
    els.clearHistory.disabled = state.history.length === 0;
  }

  /** Put a number into the expression (replacing the number being typed, if any). */
  function useNumber(plainStr) {
    if (state.error || state.justEvaluated) resetEntry();
    let text = toExpr(plainStr);
    if (text.startsWith('−')) text = '(' + text + ')';
    const trailing = /(\d+\.?\d*(?:E[+−]?\d+)?|\.\d+)$/.exec(state.expr);
    if (trailing) state.expr = state.expr.slice(0, trailing.index);
    else if (OPERAND_END.test(state.expr)) state.expr += '×';
    state.expr += text;
    render();
  }

  /* ---------- memory ---------- */
  function currentValue() {
    if (state.error) return null;
    if (state.justEvaluated) return Number(toPlain(state.resultStr));
    if (!state.expr) return 0;
    try { return Engine.evaluate(autoClose(state.expr), { deg: state.deg }); }
    catch (e) { return null; }
  }

  function memory(action) {
    if (action === 'mc') {
      state.memory = 0;
      state.hasMemory = false;
      toast('Memory cleared');
    } else if (action === 'mr') {
      if (!state.hasMemory) return toast('Memory is empty');
      useNumber(Engine.format(state.memory));
    } else {
      const v = currentValue();
      if (v === null) return pop(els.display, 'shake');
      const sign = action === 'mplus' ? 1 : -1;
      state.memory = Number(Engine.format((state.hasMemory ? state.memory : 0) + sign * v));
      state.hasMemory = true;
      toast('Memory: ' + displayResult(Engine.format(state.memory)));
    }
    store.set('memory', { value: state.memory, has: state.hasMemory });
    render();
  }

  /* ---------- copy ---------- */
  function copyResult() {
    let text = null;
    if (state.justEvaluated) text = toPlain(state.resultStr);
    else {
      const v = currentValue();
      if (v !== null) text = Engine.format(v);
    }
    if (text === null) return toast('Nothing to copy');

    const done = () => toast('Copied ' + displayResult(text));
    const fallback = () => {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { toast('Copy not available'); }
      ta.remove();
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
  }

  /* ---------- mode / angle / theme / history drawer ---------- */
  function setSci(on, save) {
    state.sci = on;
    els.calc.classList.toggle('is-sci', on);
    els.modeStd.setAttribute('aria-pressed', String(!on));
    els.modeSci.setAttribute('aria-pressed', String(on));
    els.sci.inert = !on;
    els.sci.setAttribute('aria-hidden', String(!on));
    if (save) store.set('sci', on);
    setTimeout(fitMain, 650);
  }

  function setDeg(deg) {
    state.deg = deg;
    store.set('deg', deg);
    render();
  }

  function setTheme(theme) {
    state.theme = theme;
    els.html.dataset.theme = theme;
    store.set('theme', theme);
  }

  const closeHistoryDrawer = () => els.history.classList.remove('open');

  /* ---------- wiring: clicks ---------- */
  els.calc.addEventListener('click', (e) => {
    const btn = e.target.closest('.key');
    if (!btn) return;
    const { kind, val } = btn.dataset;
    switch (kind) {
      case 'ac': allClear(); break;
      case 'del': backspace(); break;
      case 'eq': equals(); break;
      case 'sign': toggleSign(); break;
      case 'mem': memory(val); break;
      default: insert(kind, val);
    }
  });

  els.modeStd.addEventListener('click', () => setSci(false, true));
  els.modeSci.addEventListener('click', () => setSci(true, true));
  els.angleBtn.addEventListener('click', () => setDeg(!state.deg));
  els.copyBtn.addEventListener('click', copyResult);
  els.themeBtn.addEventListener('click', () => setTheme(state.theme === 'dark' ? 'light' : 'dark'));
  els.historyBtn.addEventListener('click', () => els.history.classList.toggle('open'));
  els.closeHistory.addEventListener('click', closeHistoryDrawer);
  els.clearHistory.addEventListener('click', () => {
    state.history = [];
    store.set('history', []);
    renderHistory(false);
    toast('History cleared');
  });

  /* ---------- wiring: keyboard ---------- */
  function flashKey(key) {
    document.querySelectorAll('.key[data-key="' + (window.CSS && CSS.escape ? CSS.escape(key) : key) + '"]').forEach((b) => {
      b.classList.add('pressed');
      setTimeout(() => b.classList.remove('pressed'), 130);
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    let key = e.key;
    if (key === ',') key = '.';
    if (key === 'x' || key === 'X') key = '*';
    if (key === '=') key = 'Enter';
    if (key === 'Delete') key = 'Escape';

    if (/^\d$/.test(key)) insert('num', key);
    else if (key === '.') insert('dot');
    else if (key === '+') insert('op', '+');
    else if (key === '-') insert('op', '−');
    else if (key === '*') insert('op', '×');
    else if (key === '/') { e.preventDefault(); insert('op', '÷'); }
    else if (key === '^') insert('op', '^');
    else if (key === '(') insert('open', '(');
    else if (key === ')') insert('close', ')');
    else if (key === '!') insert('post', '!');
    else if (key === '%') insert('post', '%');
    else if (key === 'p' || key === 'P') insert('const', 'π');
    else if (key === 'Enter') { e.preventDefault(); equals(); }
    else if (key === 'Backspace') { e.preventDefault(); backspace(); }
    else if (key === 'Escape') {
      if (els.history.classList.contains('open')) closeHistoryDrawer(); else allClear();
    } else return;

    flashKey(key);
  });

  window.addEventListener('resize', fitMain);

  /* ---------- start-up ---------- */
  state.history = store.get('history', []);
  const savedMemory = store.get('memory', { value: 0, has: false });
  state.memory = Number(savedMemory.value) || 0;
  state.hasMemory = !!savedMemory.has;
  state.deg = store.get('deg', true) !== false;
  setTheme(store.get('theme', window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));
  setSci(!!store.get('sci', false), false);
  renderHistory(false);
  render();

  // Tiny hook so the automated tests can read the state (harmless in normal use).
  window.__calc = state;
})();
