"""Create a small local OSM extract for the map and 3D scene. Python standard library."""
import json
import math
import re
import sys
from pathlib import Path
from urllib.request import Request, urlopen
from xml.etree import ElementTree

URL = 'https://api.openstreetmap.org/api/0.6/map?bbox=100.5300,13.7260,100.5380,13.7320'
ORIGIN = [100.53470, 13.72750]
def project(lon, lat):
    # Local tangent plane in metres, WGS84 ellipsoidal scale at the site.
    return [round((lon-ORIGIN[0])*108161.5, 2), round((lat-ORIGIN[1])*110636.5, 2)]
def meters(s):
    m = re.fullmatch(r'\s*(\d+(?:\.\d+)?)\s*m?\s*', s or '')
    return float(m[1]) if m else None
def main():
    if len(sys.argv)>1:
        root = ElementTree.parse(sys.argv[1]).getroot()
    else:
        root = ElementTree.fromstring(urlopen(Request(URL,headers={'User-Agent':'SilomSiteStudy/1.0'}),timeout=60).read())
    nodes = {n.get('id'):project(float(n.get('lon')),float(n.get('lat'))) for n in root.findall('node')}
    data = dict(origin=ORIGIN, source=URL, buildings=[], roads=[])
    for way in root.findall('way'):
        tags={t.get('k'):t.get('v') for t in way.findall('tag')}
        pts=[nodes[n.get('ref')] for n in way.findall('nd') if n.get('ref') in nodes]
        if len(pts)<2 or not any(abs(x)<230 and abs(y)<230 for x,y in pts): continue
        name=tags.get('name:en',tags.get('name',''))
        if tags.get('building') not in (None,'no') and len(pts)>=4 and pts[0]==pts[-1]:
            h=meters(tags.get('height')); levels=meters(tags.get('building:levels'))
            data['buildings'].append(dict(id=way.get('id'),p=pts[:-1],h=h or (levels*3.2 if levels else 8),basis='mapped height' if h else 'levels × 3.2 m' if levels else '8 m context estimate',name=name))
        if tags.get('highway') and tags['highway'] not in ('construction','proposed'):
            road=tags['highway'];width=meters(tags.get('width')) or {'primary':12,'secondary':9,'residential':6,'tertiary':8,'service':4,'footway':1.7,'steps':1.3}.get(road,3)
            data['roads'].append(dict(id=way.get('id'),p=pts,name=name,kind=road,w=width))
    out=Path(__file__).resolve().parents[1]/'public/data/silom.json'
    out.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
    print(len(data['buildings']),'building footprints;',len(data['roads']),'road and path ways')
    for r in data['roads']:
        if r['id']=='686755689':print(r['p'])
if __name__=='__main__': main()

