# Window Wars: Overloaded

Deliver 20 units within 150 seconds. The green upload terminal is at the far end of the central hall. Two passages on each side connect it to Storage and Compute. Use the yellow arcs to find pickups. Red signals above drones warn of a shot or a charge.

Run `npm ci` and `npm run dev` for local play. Use `npm run build` for TypeScript checks and a static build in `dist/`. Serve that folder over HTTP, for example with `npm run preview`. Use a desktop browser with WebGL 2 and pointer lock enabled.

| Input | Action |
| --- | --- |
| WASD, mouse | Move and look |
| Shift, Space, C | Sprint, jump, crouch |
| Left mouse, 1 / 2, R | Fire, select repeater / sidearm, reload |
| E | Take nearby cargo or deliver at the dock |
| Hold Tab | Inspect cargo and stability |
| F | Throw the held item or top file. Impact hurts drones and the cargo loses half its value |
| Q | Drop the entire load intact |
| Esc | Pause and adjust field of view or sensitivity |

Walk over files for one unit each. A package adds three units and limits you to the sidearm. A dependency adds six and occupies both hands. Only one hand-carried object fits at a time. Files stay in the pack. Each additional item in a delivery adds 10% to its score bonus. Heavy sprinting, abrupt turns and enemy hits can dislodge cargo. Slow down to recover stability.

See [asset credits](public/CREDITS.md).
