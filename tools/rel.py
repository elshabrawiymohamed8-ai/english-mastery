"""List words with their synonyms and opposites, as a worksheet for content/src/related-*.txt: python3 tools/rel.py FROM TO"""
import json, pathlib, sys
V = json.loads((pathlib.Path(__file__).resolve().parent.parent / "docs/data/vocabulary.json").read_text())
a, b = map(int, sys.argv[1:3])
for v in V:
    if a <= v["d"] <= b: print("|".join([v["w"], v["ar"], ";".join(v["sy"]), ";".join(v["an"])] + ([v["no"]] if b <= 60 else [])))
