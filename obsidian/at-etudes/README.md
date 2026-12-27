# At-Etudes for Obsidian

Jazz guitar études in your notes. Paste an étude from [Multetudes](https://atetudes.com/studies/multetudes/study.html) and it
becomes a neck you can step through, chord by chord, and play.

- **Get one:** in Multetudes, open Settings and press **Copy note block**, then paste it into a note. It is a fenced `etude`
  block of plain text: the étude's settings, never a picture.
- **Read it:** a note's color is its place in the key, and the number in it is its role in the chord. A dashed ring is a bass
  note underneath; a star is a note outside the key; a small hollow mark is an approach.
- **Play it:** press Play. Press a chord to go to it. One étude plays at a time.
- **Change it:** press **Open in Multetudes**, change it there, and copy the block again.

It works without the internet, on computers and phones, and sends nothing anywhere. **Open in Multetudes** opens atetudes.com in
your browser; the étude travels in the link itself.

## Light by design

The app is never loaded in a note. A block is one small drawing, the music engine starts only when a note first shows an étude, one
player serves every block, and nothing runs while nothing plays. `npm run check` fails a build that breaks this.

## Working on it

    npm install && npm run build      src/ and ../../engine → main.js
    npm run check                     every chord of 33 études against Multetudes itself, the player, the budgets

To try it, copy `main.js`, `manifest.json` and `styles.css` into `<vault>/.obsidian/plugins/at-etudes/` and turn on At-Etudes in
Settings → Community plugins. The original RiffRaft plugin also draws `etude` blocks, so turn on only one of them.

Not released yet: it still needs its own repository and a license.

Known difference from the app: when strings 5 and 6 are both in use, Multetudes shows the bass note it can't place beside the
neck. The block leaves it out.
