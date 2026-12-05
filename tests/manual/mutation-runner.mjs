/**
 * Shared runner for the deliberate-bug checks (tests/manual/*-mutations.mjs): plants one bug at a
 * time, runs the tests that must notice it, restores the file, and reports `caught` / `SURVIVED`. A
 * mutant that does not parse, or whose pattern is not found, is reported and fails the run: it proves
 * nothing.
 *
 * The tests run as a child process group that the runner awaits (not `execSync`), so Ctrl+C or a
 * SIGTERM is handled at once: the test processes are killed and the mutated file is put back before
 * the runner exits (API iteration 18: a synchronous runner could not react to a signal, and a kill left a
 * mutant in the code).
 *
 * Options of the calling script: --only <project>, --<project>-cmd "<command>".
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import ts from 'typescript';

function syntaxErrors(text, file) {
  const out = ts.transpileModule(text, { fileName: file, reportDiagnostics: true, compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
  return (out.diagnostics ?? []).map((d) => ts.flattenDiagnosticMessageText(d.messageText, ' '));
}

/** Runs a shell command in its own process group; resolves with its exit code. */
function run(command, onChild) {
  return new Promise((resolve) => {
    const child = spawn(command, { shell: true, stdio: 'ignore', detached: true, env: { ...process.env, LOG_LEVEL: 'silent' } });
    onChild(child);
    child.on('exit', (code, signal) => resolve(code ?? (signal ? 1 : 0)));
  });
}

/** mutations: [project, label, file, exact text, replacement][]; defaults: { [project]: command }. */
export async function runMutations(mutations, defaults) {
  const args = process.argv.slice(2);
  const option = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
  const only = option('--only', 'all');
  const commands = Object.fromEntries(Object.entries(defaults).map(([project, command]) => [project, option(`--${project}-cmd`, command)]));

  const originals = new Map();
  let current = null;
  const restore = () => {
    for (const [file, text] of originals) fs.writeFileSync(file, text);
  };
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => {
      if (current) {
        try {
          process.kill(-current.pid, 'SIGKILL'); // the whole group: jest and whatever it started
        } catch {
          // already gone
        }
      }
      restore();
      console.log(`\n${signal}: stopped; every file restored`);
      process.exit(130);
    });
  }

  let caught = 0;
  let survivors = 0;
  let invalid = 0;
  for (const [project, label, file, from, to] of mutations) {
    if (only !== 'all' && only !== project) continue;
    if (!originals.has(file)) originals.set(file, fs.readFileSync(file, 'utf8'));
    const original = originals.get(file);
    if (!original.includes(from)) {
      invalid += 1;
      console.log(`PATTERN NOT FOUND  [${project}] ${label}`);
      continue;
    }
    const mutant = original.replace(from, to);
    const broken = syntaxErrors(mutant, file);
    if (broken.length > 0) {
      invalid += 1;
      console.log(`BROKEN MUTANT      [${project}] ${label}: ${broken[0]}`);
      continue;
    }
    fs.writeFileSync(file, mutant);
    const started = Date.now();
    let code;
    try {
      code = await run(commands[project], (child) => {
        current = child;
      });
    } finally {
      current = null;
      fs.writeFileSync(file, original);
    }
    const failed = code !== 0;
    if (failed) caught += 1;
    else survivors += 1;
    console.log(`${failed ? 'caught  ' : 'SURVIVED'}  [${project}] ${label}  (${((Date.now() - started) / 1000).toFixed(1)} s)`);
  }
  restore();
  console.log(`\n${caught} caught; survivors: ${survivors}; patterns not found or broken: ${invalid}`);
  process.exit(survivors === 0 && invalid === 0 ? 0 : 1);
}
