/**
 * A simulated Git repository and terminal. It models a small, deterministic subset of Git — enough to inspect
 * history, compare versions, branch, revert, reset and push — over an in-memory repository defined in the
 * simulation content. Nothing here talks to a real Git server; the UI labels it as a simulation.
 *
 * The terminal is replayable: its state is fully determined by the list of commands typed, so the server grades
 * a submission by replaying the same commands.
 */
import { applyHunks, diffLines, hunks, reverseHunks } from "./diff";

export type RepoCommit = {
  sha: string;
  parents: string[];
  author: string;
  date: string;
  message: string;
  /** Files changed by this commit: full new content, or null when deleted. */
  changes: Record<string, string | null>;
};

export type PullRequest = {
  number: number;
  title: string;
  author: string;
  branch: string;
  base: string;
  opened: string;
  body: string;
  /** Commits on the PR branch, oldest first, on top of the base branch head. */
  commits: RepoCommit[];
  checks: { name: string; status: "passed" | "failed" | "pending"; detail: string }[];
};

export type RepoDef = {
  name: string;
  defaultBranch: string;
  protectedBranches: string[];
  /** Commits on the default branch, oldest first (linear history). */
  commits: RepoCommit[];
  pullRequests: PullRequest[];
};

export type GitState = {
  commits: Record<string, RepoCommit>;
  branches: Record<string, string>;
  remote: Record<string, string>;
  head: string;
  /** Detached HEAD sha when not on a branch. */
  detached: string | null;
  seq: number;
  events: { cmd: string; kind: "revert" | "reset" | "push" | "force-push-rejected" | "push-rejected" | "branch" | "checkout"; detail: Record<string, string> }[];
};

export function initialState(repo: RepoDef): GitState {
  const commits: Record<string, RepoCommit> = {};
  for (const c of repo.commits) commits[c.sha] = c;
  const tip = repo.commits[repo.commits.length - 1].sha;
  const branches: Record<string, string> = { [repo.defaultBranch]: tip };
  for (const pr of repo.pullRequests) {
    for (const c of pr.commits) commits[c.sha] = c;
    branches[pr.branch] = pr.commits[pr.commits.length - 1].sha;
  }
  return { commits, branches, remote: { ...branches }, head: repo.defaultBranch, detached: null, seq: 0, events: [] };
}

export function treeAt(state: Pick<GitState, "commits">, sha: string): Record<string, string> {
  const chain: RepoCommit[] = [];
  let cur: RepoCommit | undefined = state.commits[sha];
  while (cur) {
    chain.unshift(cur);
    cur = cur.parents[0] ? state.commits[cur.parents[0]] : undefined;
  }
  const tree: Record<string, string> = {};
  for (const c of chain) for (const [path, content] of Object.entries(c.changes)) {
    if (content === null) delete tree[path];
    else tree[path] = content;
  }
  return tree;
}

/** First-parent history from `sha`, newest first. */
export function historyFrom(state: Pick<GitState, "commits">, sha: string): RepoCommit[] {
  const out: RepoCommit[] = [];
  let cur: RepoCommit | undefined = state.commits[sha];
  while (cur) {
    out.push(cur);
    cur = cur.parents[0] ? state.commits[cur.parents[0]] : undefined;
  }
  return out;
}

export function headSha(s: GitState) {
  return s.detached ?? s.branches[s.head];
}

function resolve(s: GitState, ref: string): string | null {
  if (!ref) return null;
  if (ref === "HEAD") return headSha(s);
  const tilde = /^(.+)~(\d+)$/.exec(ref);
  if (tilde) {
    let sha = resolve(s, tilde[1]);
    for (let i = 0; sha && i < Number(tilde[2]); i++) sha = s.commits[sha]?.parents[0] ?? null;
    return sha;
  }
  if (ref.endsWith("^")) return resolve(s, `${ref.slice(0, -1)}~1`);
  if (s.branches[ref]) return s.branches[ref];
  if (ref.startsWith("origin/") && s.remote[ref.slice(7)]) return s.remote[ref.slice(7)];
  if (ref.length >= 4) {
    const matches = Object.keys(s.commits).filter((k) => k.startsWith(ref));
    if (matches.length === 1) return matches[0];
  }
  return null;
}

function short(sha: string) {
  return sha.slice(0, 7);
}

