# Ciago OS — "Aero" UI Refactor Plan

> User go-ahead: 2026-12-02 ("Now start the UI refactoring").
> Design source of truth: the USER's ~28 Gemini "Aero Linux OS" reference images
> in `~/workspace/user/media_library/image/`. NOT the AI mockups in
> `design-previews/` (approval aids only). Real build must have PROPER ALIGNMENT
> and clean readable text; mockup garbled text and misalignment must NOT carry over.
> Design system FINAL: the FIRST image (dark Files window + side preview pane,
> `Gemini_Generated_Image_qwgscnqwgscnqwgs.jpg`) governs EVERY screen — colours,
> icons, folder icons, tab gradients. Only layout changes per screen.
> Name stays **Ciago OS**. Ciago logo in the terminal instead of the Tux penguin.
> ALL content/data = the user's REAL data (data/*.json + real resume + own photo
> MyPic.jpeg + own Ciago logo). Never the fictional placeholder data in the images.
> NO top bar. NO Active App Menu. NO combined calendar+notifications popover.
> Bottom taskbar is the only system bar. App-menu items move into Settings.
> Ctrl+K = macOS Spotlight-style palette. btop/htop = REAL interactive monitor.
> KEEP all existing wallpapers + video wallpapers; ADD aurora as a new static
> wallpaper AND as a live/video wallpaper. Nothing removed.
> Phone + tablet: terminal opens FULL-SCREEN, keyboard-aware (dock hides,
> window resizes above keyboard, input line stays visible).
> MOST IMPORTANT FEATURE: Files side preview pane (code preview + syntax
> highlighting, file Information, Quick Actions).
> Standing rules: deploy ONLY via GitHub Actions, one push per phase
> (build+test locally first, single commit+push). Push everywhere
> (GitHub SRE + GitLab + Bitbucket); NEVER GitHub AnujTiwari-Student.
> Phase rule: a phase is complete only when tests pass, build succeeds,
> and Anuj approves. Browser-verify every animation in the cloud browser.

## Design tokens (from the reference review, 2026-12-02)

```
--window-bg:        #232633 (glass, ~80% opacity + heavy blur)
--titlebar-bg:      #262D37
--sidebar-bg:       #33333F (glass, translucent)
--content-bg:       #232633
--preview-pane-bg:  #1D1F26
--code-panel-bg:    #2C333D
--taskbar-bg:       #1A2430 (glass)
--window-border:    rgba(255,255,255,0.16)
--divider:          rgba(255,255,255,0.08)
--window-radius:    14px @2730w / 10px @1920w
--traffic-red:      #FC665A
--traffic-yellow:   #F8C235
--traffic-green:    #34C542
--traffic-size:     14px @1920w, 23px pitch
--folder-blue:      #67C2F0
--text-primary:     #FFFFFF
--text-secondary:   #9AA0AA
--selected-row:     #383F49
--button-pill:      #3F4249
--accent-gradient:  linear-gradient(90deg, #22D3EE, #8B5CF6)
--status-green:     #34C542
--status-amber:     #F59E0B
--syntax-preproc:   #ED90C7
--syntax-string:    #E5965D
--syntax-keyword:   #62ACDD
--syntax-function:  #E0DE71
--syntax-constant:  #72C2DD
--wallpaper-base:   #0D1526
--taskbar-height:   ~60px @1920w
--taskbar-icon:     ~39px @1920w, ~50px pitch
--sidebar-width:    ~259px @1920w (~18% of window)
--preview-pane-width: ~35% of window
--font-ui:          Inter / SF Pro-style geometric sans
--font-mono:        monospace (code/terminal)
```

Full token report: see the reference review (subagent, 2026-12-02). Key layout
facts: window ~76% x 78% of screen, centred; traffic lights left, title centred;
taskbar full-width bottom bar, left = search pill, centre = app icons (active dot),
right = Wi-Fi / battery / clock; Files preview pane = 35% of window width, order:
code preview panel, file header, Information (Type, Size, Created, Modified,
Last Opened, Git Status, Permissions), Quick Actions (4 pills in a row),
"Press Space to Quick Look fullscreen" hint.

## Phases

### Phase 1 — Design tokens + shell foundation
- Add Aero CSS variables + glass system to styles.css (tokens above).
- Add aurora wallpaper: new static image + live/video version (same aurora).
  Open: source a clean aurora image (generate; do NOT crop a screenshot).
- Remove the top bar entirely (index.html, CSS, JS menus/clock/tray).
  Its contents get new homes: Search -> taskbar search pill (Ctrl+K),
  Copilot -> taskbar/launcher, clock + tray -> taskbar right,
  Applications/Places/System menus -> Start launcher + Settings.
- Merge dock + taskbar into ONE Aero bottom taskbar: search pill (left),
  centred app icons with active dots, system tray (right).
- Keep every app working; no feature loss. Tests + audit + 1 push +
  live verify + browser verify + user approval.

### Phase 2 — Window chrome + Files preview pane (MOST IMPORTANT)
- Glass windows (translucent + blur), traffic lights left, centred title,
  10px radius, 1px light border.
- Files app: add the side preview pane (35% width): code preview with
  syntax highlighting (palette above), file Information rows,
  Quick Actions (Open in VS Code, Run in Terminal, Share, More),
  Space = Quick Look fullscreen. Real file data only.
- Tests + audit + 1 push + live verify + browser verify + user approval.

### Phase 3 — Icons
- Squircle glass app icons (Terminal, Files, Browser, Code, Settings,
  Music, Notes, Camera, Discord, System Monitor, Packages, Software Hub).
- Glossy bright-blue folders (#67C2F0) in Files + desktop.
- Replace Adwaita icons in taskbar, desktop, Files, launcher.
- Tests + audit + 1 push + live verify + browser verify + user approval.

### Phase 4 — Apps + launcher + widgets
- Start launcher (Pinned Apps grid + Recent Files & Projects, user avatar,
  power icons) — replaces Applications menu + App Grid.
- Glass widgets: System Monitor card (CPU/RAM/Network/Storage), calendar
  widget, music player widget; side notification bar (NOT the combined
  calendar+notifications popover).
- Ctrl+K becomes macOS Spotlight-style palette (apps, files, commands,
  projects). btop/htop becomes a REAL interactive terminal monitor.
- Settings absorbs the old app-menu items; About + Power splash go Aero
  (real Ciago logo, real data). Terminal gets the Ciago logo, not Tux.
- Tests + audit + 1 push + live verify + browser verify + user approval.

### Phase 5 — Phone + tablet
- Terminal opens FULL-SCREEN on phone + tablet, keyboard-aware
  (dock/taskbar hides, window resizes above keyboard, input stays visible).
- Phone home screen + floating dock pill; tablet layouts (browser +
  Copilot side panel, on-screen keyboard).
- Tests + audit + 1 push + live verify + browser verify + user approval.
  (Phone/tablet visuals need the user's own device to confirm.)

## What stays untouched
- Backend: all /api/os/* routes, KV bindings, worker (no changes).
- Data: data/*.json + real resume + own photo + own Ciago logo.
- Wallpapers: all existing static + video wallpapers kept; aurora added.
- All existing apps and their behaviour (only the chrome/skin changes).
