"""Generate element-conserving visual correspondences for endpoint models.

Run with Python 3 and node. These are graph matches, not isotope maps or
atomic trajectories. Equivalent atoms can be paired either way. For a polymer
only the illustrated end is mapped. For a multi-reaction step the client
composes these individual bijections in the order of its detailed route.
"""
import json
from pathlib import Path
import subprocess
from collections import Counter

root = Path(__file__).resolve().parents[1] / 'site' / 'physics' / 'earth'
code = """
import {reactions} from './reactions.js';
import {molecules} from '../../molecular-registry.js';
import {ends} from './polymer-ends.js';
console.log(JSON.stringify([[...reactions.values()], Object.fromEntries([...molecules,...Object.entries(ends)].map(([k,m])=>[k,m.graph]))]));
"""
steps, graphs = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', code], cwd=root))


# Compare heavy-atom connectivity, disregarding protonation and bond orders.
# List the lost and gained edges (species, then one-based atom numbers).
# For open-chain sugars this includes the ring opening in the drawn product.
changes = {}
def rule(keys, lost='', made=''):
    for key in keys.split():
        changes[key] = (lost.split(), made.split())


rule('gs', 'udpg.1.2', 'glucosyl.5.6')
rule('gp', 'glucosyl.5.6', 'g1p.5.6')
rule('cesa', 'udpg.1.2', 'cellulose.5.6')
rule('chs', 'udpglcnac.1.2', 'chitin.6.7')
rule('dna', 'datp.9.10', 'residue.18.19')
rule('hk', 'atp.2.5', 'g6p.12.13')
rule('pfk', 'atp.2.5', 'fbp.2.5')
rule('ald', 'fbp.9.11')
rule('gapdh', '', 'bpg.5.6')
rule('pgk', 'bpg.2.5', 'atp.2.5')
rule('pgm', 'pg3.7.8', 'pg2.5.6')
rule('eno', 'pg2.10.11')
rule('pk', 'pep.3.4', 'atp.2.5')
rule('pdc', 'pyruvate.2.4')
rule('pdh', 'pyruvate.2.4', 'acetyl.2.4')
rule('cs', 'acetyl.2.4', 'citrate.1.2 citrate.4.5')
rule('aco', 'citrate.5.6', 'isocitrate.9.10')
rule('idh', 'isocitrate.5.6')
rule('kgdh', 'akg.6.8', 'succinyl.6.8')
rule('scs', 'succinyl.6.8 phosphate.1.2', 'succinate.6.8 gtp.2.5')
rule('fum', '', 'malate.5.6')
rule('complex4', 'oxygen.1.2')
rule('synthase photosynthase archaea', 'phosphate.1.2', 'atp.2.5')
rule('hydro motor pump', 'atp.2.5', 'phosphate.1.2')
rule('ck', 'phosphocreatine.9.10', 'atp.2.5')
rule('ak', 'adp.2.5', 'atp.2.5')
rule('ps2', '', 'oxygen.1.2')
rule('rubisco', 'rubp.7.9', 'pg3.2.4 pg3.2.3#2')
rule('pgkback', 'atp.2.5', 'bpg.2.5')
rule('gapback', 'bpg.5.6')
rule('fbpase', 'fbp.2.5', 'phosphate.1.2')
rule('sbpase', 'sbp.2.5', 'phosphate.1.2')
rule('sba', '', 'sbp.9.11')
rule('tk6', 'f6p.3.5', 'xu5p.3.5')
rule('tk7', 's7p.3.5', 'xu5p.3.5')
rule('transald', 's7p.5.7', 'f6p.5.7')
rule('prk', 'atp.2.5', 'rubp.2.5')
rule('g6pd', '', 'lactone.2.3')
rule('pgl', 'lactone.2.3', 'gluconate.2.3')
rule('pgd', 'gluconate.2.4')
rule('pgm1', 'g1p.2.5 g1p.6.7', 'g6p.12.13')
rule('lipase', 'tripalmitin.16.18 tripalmitin.21.22 tripalmitin.40.41',
     'palmitic.16.18 palmitic.16.18 palmitic.16.18')
