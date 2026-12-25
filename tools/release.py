"""Write the list of offline files and a content hash into docs/sw.js. Run after every change in docs/."""
import hashlib, pathlib, re
root = pathlib.Path(__file__).resolve().parent.parent / "docs"
files = sorted(p for p in root.rglob("*") if p.is_file() and p.name not in ("sw.js", ".nojekyll") and p.suffix != ".txt")
h = hashlib.sha256()
for p in files: h.update(p.relative_to(root).as_posix().encode()); h.update(p.read_bytes())
names = ["./"] + [p.relative_to(root).as_posix() for p in files]
sw = root / "sw.js"; s = sw.read_text()
s = re.sub(r"const VERSION = '.*?';", f"const VERSION = '{h.hexdigest()[:10]}';", s)
s = re.sub(r"const FILES = \[.*?\];", "const FILES = [\n" + ",\n".join(f"  '{n}'" for n in names) + "\n];", s, flags=re.S)
sw.write_text(s)
print(len(names), "files,", sum(p.stat().st_size for p in files) // 1024, "KB")
