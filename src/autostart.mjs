import { readFile, rm, symlink } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { exists, home, scriptPath, watcherLogPath } from './env.mjs';
import { ensureDir, writeFileAtomic } from './fsutil.mjs';

const serviceName = 'ai-setup-watcher.service';
const units = join(home, '.config', 'systemd', 'user');
const files = {
  windows: join(home, 'AppData', 'Roaming', 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup', 'AI Setup Watcher.cmd'),
  macos: join(home, 'Library', 'LaunchAgents', 'dev.ai-setup.watcher.plist'),
  desktop: join(home, '.config', 'autostart', 'ai-setup-watcher.desktop'),
  service: join(units, serviceName),
  serviceLink: join(units, 'default.target.wants', serviceName)
};

const usesSystemd = async () => process.platform === 'linux' && await exists('/run/systemd/system');
const xmlEscape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const quote = value => `"${value.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"`;
const unitEscape = value => value.replaceAll('%', '%%');
const serviceCommand = [process.execPath, scriptPath].map(path => unitEscape(quote(path)).replaceAll('$', '$$$$')).join(' ');

export async function setAutostart(enabled) {
  for (const path of Object.values(files)) await rm(path, { force: true });
  if (!enabled) return;

  if (process.platform === 'win32') {
    await writeFileAtomic(files.windows, `@echo off\r\n"${process.execPath}" "${scriptPath}" background\r\n`, 0o755);
  } else if (process.platform === 'darwin') {
    await writeFileAtomic(files.macos, `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>dev.ai-setup.watcher</string>
<key>ProgramArguments</key><array><string>${xmlEscape(process.execPath)}</string><string>${xmlEscape(scriptPath)}</string><string>watch</string></array>
<key>RunAtLoad</key><true/>
</dict></plist>
`, 0o755);
  } else if (await usesSystemd()) {
    // An updater replaces itself from inside this service, so stopping it must leave its child processes alive.
    await writeFileAtomic(files.service, `[Unit]
Description=AI setup automatic updates

[Service]
ExecStart=${serviceCommand} watch
KillMode=process
StandardOutput=append:${unitEscape(watcherLogPath)}
StandardError=inherit

[Install]
WantedBy=default.target
`, 0o644);
    await ensureDir(dirname(files.serviceLink));
    await symlink(files.service, files.serviceLink);
  } else {
    await writeFileAtomic(files.desktop, `[Desktop Entry]\nType=Application\nName=AI Setup\nExec=${quote(process.execPath)} ${quote(scriptPath)} watch\nTerminal=false\nX-GNOME-Autostart-enabled=true\n`, 0o755);
  }
}

// Runs the updater as the systemd service, so it outlives the terminal or agent session that started it.
export async function startService() {
  if (home !== homedir() || !await usesSystemd()) return false;
  const unit = await readFile(files.service, 'utf8').catch(() => '');
  if (!unit.includes(`ExecStart=${serviceCommand} watch\n`)) return false;
  const systemctl = (...args) => promisify(execFile)('systemctl', ['--user', ...args], { timeout: 15_000 });
  try {
    await systemctl('daemon-reload');
    await systemctl('restart', serviceName);
    return true;
  } catch { return false; }
}
