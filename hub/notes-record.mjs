/* notes-record.mjs — THE NOTEPAD, AS ANOTHER CARD MAY ASK FOR IT (261217, Daniel: "the focus journal should carry all
 * information including the notepad notes"). The notepad card OFFERS two things for its document and stays their owner:
 *
 *   read()         → { title, pad, entries } — what is typed now, and every saved entry (a copy)
 *   file(entries)  → { added, refused: [{ heading, reason }] } — put entries in the practice log through the notepad's own
 *                    import: an entry already there (by id) is left as it is, and nothing is ever removed
 *
 * One offer per document, like etude-record.mjs. A door without a notepad offers none, and the reader hears null. */
const OFFERS = new WeakMap();
export const offerNotes = (doc, api) => { OFFERS.set(doc, api); };
export const notesOf = (doc) => OFFERS.get(doc) || null;
