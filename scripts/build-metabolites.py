"""Generate the shared structural library (RDKit, 2026.09 or later).

Coordinates illustrate an isolated conformer, not a substrate bound to a protein.
Input strings include the particular ionisation states used to check the reactions.
Supplementary to the existing chemistry graphs in molecule-conformers.js.
"""
import json
from functools import lru_cache
from pathlib import Path
import numpy as np
from rdkit import Chem
from rdkit.Chem import AllChem, rdDepictor, rdMolDescriptors

P='P(=O)([O-])[O-]'
D='P(=O)([O-])O'+P
T='P(=O)([O-])O'+D
adenine='n2cnc3c(N)ncnc32'
guanine='n2cnc3c(=O)[nH]c(N)nc32'
uracil='n2ccc(=O)[nH]c2=O'
ribose='OC[C@H]1O[C@@H]('+adenine+')[C@H](O)[C@@H]1O'
deoxy='OC[C@H]1O[C@@H]('+adenine+')C[C@@H]1O'
# The outer phosphate is attached through its oxygen to ribose.
def nt(n,base=adenine,deox=False):
    return '[O-]'+'P(=O)([O-])O'*n+(deoxy if deox else ribose)[1:].replace(adenine,base)
coa='SCCNC(=O)CCNC(=O)[C@H](O)C(C)(C)COP(=O)([O-])OP(=O)([O-])'+ribose+'P(=O)([O-])[O-]'
# The nicotinamide ring and ribose already use closures 1 and 2.
# Give the adenosine moiety distinct closure numbers (4, 5 and 6).
adenosine=ribose.replace('1','4').replace('2','5').replace('3','6')
nad='NC(=O)c1ccc[n+]([C@@H]2O[C@H](COP(=O)([O-])OP(=O)([O-])'+adenosine+')[C@@H](O)[C@H]2O)c1'
nadh=nad.replace('c1ccc[n+]','C1CC=CN').replace(')c1',')C=1')
nadp=nad.replace('[C@H](O)[C@@H]4O','[C@H](O'+P+')[C@@H]4O')
nadph=nadh.replace('[C@H](O)[C@@H]4O','[C@H](O'+P+')[C@@H]4O')
g6p='O=C[C@H](O)[C@@H](O)[C@H](O)[C@H](O)COP(=O)([O-])[O-]'
f6p='OCC(=O)[C@@H](O)[C@H](O)[C@H](O)CO'+P
s7p='OCC(=O)[C@@H](O)[C@H](O)[C@H](O)[C@H](O)CO'+P
gsh='[NH3+][C@@H](CCC(=O)N[C@@H](CS)C(=O)NCC(=O)[O-])C(=O)[O-]'
# The final isoprene has two identical methyl substituents, hence only
# the preceding double bonds carry an E/Z configuration.
def prenyl(n):
    return r'C/C=C(\C)C'*(n-1)+'CC=C(C)C'

