# AI setup

One setup screen installs the instructions and skills in this repository across the coding agents you use.

## Open the setup

On Windows, double-click `setup.cmd`.

On macOS or Linux, open a terminal in this directory once and run:

```sh
chmod +x setup
./setup
```

No tui alternative:

```sh
./setup menu --no-tui
```

The setup needs Bun or Node.js 18 or newer.

## Settings

Startup and automatic fetching are off by default. Turn on `runOnStartup` to apply the setup when you sign in. Turn on `autoFetch` to also pull changes every 15 minutes. "Apply setup" in the menu also pulls first, and tells you when it could not. Both accept fast-forward updates only. They never overwrite local changes or merge divergent branches. The watcher waits until you commit, while "Apply setup" pulls around uncommitted edits to other files.

Git hooks reapply the setup after you commit, pull or rebase in this repository. The watcher also reapplies on each check when installed files no longer match a clean checkout, so local commits and config changes land even without a pull.

## Instructions

Each `.md` file in `agents/` is one section of the instructions. Setup joins the enabled sections, in order, into one file and writes it to every harness that reads instructions. Choose "Arrange instructions" in the menu to turn sections off or move them (Shift+Up/Down or J/K in the full screen menu). Your choice is stored in `config.json`, so it stays on your machine.

The default order comes from the file names, so `10-personality.md` comes before `20-writing-patterns.md`. To add a section, add a file. A section you have not placed yet goes after the ones you have. `./setup compose` prints the merged result.

## Supported apps

The menu supports Agent Skills, OpenAI Codex, Claude Code, Gemini CLI, GitHub Copilot CLI, Cursor, Windsurf, Cline, Roo Code, OpenCode, Google Antigravity, Kiro, Amp, Goose, and ZCode. An app that is not installed on this machine shows as off and is skipped. It switches on by itself once its install folder appears.

## Direct commands

The menu covers normal use. These commands are available for scripts:

```sh
./setup update
./setup install
./setup verify
./setup list
./setup compose
./setup watch
```

On Windows, replace `./setup` with `setup.cmd`.
