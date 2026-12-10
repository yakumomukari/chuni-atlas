#!/usr/bin/env python3
"""Merge public JP metadata without inferring decimal constants from display levels."""
import argparse, copy, datetime, json, pathlib, re
p=argparse.ArgumentParser()
for k in ('base','official','otoge','mate-constants','out','as-of'):
    p.add_argument('--'+k, required=True)
p.add_argument('--plus-constants', help='Reviewed JSON map of "songId:difficultyIndex" to {constant,source}')
a=p.parse_args()
def read(path): return json.loads(pathlib.Path(path).read_text())
base=read(a.base)
official={str(x['id']):x for x in read(a.official)}
otoge={str(x['id']):x for x in read(a.otoge)}
mate_src={str(x['official_idx']):x for x in read(a.mate_constants)['songs'] if x.get('official_idx')}
confirmed=read(a.plus_constants) if a.plus_constants else {}
diffs=['BASIC','ADVANCED','EXPERT','MASTER','ULTIMA','WORLDS_END']
suf=['bas','adv','exp','mas','ult']
versions={'': '無印','MATE':'Mate','MATE PLUS':'Mate PLUS','PARADISE LOST':'PARADISE×'}
existing={(str(c['songId']),c['difficultyIndex']):c for c in base['charts']}
def decimal(v):
    return float(v) if str(v) and re.fullmatch(r'\d{1,2}(\.\d)?',str(v)) and 0<float(v)<=20 else None
def display(v):
    return str(int(v))+('+' if int(round(v*10))%10>=5 else '')
def compatible(v,lv): return v is not None and display(v)==lv
def announced(row):
    return row['newflag']=='1' and a.as_of >= '2026-12-10'
rows=[]
for sid in existing.keys()|{(sid,i) for sid,o in official.items() for i in ([5] if o['we_kanji'] else [j for j,k in enumerate(suf) if o['lev_'+k]])}:
    id,i=sid
    b=existing.get(sid)
    o=official.get(id)
    t=otoge.get(id,{})
    if not b and not o: continue
    key=f'{id}:{i}'
    k=suf[i] if i<5 else ''
    m=(mate_src.get(id,{}).get('charts') or {}).get(diffs[i]) or {}
    v=(b or {}).get('version')
    if not v and t:
        v=versions.get(t.get('version'),t.get('version'))
    if not v and o and announced(o): v='Mate PLUS'
    if not v and o: raise ValueError(f'Unverified song version {key}: {o["title"]}')
    # Only the original difficulty index and song ID identify a saved score.
    r=copy.deepcopy(b) if b else {'id':f'otoge_jp:{id}:1:{i}','songId':id,'difficulty':diffs[i],'difficultyIndex':i,'notes':{},'we':None,'stars':None}
    r['version']=v
    if o:
        r.update(title=o['title'],artist=o['artist'],genre=o['catname'])
        if o.get('image') and re.fullmatch(r'[0-9a-f]+\.jpg',o['image']):
            r['jacket']='https://new.chunithm-net.com/chuni-mobile/html/mobile/img/'+o['image']
        if i==5: r.update(level='',we=o['we_kanji'],stars=int(o['we_star'] or 0),constant=None)
    if i<5:
        oldlv=t.get('lev_'+k) or (b or {}).get('level')
        r['level']=(o.get('lev_'+k) if o else None) or oldlv
        r['playable']=bool(o and o.get('lev_'+k))
        mv=decimal(m.get('const')) if not m.get('is_const_unknown') else None
        if not compatible(mv,oldlv): mv=None
        if mv is None:
            cv=decimal(t.get('lev_'+k+'_i'))
            mv=cv if compatible(cv,oldlv) else (b or {}).get('constant')
        r['mateConstant']=mv if oldlv and v!='Mate PLUS' else None
        if oldlv and oldlv!=r['level']: r['mateLevel']=oldlv
        c=confirmed.get(key)
        if c:
            n=decimal(c.get('constant'))
            if not compatible(n,r['level']) or not c.get('source','').startswith('https://'):raise ValueError(f'Invalid confirmed constant: {key}')
            r['constant']=n
            r['constantSource']=c['source']
        elif r['playable'] and oldlv and r['level']==oldlv and mv is not None:
            r['constant']=mv
            r['constantSource']='Mate snapshot (carry-over; not independently rechecked)'
        else:
            r['constant']=None
        if not r['playable']: r['constantSource']=None
        if not r.get('designer'):r['designer']=m.get('notes_designer') or t.get('lev_'+k+'_designer')
        if not r.get('notes',{}).get('total'):r['notes']={'total':m.get('notes') or t.get('lev_'+k+'_notes')}
    else: r['playable']=bool(o and o['we_kanji'])
    rows.append(r)
rows.sort(key=lambda c:(int(c['songId']),c['difficultyIndex']))
unresolved=[c for c in rows if c['playable'] and c['difficultyIndex']!=5 and c['constant'] is None]
out={'source':'SEGA JP official catalog; ChuniSupport and OTOGE DB Mate snapshots; manual Mate PLUS verification when available','snapshot':a.as_of,'release':'Mate PLUS','charts':rows}
pathlib.Path(a.out).write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
print(json.dumps({'rows':len(rows),'new_songs':len({c['songId'] for c in rows if c['version']=='Mate PLUS' and c['difficultyIndex']!=5}),'new_charts':sum(c['version']=='Mate PLUS' for c in rows),'visible_level_changes':sum('mateLevel' in c for c in rows),'confirmed_mate_plus':len(confirmed),'unresolved_new_and_changed':sum(c['version']=='Mate PLUS' or 'mateLevel' in c for c in unresolved),'total_unknown':len(unresolved),'retired_charts':sum(not c['playable'] for c in rows)}))