parts={
 # (2S)-glycerol with two (3R,7R,11R)-phytanyl ether chains.
 'archaeol':'OC[C@H](O{0})CO{0}'.format('CC[C@H](C)CCC[C@H](C)CCC[C@H](C)CCCC(C)C'),
 'fungal-luciferin':r'O=c1oc(/C=C/c2ccc(O)c(O)c2)cc(O)c1O',
 'oxygen':'O=O','peroxide':'OO','phosphate':'OP(=O)([O-])[O-]',
 'dihydrogen':'OP(=O)(O)[O-]',
 'orthophosphate':'[O-]P(=O)([O-])[O-]',
 'ppi':'OP(=O)([O-])O'+P,'bicarbonate':'O=C([O-])O','ammonium':'[NH4+]',
 'atp':nt(3),'adp':nt(2),'amp':nt(1),'gtp':nt(3,guanine),'gdp':nt(2,guanine),
 'utp':nt(3,uracil),'udp':nt(2,uracil),'datp':nt(3,deox=True),
 'dapa':deoxy+'P(=O)([O-])'+deoxy,
 'udpg':'O([C@H]4O[C@H](CO)[C@@H](O)[C@H](O)[C@H]4O)P(=O)([O-])OP(=O)([O-])'+ribose.replace(adenine,uracil),
 'nad':nad,'nadh':nadh,'nadp':nadp,'nadph':nadph,
 'coa':coa,'acetyl':'CC(=O)'+coa,'succinyl':'[O-]C(=O)CCC(=O)'+coa,
 'butyryl':'CCCC(=O)'+coa,'crotonyl':r'C/C=C/C(=O)'+coa,'hydroxybutyryl':'C[C@H](O)CC(=O)'+coa,
 'acetoacetyl':'CC(=O)CC(=O)'+coa,
 'q':'COC1=C(OC)C(=O)C('+prenyl(10)+')=C(C)C1=O',
 'qh2':'COc1c(OC)c(O)c('+prenyl(10)+')c(C)c1O',
 'pq':'C1('+prenyl(9)+')=CC(=O)C(C)=C(C)C1=O',
 'pqh2':'c1('+prenyl(9)+')cc(O)c(C)c(C)c1O',
 'fad':'Cc1cc2nc3c(=O)[nH]c(=O)nc3n(C[C@H](O)[C@H](O)[C@H](O)COP(=O)([O-])OP(=O)([O-])'+adenosine+')c2cc1C',
 'fadh2':'Cc1cc2NC3=C(N(C[C@H](O)[C@H](O)[C@H](O)COP(=O)([O-])OP(=O)([O-])'+adenosine+')c2cc1C)NC(=O)NC3=O',
 'g6p':g6p,'f6p':f6p,'fbp':'[O-]P(=O)([O-])'+f6p,
 'g1p':'[O-]P(=O)([O-])O[C@H]1O[C@H](CO)[C@@H](O)[C@H](O)[C@H]1O',
 'dhap':'OCC(=O)CO'+P,'gap':'O=C[C@H](O)CO'+P,
 'bpg':'[O-]P(=O)([O-])OC(=O)[C@H](O)CO'+P,
 'pg3':'[O-]C(=O)[C@H](O)CO'+P,'pg2':'[O-]C(=O)[C@H](O'+P+')CO',
 'pep':'C=C(O'+P+')C(=O)[O-]','pyruvate':'CC(=O)C(=O)[O-]','lactate':'C[C@H](O)C(=O)[O-]',
 'citrate':'[O-]C(=O)CC(O)(CC(=O)[O-])C(=O)[O-]',
 'isocitrate':'[O-]C(=O)C[C@H](C(=O)[O-])[C@@H](O)C(=O)[O-]',
 'akg':'[O-]C(=O)CCC(=O)C(=O)[O-]','succinate':'[O-]C(=O)CCC(=O)[O-]',
 'fumarate':'[O-]C(=O)/C=C/C(=O)[O-]','malate':'[O-]C(=O)C[C@H](O)C(=O)[O-]',
 'oaa':'[O-]C(=O)CC(=O)C(=O)[O-]',
 'rubp':'[O-]P(=O)([O-])OCC(=O)[C@H](O)[C@H](O)CO'+P,
 'ru5p':'OCC(=O)[C@H](O)[C@H](O)CO'+P,
 'xu5p':'OCC(=O)[C@@H](O)[C@H](O)CO'+P,
 'e4p':'O=C[C@H](O)[C@H](O)CO'+P,
 's7p':s7p,'sbp':'[O-]P(=O)([O-])'+s7p,
 'r5p':'O=C[C@H](O)[C@H](O)[C@H](O)CO'+P,
 'lactone':'O=C1O[C@H](CO'+P+')[C@@H](O)[C@H](O)[C@H]1O',
 'gluconate':'[O-]C(=O)'+g6p[3:],
 'fructose':'OCC(=O)[C@@H](O)[C@H](O)[C@H](O)CO',
 'maltose':'OC[C@H]1O[C@H](O[C@@H]2[C@@H](CO)O[C@@H](O)[C@H](O)[C@H]2O)[C@H](O)[C@@H](O)[C@@H]1O',
 'cellobiose':'OC[C@H]1O[C@@H](O[C@@H]2[C@@H](CO)O[C@@H](O)[C@H](O)[C@H]2O)[C@H](O)[C@@H](O)[C@@H]1O',
 'glcnac':'CC(=O)N[C@@H]1[C@@H](O)[C@H](O)[C@@H](CO)O[C@H]1O',
 'chitobiose':'CC(=O)N[C@H]1[C@H](O[C@H]2[C@H](O)[C@@H](NC(C)=O)[C@H](O)O[C@@H]2CO)O[C@H](CO)[C@@H](O)[C@@H]1O',
 'udpglcnac':'O([C@H]4O[C@H](CO)[C@@H](O)[C@H](O)[C@H]4NC(C)=O)P(=O)([O-])OP(=O)([O-])'+ribose.replace(adenine,uracil),
 'glycerolp':'OC[C@@H](O)CO'+P,'triacetin':'CC(=O)OCC(OC(C)=O)COC(C)=O',
 'tripalmitin':'C'*15+'C(=O)OCC(OC(=O)'+'C'*15+')COC(=O)'+'C'*15,
 'acetate':'CC(=O)[O-]','butyrate':'CCCC(=O)[O-]',
 'alanine':'N[C@@H](C)C(=O)O','aspartate':'N[C@@H](CC(=O)O)C(=O)O',
 'glutamate':'N[C@@H](CCC(=O)O)C(=O)O','glutamine':'N[C@@H](CCC(N)=O)C(=O)O',
 'glycylglycine':'NCC(=O)NCC(=O)O','peptide':'NCC(=O)N[C@@H](C)C(=O)O',
 'glutathione':gsh,'gssg':gsh.replace('CS)','CS1)')+'.'+gsh.replace('CS)','CS1)'),
 'carbamoyl':'NC(=O)O'+P,
 'ornithine':'NCCC[C@H](N)C(=O)O','citrulline':'NC(=O)NCCC[C@H](N)C(=O)O',
 'argininosuccinate':'NC(NCCC[C@H](N)C(=O)O)=N[C@@H](CC(=O)O)C(=O)O',
 'arginine':'N=C(N)NCCC[C@H](N)C(=O)O',
 'creatine':'CN(CC(=O)O)C(=N)N','phosphocreatine':'CN(CC(=O)O)C(=N)N'+P,
 'adenine':'Nc1ncnc2[nH]cnc12','guanine':'Nc1nc2[nH]cnc2c(=O)[nH]1',
 'thymine':'Cc1c[nH]c(=O)[nH]c1=O','cytosine':'Nc1cc[nH]c(=O)n1','uracil':'O=c1cc[nH]c(=O)[nH]1',
 'ribose':'O=C[C@H](O)[C@H](O)[C@H](O)CO','deoxyribose':'O=CC[C@H](O)[C@H](O)CO',
 'proton':'[H+]','sodium':'[Na+]','potassium':'[K+]','chloride':'[Cl-]','calcium':'[Ca+2]',
}
for name,sidechain in {
 'valine':'C(C)C','leucine':'CC(C)C','isoleucine':'[C@@H](C)CC','serine':'CO',
 'threonine':'[C@H](O)C','methionine':'CCSC','cysteine':'CS','phenylalanine':'Cc1ccccc1',
 'tyrosine':'Cc1ccc(O)cc1','tryptophan':'Cc1c[nH]c2ccccc12','lysine':'CCCCN',
 'histidine':'Cc1cnc[nH]1','asparagine':'CC(=O)N'
}.items():
    parts[name]='N[C@@H]('+sidechain+')C(=O)O'
