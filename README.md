# AI setup

My instructions and skills for coding agents, plus a small tool that installs them into every agent on a machine and keeps them up to date from this repo.

I edit a skill once and push. Within 15 minutes Claude Code, Codex and the rest have it on all my machines.

## Install

You need git and either Bun or Node.js 18+.

```sh
git clone https://github.com/NoomStuff/ai-setup.git
cd ai-setup
sh setup
```

On Windows, open `setup.cmd` instead of running `sh setup`.

In the menu, check **Choose apps**, then run **Apply setup**. Turn on **Automatic updates** if this machine should follow the repo from now on.

> [!WARNING]
> Applying replaces your global `CLAUDE.md`, `AGENTS.md` and similar files, and any skill that shares a name with one in `skills/`. The old versions go to `~/.ai-setup-backup/`. Other skills are left alone.

The instructions in `agents/` are about me and my hardware. Fork the repo and replace them if you want to use this yourself.

## Make changes

| To change | Edit |
| --- | --- |
| A skill | `skills/<name>/SKILL.md` |
| The instructions | The files in `agents/`, merged into one in number order |
| What this machine gets | The menu, which saves to `config.json` and is never committed |

Add a skill by adding a folder with a `SKILL.md`. Add an instruction section by adding a file like `60-topic.md`. If you delete either one, it also disappears from your agents.

Committing applies the change on the machine you're on. Pushing sends it to every machine with automatic updates on.

Edit the files here, not the installed copies. The next apply overwrites those.

## Supported apps

| App | Instructions | Skills |
| --- | --- | --- |
| Claude Code | `~/.claude/CLAUDE.md` | `~/.claude/skills` |
| OpenAI Codex | `~/.codex/AGENTS.md` | Shared |
| GitHub Copilot CLI | `~/.copilot/copilot-instructions.md` | `~/.copilot/skills` |
| OpenCode | `~/.config/opencode/AGENTS.md` | `~/.config/opencode/skills` |
| Pi | `~/.pi/agent/AGENTS.md` | Shared |
| Grok Build | `~/.grok/AGENTS.md` | Shared |
| Google Antigravity | `~/.gemini/GEMINI.md` | Shared |
| Cline | `~/.cline/rules/ai-setup.md` | `~/.cline/skills` |
| ZCode | `~/.zcode/AGENTS.md` | `~/.zcode/skills` |

"Shared" is `~/.agents/skills`, which many other agents read too. It's **Shared skills folder** in the menu, and turning it off removes the skills from every app marked Shared.

Apps you install later are picked up on the next apply. Grok Build's editor, formerly Cursor, keeps its rules in its own settings, so paste the output of `sh setup compose` there yourself.

To support another app, add a line to `src/presets.mjs`.

## When something doesn't update

The line at the top of the menu says what's wrong. The usual causes:

- **You edited a file that the update also changes.** Commit or discard your edit. Edits to other files don't block anything.
- **This machine and GitHub both have new commits.** Merge or rebase with git.
- **The change was never pushed** from the machine you made it on.

The background log is the `.watcher.log` file in `~/.ai-setup-state/`.

## Uninstall

Turn off **Automatic updates**, turn off every app under **Choose apps**, then run **Apply setup**. That removes everything it installed. Your original files are in `~/.ai-setup-backup/`, usually in the oldest folder.

## Commands

Run these as `sh setup <command>`, or `setup.cmd <command>` on Windows.

| Command | What it does |
| --- | --- |
| `update` | Pulls and applies, same as **Apply setup** |
| `install` | Applies without pulling |
| `list` | Shows which apps, skills and sections are on |
| `compose` | Prints the merged instructions |
| `menu --no-tui` | Opens a plain text menu for terminals that can't show the full one |
