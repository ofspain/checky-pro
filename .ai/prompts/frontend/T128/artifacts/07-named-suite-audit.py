"""T128 per-case audit: each harness row, plus the tasks.md record, against the NAMED suite, plus T30's token guard.

Light on purpose (the whole-suite run crashed the machine): two workers, a 1 GB heap cap, a 60 s hard kill per row, and
every file restored in `finally`. Run from the repo root on a clean tree.
"""
import os, pathlib, re, signal, subprocess, sys
HERE = pathlib.Path(__file__).resolve().parent
H = HERE / '07-mutation-harness.py'
ns = {'__file__': str(H), '__name__': 'rows'}
exec(compile(H.read_text().split('\n\n\ndef as_tuple')[0], str(H), 'exec'), ns)
SUITE = ns['OWN_TESTS'][0]
GUARD = 'src/profile/profileIsReadFromUserinfoAndAccountStatusFromMe.test.tsx'
if subprocess.run(['git', 'status', '--porcelain', 'frontend', 'spec'], capture_output=True, text=True).stdout:
    sys.exit('REFUSING: tree not clean')

def run():
    env = dict(os.environ, NODE_OPTIONS='--max-old-space-size=1024')
    p = subprocess.Popen(['pnpm', 'exec', 'vitest', 'run', SUITE, GUARD, '--maxWorkers=2', '--reporter=verbose'],
                         cwd='frontend', env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, start_new_session=True)
    try:
        out, _ = p.communicate(timeout=60)
    except subprocess.TimeoutExpired:
        os.killpg(p.pid, signal.SIGKILL); p.wait()
        return 'TIMEOUT', []
    out = re.sub(r'\x1b\[[0-9;]*m', '', out)
    fails = sorted({re.sub(r'\s+\d+ms$', '', ' > '.join(l.split(' > ')[-2:])).strip() for l in out.splitlines() if re.match(r'\s*×', l)})
    errs = list(dict.fromkeys(l.strip() for l in out.splitlines() if 'AssertionError' in l))
    return p.returncode, fails + ['   ' + e[:170] for e in errs]

rows = [(l, p, o, n) for l, p, o, n, _ in ns['MUTANTS']]
rows.append(('RECORD', 'spec/frontend/tasks.md', 'Verifies `merchantSeesOnlyOwnHistory`', 'Verifies `merchantSeesOwn`'))
print('BASELINE', *run(), flush=True)
for label, path, old, new in rows:
    f = pathlib.Path(path); orig = f.read_text(); s = orig
    try:
        for o, n in zip(*((old, new) if isinstance(old, tuple) else ((old,), (new,)))):
            assert s.count(o) == 1, (label, s.count(o)); s = s.replace(o, n)
        f.write_text(s); code, detail = run()
    finally:
        f.write_text(orig)
    print(f'{label}: exit {code}', *detail, sep='\n    ', flush=True)