rule('gk', 'atp.2.5', 'glycerolp.6.7')
rule('activation', 'butyrate.4.6 atp.6.9', 'butyryl.4.6 ppi.1.2')
rule('ech', '', 'hydroxybutyryl.2.3')
rule('thiolase', 'acetoacetyl.2.4', 'acetyl.2.4')
rule('alt', 'alanine.1.2 akg.6.7', 'pyruvate.2.3 glutamate.1.2')
rule('ast', 'aspartate.1.2 akg.6.7', 'oaa.5.6 glutamate.1.2')
rule('gdh', 'glutamate.1.2', 'akg.6.7')
rule('gls', 'glutamine.5.6', 'glutamate.5.7')
rule('cps', 'bicarbonate.2.4 atp.2.5 atp.2.5', 'carbamoyl.1.2 carbamoyl.4.5 phosphate.1.2')
rule('otc', 'carbamoyl.2.4', 'citrulline.2.4')
rule('ass', 'citrulline.2.3 atp.6.9', 'argininosuccinate.2.12 ppi.1.2')
rule('asl', 'argininosuccinate.12.13')
rule('arginase', 'arginine.2.4', 'urea.2.3')
rule('cat', 'peroxide.1.2')
rule('gpx', 'peroxide.1.2', 'gssg.10.30')
rule('gr', 'gssg.10.30')
rule('peptidase', 'peptide.3.5', 'glycine.3.5')
rule('maltase', 'maltose.4.5 maltose.5.6 maltose.11.12', 'glucose.1.2')
rule('cellobiase', 'cellobiose.4.5 cellobiose.5.6 cellobiose.11.12', 'glucose.1.2')
rule('chitobiase', 'chitobiose.6.7', 'glcnac.14.15')
rule('invertase', 'sucrose.4.5 sucrose.5.8 sucrose.9.10', 'fructose.3.4')
rule('ca', '', 'bicarbonate.2.4')
rule('ppi', 'ppi.5.6', 'phosphate.1.2')
rule('fusion elongation', 'gtp.2.5', 'phosphate.1.2')
rule('peptide', 'glycine.3.5', 'peptide.3.5')
rule('ndpk', 'atp.2.5', 'utp.2.5')
rule('udps', 'utp.9.10', 'udpg.16.17')
rule('esterase', 'triacetin.2.4 triacetin.7.8 triacetin.12.13',
     'acetic.2.4 acetic.2.4 acetic.2.4')
rule('acss', 'acetate.2.4 atp.6.9', 'acetyl.2.4 ppi.1.2')
rule('diglycine', 'glycylglycine.3.5', 'glycine.3.5')


class Endpoint:
    def __init__(self, reagents, cuts):
        self.atoms, self.adj, self.h, self.pos = [], [], [], []
        self.edges = {}
        removed = Counter(cuts)
        for reagent in reagents:
            key = reagent['key']
            if key == 'electron':
                continue
            atoms, bonds, aromatic = graphs[key]
            for copy in range(reagent['n']):
                start = len(self.atoms)
                self.atoms.extend(a[0] for a in atoms)
                self.pos.extend((key, j) for j in range(len(atoms)))
                self.adj.extend({} for a in atoms)
                self.h.extend([] for a in atoms)
                for i, (a, b, order) in enumerate(bonds):
                    u, v = a + start, b + start
                    if self.atoms[u] == 'H' or self.atoms[v] == 'H':
                        self.h[v if self.atoms[u] == 'H' else u].append(u if self.atoms[u] == 'H' else v)
                        continue
                    self.edges[(u, v)] = order
                    ref = f'{key}.{min(a,b)+1}.{max(a,b)+1}'
                    if removed[f'{ref}#{copy+1}']:
                        ref += f'#{copy+1}'
                    if removed[ref]:
                        removed[ref] -= 1
                        continue
                    self.adj[u][v] = self.adj[v][u] = 1.5 if i in aromatic else order
        assert not +removed, removed
        self.heavy = [i for i, a in enumerate(self.atoms) if a != 'H']


