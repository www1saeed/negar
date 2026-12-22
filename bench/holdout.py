"""Local data only. Run prepare before tuning and score only after prediction lock."""
import csv
import hashlib
import json
import random
import re
import sys
import subprocess
from pathlib import Path

LOCAL = Path('bench/local')
ROOT = LOCAL / 'h84'
SOURCE = ROOT / 'PersianToFinglishDataset.txt'
SCORER = LOCAL / 'score_outputs.py'


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def key(text):
    return re.sub(r'[\W_\u200c]', '', text.casefold().translate(str.maketrans('يىك', 'ییک')))


def grams(s):
    return {s[i:i+3] for i in range(len(s)-2)}


def near(s, pool):
    a = grams(s)
    return any(len(a) * .8 <= len(b) <= len(a) / .8 and
               len(a & b) * 9 >= 4 * (len(a) + len(b)) for b in pool)


def prepare(output=ROOT, exclude_previous=False):
    if digest(SOURCE) != '90c7801c911e7224c7c3600130e48336f0e41c83752e1c44fc67bc7b34fe510e':
        raise ValueError('Wrong evaluation source')
    old = list(csv.DictReader((LOCAL / 'historical_regression_500.tsv').open(encoding='utf-8-sig'), delimiter='\t'))
    for path in Path('bench/data').glob('*.jsonl'):
        old.extend(json.loads(line) for line in path.read_text('utf8').splitlines() if line)
    if len(old) != 1172:
        raise ValueError('Unexpected development data')
    latin = [grams(key(row['input'])) for row in old]
    fa = [grams(key(s)) for row in old for s in [row['reference'], *row.get('accept', [])]]
    training = (ROOT / 'train.txt').read_text('utf8').splitlines()
    if any(near(key(s), fa) for s in training):
        raise ValueError('Independent training data required')
    fa.extend(grams(key(s)) for s in training)
    if exclude_previous:
        lock = json.loads(Path('bench/candidate.json').read_text('utf8'))
        for name, field in [('inputs.json', 'inputs'), ('sealed.tsv', 'sealed'), ('train.txt', 'training')]:
            if digest(ROOT / name) != lock[field]:
                raise ValueError('Previous selection or training mismatch')
        previous = json.loads((ROOT / 'inputs.json').read_text('utf8'))
        latin.extend(grams(key(x)) for x in previous.values())
        with (ROOT / 'sealed.tsv').open(encoding='utf8', newline='') as f:
            fa.extend(grams(key(row['reference'])) for row in csv.DictReader(f, delimiter='\t'))
    rows = []
    skipped = 0
    for line in sorted(SOURCE.read_text('utf-8-sig').splitlines(), key=lambda s: hashlib.sha256(s.encode()).digest()):
        x, y = map(str.strip, line.split('\t'))
        n, m = len(x.split()), len(y.split())
        if not (4 <= n <= 30 and 4 <= m <= 30 and .7 <= n/m <= 1.4):
            continue
        if not re.fullmatch('[a-z]+', key(x)) or not re.fullmatch('[آ-ی]+', key(y)):
            continue
        if re.search(r'\d', line) or min(len(key(x)), len(key(y))) < 10:
            continue
        if near(key(x), latin) or near(key(y), fa):
            skipped += 1
            continue
        rows.append((f'H{len(rows)+1:04}', x, y))
        latin.append(grams(key(x)))
        fa.append(grams(key(y)))
        if len(rows) == 600:
            break
    if len(rows) < 500:
        raise ValueError('Insufficient independent examples')
    with (output / 'inputs.json').open('x', encoding='utf8') as f:
        json.dump({i: x for i, x, _ in rows}, f)
    with (output / 'sealed.tsv').open('x', encoding='utf8', newline='') as f:
        writer = csv.writer(f, delimiter='\t')
        writer.writerow(['id', 'set', 'reference'])
        writer.writerows((i, 'external', y) for i, _, y in rows)
    manifest = {s: digest(output / s) for s in ['inputs.json', 'sealed.tsv']}
    manifest['train.txt'] = digest(ROOT / 'train.txt')
    (output / 'selection.json').write_text(json.dumps(manifest), 'utf8')
    print(len(rows), 'selected;', skipped, 'near duplicates skipped;', len(training), 'training rows')
    print(manifest)


