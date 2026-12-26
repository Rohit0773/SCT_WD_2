"use strict";

const displayResult = document.getElementById("displayResult");
const previousExpression = document.getElementById("previousExpression");
const keypad = document.getElementById("keypad");
const historyList = document.getElementById("historyList");
const copyNotice = document.getElementById("copyNotice");
const themeToggle = document.getElementById("themeToggle");
const soundToggle = document.getElementById("soundToggle");
const clearHistoryButton = document.getElementById("clearHistory");

let expression = "";
let justCalculated = false;
let soundEnabled = true;
let history = [];
let audioContext = null;

const operatorLabels = { "+": "+", "-": "−", "*": "×", "/": "÷" };

function formatExpression(value) {
  return value.replace(/\*/g, "×").replace(/\//g, "÷").replace(/-/g, "−");
}

function updateDisplay(value = expression || "0", previous = "") {
  displayResult.textContent = value || "0";
  displayResult.classList.remove("error");
  previousExpression.textContent = previous || (expression ? "Input" : "Ready");
  fitDisplayText();
}

function fitDisplayText() {
  const length = displayResult.textContent.length;
  displayResult.style.fontSize = "";
  if (length > 14) displayResult.style.fontSize = "clamp(1.35rem, 7vw, 2.35rem)";
  else if (length > 10) displayResult.style.fontSize = "clamp(1.7rem, 9vw, 3rem)";
}

function showError(message) {
  displayResult.textContent = message;
  displayResult.classList.add("error");
  previousExpression.textContent = "Unable to calculate";
  expression = "";
  justCalculated = true;
}

function getLastNumber() {
  const match = expression.match(/(?:^|[+\-*/])(-?(?:\d+\.?\d*|\.\d+))$/);
  return match ? match[1] : null;
}

function appendNumber(value) {
  if (justCalculated) {
    expression = "";
    justCalculated = false;
  }

  const lastNumber = getLastNumber();
  if (value === ".") {
    if (lastNumber === null) expression += "0.";
    else if (!lastNumber.includes(".")) expression += ".";
  } else if (lastNumber === "0" && value !== ".") {
    expression = expression.slice(0, -1) + value;
  } else {
    expression += value;
  }
  updateDisplay(formatExpression(expression));
}

function appendOperator(operator) {
  if (justCalculated) justCalculated = false;
  if (!expression) {
    if (operator === "-") expression = "-";
    updateDisplay(formatExpression(expression));
    return;
  }

  if (/[+\-*/]$/.test(expression)) {
    if (operator === "-" && !/[+\-*/]-$/.test(expression)) expression += "-";
    else expression = expression.slice(0, -1) + operator;
  } else {
    expression += operator;
  }
  updateDisplay(formatExpression(expression));
}

function toggleSign() {
  if (!expression) {
    expression = "-";
  } else {
    const match = expression.match(/(-?(?:\d+\.?\d*|\.\d+))$/);
    if (!match) {
      if (/[+\-*/]$/.test(expression)) expression += "-";
      else return;
      justCalculated = false;
      updateDisplay(formatExpression(expression));
      return;
    }
    const number = match[1];
    const start = expression.length - number.length;
    const toggled = number.startsWith("-") ? number.slice(1) : `-${number}`;
    expression = expression.slice(0, start) + toggled;
  }
  justCalculated = false;
  updateDisplay(formatExpression(expression));
}

function applyPercentage() {
  const match = expression.match(/(-?(?:\d+\.?\d*|\.\d+))$/);
  if (!match) return;
  const number = match[1];
  const start = expression.length - number.length;
  const percentage = Number(number) / 100;
  expression = expression.slice(0, start) + String(percentage);
  updateDisplay(formatExpression(expression));
}

function deleteLast() {
  if (justCalculated) {
    clearAll();
    return;
  }
  expression = expression.slice(0, -1);
  updateDisplay(formatExpression(expression));
}

function clearAll() {
  expression = "";
  justCalculated = false;
  updateDisplay("0", "Ready");
}

function tokenize(input) {
  const tokens = [];
  let cursor = 0;
  while (cursor < input.length) {
    const char = input[cursor];
    if (/\s/.test(char)) {
      cursor++;
      continue;
    }
    if ("+-*/".includes(char)) {
      tokens.push({ type: "operator", value: char });
      cursor++;
      continue;
    }
    const match = input.slice(cursor).match(/^(\d+\.?\d*|\.\d+)/);
    if (!match) throw new Error("Invalid expression");
    tokens.push({ type: "number", value: Number(match[1]) });
    cursor += match[1].length;
  }
  return tokens;
}

// Recursive-descent parser: safely handles precedence and unary signs without eval().
function parseExpression(tokens) {
  let index = 0;

  function parsePrimary() {
    const token = tokens[index];
    if (!token) throw new Error("Incomplete expression");
    if (token.type === "number") {
      index++;
      return token.value;
    }
    if (token.type === "operator" && (token.value === "+" || token.value === "-")) {
      index++;
      const value = parsePrimary();
      return token.value === "-" ? -value : value;
    }
    if (token.value === "(") {
      index++;
      const value = parseAddSubtract();
      if (tokens[index]?.value !== ")") throw new Error("Invalid expression");
      index++;
      return value;
    }
    throw new Error("Invalid expression");
  }

  function parseMultiplyDivide() {
    let value = parsePrimary();
    while (tokens[index]?.type === "operator" && ["*", "/"].includes(tokens[index].value)) {
      const operator = tokens[index++].value;
      const right = parsePrimary();
      if (operator === "/" && right === 0) throw new Error("Cannot divide by zero");
      value = operator === "*" ? value * right : value / right;
    }
    return value;
  }

  function parseAddSubtract() {
    let value = parseMultiplyDivide();
    while (tokens[index]?.type === "operator" && ["+", "-"].includes(tokens[index].value)) {
      const operator = tokens[index++].value;
      const right = parseMultiplyDivide();
      value = operator === "+" ? value + right : value - right;
    }
    return value;
  }

  const result = parseAddSubtract();
  if (index !== tokens.length) throw new Error("Invalid expression");
  return result;
}

function normalizeResult(value) {
  if (!Number.isFinite(value)) throw new Error("Result is too large");
  const rounded = Number.parseFloat(value.toPrecision(14));
  return Object.is(rounded, -0) ? 0 : rounded;
}

function calculate() {
  if (!expression || /[+\-*/]$/.test(expression)) {
    showError("Incomplete expression");
    return;
  }
  const source = expression;
  try {
    const result = normalizeResult(parseExpression(tokenize(expression)));
    const resultText = String(result);
    previousExpression.textContent = `${formatExpression(source)} =`;
    displayResult.textContent = resultText;
    displayResult.classList.remove("error");
    expression = resultText;
    justCalculated = true;
    fitDisplayText();
    addHistory(formatExpression(source), resultText);
  } catch (error) {
    showError(error.message === "Cannot divide by zero" ? "Cannot divide by zero" : "Invalid expression");
  }
}

function addHistory(source, result) {
  history.unshift({ source, result });
  history = history.slice(0, 8);
  renderHistory();
}

function renderHistory() {
  historyList.innerHTML = "";
  if (!history.length) {
    historyList.innerHTML = '<p class="history-empty">Your calculations will appear here.</p>';
    return;
  }
  history.forEach((item) => {
    const row = document.createElement("div");
    row.className = "history-item";
    const source = document.createElement("span");
    source.className = "history-expression";
    source.textContent = item.source;
    const result = document.createElement("span");
    result.className = "history-result";
    result.textContent = `= ${item.result}`;
    row.append(source, result);
    historyList.append(row);
  });
}

function handleAction(action) {
  if (action === "clear") clearAll();
  if (action === "delete") deleteLast();
  if (action === "percent") applyPercentage();
  if (action === "sign") toggleSign();
  if (action === "equals") calculate();
}

function handleInput(value) {
  if (/[0-9.]/.test(value)) appendNumber(value);
  else if ("+-*/".includes(value)) appendOperator(value);
}

function playClickSound() {
  if (!soundEnabled) return;
  try {
    audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.frequency.value = 520;
    oscillator.type = "sine";
    gain.gain.setValueAtTime(.035, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001, audioContext.currentTime + .055);
    oscillator.connect(gain).connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + .06);
  } catch {
    soundEnabled = false;
  }
}

