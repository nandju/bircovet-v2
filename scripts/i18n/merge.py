import json,glob,re,os
todo=json.load(open('scripts/i18n/todo.json'))
out={}
for f in sorted(glob.glob('scripts/i18n/b*.tsv')):
  k=int(re.search(r'b(\d+)\.tsv',f).group(1)); off=900*(k-1)
  for line in open(f):
    line=line.rstrip('\n')
    if not line.strip(): continue
    n,en=line.split('\t',1)
    out[todo[off+int(n)-1]]=en
keep=json.load(open('scripts/i18n/keep.json'))
for f in sorted(glob.glob('scripts/i18n/k*.tsv')):
  k=int(re.search(r'k(\d+)\.tsv',f).group(1)); off=700*(k-1)
  for line in open(f):
    line=line.rstrip('\n')
    if not line.strip(): continue
    n,en=line.split('\t',1)
    out[keep[off+int(n)-1]]=en
short=json.load(open('scripts/i18n/short.json'))
for f in sorted(glob.glob('scripts/i18n/s*.tsv')):
  k=int(re.search(r's(\d+)\.tsv',f).group(1)); off=900*(k-1)
  for line in open(f):
    line=line.rstrip('\n')
    if not line.strip(): continue
    n,en=line.split('\t',1)
    out[short[off+int(n)-1]]=en
for f in glob.glob('scripts/i18n/x*.tsv'):
  for line in open(f):
    line=line.rstrip('\n')
    if '\t' in line:
      fr,en=line.split('\t',1); out[fr]=en
json.dump(out,open('src/i18n/en/en.json','w'),ensure_ascii=False,indent=0,sort_keys=True)
print(len(out))
