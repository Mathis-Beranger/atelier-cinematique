"""STEP (assemblage) -> GLB : une pièce = un nœud nommé, avec sa couleur et sa place dans l'assemblage.
Unités : la sortie est en mètres, Y vers le haut si --zup (le STEP est en Z-haut), sinon repère d'origine.
Usage : python step2glb.py entree.step sortie.glb [--tol 0.2] [--zup] [--echelle 0.001]
  --tol : flèche de maillage en mm (plus petit = plus fin et plus lourd).
Il faut cadquery-ocp et trimesh."""
import sys, argparse, math, collections
import numpy as np
import trimesh
from trimesh.visual.material import PBRMaterial
from OCP.STEPCAFControl import STEPCAFControl_Reader
from OCP.TDocStd import TDocStd_Document
from OCP.TCollection import TCollection_ExtendedString
from OCP.XCAFDoc import XCAFDoc_DocumentTool, XCAFDoc_ColorType, XCAFDoc_ColorTool
from OCP.TDF import TDF_Label, TDF_ChildIterator
from OCP.TDataStd import TDataStd_Name
from OCP.Quantity import Quantity_Color
from OCP.BRepMesh import BRepMesh_IncrementalMesh
from OCP.TopExp import TopExp_Explorer
from OCP.TopAbs import TopAbs_FACE, TopAbs_REVERSED
from OCP.TopoDS import TopoDS
from OCP.BRep import BRep_Tool
from OCP.TopLoc import TopLoc_Location
from OCP.IFSelect import IFSelect_RetDone

ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('out')
ap.add_argument('--tol', type=float, default=0.2); ap.add_argument('--zup', action='store_true')
ap.add_argument('--echelle', type=float, default=0.001)
a = ap.parse_args()

doc = TDocStd_Document(TCollection_ExtendedString('XmlOcaf'))
rd = STEPCAFControl_Reader(); rd.SetColorMode(True); rd.SetNameMode(True)
assert rd.ReadFile(a.src) == IFSelect_RetDone, 'lecture STEP impossible'
rd.Transfer(doc)
st = XCAFDoc_DocumentTool.ShapeTool_s(doc.Main()); ct = XCAFDoc_DocumentTool.ColorTool_s(doc.Main())

def name(lab):
    n = TDataStd_Name()
    return n.Get().ToExtString() if lab.FindAttribute(TDataStd_Name.GetID_s(), n) else ''

def color(lab, shape):
    c = Quantity_Color()
    for t in (XCAFDoc_ColorType.XCAFDoc_ColorSurf, XCAFDoc_ColorType.XCAFDoc_ColorGen):
        for f in (lambda: XCAFDoc_ColorTool.GetColor_s(lab, t, c), lambda: ct.GetColor(shape, t, c)):
            try:
                if f():
                    return [c.Red(), c.Green(), c.Blue()]
            except TypeError:
                pass
    return None

def mesh_of(shape):
    BRepMesh_IncrementalMesh(shape, a.tol, False, 0.5, True)
    V, F, off = [], [], 0
    ex = TopExp_Explorer(shape, TopAbs_FACE)
    while ex.More():
        f = TopoDS.Face(ex.Current()); loc = TopLoc_Location()
        tri = BRep_Tool.Triangulation_s(f, loc)
        if tri is not None:
            tr = loc.Transformation()
            for i in range(1, tri.NbNodes() + 1):
                p = tri.Node(i).Transformed(tr); V.append((p.X(), p.Y(), p.Z()))
            rev = f.Orientation() == TopAbs_REVERSED
            for i in range(1, tri.NbTriangles() + 1):
                n1, n2, n3 = tri.Triangle(i).Get()
                F.append((off + n1 - 1, off + n3 - 1, off + n2 - 1) if rev else (off + n1 - 1, off + n2 - 1, off + n3 - 1))
            off += tri.NbNodes()
        ex.Next()
    if not F:
        return None
    return trimesh.Trimesh(np.array(V), np.array(F), process=True)

def trsf_matrix(loc):
    t = loc.Transformation(); M = np.eye(4)
    for r in range(3):
        for c in range(4):
            M[r, c] = t.Value(r + 1, c + 1)
    return M

scene = trimesh.Scene(); used = collections.Counter(); cache = {}
S = np.diag([a.echelle] * 3 + [1])
if a.zup:
    S = trimesh.transformations.rotation_matrix(-math.pi / 2, [1, 0, 0]) @ S
n_parts = 0

def walk(lab, M, inherited):
    global n_parts
    if st.IsReference_s(lab):
        ref = TDF_Label(); st.GetReferredShape_s(lab, ref)
        loc = st.GetLocation_s(lab)
        col = color(lab, st.GetShape_s(lab)) or inherited
        nm = name(lab) or name(ref)
        return walk_def(ref, M @ trsf_matrix(loc), col, nm)
    return walk_def(lab, M, inherited, name(lab))

def walk_def(lab, M, inherited, nm):
    global n_parts
    shape = st.GetShape_s(lab)
    col = color(lab, shape) or inherited
    if st.IsAssembly_s(lab):
        it = TDF_ChildIterator(lab, False)
        while it.More():
            k = it.Value()
            if st.IsComponent_s(k):
                walk(k, M, col)
            it.Next()
        return
    key = lab.Tag(), id(lab)
    if lab.Tag() not in cache:
        cache[lab.Tag()] = mesh_of(shape)
    m = cache[lab.Tag()]
    if m is None:
        return
    g = m.copy()
    rgb = col or [0.75, 0.77, 0.80]
    g.visual = trimesh.visual.TextureVisuals(material=PBRMaterial(
        baseColorFactor=[int(255 * v) for v in rgb] + [255], metallicFactor=0.35, roughnessFactor=0.5))
    base = (nm or 'piece').strip().replace(' ', '_')[:60]
    used[base] += 1
    node = base if used[base] == 1 else f'{base}_{used[base]}'
    scene.add_geometry(g, node_name=node, geom_name=node, transform=S @ M)
    n_parts += 1

it = TDF_ChildIterator(st.BaseLabel(), False)
while it.More():
    if st.IsFree_s(it.Value()) and st.IsTopLevel(it.Value()):
        walk(it.Value(), np.eye(4), None)
    it.Next()
scene.export(a.out)
tri = sum(len(g.faces) for g in scene.geometry.values())
lo, hi = scene.bounds
print(f'{a.out} : {n_parts} pièces, {tri} triangles, {(hi - lo).round(3)} m')