def frozen_manifest(data, lock):
    if hashlib.sha256(data).hexdigest() != lock['manifest']:
        raise ValueError('Prediction manifest mismatch')
    manifest = json.loads(data)
    if manifest['commit'] != lock['commit']:
        raise ValueError('Score the frozen candidate only')
    return manifest


def score(root=ROOT, lock_file='bench/candidate.json', baselines=('base', 'v3', 'v5')):
    lock = json.loads(Path(lock_file).read_text('utf8'))
    manifest = frozen_manifest((root / 'predictions.json').read_bytes(), lock)
    if subprocess.check_output(['git', 'status', '--porcelain']):
        raise ValueError('Uncommitted changes')
    if digest(SCORER) != 'd65ab7b28af7711b054a15fb33203fb3c29d5c9f30136b831629a3948aee00d1':
        raise ValueError('Scorer mismatch')
    sys.path.insert(0, str(LOCAL.resolve()))
    from score_outputs import read, norm, dist
    inputs = root / 'inputs.json'
    if digest(inputs) != lock['inputs']:
        raise ValueError('Selection mismatch')
    ids = list(json.loads(inputs.read_text('utf8')))
    predictions = {}
    for mode in (*baselines, 'candidate'):
        path = root / (mode + '.json')
        if digest(path) != manifest['predictions'][mode]:
            raise ValueError('Prediction checksum mismatch')
        predictions[mode] = json.loads(path.read_text('utf8'))
        if list(predictions[mode]) != ids:
            raise ValueError('Prediction ID mismatch')
    path = root / 'sealed.tsv'
    if digest(path) != lock['sealed']:
        raise ValueError('Reference checksum mismatch')
    refs = read(path)
    if [r['id'] for r in refs] != ids or len(ids) < 500:
        raise ValueError('Reference ID mismatch')
    result = {'n': len(ids), 'commit': manifest['commit'], 'scores': {}, 'comparisons': {}}
    lengths, errors = [], {mode: [] for mode in predictions}
    for row in refs:
        y = row['reference']
        chars, words = norm(y), norm(y, True)
        lengths.append((len(chars), len(words)))
        for mode, outputs in predictions.items():
            x = outputs[row['id']]
            e = dist(chars, norm(x))
            errors[mode].append((int(e == 0), e, dist(words, norm(x, True))))
    def rates(totals, nc, nw):
        return [100*x/d for x, d in zip(totals, (len(ids), nc, nw))]
    for mode, rows in errors.items():
        totals = list(map(sum, zip(*rows)))
        result['scores'][mode] = {'totals': totals, 'percent': rates(totals, *map(sum, zip(*lengths)))}
    for mode in baselines:
        pairs = list(zip(errors['candidate'], errors[mode]))
        changes = [tuple(x-y for x, y in zip(a, b)) for a, b in pairs]
        rng = random.Random(84)
        samples = []
        for _ in range(10000):
            selection = rng.choices(range(len(ids)), k=len(ids))
            hits = chars = words = nc = nw = 0
            for idx in selection:
                a, b, c = changes[idx]
                hits += a
                chars += b
                words += c
                nc += lengths[idx][0]
                nw += lengths[idx][1]
            samples.append(rates([hits, chars, words], nc, nw))
        result['comparisons'][mode] = {
            'changed': sum(predictions[mode][i] != predictions['candidate'][i] for i in ids),
            'gains': sum(a > 0 for a, _, _ in changes),
            'losses': sum(a < 0 for a, _, _ in changes),
            'intervals': [[sorted(col)[i] for i in (249, 9749)] for col in zip(*samples)],
        }
    with (root / 'aggregate.json').open('x') as out:
        json.dump(result, out, indent=2)
    print(json.dumps(result))


if __name__ == '__main__':
    if sys.argv[1:] == ['prepare']:
        prepare()
    elif sys.argv[1:] == ['score']:
        score()
    elif sys.argv[1:] == ['prepare-release']:
        prepare(LOCAL / 'h85', exclude_previous=True)
    elif sys.argv[1:] == ['score-release']:
        score(LOCAL / 'h85', 'bench/release-1.3.json', ('base',))
    else:
        raise SystemExit('Expected prepare or score')
