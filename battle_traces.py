"""Write-only, anonymous gameplay samples. Never a source of ranked results."""
import hashlib, hmac, json, time, zlib
from pathlib import Path
from threading import Lock, BoundedSemaphore
from urllib.parse import urlsplit
from uuid import UUID
from typing import Literal
from functools import lru_cache
from fastapi import APIRouter, HTTPException, Request, Response
from starlette.concurrency import run_in_threadpool
from pydantic import BaseModel, Field, ValidationError
import deck_accounts, match_history

router=APIRouter(prefix='/api/battle-traces')
limit=65536
@lru_cache(maxsize=1)
def catalog():
    path=Path(__file__).parent/'data/cards.json'
    return {str(c['id']) for c in json.loads(path.read_text('utf-8-sig')) if c.get('id')}

kinds={'start','resume','state','mulligan','spell','effect','counter','attack','summon','move',
       'destroy','exile','draw','tribute','score','call','end','leave','defense','revive'}
zones={'hand','opHand','grave','opGrave','exile','opExile','extra','opExtra','deck','opDeck',
       'front','back','opFront','opBack','lands','scores','counts','clock','model','pick','energy'}
lock=Lock()
slots=BoundedSemaphore(3)
rates={}
ready=False

class Batch(BaseModel):
    model_config={'extra':'forbid'}
    version: Literal[1]
    match: UUID
    stream: UUID
    mode: Literal['normal','expert','online']
    seat: Literal[1,2]
    seq: int=Field(ge=0,lt=4096)
    events: list=Field(min_length=1,max_length=64)

def valid_array(v,depth=0):
    if isinstance(v,list):
        return depth<4 and len(v)<=150 and all(valid_array(item,depth+1) for item in v)
    return (type(v) in (int,float) and -100000000<=v<=100000000) or (isinstance(v,str) and v in catalog())

def encode(batch):
    result=0
    for i,event in enumerate(batch.events):
        if not isinstance(event,list) or len(event)!=7:
            raise ValueError
        ms,turn,phase,active,kind,refs,delta=event
        if (not all(type(x) is int and 0<=x<=100000000 for x in event[:4]) or active>1 or phase>8
            or not isinstance(kind,str) or kind not in kinds or not isinstance(refs,list) or not valid_array(refs)
            or not isinstance(delta,dict) or not delta.keys()<=zones or
            not all(isinstance(v,list) and valid_array(v) for v in delta.values())):
            raise ValueError
        if batch.mode=='online' and ('opHand' in delta or 'opDeck' in delta):
            raise ValueError
        if kind=='end' and (len(refs)!=4 or not all(type(v) in (int,float) for v in refs)
                            or refs[-1] not in (0,1)):
            raise ValueError
        if kind in ('end','leave'):
            if i!=len(batch.events)-1: raise ValueError
            result=-1 if kind=='leave' else refs[0] if len(refs)==4 else 0
            if type(result) is not int or result not in ((-1,) if kind=='leave' else (1,2,3)): raise ValueError
    return result,zlib.compress(json.dumps(batch.events,separators=(',',':')).encode())

def save(batch,encoded,validate_only=False):
    import psycopg
    global ready
    result,payload=encoded
    url=deck_accounts.database_url()
    if not url or not slots.acquire(timeout=1): raise HTTPException(503)
    try:
        key=match_history._key()
        digest=lambda v:hmac.new(key,b'trace-v1:'+v.bytes,hashlib.sha256).digest()
        with psycopg.connect(url,connect_timeout=5,prepare_threshold=None) as db:
            db.execute("SET LOCAL statement_timeout='6s'")
            if not ready:
                db.execute("SELECT pg_advisory_xact_lock(79204185)")
                db.execute("""CREATE TABLE IF NOT EXISTS xlw_battle_traces(
                    match_key bytea NOT NULL, seat smallint NOT NULL, stream_key bytea NOT NULL,
                    seq integer NOT NULL, mode text NOT NULL, version smallint NOT NULL,
                    outcome smallint NOT NULL, events bytea NOT NULL,
                    received timestamptz NOT NULL DEFAULT now(),
                    PRIMARY KEY(match_key,seat,stream_key,seq))""")
            if validate_only:
                db.execute("SAVEPOINT probe")
            db.execute("""INSERT INTO xlw_battle_traces(match_key,seat,stream_key,seq,mode,version,outcome,events)
                VALUES (%s,%s,%s,%s,%s,%s,%s,%s) ON CONFLICT DO NOTHING""",
                (digest(batch.match),batch.seat,digest(batch.stream),batch.seq,batch.mode,1,result,payload))
            if validate_only:
                db.execute("ROLLBACK TO SAVEPOINT probe")
        ready=True
    except psycopg.Error:
        raise HTTPException(503) from None
    finally:
        slots.release()

@router.post('',status_code=204,response_class=Response,response_model=None)
async def record(request: Request, validate_only: bool=False):
    if request.headers.get('content-type','').split(';')[0]!='application/json': raise HTTPException(415)
    if request.headers.get('origin') and urlsplit(request.headers['origin']).netloc!=request.headers.get('host'):
        raise HTTPException(403)
    now=int(time.monotonic()//60)
    client=hash(request.client.host if request.client else '')
    with lock:
        if rates.get('minute')!=now:
            rates.clear()
            rates['minute']=now
        rates[client]=rates.get(client,0)+1
        if rates[client]>120 or len(rates)>10000: raise HTTPException(429)
    raw=bytearray()
    async for part in request.stream():
        if len(raw)+len(part)>limit: raise HTTPException(413)
        raw.extend(part)
    try:
        batch=Batch.model_validate_json(bytes(raw))
        encoded=encode(batch)
    except (ValidationError,ValueError,TypeError,RecursionError):
        raise HTTPException(400) from None
    await run_in_threadpool(save,batch,encoded,validate_only)
    return Response(status_code=204)