function animateKey(button) {
  if (!button) return;
  button.classList.remove("ripple");
  void button.offsetWidth;
  button.classList.add("ripple");
  window.setTimeout(() => button.classList.remove("ripple"), 400);
}

keypad.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  playClickSound();
  animateKey(button);
  if (button.dataset.value) handleInput(button.dataset.value);
  else handleAction(button.dataset.action);
});

document.addEventListener("keydown", (event) => {
  const key = event.key;
  let button = null;
  if (/^[0-9.]$/.test(key)) {
    handleInput(key);
    button = keypad.querySelector(`[data-value="${key}"]`);
  } else if ("+-*/".includes(key)) {
    handleInput(key);
    button = keypad.querySelector(`[data-value="${key}"]`);
  } else if (key === "Enter" || key === "=") {
    event.preventDefault();
    calculate();
    button = keypad.querySelector('[data-action="equals"]');
  } else if (key === "Backspace") {
    deleteLast();
    button = keypad.querySelector('[data-action="delete"]');
  } else if (key === "Escape" || key === "Delete") {
    clearAll();
    button = keypad.querySelector('[data-action="clear"]');
  } else if (key === "%") {
    applyPercentage();
    button = keypad.querySelector('[data-action="percent"]');
  } else {
    return;
  }
  playClickSound();
  animateKey(button);
});

themeToggle.addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  themeToggle.setAttribute("aria-label", next === "dark" ? "Switch to light theme" : "Switch to dark theme");
});

soundToggle.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  soundToggle.setAttribute("aria-label", soundEnabled ? "Turn sound off" : "Turn sound on");
  soundToggle.classList.toggle("muted", !soundEnabled);
});

clearHistoryButton.addEventListener("click", () => {
  history = [];
  renderHistory();
});

document.getElementById("copyResult").addEventListener("click", async () => {
  const value = displayResult.textContent;
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    const textArea = document.createElement("textarea");
    textArea.value = value;
    textArea.style.position = "fixed";
    textArea.style.opacity = "0";
    document.body.append(textArea);
    textArea.select();
    document.execCommand("copy");
    textArea.remove();
  }
  copyNotice.classList.add("show");
  window.setTimeout(() => copyNotice.classList.remove("show"), 1200);
});

updateDisplay();