parts['proline']='N1[C@@H](CCC1)C(=O)O'

# Reference checks for stereochemistry and connectivity. Omit only the
# protonation suffix, since the model uses explicitly charged phosphates.
# Reference structures from ChEBI (e.g. 15846, 16238, 18147, 46229).
references={
 # ChEBI 46245, PubChem 9962735, ChEBI 28377 / 28026 (Rhea 30247).
 'q':'ACTIUHUUMQJHFO-UPTCCGCDSA',
 'qh2':'QNTNKSLOFHEFPK-UPTCCGCDSA',
 'pq':'FKUYMLZIRPABFK-IQSNHBBHSA',
 'pqh2':'IJBLJLREWPLEPB-IQSNHBBHSA',
 # Same 3'-5' connectivity and stereochemistry as the neutral
 # RDKit DNA template (sequence AA, flavor 6), phosphate deprotonated.
 'dapa':'VYQONXIMMXHHKS-PRSXHHODSA',
 'nad':'BAWFJGJZGIEFAR-NNYOXOHSSA',
 'fad':'VWWQXMAJTJZDQX-UYBVJOGSSA',
 'maltose':'GUBGYTABKSRVRQ-QUYVBRFLSA',
 # ChEBI 36217, 28009, 16264. 28681 has no stereochemistry
 # at the reducing end; this illustration uses the beta anomer.
 'cellobiose':'GUBGYTABKSRVRQ-QRZGKKJRSA',
 'glcnac':'OVRNDRQMDRJTHS-FMDGEEDCSA',
 'udpglcnac':'LFTYTUAZOPRMMI-CFRASDGPSA',
 'udpg':'HSCJRCZFDFQWRP-JZMIEXBBSA',
 'isocitrate':'ODBLHEXUDAPZAU-ZAFYKAAXSA',
 # ChEBI 57737, 16897, 57483 and 58335. Open-chain forms.
 'xu5p':'FNZLKVNUWIIPSJ-RFZPGFLSSA',
 'e4p':'NGHMDNPXVRFFGS-IUYQGCFVSA',
 's7p':'JDTUMPKOJBQPKX-GBNDHIKLSA',
 'sbp':'OKHXOUGRECCASI-SHUUEZRQSA',
}

