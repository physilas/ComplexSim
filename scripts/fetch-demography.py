"""Refresh the bundled historical 2023 WDI age/sex distribution and infant mortality.
Run explicitly at build time; simulation never contacts the World Bank. Revised WDI data
may differ from the committed snapshot. Requires Python 3 and internet access.
"""
import json,urllib.request,concurrent.futures
from pathlib import Path
root=Path(__file__).resolve().parents[1]
regions=json.loads((root/'data.js').read_text().split('window.REGIONS=')[1].split(';')[0])
bands=[f'{i:02}{i+4:02}' for i in range(0,80,5)]+['80UP']
keys=['SP.POP.TOTL.FE.IN','SP.POP.TOTL.MA.IN','SP.DYN.IMRT.IN']+[f'SP.POP.{b}.{sex}.5Y' for b in bands for sex in ['FE','MA']]
def fetch(key):
 for n in range(3):
  try:
   u=f'https://api.worldbank.org/v2/country/all/indicator/{key}?date=2023&format=json&per_page=350'
   with urllib.request.urlopen(u,timeout=22) as r: x=json.load(r)
   v={z['countryiso3code']:z['value'] for z in x[1] if z['value'] is not None}
   print(key,len(v),flush=True)
   return key,v
  except Exception as e: print(key,e,flush=True)
 return key,{}
with concurrent.futures.ThreadPoolExecutor(max_workers=10) as ex: raw=dict(ex.map(fetch,keys))
output={}
for r in regions:
 ids=r['countries']; valid=[i for i in ids if all(i in raw[k] for k in keys if k!='SP.DYN.IMRT.IN')]
 if not valid: raise RuntimeError(r['id'])
 age=[]
 for band in bands:
  age.append([sum(raw[f'SP.POP.TOTL.{sex}.IN'][i]*raw[f'SP.POP.{band}.{sex}.5Y'][i]/100 for i in valid) for sex in ['FE','MA']])
 total=sum(sum(x) for x in age)
 pop=sum(raw['SP.POP.TOTL.FE.IN'].get(i,0)+raw['SP.POP.TOTL.MA.IN'].get(i,0) for i in ids)
 im=[i for i in valid if i in raw['SP.DYN.IMRT.IN']]
 infant=sum(raw['SP.DYN.IMRT.IN'][i]*(raw['SP.POP.TOTL.FE.IN'][i]+raw['SP.POP.TOTL.MA.IN'][i]) for i in im)/sum(raw['SP.POP.TOTL.FE.IN'][i]+raw['SP.POP.TOTL.MA.IN'][i] for i in im)
 output[r['id']]={'bands':[[round(v/total,9) for v in x] for x in age],'coverage':round(total/max(pop,1),4),'infant':round(infant,2)}
 print(r['id'],len(valid),len(ids),round(total/r['pop']/1e6,3),infant)
(root/'demography-data.js').write_text('/* World Bank WDI 2023: age/sex shares, infant mortality; population-weighted regions. 80+ open interval. */\nwindow.WSL_DEMOGRAPHY_DATA='+json.dumps(output,separators=(',',':'))+';\n')
