// A write that changes nothing is not made (docs/PERFORMANCE.md, "What a frame writes to the page").
// A browser takes `el.hidden = true` on an element already hidden, or an attribute set to the value it has, for a change.
// The sheet has a hundred rules with :has() in them, so each such write had the whole stage's style worked out again, two
// to three times a frame. The game says what its interface is every frame, from two hundred places, and a guard at each is
// one forgotten at the next: so the guard is here, once, before any script that writes. An address (src, href) is let
// through: written again, it loads again. A
// dataset's own writes cannot be reached from here: what is said every frame is set with setAttribute.
'use strict';
(function () {
  const H = HTMLElement.prototype, E = Element.prototype, N = Node.prototype;
  const hidden = Object.getOwnPropertyDescriptor(H, 'hidden'), text = Object.getOwnPropertyDescriptor(N, 'textContent'), set = E.setAttribute, get = E.getAttribute;
  // (true and false only: anything else, "until-found" among them, is the browser's to read)
  if (hidden && hidden.set) Object.defineProperty(H, 'hidden', { ...hidden, set(v) { if ((v === true || v === false) && hidden.get.call(this) === v) return; hidden.set.call(this, v); } });
  E.setAttribute = function setAttribute(n, v) { if (arguments.length === 2 && n !== 'src' && n !== 'href' && get.call(this, n) === `${v}`) return; return set.apply(this, arguments); };
  // (a class put on that is on, or taken off that is off, writes the whole attribute again too)
  const L = DOMTokenList.prototype, add = L.add, remove = L.remove, has = L.contains;
  L.add = function (...c) { if (!c.every(x => has.call(this, x))) add.apply(this, c); };
  L.remove = function (...c) { if (c.some(x => has.call(this, x))) remove.apply(this, c); };
  // (an element whose one child is that text already, or that has none and is given none. A text node's own is left as it is)
  if (text && text.set) Object.defineProperty(N, 'textContent', { ...text, set(v) {
    if (this.nodeType === 1) { const c = this.firstChild; if (c ? c === this.lastChild && c.nodeType === 3 && c.data !== '' && c.data === `${v}` && v !== null : v === null || v === '') return; }
    text.set.call(this, v);
  } });
})();