# Selected by inspecting a deterministic series of ETKDG/MMFF minima.
# Stereochemistry alone does not distinguish an ordinary glucopyranose
# chair from an inverted chair or a high-energy twist-boat.
chairs = {'cellobiose': 740, 'maltose': 720, 'chitobiose': 859, 'udpg': 718,
          'udpglcnac': 725, 'glcnac': 715, 'g1p': 716}

def check_chairs(mol, key):
    xyz = mol.GetConformer().GetPositions()
    checked = 0
    for ring in mol.GetRingInfo().AtomRings():
        if sorted(mol.GetAtomWithIdx(i).GetSymbol() for i in ring) != list('CCCCCO'):
            continue
        checked += 1
        p = xyz[list(ring)]
        normal = np.cross(p, np.roll(p, 1, axis=0)).sum(axis=0)
        normal /= np.linalg.norm(normal)
        dz = (p - np.roll(p, 1, axis=0)) @ normal
        assert np.all(dz * np.roll(dz, 1) < 0), (key, 'non-chair', ring)
        # C2–C5 substituents should be equatorial. The substituent at C1
        # (two oxygen neighbours) depends on the chosen anomer.
        for i in ring:
            neighbours = mol.GetAtomWithIdx(i).GetNeighbors()
            if sum(a.GetAtomicNum() == 8 for a in neighbours) == 2:
                continue
            for a in neighbours:
                if a.GetIdx() not in ring and a.GetAtomicNum() != 1:
                    v = xyz[a.GetIdx()] - xyz[i]
                    assert abs(normal @ v) < .67 * np.linalg.norm(v), (key, 'axial', i)
    assert checked == (2 if key in {'maltose', 'cellobiose', 'chitobiose'} else 1)

