"""Rebuild educational photoactive components from the wwPDB CCD.

Requirements: biotite 2.0 and numpy. The CCD is bundled with Biotite.
Data terms: https://www.wwpdb.org/about/usage-policies (CC0).
Keep heavy atoms and dictionary bonding, with coordinates in Å.
Rotate as a rigid body for a convenient initial viewing direction.
"""
from pathlib import Path
import json
import numpy as np
from biotite.structure.info import get_from_ccd

COMPONENTS = ['CLA', 'CHL', 'LUT', 'NEX', 'XAT', 'OEX', '5X6', 'QDL', 'PHO']
target = Path(__file__).resolve().parents[1] / 'site/physics/earth/wheat/components.js'


def extract(code):
    entry = get_from_ccd('chem_comp', code)
    atoms = get_from_ccd('chem_comp_atom', code)
    bonds = get_from_ccd('chem_comp_bond', code)
    heavy = atoms['type_symbol'].as_array(str) != 'H'
    names = atoms['atom_id'].as_array(str)[heavy].tolist()
    elements = atoms['type_symbol'].as_array(str)[heavy].tolist()
    pdb = str(entry['pdbx_model_coordinates_db_code'].as_array(str)[0])
    entry_model = pdb not in ('?', '.', '')
    keys = ['model_Cartn_' + axis if entry_model else 'pdbx_model_Cartn_' + axis + '_ideal' for axis in 'xyz']
    xyz = np.stack([atoms[key].as_array(float)[heavy] for key in keys], axis=1)
    assert np.isfinite(xyz).all() and xyz.std() > 0
    xyz -= xyz.mean(axis=0)
    _, _, directions = np.linalg.svd(xyz, full_matrices=False)
    if np.linalg.det(directions) < 0:
        directions[2] *= -1
    xyz = xyz @ directions.T
    xyz -= (xyz.min(axis=0) + xyz.max(axis=0)) / 2
    pairs = []
    for a, b, order in zip(*[bonds[k].as_array(str) for k in ('atom_id_1', 'atom_id_2', 'value_order')]):
        if a in names and b in names:
            pairs.append([names.index(a), names.index(b), 2 if order == 'DOUB' else 1])
    print(code, len(names), len(pairs), pdb, entry['formula'].as_array(str)[0])
    return dict(pdb=pdb if entry_model else 'ideal',
                atoms=[[el.title(), *pos] for el, pos in zip(elements, xyz.round(3).tolist())],
                bonds=pairs, names=names)


if __name__ == '__main__':
    data = {k: extract(k) for k in COMPONENTS}
    target.write_text('// wwPDB CCD (CC0). See scripts/build-wheat-pigments.py. Heavy atoms in Å.\n'
                      'export const components={\n' +
                      ',\n'.join(json.dumps(k) + ':' + json.dumps(v, separators=(',', ':')) for k, v in data.items()) +
                      '\n};\n')
