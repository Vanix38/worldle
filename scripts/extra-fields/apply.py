"""Ajoute des champs supplémentaires (colonnes ou indices) à un univers déjà construit.

Usage : python3 scripts/extra-fields/apply.py <univers> [<univers>…]

Pour chaque univers :
- scripts/extra-fields/<univers>.json : {"fields": {clé: entrée fieldMapping, …},
  "before": clé existante devant laquelle insérer les colonnes (défaut : "difficulty"),
  "patch": {clé existante: champs fieldMapping à remplacer, …}}
- scripts/extra-fields/<univers>.tsv : en-tête « id<TAB>clé1<TAB>clé2… », une ligne par perso.
  Multivalue : valeurs séparées par « ; ». ComparaisonChiffre : entier, ou « ? » si inconnu.

Idempotent : à relancer après chaque build de l'univers (les scripts de build l'appellent).
"""
import json, os, sys

D = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(D, '..', '..')


def parse(value, spec):
    f = spec.get('fonction')
    if f == 'Multivalue':
        return [v.strip() for v in value.split(';') if v.strip()]
    if f == 'ComparaisonChiffre' and value.strip().lstrip('-').isdigit():
        return int(value)
    return value.strip()


def apply(uid):
    cfg = json.load(open(os.path.join(D, uid + '.json'), encoding='utf-8'))
    fields = cfg['fields']
    rows = [l.rstrip('\n').split('\t') for l in open(os.path.join(D, uid + '.tsv'), encoding='utf-8') if l.strip() and not l.startswith('#')]
    header, rows = rows[0], rows[1:]
    keys = header[1:]
    missing_cfg = [k for k in keys if k not in fields]
    if missing_cfg:
        raise SystemExit(f'{uid}: colonnes TSV sans config : {missing_cfg}')
    values = {}
    for r in rows:
        if len(r) != len(header):
            raise SystemExit(f'{uid}: ligne mal formée : {r}')
        values[r[0]] = {k: parse(v, fields[k]) for k, v in zip(keys, r[1:])}

    path = os.path.join(ROOT, 'data', uid + '.json')
    data = json.load(open(path, encoding='utf-8'))
    chars = data['characters']
    ids = {c['id'] for c in chars}
    unknown = sorted(set(values) - ids)
    absent = sorted(ids - set(values))
    if unknown or absent:
        raise SystemExit(f'{uid}: ids inconnus {unknown[:10]} / persos sans valeurs {absent[:10]}')

    for c in chars:
        for k in fields:
            c.pop(k, None)
        c.update(values[c['id']])

    fm = {k: v for k, v in data['fieldMapping'].items() if k not in fields}
    for k, p in cfg.get('patch', {}).items():
        fm[k] = {**fm[k], **p}
    before = cfg.get('before', 'difficulty')
    cols = {k: v for k, v in fields.items() if v.get('fonction') != 'Indice'}
    hints = {k: v for k, v in fields.items() if v.get('fonction') == 'Indice'}
    out = {}
    for k, v in fm.items():
        if k == before:
            out.update(cols)
            cols = {}
        out[k] = v
    out.update(cols)
    out.update(hints)
    data['fieldMapping'] = out

    if 'fieldPrevalence' in data:
        data['fieldPrevalence'] = {
            k: round(sum(1 for c in chars if c.get(k) not in (None, '', '?', [])) / len(chars), 3)
            for k in out if k != 'aliases' or any('aliases' in c for c in chars)
        }

    json.dump(data, open(path, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    open(path, 'a', encoding='utf-8').write('\n')
    print(f'{uid}: {len(fields)} champ(s) ajouté(s) à {len(chars)} persos')


if __name__ == '__main__':
    for u in sys.argv[1:]:
        apply(u)
