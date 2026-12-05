import { graphemes, normalize, searchKey } from "../../packages/bangla-normalize/dist/esm/index.js";

const YYA_BROKEN = "রযে\u09bcছে";
const YYA_FIXED = "রয়েছে";
const NA = "মনীন্দ্র";
const NNA = "মণীন্দ্র";

const source = document.querySelector("#source");
const left = document.querySelector("#left");
const right = document.querySelector("#right");
const inspect = document.querySelector("#inspect");
const verdict = document.querySelector("#verdict");
const folds = [...document.querySelectorAll("[data-fold]")];

document.querySelector("#load-yya").addEventListener("click", () => {
  source.value = YYA_BROKEN;
  render();
});

document.querySelector("#pair-yya").addEventListener("click", () => {
  left.value = YYA_BROKEN;
  right.value = YYA_FIXED;
  render();
});

document.querySelector("#pair-nasal").addEventListener("click", () => {
  left.value = NA;
  right.value = NNA;
  render();
});

for (const node of [source, left, right, ...folds]) {
  node.addEventListener("input", render);
}

function options() {
  const value = {};
  for (const box of folds) value[box.dataset.fold] = box.checked;
  return value;
}

function points(text) {
  if (!text) return "—";
  return [...text]
    .map((char) => "U+" + char.codePointAt(0).toString(16).toUpperCase().padStart(4, "0"))
    .join(" ");
}

function block(title, text, extra) {
  return `<article class="block"><h3>${title}</h3><p lang="bn">${escapeHtml(text) || "—"}</p><p class="points">${escapeHtml(points(text))}</p>${extra || ""}</article>`;
}

function escapeHtml(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function renderInspect() {
  const raw = source.value;
  if (!raw) {
    inspect.innerHTML = `<p class="banner idle">Nothing to inspect yet. Paste Bangla, or load the য় example.</p>`;
    return;
  }
  const opts = options();
  const nfc = raw.normalize("NFC");
  const normalized = normalize(raw);
  const key = searchKey(raw, opts);
  const parts = graphemes(raw);
  const chips = parts.map((part) => `<span lang="bn">${escapeHtml(part)}</span>`).join("");
  const nfcNote =
    nfc === normalized
      ? `<p class="note">Same as NFC.</p>`
      : `<p class="note">NFC: ${escapeHtml(nfc)} · ${escapeHtml(points(nfc))}</p>`;
  inspect.innerHTML = [
    block("normalize", normalized, nfcNote),
    block("searchKey", key),
    `<article class="block"><h3>graphemes · ${parts.length}</h3><div class="chips">${chips}</div><p class="points">${escapeHtml(points(raw))}</p></article>`,
  ].join("");
}

function line(label, same) {
  return `<div class="row"><strong>${label}</strong><span class="${same ? "same" : "diff"}">${same ? "Same" : "Different"}</span></div>`;
}

function renderCompare() {
  const a = left.value;
  const b = right.value;
  if (!a && !b) {
    verdict.innerHTML = `<p class="banner idle">Paste two strings. The check uses the search-key settings above.</p>`;
    return;
  }
  const opts = options();
  const rawSame = a === b;
  const normSame = normalize(a) === normalize(b);
  const keySame = searchKey(a, opts) === searchKey(b, opts);
  const banner = rawSame
    ? `<p class="banner match">The code points already match.</p>`
    : normSame
      ? `<p class="banner match">They differ in code points and match after normalize.</p>`
      : keySame
        ? `<p class="banner match">Normalize keeps them distinct. The search key matches.</p>`
        : `<p class="banner split">They do not match as text, after normalize, or as a search key.</p>`;
  verdict.innerHTML = [
    banner,
    line("Code points", rawSame),
    line("After normalize", normSame),
    line("Search key", keySame),
  ].join("");
}

function render() {
  renderInspect();
  renderCompare();
}

render();