@lru_cache(maxsize=3)
def conformer(smiles,key):
    mol=Chem.MolFromSmiles(smiles)
    if mol is None:
        raise ValueError(f'Bad SMILES for {key}: {smiles}')
    assert len(Chem.GetMolFrags(mol))==1, key
    if key in {'qh2','pqh2'}:
        # Redox changes the two carbonyl groups. Reuse the oxidized tail
        # even if a single reduced compound is generated on its own.
        original=key[:-2]
        oxidized=Chem.RemoveHs(conformer(parts[original],original))
        assert [(a.GetSymbol(),a.GetDegree()) for a in oxidized.GetAtoms()]==[
            (a.GetSymbol(),a.GetDegree()) for a in mol.GetAtoms()]
        mol.AddConformer(oxidized.GetConformer())
        reduced=Chem.AddHs(mol,addCoords=True)
        force=AllChem.MMFFGetMoleculeForceField(reduced,AllChem.MMFFGetMoleculeProperties(reduced))
        for a in mol.GetAtoms():
            if a.GetSymbol()=='C' and not a.IsInRing():
                force.AddFixedPoint(a.GetIdx())
        force.Minimize(maxIts=950)
        return reduced
    mol=Chem.AddHs(mol)
    embed=AllChem.ETKDGv3()
    embed.randomSeed=chairs.get(key,712)
    embed.maxIterations=200
    if key in {'tripalmitin','q','pq'}:
        embed.useRandomCoords=True
    if AllChem.EmbedMolecule(mol,embed)<0:
        embed.useRandomCoords=True
        assert AllChem.EmbedMolecule(mol,embed)==0, key
    if mol.GetNumAtoms()>2:
        if AllChem.MMFFHasAllMoleculeParams(mol):
            AllChem.MMFFOptimizeMolecule(mol,maxIters=950)
        elif AllChem.UFFHasAllMoleculeParams(mol):
            AllChem.UFFOptimizeMolecule(mol,maxIters=950)
    if key in chairs:
        check_chairs(mol, key)
    if key=='oxygen':
        # Gas phase internuclear separation in ground-state O2.
        mol.GetConformer().SetAtomPosition(0,(-.60375,0,0))
        mol.GetConformer().SetAtomPosition(1,(.60375,0,0))
    return mol

def graph(smiles,key):
    mol=Chem.Mol(conformer(smiles,key))
    print(key,rdMolDescriptors.CalcMolFormula(mol),flush=True)
    placed=Chem.Mol(mol)
    Chem.AssignStereochemistryFrom3D(placed)
    signature=Chem.MolToInchiKey(placed)
    assert signature == Chem.MolToInchiKey(mol), (key, signature)
    if key in references:
        assert signature[:-2] == references[key], (key, signature)
    if key=='chitobiose':
        skeleton=Chem.RemoveHs(placed)
        skeleton.RemoveAllConformers()
        anomer=skeleton.GetAtomWithIdx(15)
        assert dict(Chem.FindMolChiralCenters(skeleton))[15]=='R'
        anomer.SetChiralTag(Chem.ChiralType.CHI_UNSPECIFIED)
        assert Chem.MolToInchiKey(skeleton)=='CDOJPCSDOXYJJF-CBTAGEKQSA-N'
    rdDepictor.Compute2DCoords(mol,clearConfs=False)
    atoms=[]
    for i,atom in enumerate(mol.GetAtoms()):
        x,y,z=mol.GetConformer(0).GetAtomPosition(i)
        u,v,_=mol.GetConformer(1).GetAtomPosition(i)
        atoms.append([atom.GetSymbol(),atom.GetFormalCharge(),*[round(t,3) or 0 for t in (x,y,z,u,-v)]])
    aromatic=[b.GetIdx() for b in mol.GetBonds() if b.GetIsAromatic()]
    Chem.Kekulize(mol,clearAromaticFlags=True)
    bonds=[[b.GetBeginAtomIdx(),b.GetEndAtomIdx(),int(b.GetBondTypeAsDouble())] for b in mol.GetBonds()]
    return atoms,bonds,aromatic

if __name__=='__main__':
    target=Path(__file__).resolve().parents[1]/'site'/'metabolites-data.js'
    rows=[json.dumps(k)+':'+json.dumps(graph(s,k),separators=(',',':')) for k,s in parts.items()]
    target.write_text('// Generated by scripts/build-metabolites.py. See molecule-conformers.js for format.\nexport default {\n'+',\n'.join(rows)+'\n};\n')
