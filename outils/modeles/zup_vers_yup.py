"""Redresse des GLB modélisés Z vers le haut (cas du catalogue botrail) pour le repère glTF (Y vers le haut).
Sans perte : ajoute un nœud racine 'zup_to_yup' (rotation de -90° autour de X) qui coiffe les nœuds de la scène ;
maillages, matériaux et textures ne sont pas touchés. Un fichier déjà traité est laissé tel quel.
Usage : python outils/modeles/zup_vers_yup.py fichier.glb [autres.glb ...]"""
import json, struct, sys

def lire(path):
    b = open(path, 'rb').read()
    magic, ver, _ = struct.unpack_from('<III', b, 0)
    assert magic == 0x46546C67, 'pas un GLB'
    n, typ = struct.unpack_from('<II', b, 12)
    js = json.loads(b[20:20 + n].decode('utf-8'))
    reste = b[20 + n:]  # chunk BIN éventuel, recopié tel quel
    return js, reste

def ecrire(path, js, reste):
    j = json.dumps(js, separators=(',', ':')).encode('utf-8')
    j += b' ' * ((4 - len(j) % 4) % 4)
    corps = struct.pack('<II', len(j), 0x4E4F534A) + j + reste
    open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + len(corps)) + corps)

for path in sys.argv[1:]:
    js, reste = lire(path)
    if any(n.get('name') == 'zup_to_yup' for n in js.get('nodes', [])):
        print('déjà redressé :', path); continue
    s = js['scenes'][js.get('scene', 0)]
    js['nodes'].append({'name': 'zup_to_yup', 'rotation': [-0.7071067811865476, 0, 0, 0.7071067811865476], 'children': s['nodes']})
    s['nodes'] = [len(js['nodes']) - 1]
    ecrire(path, js, reste)
    print('redressé :', path)
