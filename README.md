# Desklamp Studio website

A plain web page: no build step. GitHub Pages serves these files as they are.

| File | What it is |
|---|---|
| `index.html` | All words, links and pictures |
| `style.css` | Colors, type and layout |
| `desk.js`, `desk.css` | The 3D desk. Phones and computers that can't draw 3D get the plain page from `index.html` and `style.css` |
| `contact.js` | The contact part: topic buttons, the letter and Copy the address |
| `models/crosskart.json` | The kart from Cross Kart Trainer |
| `vendor/` | three.js 0.160.0 (MIT license, see `vendor/THREE-LICENSE`) |
| `img/`, `fonts/` | Pictures and fonts (fonts under the SIL Open Font License, see `fonts/`) |

## Common changes

- **The dashboard goes on sale:** in `index.html`, find `WHEN THE SHOP IS OPEN` and change the link, the button words and the line below it.
- **The email address changes:** in `index.html`, find `THE EMAIL ADDRESS` and replace the address in that section.
- **An app opens to the public:** delete its `Not open to the public yet.` words and put `<a class="btn" href="LINK">Open the app</a>` before its button.
- **The hidden night signs:** the ones on the wall are the `secrets` list in `desk.js`, the ones on the table are in the list just below it. There is one at each of the 8 stops, and the count in `hunt()` expects 8.
- **Add or remove an app:** its words are in `index.html` (also in the `apps` row and the footer), its toy is the matching numbered block in `desk.js`.

To try it on your own computer, run `python -m http.server` in this folder. Opening `index.html` by double-click shows the page without the 3D desk.

Keep the car model credit in the footer for as long as Brio Garage is shown.
