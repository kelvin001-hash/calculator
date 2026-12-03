# Violet Calc — Standard + Scientific Calculator

A dark charcoal calculator with violet accents, a big clean display and a scientific panel that slides in.
Plain HTML, CSS and JavaScript — **no install, no build, no internet needed.**

## Run it
Double-click `index.html` (or right-click → Open with → your browser).
In VS Code you can also right-click `index.html` → *Open with Live Server* if you have that extension.

## Files
```
calculator/
├── index.html     page structure and all the buttons
├── style.css      dark + light themes, layout, animations
├── script.js      part 1: maths engine (own parser, no eval)  /  part 2: the interface
├── tests.js       optional: 169 engine tests  (node tests.js)
├── README.md
└── assets/
    └── favicon.svg
```

## Features
- **Standard:** AC, delete, % , ÷ × − +, decimals, ± sign, 0–9, equals, big-number formatting (1,234,567) and tidy scientific notation for huge/tiny results.
- **Scientific panel** (tap *Scientific*): sin cos tan, sin⁻¹ cos⁻¹ tan⁻¹, √ ∛ x² xʸ 1/x x! |x|, log ln 10ˣ eˣ, π e, ( ), mod, %, EXP.
- **DEG / RAD** toggle (top-right of the display).
- **Live preview** of the answer (in violet, under the display) while you type.
- **History:** every calculation is saved (last 50). Tap the expression to edit it, tap the result to reuse it, *Clear* wipes it. On narrow screens, open it with the clock icon.
- **Memory:** MC, MR, M+, M− (an **M** badge shows when memory is in use).
- **Copy** result to clipboard, **light/dark** theme, everything remembered between visits.
- Works on desktop, tablet and phone (on phones the scientific panel slides in above the keypad).

## Keyboard
| Key | Action |
|---|---|
| `0-9` `.` | digits |
| `+ - * /` (`x` = ×) | operators |
| `( ) ^ ! %` | brackets, power, factorial, percent |
| `p` | π |
| `Enter` or `=` | calculate |
| `Backspace` | delete |
| `Esc` or `Delete` | clear (closes history sheet first if open) |

## How the maths works
`script.js` contains a small hand-written parser (tokenizer → recursive descent), so there is **no `eval()`**:
correct order of operations, nested brackets, right-associative powers (`2^3^2 = 512`), `-2^2 = -4`,
implicit multiplication (`2π`, `3(4+1)`), phone-style percent (`200 + 10%` = 220), factorials of whole numbers up to 170,
and friendly errors (*Cannot divide by zero*, *Invalid input*, *Undefined*, *Invalid expression*).
Missing closing brackets are closed for you. Results are cleaned of floating-point noise (0.1 + 0.2 = 0.3, sin 180° = 0).
Numbers are shown to 15 significant digits.

## Verified examples
sin(30°) = 0.5 · cos(60°) = 0.5 · √144 = 12 · 5² = 25 · 2³ = 8 · log(100) = 2 · ln(e) = 1 · 5! = 120 · (5+3)×2 = 16

## Put it on GitHub (optional)
```
git init
git add .
git commit -m "Violet Calc"
git branch -M main
git remote add origin <your-repo-url>
git push -u origin main
```
