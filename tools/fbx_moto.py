# Converte assets/models/moto_lowpoly.fbx (FBX ASCII, Z para cima, frente em -X) em src/game/moto_model.js
# já nos eixos e na escala do jogo (X lado, Y cima, Z frente; ×0,5; pneus encostando no chão).
import json, subprocess, sys, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = os.path.join(ROOT, 'assets/models/moto_lowpoly.fbx'); tmp = '/tmp/_moto_parts.json'
subprocess.run([sys.executable, '-I', os.path.join(ROOT, 'tools/fbx_parse.py'), src, tmp], check=True, stdout=subprocess.DEVNULL)
parts = json.load(open(tmp)); S = 0.5; ZB = -0.035  # fundo do pneu
out = []
for p in parts:
    V = p['V']; I = p['I']; tris = []; poly = []
    for k in I:
        if k < 0: poly.append(-k - 1); tris += [[poly[0], poly[j], poly[j + 1]] for j in range(1, len(poly) - 1)]; poly = []
        else: poly.append(k)
    vv = []
    for k in range(0, len(V), 3):
        x, y, z = V[k], V[k + 1], V[k + 2]; vv += [round(-y * S, 4), round((z - ZB) * S, 4), round(-x * S, 4)]
    out.append({'n': p['name'], 'c': p['col'], 'v': vv, 'i': [i for t in tris for i in t]})
js = '// Moto low-poly (assets/models/moto_lowpoly.fbx), convertida por tools/fbx_moto.py: X lado, Y cima, Z frente, em metros\nexport const MOTO_PARTS = ' + json.dumps(out, separators=(',', ':')) + ';\n'
open(os.path.join(ROOT, 'src/game/moto_model.js'), 'w').write(js); print('ok', len(out), len(js))