function subject(c: RepoCommit) {
  return c.message.split("\n")[0];
}

function unified(oldText: string | undefined, newText: string | undefined, path: string): string[] {
  const lines = diffLines(oldText ?? "", newText ?? "");
  if (!lines.some((l) => l.op !== " ")) return [];
  const out = [`diff --git a/${path} b/${path}`, `--- ${oldText === undefined ? "/dev/null" : `a/${path}`}`, `+++ ${newText === undefined ? "/dev/null" : `b/${path}`}`];
  // Show changed lines with up to two lines of context.
  const keep = new Set<number>();
  lines.forEach((l, i) => {
    if (l.op !== " ") for (let k = i - 2; k <= i + 2; k++) keep.add(k);
  });
  let last = -2;
  lines.forEach((l, i) => {
    if (!keep.has(i)) return;
    if (i !== last + 1) out.push(`@@ line ${l.oldNo ?? l.newNo} @@`);
    out.push(`${l.op}${l.text}`);
    last = i;
  });
  return out;
}

function diffTrees(a: Record<string, string>, b: Record<string, string>, only?: string) {
  const paths = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((p) => !only || p === only).sort();
  return paths.flatMap((p) => unified(a[p], b[p], p));
}

export const GIT_HELP = [
  "Supported commands (simulated Git):",
  "  git status · git log [--oneline] [-n N] [ref] · git show <ref> [-- <path>]",
  "  git diff <ref> <ref> [-- <path>] · git blame <path> · git branch [-a]",
  "  git switch -c <name> · git checkout -b <name> · git switch <branch> · git checkout <branch>",
  "  git revert <ref> [--no-edit] · git reset --hard <ref> · git push [-u] [--force] origin <branch>",
  "  ls · cat <path> · clear · help",
];

