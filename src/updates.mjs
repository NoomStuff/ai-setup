import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { root } from './env.mjs';

const run = promisify(execFile);
const firstLine = value => String(value).trim().split('\n')[0].replace(/^(fatal|error): /, '');

export async function git(...gitArgs) {
  const { stdout } = await run('git', gitArgs, {
    cwd: root, encoding: 'utf8', windowsHide: true, timeout: 120_000,
    env: { ...process.env, LC_ALL: 'C', GIT_TERMINAL_PROMPT: '0', AI_SETUP_PULLING: '1' }
  });
  return stdout.trim();
}

// Fetches, then counts the commits only the remote has (behind) and only this copy has (ahead).
export async function checkUpdates() {
  try {
    const upstream = await git('rev-parse', '--abbrev-ref', '@{upstream}');
    await git('fetch', '--quiet');
    const [ahead, behind] = (await git('rev-list', '--left-right', '--count', `HEAD...${upstream}`)).split(/\s+/).map(Number);
    return { upstream, ahead, behind, problem: '' };
  } catch (error) {
    return { upstream: '', ahead: 0, behind: 0, problem: `Could not check for updates: ${firstLine(error.stderr || error.message)}` };
  }
}

function mergeProblem(error) {
  const files = [...String(error.stderr).matchAll(/^\t(.+)$/gm)].map(match => match[1]);
  if (!files.length) return `Could not pull: ${firstLine(error.stderr || error.message)}`;
  return `Not pulled, the update also changes files you edited: ${files.join(', ')}`;
}

// AI_SETUP_PULLING keeps the git hook from installing too, so the caller can report what changed.
// Fast-forwards only. Git keeps uncommitted edits, and refuses when the update touches the same files.
export async function pullUpdates() {
  const { upstream, ahead, behind, problem } = await checkUpdates();
  if (problem || !behind) return { commits: [], problem };
  if (ahead) return { commits: [], problem: 'Not pulled, both this copy and the remote have new commits. Merge or rebase them with git.' };
  try {
    const commits = (await git('log', '--format=%s', `HEAD..${upstream}`)).split('\n');
    await git('merge', '--ff-only', '--quiet', upstream);
    return { commits, problem: '' };
  } catch (error) {
    return { commits: [], problem: mergeProblem(error) };
  }
}