# A valid graph isomorphism can still exchange two substrate ends. Pin
# the biochemical carbon identities before matching the remaining atoms.
# Each tuple is (substrate, 1-based position, product, position, copy).
anchors = {
    # C1 of the donor is the new glycosidic carbon. The accepting
    # ring keeps all six carbons in both directions.
    'gs': [('udpg', 2, 'glucosyl', 5, 1)],
    'gp': [('glucosyl', 5, 'g1p', 6, 1)],
    'cesa': [('udpg', 2, 'cellulose', 5, 1)],
    'chs': [('udpglcnac', 2, 'chitin', 6, 1)],
    # Glycolysis splits C1-C3 into DHAP, C4-C6 into GAP.
    'ald': [('fbp', 6, 'dhap', 5, 1)],
    'sba': [('dhap', 5, 'sbp', 6, 1)],
    'tk6': [('f6p', 2, 'xu5p', 2, 1), ('gap', 2, 'xu5p', 5, 1)],
    'tk7': [('s7p', 2, 'xu5p', 2, 1), ('gap', 2, 'xu5p', 5, 1)],
    'transald': [('s7p', 2, 'f6p', 2, 1), ('gap', 2, 'f6p', 7, 1)],
    # G1P C1 is the carbon attached to the original phosphate.
    'pgm1': [('g1p', 6, 'g6p', 2, 1)],
    # The alpha carbon is the keto carbon after removal of the amino group.
    'ast': [('aspartate', 2, 'oaa', 5, 1)],
    'gdh': [('glutamate', 2, 'akg', 6, 1)],
    # Both reducing and non-reducing ends retain their carbon numbering.
    'maltase': [('maltose', 5, 'glucose', 2, 1), ('maltose', 9, 'glucose', 11, 2)],
    'cellobiase': [('cellobiose', 5, 'glucose', 2, 1), ('cellobiose', 9, 'glucose', 11, 2)],
    'chitobiase': [('chitobiose', 6, 'glcnac', 14, 1), ('chitobiose', 16, 'glcnac', 14, 2)],
}


def mapping(a, b, reaction):
    assert Counter(a.atoms) == Counter(b.atoms)
    # Repeated neighbour colours make the preserved backbone unambiguous,
    # including pairs of coenzymes and repeated chains in triglycerides.
    labels = [dict(enumerate(x.atoms)) for x in (a, b)]
    for tag, (source, u, target, v, copy) in enumerate(anchors.get(reaction, ())):
        i = a.pos.index((source, u-1))
        j = [idx for idx, addr in enumerate(b.pos) if addr == (target, v-1)][copy-1]
        assert a.atoms[i] == b.atoms[j] == 'C'
        labels[0][i] = labels[1][j] = f'carbon-{tag}'
    for _ in range(12):
        palette = {}
        for j, x in enumerate((a, b)):
            prev = labels[j]
            labels[j] = {i: palette.setdefault((prev[i], tuple(sorted(prev[k] for k in x.adj[i]))),
                                                len(palette)) for i in x.heavy}
        assert Counter(labels[0].values()) == Counter(labels[1].values())
    variants = {i: [k for k in b.heavy if labels[0][i] == labels[1][k]] for i in a.heavy}
    result = {}
    used = set()

    def assign():
        if len(result) == len(a.heavy):
            return True
        i = min((i for i in a.heavy if i not in result),
                key=lambda u: (not bool(result.keys() & a.adj[u].keys()), len(variants[u]), u))
        def cost(j):
            return (a.pos[i] != b.pos[j], abs(len(a.h[i]) - len(b.h[j])),
                    abs(sum(a.adj[i].values()) - sum(b.adj[j].values())), j)
        for j in sorted(variants[i], key=cost):
            if j in used or any(u in result and result[u] not in b.adj[j] for u in a.adj[i]):
                continue
            result[i] = j
            used.add(j)
            if assign():
                return True
            used.remove(j)
            del result[i]
        return False

    assert assign()
    for i, j in list(result.items()):
        result.update(zip(a.h[i], b.h[j]))
    used = set(result.values())
    result.update(zip((i for i in range(len(a.atoms)) if i not in result),
                      (j for j in range(len(b.atoms)) if j not in used)))
    assert all(a.atoms[i] == b.atoms[j] for i, j in result.items())
    return [result[i] for i in range(len(a.atoms))]


if __name__ == '__main__':
    rows, failures, matched = [], [], {}
    for step in steps:
        key = step['key']
        if 'detail' in step:
            continue
        try:
            if 'reverseOf' in step:
                # Identical stoichiometric order in reverse. This also keeps
                # equivalent atoms consistent on the outward and return legs.
                forward = matched[step['reverseOf']]
                match = sorted(range(len(forward)), key=forward.__getitem__)
            else:
                lost, made = changes.get(key, ([], []))
                left = Endpoint(step['left'], lost)
                right = Endpoint(step['right'], made)
                match = mapping(left, right, key)
            matched[key] = match
            rows.append(json.dumps(key) + ':[' + ','.join(map(str, match)) + ']')
        except AssertionError as error:
            failures.append(key)
            print(key, error)
    assert not failures, failures
    (root / 'reaction-maps.js').write_text('// Generated by scripts/reaction-maps.py. Endpoint pairs only.\nexport default {\n' +
                                           ',\n'.join(rows) + '\n};\n')
    print(len(rows), 'endpoint pairs')
