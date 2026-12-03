// Run with:  node tests.js      (optional - the calculator itself needs no setup)
const { evaluate, format, CalcError } = require('./script.js');

let pass = 0, fail = 0;
function eq(expr, expected, opts) {
  let got;
  try { got = format(evaluate(expr, opts)); } catch (e) { got = 'ERR:' + e.message; }
  const ok = String(expected) === got;
  ok ? pass++ : fail++;
  if (!ok) console.log('FAIL', JSON.stringify(expr), opts ? JSON.stringify(opts) : '', '→', got, '(expected', expected + ')');
}
const DEG = { deg: true }, RAD = { deg: false };

// --- the nine required examples
eq('sin(30)', '0.5', DEG);
eq('cos(60)', '0.5', DEG);
eq('√(144)', '12');
eq('5^2', '25');
eq('2^3', '8');
eq('log(100)', '2');
eq('ln(e)', '1');
eq('5!', '120');
eq('(5+3)×2', '16');

// --- standard maths / order of operations
eq('2+3×4', '14'); eq('(2+3)×4', '20'); eq('10−4−3', '3'); eq('100÷4÷5', '5'); eq('2×3+4×5', '26');
eq('0.1+0.2', '0.3'); eq('0.3−0.1', '0.2'); eq('1÷3×3', '1'); eq('7÷2', '3.5'); eq('1.5×4', '6');
eq('−5+3', '-2'); eq('5×−3', '-15'); eq('−(−4)', '4'); eq('−2^2', '-4'); eq('2^−2', '0.25');
eq('2^3^2', '512'); eq('((2+3)×(4−1))', '15'); eq('((((1+1))))×3', '6'); eq('2×(3+(4×(5−1)))', '38');
eq('1000000×1000000', '1000000000000'); eq('123456789×987654321', '1.21932631112635E17'); eq('12345×6789', '83810205');
// --- percent
eq('50%', '0.5'); eq('200+10%', '220'); eq('200−10%', '180'); eq('200×10%', '20'); eq('50+50%', '75');
// --- modulo
eq('10 mod 3', '1'); eq('7 mod 7', '0'); eq('5.5 mod 2', '1.5');
// --- implicit multiplication & constants
eq('2π', '6.28318530717959'); eq('3(4+1)', '15'); eq('2sin(30)', '1', DEG); eq('π', '3.14159265358979'); eq('e', '2.71828182845905');
eq('(2)(3)', '6'); eq('2e', '5.43656365691809');
// --- trig DEG
eq('sin(0)', '0', DEG); eq('sin(90)', '1', DEG); eq('sin(180)', '0', DEG); eq('sin(270)', '-1', DEG); eq('sin(45)', '0.707106781186547', DEG);
eq('cos(0)', '1', DEG); eq('cos(90)', '0', DEG); eq('cos(180)', '-1', DEG); eq('cos(45)', '0.707106781186548', DEG);
eq('tan(45)', '1', DEG); eq('tan(0)', '0', DEG); eq('tan(180)', '0', DEG); eq('tan(30)', '0.577350269189626', DEG);
eq('tan(90)', 'ERR:Undefined', DEG); eq('tan(270)', 'ERR:Undefined', DEG);
eq('sin⁻¹(0.5)', '30', DEG); eq('cos⁻¹(0.5)', '60', DEG); eq('tan⁻¹(1)', '45', DEG); eq('sin⁻¹(1)', '90', DEG); eq('cos⁻¹(−1)', '180', DEG);
// --- trig RAD
eq('sin(π)', '0', RAD); eq('sin(π÷2)', '1', RAD); eq('cos(π)', '-1', RAD); eq('cos(π÷2)', '0', RAD); eq('tan(π÷4)', '1', RAD);
eq('sin(1)', '0.841470984807897', RAD); eq('sin⁻¹(1)', '1.5707963267949', RAD); eq('tan⁻¹(1)', '0.785398163397448', RAD); eq('cos⁻¹(0)', '1.5707963267949', RAD);
eq('sin(30)', '-0.988031624092862', RAD);
// --- roots, powers, reciprocal, abs
eq('√(2)', '1.4142135623731'); eq('√9', '3'); eq('√(0)', '0'); eq('∛(27)', '3'); eq('∛(−8)', '-2'); eq('∛(2)', '1.25992104989487');
eq('5^2', '25'); eq('2^10', '1024'); eq('4^0.5', '2'); eq('10^(−2)', '0.01'); eq('0^0', '1'); eq('9^(−1)', '0.111111111111111');
eq('8^(−1)', '0.125'); eq('4^(−1)', '0.25'); eq('abs(−7.5)', '7.5'); eq('abs(3)', '3');
// --- logs / exponentials
eq('log(1)', '0'); eq('log(1000)', '3'); eq('log(0.01)', '-2'); eq('log(2)', '0.301029995663981'); eq('ln(1)', '0'); eq('ln(10)', '2.30258509299405');
eq('10^(3)', '1000'); eq('e^(1)', '2.71828182845905'); eq('e^(0)', '1'); eq('ln(e^(2))', '2'); eq('log(10^(5))', '5');
// --- factorial
eq('0!', '1'); eq('1!', '1'); eq('10!', '3628800'); eq('(3+2)!', '120'); eq('3!+4!', '30'); eq('2^3!', '64'); eq('15!', '1307674368000'); eq('20!', '2.43290200817664E18');
eq('170!', '7.25741561530799E306'); eq('171!', 'ERR:Result too large'); eq('(−1)!', 'ERR:Invalid input'); eq('2.5!', 'ERR:Invalid input');
// --- scientific notation
eq('1E3', '1000'); eq('1.5E3', '1500'); eq('2E−3', '0.002'); eq('1E3×2E2', '200000'); eq('1E−7', '1E-7'); eq('1E15', '1E15'); eq('9.99E14', '999000000000000');
eq('1E20÷1E5', '1E15'); eq('1.5E+2', '150'); eq('1E100×1E100', '1E200'); eq('1E200×1E200', 'ERR:Result too large');
// --- errors
eq('5÷0', 'ERR:Cannot divide by zero'); eq('0÷0', 'ERR:Cannot divide by zero'); eq('1÷(2−2)', 'ERR:Cannot divide by zero'); eq('5 mod 0', 'ERR:Cannot divide by zero'); eq('0^(−1)', 'ERR:Cannot divide by zero');
eq('√(−4)', 'ERR:Invalid input'); eq('log(0)', 'ERR:Invalid input'); eq('log(−1)', 'ERR:Invalid input'); eq('ln(0)', 'ERR:Invalid input'); eq('ln(−5)', 'ERR:Invalid input');
eq('sin⁻¹(2)', 'ERR:Invalid input', DEG); eq('cos⁻¹(−1.5)', 'ERR:Invalid input', DEG); eq('(−8)^(1÷3)', 'ERR:Invalid input');
eq('5+', 'ERR:Invalid expression'); eq('×5', 'ERR:Invalid expression'); eq('5××3', 'ERR:Invalid expression'); eq('()', 'ERR:Invalid expression'); eq('(5+3))', 'ERR:Invalid expression');
eq('', 'ERR:Invalid expression'); eq('1.2.3', 'ERR:Invalid expression'); eq('abc', 'ERR:Invalid expression'); eq('1E', 'ERR:Invalid expression'); eq('sin()', 'ERR:Invalid expression'); eq('5+*3', 'ERR:Invalid expression');
// --- missing closing brackets are auto-closed
eq('(2+3', '5'); eq('sin(30', '0.5', DEG); eq('2×(3+(4', '14');
// --- no code execution possible
for (const bad of ['alert(1)', 'process.exit()', '1;2', 'a=5', '2**3', 'Math.PI', 'constructor']) eq(bad, 'ERR:Invalid expression');

// --- formatting
const f = (n, s) => { const g = format(n); (g === s ? pass++ : (fail++, console.log('FAIL format', n, g, s))); };
f(0, '0'); f(-0, '0'); f(1/3, '0.333333333333333'); f(1234567.891, '1234567.891'); f(1e-6, '0.000001'); f(1.5e-7, '1.5E-7'); f(-2.5e20, '-2.5E20'); f(1e15, '1E15'); f(0.1+0.2, '0.3');

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
