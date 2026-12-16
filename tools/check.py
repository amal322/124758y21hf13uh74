"""Check a clean package without real accounts, browser or production storage."""
import argparse
import os
from pathlib import Path
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--full',action='store_true',help='Fail if Node 20+ is missing')
    args=parser.parse_args()
    env=dict(os.environ, PYTHONDONTWRITEBYTECODE='1', PYTHONUTF8='1', PYTHON=sys.executable)
    for key in ('OPENAI_API_KEY','OPENAI_MODEL','SLACK_BOT_TOKEN','SLACK_CHANNELS'):
        env.pop(key,None)
    for key in list(env):
        if key.startswith(('EGOX_MONEY_', 'EGOX_SUPABASE_')):env.pop(key)
    def run(*cmd):
        print('>',*cmd,flush=True)
        subprocess.run(cmd,cwd=ROOT,env=env,check=True)
    run(sys.executable,'tools/build.py','--check')
    run(sys.executable,'-m','unittest','discover','-s','service/tests')
    node=shutil.which('node')
    if not node or subprocess.run([node,'-e','process.exit(+process.versions.node.split(".")[0]<20?1:0)'],env=env).returncode:
        if args.full:
            raise SystemExit('Node.js 20+ required for --full')
        print('Python OK. JavaScript tests skipped (need Node 20+).')
        return
    run(node,'checks/appearance.cjs')
    run(node,'checks/plan.cjs')
    run(node,'checks/money.cjs')
    run(node,'checks/storage.cjs')
    print('All package checks passed.')


if __name__=='__main__':
    main()
