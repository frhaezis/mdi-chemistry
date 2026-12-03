"""Regenerate the isotope dataset using PyPI periodictable==2.1.0."""
from importlib.metadata import version
import json
from pathlib import Path
import periodictable

assert version('periodictable') == '2.1.0'
out = Path(__file__).resolve().parents[1] / 'site/data/isotopes.json'
records = []
for z in range(1, 119):
    element = periodictable.elements[z]
    isotopes = [[i.isotope, round(i.mass, 10), round(i.abundance, 10) if i.abundance > 0 else None]
                for i in element if i.mass is not None]
    assert isotopes and all(a >= z for a, *_ in isotopes)
    positive = sum(p or 0 for _, _, p in isotopes)
    assert positive == 0 or abs(positive - 100) < 0.1, (element, positive)
    records.append(json.dumps(isotopes, separators=(',', ':')))
out.write_text('[null,\n' + ',\n'.join(records) + '\n]\n')
