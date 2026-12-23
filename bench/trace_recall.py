"""Compare two word traces on the same reference positions and source segments."""

import argparse
import json
import re
import unicodedata
from functools import lru_cache
from pathlib import Path


def words(text):
    text = unicodedata.normalize("NFKC", text).replace("ي", "ی").replace("ك", "ک")
    return re.sub(r"[\u064b-\u0652\u200c]", "", text).split()


def compact(text):
    return "".join(words(text))


def align(segments, reference):
    """Repair compensating splits/joins without changing reference characters.

    Only exact concatenations in the frozen baseline can move boundaries.
    A multiword source segment can consume two reference tokens. Prefer
    fewer word mismatches, then fewer boundary changes. Never inspect
    candidate lists or the new system's output when assigning targets.
    """
    forms = [compact(s["final"]) for s in segments]

    @lru_cache(None)
    def solve(i, j):
        if i == len(forms) or j == len(reference):
            return (0, 0, ()) if i == len(forms) and j == len(reference) else None
        choices = []

        def extend(span, count, errors, changes):
            rest = solve(i + len(span), j + count)
            if rest is not None:
                choices.append((errors + rest[0], changes + rest[1], span + rest[2]))

        extend((reference[j],), 1, int(forms[i] != reference[j]), 0)
        if i + 1 < len(forms) and forms[i] + forms[i + 1] == reference[j]:
            extend((forms[i], forms[i + 1]), 1, 0, 1)
        if j + 1 < len(reference) and len(segments[i]["src"].split()) > 1:
            joined = reference[j] + reference[j + 1]
            if forms[i] == joined:
                extend((joined,), 2, 0, 1)
        return min(choices) if choices else None

    result = solve(0, 0)
    if result is None:
        raise ValueError("No character-preserving alignment")
    return result[2]


def compare(references, before, after):
    if before.keys() != after.keys() or before.keys() != references.keys():
        raise ValueError("Different sentence IDs")
    totals = dict(positions=0, corrected=0, sentences_corrected=0, losses=0)
    for label in ("before", "after"):
        totals[label] = dict(recalled=0, selected=0, recalled_on_previous_errors=0)
    for key, old in before.items():
        new = after[key]
        if [s["src"] for s in old] != [s["src"] for s in new]:
            raise ValueError(f"Different source segments in {key}")
        refs = [words(text) for text in references[key][0]]
        # Preserve the longitudinal cohort. Never filter on the new predictions.
        if any(len(r) != len(old) for r in refs) or any(len(words(s["final"])) != 1 for s in old):
            continue
        aligned = [align(old, r) for r in refs]
        totals["sentences_corrected"] += any(tuple(r) != a for r, a in zip(refs, aligned))
        for j, targets in enumerate(zip(*aligned)):
            if len(set(targets)) != 1:
                continue
            target = targets[0]
            totals["positions"] += 1
            totals["corrected"] += any(r[j] != target for r in refs)
            previous_error = compact(old[j]["final"]) != target
            hits = []
            for label, segment in (("before", old[j]), ("after", new[j])):
                hit = any(compact(c["fa"]) == target for c in segment["candidates"])
                hits.append(hit)
                totals[label]["recalled"] += hit
                totals[label]["selected"] += compact(segment["final"]) == target
                totals[label]["recalled_on_previous_errors"] += previous_error and hit
            totals["losses"] += hits[0] and not hits[1]
    return totals


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("references", "before", "after"):
        parser.add_argument(name, type=Path)
    args = parser.parse_args()
    print(json.dumps(compare(*(json.loads(path.read_text(encoding="utf-8"))
                               for path in (args.references, args.before, args.after))), indent=2))
