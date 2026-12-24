// In right-to-left pages the browser draws a leading "-" after the number
// ("26,157.25-"). A left-to-right mark in front of the minus keeps it in place.
// Done once here, on the page text, because amounts are formatted in many places
// (tables, cards, charts). Form inputs are not text nodes, so they are not touched.
const LRM = "\u200E";
const LEADING_MINUS = /(^|[\s(:])([-\u2212])(?=\d)/g;

const fix = (node) => {
  const text = node.data;
  if (!text || document.body.dir !== "rtl") return;
  // "-{amount}" in JSX arrives as two text nodes: the minus, then the number.
  if ((text === "-" || text === "\u2212") && /^\d/.test(node.nextSibling?.data || "")) {
    node.data = LRM + text;
    return;
  }
  const next = text.replace(LEADING_MINUS, (match, before, minus, at) =>
    /\d\s*$/.test(text.slice(0, at + before.length)) ? match : before + LRM + minus,
  );
  if (next !== text) node.data = next;
};

const walk = (root) => {
  if (root.nodeType === Node.TEXT_NODE) return fix(root);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) fix(node);
};

export const keepMinusSignInPlace = () => {
  new MutationObserver((changes) => {
    for (const change of changes) {
      if (change.type === "characterData") fix(change.target);
      else if (change.type === "attributes") walk(document.body);
      else change.addedNodes.forEach(walk);
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["dir"] });
  walk(document.body);
};
