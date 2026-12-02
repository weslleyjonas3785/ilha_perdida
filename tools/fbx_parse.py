import re,json,sys
t=open(sys.argv[1]).read()
objs=t[t.index('Objects:'):t.index('Connections:')]
geo={};mod={};mat={}
for m in re.finditer(r'(Geometry|Model|Material): (\d+), "\w+::([^"]+)", "[^"]*" \{',objs):
    kind,id_,name=m.group(1),int(m.group(2)),m.group(3)
    # block until next top-level object
    start=m.end(); nxt=re.search(r'\n    (Geometry|Model|Material): \d+',objs[start:]); body=objs[start:start+nxt.start()] if nxt else objs[start:]
    if kind=='Geometry':
        V=[float(x) for x in re.search(r'Vertices: \*\d+ \{\s*a: ([^}]*)\}',body).group(1).split(',')]
        I=[int(x) for x in re.search(r'PolygonVertexIndex: \*\d+ \{\s*a: ([^}]*)\}',body).group(1).split(',')]
        geo[id_]=dict(name=name,V=V,I=I)
    elif kind=='Model':
        g=lambda k: [float(x) for x in re.search(r'"'+k+r'", "'+k+r'", "A",([^\n]*)',body).group(1).split(',')]
        mod[id_]=dict(name=name,T=g('Lcl Translation'),R=g('Lcl Rotation'),S=g('Lcl Scaling'))
    else:
        mat[id_]=dict(name=name,D=[float(x) for x in re.search(r'"DiffuseColor", "Color", "", "A",([^\n]*)',body).group(1).split(',')])
con=re.findall(r'C: "OO",(\d+),(\d+)',t)
parts=[]
for a,b in con:
    a,b=int(a),int(b)
    if b in mod:
        if a in geo: mod[b]['g']=a
        if a in mat: mod[b]['m']=a
        if a in mod: mod[a]['parent']=b
for id_,m in mod.items():
    G=geo[m['g']];V=G['V'];xs=V[0::3];ys=V[1::3];zs=V[2::3]
    polys=sum(1 for i in G['I'] if i<0); maxn=0;n=0
    for i in G['I']:
        n+=1
        if i<0: maxn=max(maxn,n);n=0
    parts.append(dict(name=m['name'],T=m['T'],R=m['R'],S=m['S'],parent=m.get('parent'),col=[round(c*255) for c in mat[m['m']]['D']],nv=len(xs),polys=polys,maxn=maxn,
      bb=[round(min(xs),3),round(max(xs),3),round(min(ys),3),round(max(ys),3),round(min(zs),3),round(max(zs),3)],V=V,I=G['I']))
if len(sys.argv)>2: json.dump(parts,open(sys.argv[2],'w'))
for p in parts: print(f"{p['name']:34s} nv{p['nv']:4d} poly{p['polys']:3d}/{p['maxn']} col{p['col']} x{p['bb'][0:2]} y{p['bb'][2:4]} z{p['bb'][4:6]}" + ('' if p['T']==[0,0,0] and p['R']==[0,0,0] and p['S']==[1,1,1] and not p['parent'] else f" T{p['T']} R{p['R']} S{p['S']} P{p['parent']}"))
