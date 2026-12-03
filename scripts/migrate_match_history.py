"""Apply the versioned cloud history migration using the existing direct database URL."""
import argparse,os,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
p=argparse.ArgumentParser();p.add_argument('--env-file');args=p.parse_args()
if args.env_file:
    for line in Path(args.env_file).read_text(encoding='utf-8-sig').splitlines():
        if '=' in line and not line.startswith('#'):
            key,value=line.split('=',1)
            if key in ('DATABASE_URL','DATABASE_URL_UNPOOLED'):os.environ[key]=value.strip().strip('"').strip("'")
import match_history
match_history.ensure_schema()
print('Cloud match-history migration applied successfully (existing accounts and decks preserved).')
