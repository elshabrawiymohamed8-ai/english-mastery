#!/usr/bin/env python3
"""Compiles content/src/*.txt into docs/data/*.json. Usage: python3 tools/build.py [--partial]
See content/FORMAT.md for the source format."""
import json, re, sys, glob
from pathlib import Path
R = Path(__file__).resolve().parent.parent
SRC, OUT = R / "content/src", R / "docs/data"
BASE = R / "content/base"            # the first 77 days of the original weekly PDFs
partial = "--partial" in sys.argv
cmu = json.loads((Path(__file__).parent / "cmu.json").read_text())
err, warn = [], []
POS = dict(n="noun", v="verb", a="adjective", adv="adverb", pv="phrasal verb", x="expression", l="linking word", p="preposition")
CAT = dict(A="business", B="everyday", C="communication", D="technology")

# ---------- pronunciation ----------
V = dict(AA="ɑː", AE="æ", AH="ʌ", AO="ɔː", AW="aʊ", AY="aɪ", EH="e", ER="ɜːr", EY="eɪ", IH="ɪ", IY="iː", OW="oʊ", OY="ɔɪ", UH="ʊ", UW="uː")
C = dict(B="b", CH="tʃ", D="d", DH="ð", F="f", G="ɡ", HH="h", JH="dʒ", K="k", L="l", M="m", N="n", NG="ŋ", P="p", R="r", S="s", SH="ʃ", T="t", TH="θ", V="v", W="w", Y="j", Z="z", ZH="ʒ")
AV = dict(AA="ا", AE="ا", AH="َ", AO="و", AW="او", AY="اي", EH="ِ", ER="َر", EY="ي", IH="ِ", IY="ي", OW="و", OY="وي", UH="ُ", UW="و")
AC = dict(B="ب", CH="تش", D="د", DH="ذ", F="ف", G="ج", HH="ه", JH="چ", K="ك", L="ل", M="م", N="ن", NG="نج", P="پ", R="ر", S="س", SH="ش", T="ت", TH="ث", V="ڤ", W="و", Y="ي", Z="ز", ZH="چ")
ONS = set("P L|P R|B L|B R|T R|D R|K L|K R|G L|G R|F L|F R|TH R|SH R|S P|S T|S K|S M|S N|S L|S W|T W|K W|D W|P Y|B Y|K Y|M Y|F Y|V Y|HH Y|S P R|S T R|S K R|S P L|S K W".split("|"))
def ipa1(ph):
    vow = [i for i, p in enumerate(ph) if p[-1].isdigit()]
    marks = {}
    for k, i in enumerate(vow):
        s = i
        lo = vow[k-1] + 1 if k else 0
        if k == 0: s = 0
        else:
            while s > lo and (s == i or " ".join(ph[s-1:i]) in ONS) and ph[s-1] != "NG": s -= 1
        if len(vow) > 1 and ph[i][-1] in "12": marks[s] = "ˈ" if ph[i][-1] == "1" else "ˌ"
    out = ""
    for i, p in enumerate(ph):
        out += marks.get(i, "")
        b = p.rstrip("012")
        if p[-1] == "0" and b in ("AH", "ER", "IY"): out += dict(AH="ə", ER="ər", IY="i")[b]
        else: out += V.get(b) or C[b]
    return out
def ar1(ph):
    out = ""
    for i, p in enumerate(ph):
        b = p.rstrip("012")
        if b in AV:
            if i == 0: out += dict(AA="آ", AE="أ", AH="أَ", AO="أو", AW="آو", AY="آي", EH="إِ", ER="إر", EY="إي", IH="إِ", IY="إي", OW="أو", OY="أوي", UH="أُ", UW="أو")[b]
            else: out += AV[b]
        else: out += AC[b]
    return re.sub("([َُِ])([اوي])", r"\2", out) if False else out
over = {}
f = SRC / "pron.txt"
if f.exists():
    for l in f.read_text().splitlines():
        if "|" in l: k, v = l.split("|"); over[k.strip()] = v.split()
