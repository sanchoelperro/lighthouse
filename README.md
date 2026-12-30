# Lighthouse

A calm game about sailing a small boat around Portland Head Light while the day goes by.

## Start it

In this folder, run:

```powershell
python -m http.server 8000 --bind 127.0.0.1
```

Then open <http://localhost:8000>. Press Ctrl+C in the terminal to stop it.
You need an internet connection, because the page fetches three.js.

## How to play

- **Touch the water** and the boat sails there. Hold your finger down and it keeps following.
- **Sail near things to collect them:** gold coins, striped buoys with lobsters, and treasure chests.
  The golden arrow points to the nearest thing on your list when none is in view.
- **Finish the list** at the top for fireworks and a new list. Nothing can be lost, and there is no hurry.
- **Fish** whenever you like. Press the button to cast, and press it again when it glows. The fish
  never gets away, and the bite waits for you. On a computer the space bar works too.
- **My treasures** shows the twelve treasures to find. Everything is remembered in this browser.
- On a computer, click the water, or use the arrow keys or WASD.
- A whole day passes in 15 minutes. Add `?fast` to the address to see it in 90 seconds.

## Try it on an iPad

The iPad and the computer must be on the same Wi-Fi.

1. In this folder on the computer, run this and leave the window open:

   ```powershell
   python -m http.server 8000 --bind 0.0.0.0
   ```

   If Windows asks, allow it on **private** networks only.
2. In a second PowerShell window, run `ipconfig` and find "IPv4 Address" under your Wi-Fi.
   It looks like `192.168.1.23`.
3. In Safari on the iPad, open `http://192.168.1.23:8000/?speed`, with your own number in place
   of that one. `?speed` shows a small line with how fast the game is drawing.
4. Press Ctrl+C in the first window when you are done.

While it runs, anyone on your home Wi-Fi can open this folder, so only do this at home.

## Run the tests

```powershell
npm test
```

There is nothing to install. The tests check the game's rules without a browser.

## What to read

| File | Read it for |
|---|---|
| `main.js` | How everything is put together, and the loop that runs each frame |
| `day.js` | What time it is, and where the sun and moon are |
| `sky.js` | Lights, a small shader, and mixing the colors of the day |
| `scenery.js` | Building shapes: the island, lighthouse, house and trees |
| `waves.js`, `sea.js` | Moving the points of a flat sheet to make waves |
| `input.js` | Listening to fingers, the mouse and the keyboard |
| `steer-rules.js` | Turning a touch on the glass into a place on the water |
| `boat-rules.js`, `boat.js` | Moving something smoothly, and building a boat out of simple shapes |
| `camera-rules.js` | Aiming the camera so the lighthouse is always in view |
| `water-band.js` | Where the land is and where the boat may go |
| `finds.js` | Choosing where coins, buoys and chests go, and noticing when the boat is near |
| `finds-visuals.js` | Building and animating them, and the golden arrow |
| `goals.js`, `treasures.js` | The list, the totals, and the twelve treasures and their pictures |
| `save.js` | Remembering things between visits without ever failing |
| `sparks.js` | Sparkles and fireworks from one cloud of dots |
| `fishing-rules.js` | One press casts, one press lands the fish |
| `fishing-visuals.js`, `fish.js` | The line, the float, the bending rod and the three fish |
| `units.js` | Writing weights and lengths both ways |
| `recovery.js` | What to do if the iPad takes the picture away |
| `quality.js` | Noticing when drawing is slow, and drawing a little less |
| `splashes.js`, `hud.js` | Splashes and rings, and the words and shelf on screen |

