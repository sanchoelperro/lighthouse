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

- **The boat always sails.** Touch the water to turn it: left of the boat to go left, right to go
  right, nearer the lighthouse or farther out. Hold your finger down and it keeps following.
- **Sail through the gold coins** to collect them. The golden arrow points to the nearest one when
  none is in view. The goal is 300.
- **Steer around the lobster traps.** A bump costs 3 coins for repairs, never more than you have.
- **Find the twelve bottles.** The first turns up after 10 coins, then one for every 25. Each holds
  a message about the lighthouse and a piece of a puzzle.
- **Press Puzzle** and drag the pieces into place. Finish it, and watch for dolphins.
- Take a rest whenever you like: after 8 seconds the boat steers around traps by itself.
- On a computer, click the water, or use the arrow keys or WASD. Coins are remembered in this browser.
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

The code is in the folder `v2`. Run the tests from there.

## What to read

| File | Read it for |
|---|---|
| `main.js` | How everything is put together, and the loop that runs each frame |
| `day.js` | What time it is, and where the sun and moon are |
| `sky.js` | Lights, a small shader, and mixing the colors of the day |
| `scenery.js` | Building shapes: the island, lighthouse, house and trees |
| `waves.js`, `sea.js` | Moving the points of a flat sheet to make waves |
| `input.js` | Listening to fingers, the mouse and the keyboard |
| `steer-rules.js` | Turning a touch into a direction, turning back at the ends, going around traps |
| `boat-rules.js`, `boat.js` | Moving something smoothly, and building a boat out of simple shapes |
| `camera-rules.js` | Aiming the camera so the lighthouse is always in view |
| `water-band.js` | Where the land is and where the boat may go |
| `finds.js` | Choosing fair places for coins, bottles and traps, and noticing when the boat is near |
| `finds-visuals.js` | Building and animating them, and the golden arrow |
| `goals.js` | The two goals, what a bump costs, and which bottles and pieces were found |
| `portland-head.js` | What belongs to this lighthouse: its messages, goal and puzzle |
| `puzzle-rules.js`, `puzzle-view.js` | Laying out the board for any screen, and dragging the pieces |
| `dolphins.js` | Building a dolphin, and a jump along a curve |
| `save.js` | Remembering things between visits without ever failing |
| `sparks.js` | Sparkles from one cloud of dots |
| `recovery.js` | What to do if the iPad takes the picture away |
| `quality.js` | Noticing when drawing is slow, and drawing a little less |
| `splashes.js`, `hud.js` | Splashes and rings, and the words on screen |

## Thanks

The puzzle is made from a [photo by MOHANN on Pixabay](https://pixabay.com/photos/portland-head-light-lighthouse-5539153/),
used under the Pixabay Content License.
