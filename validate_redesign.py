"""Validate the complete November refresh without making remote requests."""
from pathlib import Path
from urllib.parse import urlsplit,unquote
from collections import Counter
import json,re,hashlib,subprocess
from bs4 import BeautifulSoup
ROOT=Path(__file__).parent;DIST=ROOT/'dist';issues=[];soups={}
for p in DIST.rglob('*.html'):soups[p.resolve()]=BeautifulSoup(p.read_text(),'html.parser')
refs_checked=0
for p,s in soups.items():
 rel=p.relative_to(DIST.resolve()).as_posix()
 if len(s.select('h1'))!=1:issues.append(f'{rel}: needs exactly one h1')
 ids=[x['id'] for x in s.select('[id]')]
 if len(ids)!=len(set(ids)):issues.append(f'{rel}: duplicate ids')
 if re.search('tawfiq|swailem',str(s),re.I):issues.append(f'{rel}: retired reference')
 if rel=='about/index.html' and re.search('barry',str(s),re.I):issues.append('Retired About profile')
 for e in s.find_all(True):
  urls=[e.get(k) for k in ('href','src','poster','data-img') if e.get(k)]
  if e.get('srcset'):urls += [v.strip().split()[0] for v in e['srcset'].split(',')]
  for v in urls:
   u=urlsplit(v)
   if u.scheme or u.netloc:continue
   refs_checked+=1
   dest=(DIST/unquote(u.path).lstrip('/')) if u.path.startswith('/') else p.parent/unquote(u.path)
   if not u.path:dest=p
   if dest.is_dir():dest=dest/'index.html'
   dest=dest.resolve()
   if not dest.exists():issues.append(f'{rel}: missing {v}')
   elif u.fragment and dest in soups and not soups[dest].find(id=unquote(u.fragment)):issues.append(f'{rel}: missing anchor {v}')
  if e.name=='img' and not e.has_attr('alt'):issues.append(f'{rel}: image missing alt')
for p in DIST.rglob('*'):
 if p.is_file() and p.stat().st_size>25*1024*1024:issues.append(f'Pages file exceeds 25 MiB: {p.name}')
for p in [DIST/'assets/redesign/site.js',DIST/'assets/enquiry.js']:
 r=subprocess.run(['node','--check',str(p)],capture_output=True,text=True)
 if r.returncode:issues.append(r.stderr)
heroes={}
for folder in ('products','services'):
 for p in (DIST/folder).glob('*/index.html'):
  img=soups[p.resolve()].select_one('.phero-bg img')
  if not img:issues.append(f'{p}: missing individual hero');continue
  path=DIST/img['src'].lstrip('/')
  h=hashlib.sha256(path.read_bytes()).hexdigest();heroes[p.parent.name]=h
if len(set(heroes.values()))!=len(heroes):issues.append('An offering hero is reused for another offering')
manifest=ROOT/'content-source/redesign-2026/resource-hashes.json'
if manifest.exists():
 for name,digest in json.loads(manifest.read_text()).items():
  if hashlib.sha256((DIST/name).read_bytes()).hexdigest()!=digest:issues.append('Resource differs from approved baseline: '+name)
report={'result':'passed' if not issues else 'failed','html_pages':len(soups),'local_references_checked':refs_checked,'pdf_resources':len(list(DIST.rglob('*.pdf'))),'distinct_offering_hero_images':len(heroes),'largest_pages_asset_bytes':max(p.stat().st_size for p in DIST.rglob('*') if p.is_file()),'issues':issues}
print(json.dumps(report,indent=2))
raise SystemExit(bool(issues))
