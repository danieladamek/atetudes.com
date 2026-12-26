/* riff-tracks.mjs — THE TRACKS CARD (RiffRaft Too, the Recorder mockup made exact, Daniel 261226: "this works pretty well
 * but doesn't look exactly like the proto images").
 *
 * The mockup gives the tracks a slim card of their own beside the roll: a row a track — what plays it, its name, how many
 * notes it holds — and "+ track" under them. The picked track's row wears an ink edge; under the list sits that one
 * track's mix (its sound, M and S, level and pan, and its place in the list), so the mix is open for the track being
 * worked on and for no other. Comp from chords writes tracks, so it sits here too.
 *
 * This card is markup only. The roll draws and edits what the tracks hold, so the roll module paints this card from the
 * same riff and answers its buttons (hub/modules/riff-roll.mjs): one place reads the riff, one place changes it.
 */
import { INSTRUMENTS } from "../../engine/midi-loop.mjs";

export const riffTracks = {
  id: "riff-tracks",
  layer: "surface",
  requires: { surface: "riffraft" },
  mount_point: "cards",
  wrap_class: "rf-trk-card",
  order: 2,
  controls: ["rfTracks", "rfAddTrack", "rfTrkMix", "rfTrkInst", "rfTrkMute", "rfTrkSolo", "rfTrkLevel", "rfTrkPan",
    "rfUpTrack", "rfDownTrack", "rfDropTrack", "rfCompBtn"],

  markup: `
  <h2>Tracks</h2>
  <div class="rf-tracks" id="rfTracks" data-control="rfTracks" role="group" aria-label="the tracks: pick the one new notes go into"></div>
  <button id="rfAddTrack" data-control="rfAddTrack" class="rf-wide" title="add a track (a riff holds four)">+ track</button>
  <div class="rf-mix" id="rfTrkMix" data-control="rfTrkMix" role="group" aria-label="the picked track's mix">
    <div class="rf-mixrow"><select id="rfTrkInst" data-control="rfTrkInst" aria-label="the picked track's sound" title="what plays this track">${INSTRUMENTS.map((x) => `<option value="${x}">${x}</option>`).join("")}</select>
      <button id="rfTrkMute" data-control="rfTrkMute" class="rf-ms" aria-pressed="false" title="mute this track">M</button>
      <button id="rfTrkSolo" data-control="rfTrkSolo" class="rf-ms" aria-pressed="false" title="solo: only soloed tracks sound">S</button></div>
    <label class="rf-mixrow"><span>Level</span><input type="range" id="rfTrkLevel" data-control="rfTrkLevel" min="0" max="100" step="1" aria-label="the picked track's level"></label>
    <label class="rf-mixrow"><span>Pan</span><input type="range" id="rfTrkPan" data-control="rfTrkPan" min="-50" max="50" step="1" aria-label="the picked track's pan"></label>
    <div class="rf-mixrow rf-mixops">
      <button id="rfUpTrack" data-control="rfUpTrack" title="move the picked track up" aria-label="move the picked track up">↑</button>
      <button id="rfDownTrack" data-control="rfDownTrack" title="move the picked track down" aria-label="move the picked track down">↓</button>
      <button id="rfDropTrack" data-control="rfDropTrack" title="remove the picked track and its notes (Undo brings it back)">Remove</button>
    </div>
  </div>
  <button id="rfCompBtn" data-control="rfCompBtn" class="rf-wide" title="write a backing from the chords: voiced chords in a Comp track, the roots in a Comp bass track (again rewrites them)">Comp from chords</button>
  <div class="hint info">A row a track: click it to pick the track new notes go into; its name can be typed over. The picked track's mix sits under the list: its sound, M (mute), S (solo: only soloed tracks sound), its level and pan (double-click a slider to set it back), and its place in the list. A riff holds four tracks. Comp from chords writes a backing from the chords typed above the roll: the chords voiced to move as little as possible, in a Comp track, and their roots in a Comp bass track; press it again after changing the chords.</div>`,

  styles: `
.rf-trk-card{display:flex;flex-direction:column;gap:9px}
.rf-tracks{display:flex;flex-direction:column;gap:8px}
.rf-wide{font:inherit;font-size:14px;padding:8px 12px;border:1px solid var(--line);border-radius:9px;background:var(--field,#fff);color:var(--ink);cursor:pointer;width:100%}
.rf-wide:disabled{opacity:.45;cursor:default}
#rfCompBtn{margin-top:auto}
.rf-mix{display:grid;gap:6px;padding:9px 10px;border:1px solid var(--line);border-radius:9px;font-size:12px;color:var(--gray)}
.rf-mixrow{display:flex;gap:6px;align-items:center}
.rf-mixrow>span{width:36px}
.rf-mixrow input[type=range]{flex:1;min-width:0;margin:0;accent-color:var(--ink)}
.rf-mixrow select{flex:1;min-width:0;font:inherit;font-size:12.5px;color:var(--ink);background:var(--field,#fff);border:1px solid var(--line);border-radius:7px;padding:3px 5px}
.rf-mix button{font:inherit;font-size:12px;padding:3px 9px;border:1px solid var(--line);border-radius:7px;background:var(--field,#fff);color:var(--ink);cursor:pointer}
.rf-mix button:disabled{opacity:.45;cursor:default}
.rf-ms{width:30px;padding:3px 0!important}
.rf-mixops #rfDropTrack{margin-left:auto}`,

  mount() {},
};