missing = set()
def pron(w):
    I, A = [], []
    for t in re.findall(r"[a-zé'.0-9]+", w.lower().replace("-", " ").replace("/", " ")):
        t = t.strip(".'")
        ph = over.get(t) or (cmu.get(t) or "").split()
        if not ph: missing.add(t); return "", ""
        if t in ("a", "the", "of", "to", "and", "for", "an", "at"):
            ph = dict(a=["AH0"], the=["DH", "AH0"], of=["AH0", "V"], to=["T", "AH0"], an=["AH0", "N"], at=["AE0", "T"]).get(t) or (["AH0", "N", "D"] if t == "and" else ["F", "ER0"])
        I.append(ipa1(ph)); A.append(ar1(ph))
    return "/" + " ".join(I) + "/", " ".join(A)

# ---------- parsing ----------
def split(l, n=None): return [x.strip() for x in l.split("|")]
def semi(s): return [x.strip().replace("；", ";") for x in s.split(";") if x.strip() and x.strip() != "-"]  # ； = a literal semicolon
def mcq(l, where):
    p = split(l)
    if not 3 <= len(p) <= 5: err.append(f"{where}: bad question {l}")
    if len(set(p)) != len(p): err.append(f"{where}: repeated option {l}")
    return dict(q=p[0], o=p[1:])
def pair(s, where):
    if not s or s == "-": return None
    if " > " not in s: err.append(f"{where}: mistake has no >: {s}"); return None
    a, b = s.split(" > ", 1); return [a.strip(), b.strip()]
vocab, seen, days = [], {}, {}
def stem(w): return re.sub(r"^(to|a|an|the) ", "", w.lower())
for fn in sorted(glob.glob(str(SRC / "week-*.txt"))):
    cur = None
    for ln, l in enumerate(open(fn, encoding="utf-8"), 1):
        l = l.strip(); at = f"{Path(fn).name}:{ln}"
        if not l: continue
        if l.startswith("# "):
            n, th = l[2:].split("|", 1); n = int(n)
            if n in days: err.append(f"{at}: day {n} twice")
            cur = days[n] = dict(d=n, theme=th.strip(), words=[]); mode = None
            base = json.loads((BASE / f"day-{n:03}.json").read_text()) if n <= 77 else None
            if base:
                cur["listen"] = dict(title=base["dialogue"]["title"], type="Conversation", lines=base["dialogue"]["lines"], q=[], ex=[])
                cur["speak"] = dict(lvl=1 if n <= 45 else 2, q=base["speak"]["q"].replace("Weekly mission: ", ""))
                cur["tip"] = base["sound"]
            continue
        k = l[:2]
        if k == "R|": _, t, ty = split(l); cur["read"] = dict(title=t, type=ty, body=[], q=[]); mode = "read"
        elif k == "L|":
            p = split(l); mode = "listen"
            if base: cur["listen"]["title"] = p[1]
            else: cur["listen"] = dict(title=p[1], type=p[2], lines=[], q=[], ex=[])
        elif k == "S|": p = split(l); cur["speak"] = dict(lvl=int(p[1]), q=p[2])
        elif k == "W|": p = split(l); cur["write"] = dict(q=p[1], model=p[2].replace(" // ", "\n"))
        elif k == "P|": p = split(l); cur["tip"] = dict(title=p[1], text=p[2], practice=p[3])
        elif k == "E|": cur["listen"]["ex"] = [x.split("=", 1) for x in semi(l[2:])]; cur["listen"]["ex"] = [[a.strip() for a in x] for x in cur["listen"]["ex"]]
        elif l[0] == "?": cur[mode]["q"].append(mcq(l[1:].strip(), at))
        elif l[0] == "~": cur["read"]["body"].append(l[1:].strip())
        elif l[0] == ">": a, b = l[1:].split(":", 1); cur["listen"]["lines"].append([a.strip(), b.strip()])
        else:
            p = split(l)
            if base:
                if len(p) != 9: err.append(f"{at}: {len(p)} fields, need 9: {l[:60]}"); continue
                b = base["words"][len(cur["words"])] if len(cur["words"]) < 10 else dict(w="")
                if b["w"] != p[0]: err.append(f"{at}: expected {b['w']}, got {p[0]}"); continue
                w = dict(w=p[0], ar=b["ar"], pos=b["pos"], ex=b["ex"], exAr=b["ex_ar"])
                if b.get("past"): w["past"] = b["past"]
                cl, de, bx, co, sy, an, x, no = p[1:]
            else:
                if len(p) != 12: err.append(f"{at}: {len(p)} fields, need 12: {l[:60]}"); continue
                w = dict(w=p[0], ar=p[3], pos=POS.get(p[1]) or err.append(f"{at}: pos {p[1]}"), ex=p[5])
                cl, de, bx, co, sy, an, x, no = p[2], p[4], p[6], p[7], p[8], p[9], p[10], p[11]
            c, lv = cl.split()
            w.update(cat=CAT[c], lv=lv, de=de, bx="" if bx == "-" else bx, co=semi(co), sy=semi(sy), an=semi(an), x=pair(x, at), no="" if no == "-" else no, d=cur["d"])
            if lv not in ("B1", "B2", "C1"): err.append(f"{at}: level {lv}")
            if not w["x"] and not w["no"]: err.append(f"{at}: no mistake or note for {w['w']}")
            s = stem(w["w"])
            if s in seen: err.append(f"{at}: '{s}' already taught on day {seen[s]}")
            seen[s] = cur["d"]
            w["ipa"], w["say"] = pron(w["w"])
            w["id"] = re.sub(r"[^a-z0-9]+", "-", w["w"].lower()).strip("-")
            vocab.append(w); cur["words"].append(w["id"])
