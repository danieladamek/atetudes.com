/* focus-elements.mjs — WHAT CAN BE EMBEDDED IN A FOCUS JOURNAL (261217): the one list the picker, the journal's Add menu
 * and the page itself read. A new kind of element is a new entry here and nothing else.
 *
 * An entry: { type, title, hint, chosen?, picture?, shared?, mount(ctx, host, element) → give back }
 *   type    the word a saved journal carries: PERMANENT once a journal holds it
 *   mount   puts the element into `host` and returns the function that takes it out again
 *   picture the drawing that stands in for it while another étude is on the bench (a journal holds several, 261217)
 *   shared  it belongs to the bench and not to one étude, so it is never put away
 *
 * TODAY EVERY ELEMENT IS ONE OF THE BENCH'S OWN LIVE CARDS, BORROWED: its whole container moves into the journal and goes
 * back where it stood. It is never copied (one étude, one clock, one set of ids) and never reached into, so a card is live
 * in one place: in the section whose étude is on the bench. Its other places hold its picture. THE ROOM LEFT (Daniel, 261217: elements built and inserted from the journal): an element built
 * there brings its own mount, plays the étude its section is of, and needs no card on the bench. */

/** move the container that holds control `id` into the journal; `ready` may settle it there → the way back */
const borrow = (id, box, ready = null) => (ctx, host) => {
  const at = ctx.byId(id), card = at && at.closest(box);
  if (!card) return null;
  const seat = ctx.doc.createComment(""), undo = ready ? ready(ctx) : null;
  card.before(seat); host.appendChild(card);
  const shut = card.classList.contains("clpsd") && card.querySelector(":scope>.clpsBtn");
  if (shut) shut.click();   // a collapsed card opens by its own button
  return () => { if (shut) shut.click(); if (undo) undo(); seat.replaceWith(card); };
};

/** the neck comes to be played, so its Motif rail is folded, by its own button, and unfolded on the way back */
const foldRail = (ctx) => {
  const rail = ctx.byId("fdRail"), btn = ctx.byId("fdRailBtn");
  if (!rail || !btn || rail.classList.contains("fd-shut")) return null;
  btn.click();
  return () => { if (rail.classList.contains("fd-shut")) btn.click(); };
};

export const FOCUS_ELEMENTS = [
  { type: "neck", title: "On the neck", hint: "the fretboard, with play and tempo", chosen: true, picture: "fieldSvg", mount: borrow("fieldSvg", ".board", foldRail) },
  { type: "staff", title: "End to end", hint: "the étude on the staff", chosen: true, picture: "stSvg", mount: borrow("stSvg", ".board") },
  { type: "keys", title: "On the keys", hint: "the same notes at the keyboard", picture: "kySvg", mount: borrow("kySvg", ".board") },
  { type: "chart-line", title: "The chart line", hint: "the chords, bar by bar", mount: borrow("tlScroll", ".board") },
  { type: "metronome", title: "Metronome", hint: "the click, on its own", shared: true, mount: borrow("metroBtn", ".card") },
];
export const elementOf = (type) => FOCUS_ELEMENTS.find((e) => e.type === type) || null;
