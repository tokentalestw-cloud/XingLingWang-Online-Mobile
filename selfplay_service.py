"""Small, low-priority self-play batches. Never consume public match records."""
import asyncio
import json
import logging
import os
from pathlib import Path
import shutil
import subprocess
import time

ROOT = Path(__file__).resolve().parent
SEED = json.loads((ROOT / 'training/checkpoint.json').read_text(encoding='utf8'))
INTERVAL = 3600
KEY = 'expert-v1'
LOG = logging.getLogger('uvicorn.error')


def valid(m):
    return (isinstance(m, dict) and m.get('version') == SEED['version']
            and isinstance(m.get('policies'), dict) and m['policies'].keys() == SEED['policies'].keys()
            and all(type(m.get(k)) is int and m[k] >= 0 for k in ('generation','games','accepted'))
            and all(isinstance(v,list) and len(v)==8 and all(type(x) in (int,float) and -1<=x<=1 for x in v)
                    for v in m['policies'].values()))


def train(previous):
    node = shutil.which('node')
    if not node:
        raise FileNotFoundError('node')
    # No database URL, service secrets or remote input in the training process.
    command = [node, '--max-old-space-size=96', 'training/learn.cjs','step']
    if shutil.which('nice'):
        command = [shutil.which('nice'), '-n', '15'] + command
    result = subprocess.run(command, cwd=ROOT, input=json.dumps(previous).encode(),
                            capture_output=True, check=True, timeout=120, env={'PATH':os.environ['PATH']})
    m = json.loads(result.stdout)
    if not valid(m) or m['generation']!=previous['generation']+1 or m['games']<=previous['games']:
        raise ValueError('Invalid self-play output')
    return m


def sync(url, model=None):
    import psycopg
    # One versioned row. Compare-and-swap prevents a stale worker overwriting a newer policy.
    with psycopg.connect(url,connect_timeout=6,prepare_threshold=None) as db:
        db.execute("SET LOCAL lock_timeout='3s'")
        if model is None:
            db.execute("""CREATE TABLE IF NOT EXISTS xlw_expert_selfplay(
                id text PRIMARY KEY, generation bigint NOT NULL, model jsonb NOT NULL, finished bigint NOT NULL)""")
            model=SEED
            stamp=0
        else:
            stamp=int(time.time())
        db.execute("""INSERT INTO xlw_expert_selfplay(id,generation,model,finished)
                    VALUES (%s,%s,%s::jsonb,%s)
                    ON CONFLICT (id) DO UPDATE SET generation=excluded.generation,
                    model=excluded.model,finished=excluded.finished
                    WHERE xlw_expert_selfplay.generation < excluded.generation""",
                   (KEY,model['generation'],json.dumps(model),stamp))
        data,stamp=db.execute("SELECT model,finished FROM xlw_expert_selfplay WHERE id=%s",(KEY,)).fetchone()
        if not valid(data):
            raise ValueError('Invalid checkpoint')
        return data,stamp


def register(app,manager,database_url):
    status={'model':SEED,'state':'ready','storage':'seed','finished':0}
    worker=None
    async def run():
        await asyncio.sleep(20)
        loaded=False
        while True:
            delay=90
            try:
                url=database_url()
                if not loaded:
                    if url:
                        data,stamp=await asyncio.to_thread(sync,url)
                        status.update(model=data,finished=stamp,storage='postgres')
                    else:
                        status.update(storage='memory')
                    loaded=True
                wait=status['finished']+INTERVAL-time.time()
                if wait>0:
                    status['state']='waiting'
                    delay=min(INTERVAL,wait+1)
                elif any(r.get('game_active') and (r.get('player1',(None,None))[1] or
                          r.get('player2',(None,None))[1]) for r in manager.rooms.values()):
                    status['state']='paused_for_players'
                else:
                    status['state']='training'
                    data=await asyncio.to_thread(train,status['model'])
                    stamp=int(time.time())
                    if url:
                        data,stamp=await asyncio.to_thread(sync,url,data)
                    status.update(state='waiting',model=data,finished=stamp)
                    delay=INTERVAL
            except Exception as exc:
                status['state']='retry_'+type(exc).__name__
                LOG.warning('Self-play deferred (%s)',type(exc).__name__)
            await asyncio.sleep(delay)

    @app.on_event('startup')
    async def start_learning():
        nonlocal worker
        if os.getenv('XLW_SELFPLAY', '1' if os.getenv('RENDER') else '0')=='1':
            worker=asyncio.create_task(run())
        else:
            status['state']='disabled'

    @app.on_event('shutdown')
    async def stop_learning():
        if worker:
            worker.cancel()
            await asyncio.gather(worker,return_exceptions=True)

    @app.get('/api/expert/selfplay')
    async def selfplay():
        return {**status,'intervalSeconds':INTERVAL}
