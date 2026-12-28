# وای‌فای آقا! · Wi-Fi or Run

[Play Wi-Fi or Run](https://stirring-gumdrop-e4094b.netlify.app/)

<div dir="rtl" lang="fa">

آخر وقت اداریه و رئیس هنوز توی ساختمونه. مودم رو روشن کن، سه ماژول درخشان رو بردار و به مودم برگرد. وقتی درِ خروجی باز شد، خودت رو بهش برسون و از اداره فرار کن. اگه مدیر دیدت، از پیچ راهرو رد شو تا ردت رو گم کنه!

روی رایانه با کلیدهای WASD حرکت کن، با ماوس اطراف رو ببین، برای دویدن Shift رو نگه دار و برای تعامل E رو بزن. روی گوشی با دستهٔ چپ حرکت کن و با کشیدن انگشت دوربین رو بچرخون. دکمهٔ دست برای تعامل و دکمهٔ دونده برای روشن و خاموش کردن حالت دویدنه.

</div>

An original Persian first-person horror comedy built with Vite, TypeScript, Three.js and Web Audio. The bald, moustached manager, his dialogue and the office are fictional. There is no combat. Runs are designed for about one to three minutes, with faster clears possible.

## Play

The [local production preview](http://127.0.0.1:4173/) serves the files in [dist/](dist/). Click **شروع بازی**. The first room is safe until you switch on the router. The timer starts on activation.

1. Press **E** by the desk to turn on the router. Follow the cyan bearing and distance to a glowing chip. The arrow points around obstacles.
2. Collect three chips with **E**. Run around corners to break the manager's line of sight. Save some stamina for a chase.
3. Use **E** at the router again. The double doors slide open. Follow the marker to the rooftop and press **E** to escape.

| Action | Keyboard and mouse | Touch |
|---|---|---|
| Move | W A S D | Left stick |
| Look | Mouse, or drag if pointer lock is unavailable | Drag the scene |
| Sprint | Hold Shift | Tap the runner to toggle |
| Interact | E | Hand button |
| Pause | P or Esc | Pause button |
| Restart | R during pause or after a result | Restart button |

Settings include sensitivity, sound, render quality and reduced motion. The game has flickering lamps and a close-up on capture. Reduced motion suppresses the lamp flicker, head bob and animated screen transitions. Best time and preferences are stored locally per browser origin.

## Run from source

Use Node.js 24 and pnpm 11. The lockfile pins dependencies. The GLBs and artwork are already included.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [the development server](http://127.0.0.1:5173/). For a clean production build and local preview, use two commands in sequence.

```sh
pnpm build
pnpm preview
```

Both servers bind to loopback. A static host can serve the entire `dist/` directory, including under a subpath. Use HTTP or HTTPS so the browser can load ES modules and binary models. The game needs WebGL 2. Audio starts after a user gesture. All runtime assets are local, with no analytics, accounts, API keys or CDN calls.

## Tests

* `pnpm test` runs eight simulation tests covering routes, random placement, locked interactions, pursuit, search, capture, collisions and a complete win.
* `node --experimental-strip-types tests/routes.mjs` simulates all 500 layouts. The driver steers at 30 Hz, waits 720 ms per interaction and sprints during chases. Times describe this driver and will vary with player decisions.
* With the development server running, `pnpm run test:browser` runs Playwright against installed Chrome. It captures the loss, retry, pause, touch controls and a complete escape, then reloads to check the record. The escape driver uses the rendered HUD and sends mouse and keyboard events on randomized runs. It can retry up to five times. Screenshots go to `.qa/`. Set `CHROME_CHANNEL=msedge` to use Edge.

To test the production preview from another PowerShell window while it is running, use

```powershell
$env:URL = 'http://127.0.0.1:4173/'
pnpm run test:browser
```

## Project map

| Files | Responsibility |
|---|---|
| `src/run.ts`, `layout.ts`, `navigation.ts` | Game state, collision, patrol, detection, route graph and pickups |
| `src/view.ts`, `environment.ts`, `textures.ts` | First-person camera, adaptive resolution, instanced architecture, procedural textures, lighting and exit |
| `src/character.ts`, `public/models/`, `scripts/` | Joint animation and procedural GLB assets. Run `pnpm models` to regenerate the two models |
| `src/audio.ts` | Original synthesized score, panned footsteps, ambience and effects |
| `src/main.ts`, `controls.ts`, `icons.ts`, `style.css`, `index.html` | RTL interface, game loop, persistence and input |

## Art and licenses

The title illustration and lettering were generated for this project and are bundled as WebP files. The models, material maps, skyline, icons, music and sound effects were built for the game. The interface uses locally bundled Vazirmatn under the [SIL Open Font License](public/Vazirmatn-OFL.txt). Three.js is distributed under the [MIT license](public/Three-MIT.txt). Both notices ship in the static build.
