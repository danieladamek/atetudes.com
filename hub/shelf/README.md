# The shelf

Apps set aside, not deleted. Nothing here is built, tested by the gates, or published.

**Chromatetudes** (shelved 2026-12-22, Daniel: "let's shelve or archive chromatetudes"). Scales of other than seven notes,
walked as chords on a string set. It was never published. Barry Harris harmony lives in the Substitute Teacher instead, which
uses its engine: `engine/collection.mjs` and `engine/collection-walk.mjs` stay in use and stay tested.

To bring it back, move the files home:

- `chromatetudes.door.mjs` to `hub/doors/`
- `collection-board.mjs` to `hub/modules/`
- `collection-board.test.mjs` to `hub/tests/` (and point its import at `../modules/collection-board.mjs`); add
  `collection-board` and its `cxNeck` back to the list in `hub/tests/field-dimmer.test.mjs`
- the block in `chromatetudes.gate.txt` back into `run_door` in `hub/tests/door_locks.py`, before the next door's block