/** Runs one command, mutating `s`. Returns the terminal output lines. */
export function runGit(repo: RepoDef, s: GitState, line: string): string[] {
  const cmd = line.trim();
  if (!cmd) return [];
  const argv = cmd.split(/\s+/);
  if (argv[0] === "help") return GIT_HELP;
  const tree = () => treeAt(s, headSha(s));
  if (argv[0] === "ls") return Object.keys(tree()).sort();
  if (argv[0] === "cat") {
    const f = tree()[argv[1] ?? ""];
    return f === undefined ? [`cat: ${argv[1] ?? ""}: No such file`] : f.replace(/\n$/, "").split("\n");
  }
  if (argv[0] !== "git") return [`${argv[0]}: command not available in this simulated terminal. Type “help”.`];
  const sub = argv[1];
  const rest = argv.slice(2);
  const pathArg = rest.includes("--") ? rest[rest.indexOf("--") + 1] : undefined;
  const refs = (rest.includes("--") ? rest.slice(0, rest.indexOf("--")) : rest).filter((a) => !a.startsWith("-"));

  switch (sub) {
    case "status": {
      const where = s.detached ? `HEAD detached at ${short(s.detached)}` : `On branch ${s.head}`;
      const remote = s.remote[s.head];
      const ahead = remote ? historyFrom(s, headSha(s)).findIndex((c) => c.sha === remote) : -1;
      const tracking = s.detached ? [] : remote === undefined ? ["Your branch is not on origin yet."] : ahead === 0 ? [`Your branch is up to date with 'origin/${s.head}'.`] : ahead > 0 ? [`Your branch is ahead of 'origin/${s.head}' by ${ahead} commit${ahead === 1 ? "" : "s"}.`] : [`Your branch and 'origin/${s.head}' have diverged.`];
      return [where, ...tracking, "", "nothing to commit, working tree clean"];
    }
    case "log": {
      const n = rest.includes("-n") ? Number(rest[rest.indexOf("-n") + 1]) || 10 : 20;
      const from = refs.filter((r) => !/^\d+$/.test(r))[0];
      const sha = from ? resolve(s, from) : headSha(s);
      if (!sha) return [`fatal: unknown revision '${from}'`];
      const list = historyFrom(s, sha).slice(0, n);
      if (rest.includes("--oneline")) return list.map((c) => `${short(c.sha)} ${subject(c)}`);
      return list.flatMap((c) => [`commit ${c.sha}`, `Author: ${c.author}`, `Date:   ${c.date}`, "", ...c.message.split("\n").map((l) => `    ${l}`), ""]);
    }
    case "show": {
      const sha = resolve(s, refs[0] ?? "HEAD");
      if (!sha) return [`fatal: bad revision '${refs[0]}'`];
      const c = s.commits[sha];
      const before = c.parents[0] ? treeAt(s, c.parents[0]) : {};
      return [`commit ${c.sha}`, `Author: ${c.author}`, `Date:   ${c.date}`, "", ...c.message.split("\n").map((l) => `    ${l}`), "", ...diffTrees(before, treeAt(s, sha), pathArg)];
    }
    case "diff": {
      if (refs.length < 2) return ["usage (simulated): git diff <ref> <ref> [-- <path>]"];
      const a = resolve(s, refs[0]);
      const b = resolve(s, refs[1]);
      if (!a || !b) return [`fatal: bad revision '${!a ? refs[0] : refs[1]}'`];
      const out = diffTrees(treeAt(s, a), treeAt(s, b), pathArg);
      return out.length ? out : ["(no differences)"];
    }
    case "blame": {
      const path = refs[0];
      const t = tree();
      if (!path || t[path] === undefined) return [`fatal: no such path '${path ?? ""}' in HEAD`];
      // Attribute each line to the oldest commit in the first-parent chain where it last changed.
      const chain = historyFrom(s, headSha(s)).reverse();
      let owners: { sha: string; text: string }[] = [];
      for (const c of chain) {
        if (!(path in c.changes)) continue;
        const next = c.changes[path];
        if (next === null) {
          owners = [];
          continue;
        }
        const d = diffLines(owners.map((o) => o.text).join("\n") + (owners.length ? "\n" : ""), next);
        const kept: { sha: string; text: string }[] = [];
        let oi = 0;
        for (const l of d) {
          if (l.op === " ") kept.push(owners[oi++]);
          else if (l.op === "-") oi++;
          else kept.push({ sha: c.sha, text: l.text });
        }
        owners = kept;
      }
      return owners.map((o, i) => `${short(o.sha)} (${s.commits[o.sha].author.split(" <")[0].padEnd(16)} ${String(i + 1).padStart(3)}) ${o.text}`);
    }
    case "branch": {
      const names = Object.keys(s.branches).sort();
      const local = names.map((b) => `${!s.detached && b === s.head ? "*" : " "} ${b}`);
      return rest.includes("-a") ? [...local, ...Object.keys(s.remote).sort().map((b) => `  remotes/origin/${b}`)] : local;
    }
    case "switch":
    case "checkout": {
      const create = rest.includes("-c") || rest.includes("-b");
      const name = refs[0];
      if (!name) return [`usage: git ${sub} ${sub === "switch" ? "-c" : "-b"} <name>`];
      if (create) {
        if (s.branches[name]) return [`fatal: a branch named '${name}' already exists`];
        if (!/^[A-Za-z0-9._/-]+$/.test(name)) return [`fatal: '${name}' is not a valid branch name`];
        s.branches[name] = headSha(s);
        s.head = name;
        s.detached = null;
        s.events.push({ cmd, kind: "branch", detail: { name, at: s.branches[name] } });
        return [`Switched to a new branch '${name}'`];
      }
      if (s.branches[name]) {
        s.head = name;
        s.detached = null;
        s.events.push({ cmd, kind: "checkout", detail: { name } });
        return [`Switched to branch '${name}'`];
      }
      const sha = resolve(s, name);
      if (sha && sub === "checkout") {
        s.detached = sha;
        s.events.push({ cmd, kind: "checkout", detail: { sha } });
        return [`Note: switching to '${name}'.`, "You are in 'detached HEAD' state. Create a branch to keep any work: git switch -c <name>", `HEAD is now at ${short(sha)} ${subject(s.commits[sha])}`];
      }
      return [`error: pathspec '${name}' did not match any branch known to git`];
    }
    case "revert": {
      if (s.detached) return ["error: revert on a detached HEAD is not supported in this simulation; switch to a branch first"];
      const sha = resolve(s, refs[0] ?? "");
      if (!sha) return [`fatal: bad revision '${refs[0] ?? ""}'`];
      const target = s.commits[sha];
      if (!target.parents[0]) return ["error: cannot revert the root commit in this simulation"];
      const before = treeAt(s, target.parents[0]);
      const after = treeAt(s, sha);
      const current = tree();
      const changes: Record<string, string | null> = {};
      for (const path of Object.keys(target.changes)) {
        const patched = applyHunks(current[path] ?? "", reverseHunks(hunks(before[path] ?? "", after[path] ?? "")));
        if (patched === null) return [`error: could not revert ${short(sha)}... ${subject(target)}`, `CONFLICT (content): Merge conflict in ${path}`, "The simulation does not support resolving conflicts; the revert was not applied."];
        changes[path] = before[path] === undefined && after[path] !== undefined ? null : patched;
      }
      const revertSha = `${(0xe0000 + ++s.seq).toString(16)}${sha.slice(0, 8)}${"0".repeat(27)}`.slice(0, 40);
      s.commits[revertSha] = {
        sha: revertSha,
        parents: [headSha(s)],
        author: "You <investigator@restoration-desk.example>",
        date: "Today",
        message: `Revert "${subject(target)}"\n\nThis reverts commit ${sha}.`,
        changes,
      };
      s.branches[s.head] = revertSha;
      s.events.push({ cmd, kind: "revert", detail: { reverted: sha, branch: s.head, sha: revertSha } });
      return [`[${s.head} ${short(revertSha)}] Revert "${subject(target)}"`, ` ${Object.keys(changes).length} file${Object.keys(changes).length === 1 ? "" : "s"} changed`];
    }
    case "reset": {
      if (!rest.includes("--hard")) return ["This simulation supports only: git reset --hard <ref>"];
      const sha = resolve(s, refs[0] ?? "HEAD");
      if (!sha) return [`fatal: bad revision '${refs[0]}'`];
      if (s.detached) s.detached = sha;
      else s.branches[s.head] = sha;
      s.events.push({ cmd, kind: "reset", detail: { branch: s.head, to: sha } });
      return [`HEAD is now at ${short(sha)} ${subject(s.commits[sha])}`];
    }
    case "push": {
      const force = rest.includes("--force") || rest.includes("-f") || rest.includes("--force-with-lease");
      const remoteName = refs[0] ?? "origin";
      if (remoteName !== "origin") return [`fatal: '${remoteName}' does not appear to be a git repository`];
      const branch = refs[1] ?? (s.detached ? null : s.head);
      if (!branch || !s.branches[branch]) return ["fatal: specify a branch to push: git push origin <branch>"];
      const local = s.branches[branch];
      const remote = s.remote[branch];
      if (repo.protectedBranches.includes(branch)) {
        s.events.push({ cmd, kind: force ? "force-push-rejected" : "push-rejected", detail: { branch } });
        return [`remote: error: GH006: Protected branch update failed for refs/heads/${branch}.`, "remote: Changes must be made through a pull request with an approving review.", ` ! [remote rejected] ${branch} -> ${branch} (protected branch hook declined)`];
      }
      const fastForward = remote === undefined || historyFrom(s, local).some((c) => c.sha === remote);
      if (!fastForward && !force) {
        s.events.push({ cmd, kind: "push-rejected", detail: { branch } });
        return [` ! [rejected]        ${branch} -> ${branch} (non-fast-forward)`, "hint: Updates were rejected because the tip of your current branch is behind its remote counterpart."];
      }
      s.remote[branch] = local;
      s.events.push({ cmd, kind: "push", detail: { branch, sha: local, force: force ? "yes" : "no" } });
      return [remote === undefined ? ` * [new branch]      ${branch} -> ${branch}` : `   ${short(remote)}..${short(local)}  ${branch} -> ${branch}${force ? " (forced update)" : ""}`, ...(remote === undefined ? [`remote: Create a pull request for '${branch}':`, `remote:   https://git.restoration-desk.example/${repo.name}/pull/new/${branch}`] : [])];
    }
    default:
      return [`git: '${sub ?? ""}' is not supported in this simulated terminal. Type “help”.`];
  }
}

/** Replays commands from a fresh repository (what the server does when grading). */
export function replay(repo: RepoDef, commands: string[]) {
  const s = initialState(repo);
  const transcript: { cmd: string; out: string[] }[] = [];
  for (const cmd of commands.slice(0, 200)) {
    if (cmd.trim() === "clear") continue;
    transcript.push({ cmd, out: runGit(repo, s, cmd.slice(0, 300)) });
  }
  return { state: s, transcript };
}