known = json.loads((BASE / "known-words.json").read_text())
err += [f"known word taught: {k}" for k in known if k in seen]

# ---------- checks per day ----------
def forms(w):
    w = w.lower(); return re.sub(r"(e|y|ed|ing)$", "", w.split()[0].split("-")[0] if len(w.split()) == 1 else max(w.split(), key=len))
byid = {w["id"]: w for w in vocab}
if len(byid) != len(vocab): err.append("id clash")
for n, d in sorted(days.items()):
    for k in ("read", "listen", "speak", "write", "tip"):
        if k not in d: err.append(f"day {n}: no {k}")
    if len(d["words"]) != 10: err.append(f"day {n}: {len(d['words'])} words")
    if len(d.get("read", {}).get("q", [])) < 3: err.append(f"day {n}: reading questions")
    if len(d.get("listen", {}).get("q", [])) < 2: err.append(f"day {n}: listening questions")
    txt = (" ".join(d.get("read", {}).get("body", [])) + " " + " ".join(x[1] for x in d.get("listen", {}).get("lines", []))).lower()
    used = [i for i in d["words"] if forms(byid[i]["w"])[:6] in txt]
    if len(used) < 5: warn.append(f"day {n}: only {len(used)} words appear in the texts")
    m = (n - 1) % 7
    d["stage"] = 1 if n <= 60 else 2 if n <= 120 else 3
    d["gram"] = [(n - 1) // 3 + 1, (n - 1) % 3]
    d["biz"] = [(n - 1) // 4 + 1, (n - 1) % 4] if n <= 176 else None
if not partial and sorted(days) != list(range(1, 181)): err.append(f"days missing: {sorted(set(range(1,181))-set(days))}")

# ---------- synonyms and opposites: Arabic meaning and when to use each ----------
def related(s, at):
    out = [x.split("~") for x in re.split(r";(?! )", s) if x]  # "; " inside a sentence is a plain semicolon
    if any(len(x) != 2 or not all(y.strip() for y in x) for x in out): err.append(f"{at}: need meaning~when: {s[:60]}")
    return [[y.strip() for y in x] for x in out]
byword, done = {w["w"]: w for w in vocab}, set()
for stage in (1, 2, 3):
    for ln, l in enumerate(open(SRC / f"related-{stage}.txt", encoding="utf-8"), 1):
        p = split(l); at = f"related-{stage}.txt:{ln}"
        if len(p) != (4 if stage == 1 else 3): err.append(f"{at}: {len(p)} fields"); continue
        w = byword.get(p[0])
        if not w or p[0] in done:
            if not partial or w: err.append(f"{at}: unknown or repeated word {p[0]}")
            continue
        done.add(p[0]); w["syn"], w["ann"] = related(p[1], at), related(p[2], at)
        if (len(w["syn"]), len(w["ann"])) != (len(w["sy"]), len(w["an"])): err.append(f"{at}: {p[0]} has {len(w['sy'])} synonyms and {len(w['an'])} opposites")
        if stage == 1 and w["no"]: w["noAr"] = p[3] or err.append(f"{at}: no Arabic note")
err += [f"no related entry: {w['w']}" for w in vocab if (w["sy"] or w["an"]) and w["w"] not in done]

# ---------- grammar ----------
def exercise(l, at):
    k, rest = l[0], split(l[2:])
    if k == "m": return dict(t="m", q=rest[0], o=rest[1:-1], why=rest[-1])
    if k in "gt": return dict(t=k, q=rest[0], a=[x.strip() for x in rest[1].split(" / ")], why=rest[2])
    if k == "e": return dict(t="e", q=rest[0], a=[x.strip() for x in rest[1].split(" / ")], why=rest[2])
    if k == "o": return dict(t="o", a=[rest[0]], q="", why=rest[1] if len(rest) > 1 else "")
grammar = []
for fn in sorted(glob.glob(str(SRC / "grammar-*.txt"))):
    for ln, l in enumerate(open(fn, encoding="utf-8"), 1):
        l = l.strip(); at = f"{Path(fn).name}:{ln}"
        if not l: continue
        if l.startswith("# "):
            p = split(l[2:]); g = dict(id=int(p[0]), lv=p[1], title=p[2], ar_title=p[3], en=[], ar=[], ex=[], bx=[], x=[], items=[]); grammar.append(g); continue
        k, v = l.split(" ", 1)
        if k == "EN": g["en"].append(v)
        elif k == "AR": g["ar"].append(v)
        elif k == "EX": g["ex"] += semi(v)
        elif k == "BX": g["bx"] += semi(v)
        elif k == "X": g["x"] += [pair(x, at) for x in semi(v)]
        elif k in "mgteo":
            try:
                e = exercise(l, at)
                if k in "ge" and k == "g" and "___" not in e["q"]: err.append(f"{at}: no gap")
                if k == "m" and (len(e["o"]) < 2 or len(set(e["o"])) != len(e["o"])): err.append(f"{at}: options")
                g["items"].append(e)
            except Exception as ex: err.append(f"{at}: {ex!r} {l}")
        else: err.append(f"{at}: ? {l}")
for g in grammar:
    if len(g["items"]) != 13: err.append(f"grammar {g['id']}: {len(g['items'])} items, need 13")
    for k in ("en", "ar", "ex", "bx", "x"):
        if not g[k]: err.append(f"grammar {g['id']}: no {k}")
if not partial and [g["id"] for g in grammar] != list(range(1, 61)): err.append("grammar ids")

# ---------- business ----------
biz, mods = [], []
f = SRC / "business.txt"
if f.exists():
    for ln, l in enumerate(open(f, encoding="utf-8"), 1):
        l = l.strip(); at = f"business.txt:{ln}"
        if not l: continue
        if l.startswith("## "): p = split(l[3:]); mods.append(dict(id=len(mods) + 1, title=p[0], ar=p[1])); continue
        if l.startswith("# "): b = dict(id=len(biz) + 1, mod=len(mods), title=l[2:], v=[], x=[], lines=[], q=[], rp=None, sc="", w=None); biz.append(b); continue
        k, v = l.split(" ", 1)
        if k == "V": b["v"] = [[y.strip() for y in x.split("=")] for x in semi(v)]
        elif k == "X": b["x"] = [[y.strip() for y in x.split("=")] for x in semi(v)]
        elif k == ">": a, t = v.split(":", 1); b["lines"].append([a.strip(), t.strip()])
        elif k == "?": b["q"].append(mcq(v, at))
        elif k == "RP": b["rp"] = dict(s=v, turns=[])
        elif k == "T": b["rp"]["turns"].append(split(v))
        elif k == "SC": b["sc"] = v
        elif k == "W": p = split(v); b["w"] = dict(q=p[0], model=p[1].replace(" // ", "\n"))
        else: err.append(f"{at}: ? {l}")
    for b in biz:
        if not (len(b["v"]) >= 4 and len(b["x"]) >= 6 and len(b["lines"]) >= 6 and len(b["q"]) >= 2 and b["rp"] and len(b["rp"]["turns"]) >= 3 and b["sc"] and b["w"]): err.append(f"business {b['id']} {b['title']}: incomplete")
        for x in b["v"] + b["x"]:
            if len(x) != 2: err.append(f"business {b['id']}: {x}")
        for x in b["rp"]["turns"] if b["rp"] else []:
            if len(x) != 2: err.append(f"business {b['id']}: turn {x}")
    if len(biz) != 44: (warn if partial else err).append(f"{len(biz)} business topics")

# ---------- exams ----------
exams = []
f = SRC / "exams.txt"
if f.exists():
    for ln, l in enumerate(open(f, encoding="utf-8"), 1):
        l = l.strip(); at = f"exams.txt:{ln}"
        if not l: continue
        if l.startswith("# "): p = split(l[2:]); e = dict(id=p[0], title=p[1], day=int(p[2]), lv=p[3], g=[], read=[], listen=[], write="", speak=""); exams.append(e); continue
        k, v = l.split(" ", 1)
        if k in ("B1", "B2", "C1", "B1v", "B2v", "C1v"): e["g"].append(dict(mcq(v, at), lv=k[:2], sk="vocabulary" if k[2:] else "grammar"))
        elif k == "R": t, lv = split(v); cur = dict(title=t, lv=lv, body=[], q=[]); e["read"].append(cur)
        elif k == "L": t, lv = split(v); cur = dict(title=t, lv=lv, lines=[], q=[]); e["listen"].append(cur)
        elif k == "~": cur["body"].append(v)
        elif k == ">": a, t = v.split(":", 1); cur["lines"].append([a.strip(), t.strip()])
        elif k == "?": cur["q"].append(mcq(v, at))
        elif k == "W": p = split(v); e["write"] = dict(q=p[0], model=p[1].replace(" // ", "\n"))
        elif k == "S": e["speak"] = v
        else: err.append(f"{at}: ? {l}")

for e in exams:
    if len(e["g"]) < 16 or not e["read"] or not e["listen"] or not e["write"] or not e["speak"]: err.append(f"exam {e['id']}: incomplete")
    for part in e["read"] + e["listen"]:
        if len(part["q"]) < 3: err.append(f"exam {e['id']}: {part['title']} has too few questions")
if len(exams) != 7: (warn if partial else err).append(f"{len(exams)} exams, need 7")
if missing: (warn if partial else err).append("no pronunciation for: " + ", ".join(sorted(missing)))
from collections import Counter
print(len(days), "days,", len(vocab), "words", dict(Counter(w["cat"] for w in vocab)), dict(Counter(w["lv"] for w in vocab)), "|", len(grammar), "grammar,", len(biz), "business,", len(exams), "exams")
if warn: print("WARN", "\nWARN ".join(warn))
if err: print("ERR", "\nERR ".join(err[:60])); sys.exit(1)
OUT.mkdir(parents=True, exist_ok=True)
def dump(name, o): (OUT / name).write_text(json.dumps(o, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
dump("vocabulary.json", vocab)
for m in range(6): dump(f"days-{m*30+1:03}-{m*30+30:03}.json", [days[n] for n in sorted(days) if m * 30 < n <= m * 30 + 30])
dump("grammar.json", grammar); dump("business.json", dict(modules=mods, topics=biz)); dump("exams.json", exams)
