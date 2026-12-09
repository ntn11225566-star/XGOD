# RapWare Hub — open source

A readable, unpacked build of the **RapWare Hub** for the Roblox game
*EXTINCTION: Operation Z-Day*.

The published script ships as ~2.4 MB of string-encrypted Lua. This repo is the
same logic with both packing layers removed, the UI library separated out into
a normal file, and a small build script that reassembles a single-file bundle.

- `src/hub.lua` — the hub, formatted, readable
- `src/assets/` — the embedded assets as plain files
- `dist/xgod-hub.lua` — the ready-to-run single-file build
- `docs/` — architecture, feature map, config schema, recovery write-up
- `tools/` — the decryptor and asset unpacker used to produce all of the above

## Using it

**Use `dist/xgod-hub.lua`.** `src/hub.lua` is the readable source; it will not
run on its own because `FLUENT_SOURCE`, `TELEPORT_BOOTSTRAP` and `LOGO_PIXELS`
are only defined by `build.py` at bundle time.

The build is a normal executor script. Drop `dist/xgod-hub.lua` into your
executor's workspace:

```lua
loadstring(readfile("xgod-hub.lua"), "RapWareHub")()
```

or host it and `HttpGet` it. `examples/loader.lua` does both with a fallback.

Requires an executor with `loadstring` (the UI library is compiled at runtime),
plus `readfile`/`writefile`/`listfiles`/`isfolder` for config persistence.
Everything else degrades gracefully: no file API means no saved profiles, but
the hub still runs.

### Auto Execute Re-Hopping

On teleport the hub queues `teleport_bootstrap.lua`, which re-runs the hub in
the new server. It reads, in order:

1. `xgod-hub.lua` — your local build, if the file API can see it
2. `Loader.lua` — the old local name
3. `https://raw.githubusercontent.com/matiasxgod/xgodhub/refs/heads/main/Loader.lua`
   — the **upstream obfuscated** loader

If neither local file exists, step 3 replaces your build with the original
obfuscated script on every join. Save the bundle as `xgod-hub.lua` in the
executor workspace to avoid that, or turn `Auto Execute Re-Hopping` off in the
Config tab.

## Added in this fork

- **Infinite Zoom** (Visual → Camera): the game clamps how far the camera may
  pull back; this binds after `RenderPriority.Camera` and re-extends the camera
  to any distance up to 100000 studs, eased, with mouse-wheel fine tuning while
  the menu is closed. Stretch Mode yields to it. Config key `visual.zoom`.
- **Evasion suite** (Misc → Evasion): eight independent answers to "the zombies
  keep killing me", ordered weakest assumption first — `Invisible`
  (`CanQuery`/`CanTouch`/`Transparency`), `Fly` (steerable anchor above a raycast
  floor, `Orbit` to keep moving so ranged shots miss, `Anchor at map centre` for
  a fixed vantage), `Noclip` (`CanCollide` off), `Speed` (`WalkSpeed` forced), `Force
  Field` (a real `ForceField` instance), `Anti Fling` (anchored root), `Panic
  Teleport` (health-drop jump) and `Kill Aura` (radius-based silent aim through
  the existing fire pipeline). Config keys `misc.invisible`, `misc.fly`,
  `misc.noclip`, `misc.speed`, `misc.forcefield`, `misc.anchor`, `misc.panic`,
  `misc.killAura`.
- **Re-hop keeps the local build**: the teleport bootstrap prefers
  `xgod-hub.lua` in the executor workspace and only falls back to the upstream
  obfuscated loader if no local file exists.

## Building

```sh
python build.py
```

Inlines `src/assets/fluent.lua`, `src/assets/teleport_bootstrap.lua` and
`src/assets/logo_pixels.txt` as Luau long strings in front of `src/hub.lua` and
writes `dist/xgod-hub.lua`. Pure stdlib, no dependencies.

Verifying a build:

```sh
luau-analyze src/hub.lua                  # syntax
luau-compile --binary dist/xgod-hub.lua -O1
python tools/verify_bundle.py             # assets round-trip byte for byte
```

## Layout

```
.
├── build.py                     src/hub.lua + assets -> dist/xgod-hub.lua
├── dist/xgod-hub.lua            generated bundle (~964 KB)
├── examples/loader.lua          example entry point
├── src/
│   ├── hub.lua                  the hub itself (~12.9k lines)
│   └── assets/
│       ├── fluent.lua           Fluent UI library, MIT, unmodified
│       ├── teleport_bootstrap.lua   executor adapter / snap keep-alive
│       ├── logo_pixels.txt      hex pixel data for the logo preview
│       └── SilentAimMenuButton.jpg  menu button art
├── docs/
│   ├── architecture.md
│   ├── features.md
│   ├── configuration.md
│   └── deobfuscation.md
└── tools/
    ├── decrypt_strings.py       layer 1: the string cipher
    ├── unpack_assets.py         layer 2: the chunk-table packing
    ├── scan_controls.py         regenerate the control/feature inventory
    └── verify_bundle.py         assert the bundle is byte-exact
```

## Where the source came from

`github.com/matiasxgod/xgodhub` → `Loader.lua`. The full recovery process is
documented in [`docs/deobfuscation.md`](docs/deobfuscation.md), including the
two bugs that cost the most time (keystream byte order, and a missing newline
in the inliner that compiled fine but corrupted the UI library).

## Credits

- Hub: **matiasxgod**
- UI library: **Fluent** by **deividcomsono**, MIT — `src/assets/fluent.lua`
- Unpacking and reformatting: this repo

## License

MIT. See [`LICENSE`](LICENSE).
