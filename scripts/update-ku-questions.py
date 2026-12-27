#!/usr/bin/env python3
"""Rebuild ku-questions.json from public KU past-paper indexes (scheduled).

Sources (public, no login):
 1. paperguides.org sitemaps -> KU paper slugs; direct PDF on api.paperguides.org
 2. papersorted/papersorted.github.io GitHub tree -> public/papers + internal-papers

ELF (elf.ku.edu.np) is NOT scraped here: it is Moodle behind KU-email Google
login, file URLs (pluginfile.php) need a live student session, and there is no
student API token. A scheduled GitHub Action cannot log in as Aayush, and
storing his password/session cookie in CI would be unsafe and expire. So this
auto-refresh tracks the public mirrors; a brand-new ELF upload appears here
only after a mirror ingests it. Closing that gap needs KU permission / an
official export or token, or a manual/Muse browser export from ELF.

Safety guards (never shrink the live index on a bad crawl):
 - each source must return a plausible minimum, else abort, file untouched
 - new total must be >= 90% of existing total (and >= 3000), else abort
 - required fields + unique pdf URLs validated before writing
 - identical content -> no write at all (no empty commits)
 - atomic replace only after every check passes

Usage: python3 scripts/update-ku-questions.py [--output ku-questions.json]
       [--dry-run] [--force]   (--force bypasses shrink guard, manual only)
Exit: 0 ok/no-change, 2 guard abort (old file kept), 1 fetch/parse error.
"""
import argparse, collections, json, os, re, sys, time
import urllib.request

UA = {"User-Agent": "Mozilla/5.0 (KU index auto-update; aayushlife.live)"}
MONTHS = {m: i + 1 for i, m in enumerate(
    ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"])}
MONTH_NAME = {v: k.title() for k, v in MONTHS.items()}
ROMAN = {"i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x", "xi", "xii", "xiii", "xiv", "xv"}
ACRONYM = {"ai": "AI", "ml": "ML", "it": "IT", "gis": "GIS", "cad": "CAD", "dsp": "DSP",
           "vlsi": "VLSI", "iot": "IoT", "hvac": "HVAC", "rcc": "RCC", "dbms": "DBMS",
           "os": "OS", "dsa": "DSA", "oop": "OOP", "ku": "KU", "ph": "pH"}
MIN_PAPERGUIDES, MIN_PAPERSORTED, MIN_TOTAL, SHRINK_FLOOR = 1500, 2000, 3000, 0.90


def get(url, tries=3):
    last = None
    for attempt in range(tries):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read().decode("utf-8", "ignore")
        except Exception as e:  # retry transient network/5xx
            last = e
            if attempt < tries - 1:
                time.sleep(5 * (attempt + 1))
    raise last


def titleize(words):
    return " ".join(w.upper() if w in ROMAN else ACRONYM.get(w, w.capitalize()) for w in words)


PREFIX_MAP = {"computer-science": "comp"}


def parse_subject_slug(slug):
    orig_prefix = None
    for long, short in PREFIX_MAP.items():
        if slug.startswith(long + "-"):
            orig_prefix, slug = long, short + slug[len(long):]
            break
    m = re.match(r"^([a-z]+)-(\d+)(?:-(.*))?$", slug)
    if not m:
        return None
    letters, num, rest = m.groups()
    code = f"{letters.upper()} {num}"
    return code, (titleize(rest.split("-")) if rest else code), f"{orig_prefix or letters}-{num}"


def paperguides():
    entries, code_name, code_semesters = [], {}, collections.defaultdict(collections.Counter)
    paper_re = re.compile(r"^https://paperguides\.org/subjects/kathmandu-university/([^/]+)/(\d{4})/([^/]+)$")
    subject_re = re.compile(r"^https://paperguides\.org/subjects/kathmandu-university/([^/]+)$")
    tail_re = re.compile(r"-(\d{4})-([a-z]{3})(?:-[a-z]{3})?-semester-(\d+)(?:-copy-(\d+))?-qp$")
    # discover sitemaps from index, fall back to sitemap-0..2
    sitemaps = []
    try:
        idx = get("https://paperguides.org/sitemap-index.xml")
        sitemaps = [u for u in re.findall(r"<loc>([^<]+)</loc>", idx) if "sitemap" in u]
    except Exception as e:
        print("sitemap-index failed, fallback:", e)
    if not sitemaps:
        sitemaps = [f"https://paperguides.org/sitemap-{i}.xml" for i in range(3)]
    urls = []
    for sm in sitemaps:
        urls += re.findall(r"<loc>([^<]+)</loc>", get(sm))
    for url in urls:
        sm = subject_re.match(url)
        if sm:
            p = parse_subject_slug(sm.group(1))
            if p:
                code_name.setdefault(p[0], p[1])
            continue
        m = paper_re.match(url)
        if not m:
            continue
        subject, year, slug = m.groups()
        parsed, tail = parse_subject_slug(subject), tail_re.search(slug)
        if not parsed or not tail or tail.group(4):  # skip dup 'copy-N' scans
            continue
        code, name, code_slug = parsed
        _y2, mon, sem, _copy = tail.groups()
        code_name.setdefault(code, name)
        code_semesters[code][int(sem)] += 1
        yr = int(year)
        if yr > 2030:  # Bikram Sambat slug year -> AD
            yr = yr - 56 if MONTHS[mon] <= 3 else yr - 57
        entries.append({"code": code, "name": name, "year": yr, "semester": int(sem),
                        "session": MONTH_NAME[MONTHS[mon]], "_months": {MONTHS[mon]},
                        "url": url,
                        "pdf": f"https://api.paperguides.org/papers/kathmandu-university/{code_slug}/{year}/{slug}.pdf",
                        "source": "paperguides", "type": "end-semester", "kind": "full-objective-first"})
    print("paperguides entries", len(entries), "subjects", len(code_name))
    return entries, code_name, code_semesters


def program_semesters():
    prog_sem = {}
    try:
        txt = get("https://raw.githubusercontent.com/papersorted/papersorted.github.io/main/src/data/programs.ts")
        roman = {"I": 1, "II": 2, "III": 3, "IV": 4, "V": 5}
        for y_r, s_r, subjects in re.findall(r'semester:\s*"([IV]+)/([IV]+)",\s*subjects:\s*\[([^\]]+)\]', txt):
            absolute = (roman[y_r] - 1) * 2 + roman[s_r]
            for letters, num in re.findall(r'"([A-Z]+)(\d+)"', subjects):
                prog_sem.setdefault(f"{letters} {num}", absolute)
        print("program semester map", len(prog_sem))
    except Exception as e:
        print("programs.ts skipped", e)
    return prog_sem


def papersorted(code_name, code_semesters, prog_sem):
    tree = json.loads(get("https://api.github.com/repos/papersorted/papersorted.github.io/git/trees/main?recursive=1"))
    if tree.get("truncated"):
        raise RuntimeError("papersorted GitHub tree truncated - refusing partial index")
    end_re = re.compile(r"^public/papers/([A-Z]+)(\d+)/\1\2_(.+)_(\d{4})(?:_(.+))?\.pdf$")
    int_re = re.compile(r"^public/internal-papers/([A-Z]+)(\d+)/\1\2_(First|Second)_Internal_(?:([A-Za-z]+)_)?(\d{4})(?:_(.+))?\.(?:pdf|jpe?g|png)$", re.I)
    entries = []
    for t in tree["tree"]:
        path, m = t["path"], end_re.match(t["path"])
        if m:
            letters, num, monpart, year, extra = m.groups()
            months = {MONTHS[x.lower()[:3]] for x in re.split(r"[-_]", monpart) if x.lower()[:3] in MONTHS}
            if not months:
                continue
            code = f"{letters} {num}"
            session = "-".join(MONTH_NAME[x] for x in sorted(months))
            if extra:
                session += " " + extra.replace("_", " ")
            entries.append({"code": code, "name": code_name.get(code, code), "year": int(year),
                            "semester": (code_semesters[code].most_common(1)[0][0]
                                         if code_semesters.get(code) else prog_sem.get(code)),
                            "session": session, "_months": months,
                            "url": "https://papersorted.github.io/" + path[len("public/"):],
                            "pdf": "https://papersorted.github.io/" + path[len("public/"):],
                            "source": "papersorted", "type": "end-semester", "kind": "full"})
            continue
        m = int_re.match(path)
        if m:
            letters, num, which, mon, year, extra = m.groups()
            code = f"{letters} {num}"
            months = {MONTHS[mon.lower()[:3]]} if mon and mon.lower()[:3] in MONTHS else set()
            session = f"{which} Internal" + (f" {MONTH_NAME[MONTHS[mon.lower()[:3]]]}" if months else "")
            if extra:
                session += " " + extra.replace("_", " ")
            entries.append({"code": code, "name": code_name.get(code, code), "year": int(year),
                            "semester": (code_semesters[code].most_common(1)[0][0]
                                         if code_semesters.get(code) else prog_sem.get(code)),
                            "session": session, "_months": months,
                            "url": "https://papersorted.github.io/" + path[len("public/"):],
                            "pdf": "https://papersorted.github.io/" + path[len("public/"):],
                            "source": "papersorted", "type": "internal", "kind": "internal"})
    print("papersorted entries", len(entries))
    return entries


def build():
    pg, code_name, code_semesters = paperguides()
    if len(pg) < MIN_PAPERGUIDES:
        raise RuntimeError(f"paperguides only {len(pg)} (<{MIN_PAPERGUIDES}) - abort, old index kept")
    ps = papersorted(code_name, code_semesters, program_semesters())
    if len(ps) < MIN_PAPERSORTED:
        raise RuntimeError(f"papersorted only {len(ps)} (<{MIN_PAPERSORTED}) - abort, old index kept")
    # Prefer PaperSorted full papers (subjective first, objective appended)
    # over the PaperGuides copy of the same exam (objective/MCQ first, which
    # looks MCQ-only). Drop the PaperGuides duplicate, keep its metadata.
    pg_by = collections.defaultdict(list)
    for e in pg:
        pg_by[(e["code"], e["year"])].append(e)
    dropped_pg, dupes, seen = set(), 0, set()
    kept_ps = []
    for e in sorted(ps, key=lambda x: len(x["pdf"])):
        key = (e["code"], e["year"], e["type"], tuple(sorted(e["_months"])), "compart" if "compart" in e["session"].lower() else "back" if "back" in e["session"].lower() else "")
        if e["pdf"] in seen or (e["type"] == "end-semester" and e["_months"] and key in seen):
            continue
        seen.add(e["pdf"]); seen.add(key)
        kept_ps.append(e)
        if e["type"] == "end-semester" and e["_months"]:
            for p in pg_by.get((e["code"], e["year"]), []):
                if id(p) not in dropped_pg and e["_months"] & p["_months"]:
                    dropped_pg.add(id(p)); dupes += 1
                    if e["name"] == e["code"] and p["name"] != p["code"]:
                        e["name"] = p["name"]
                    if e["semester"] is None:
                        e["semester"] = p["semester"]
    merged = [e for e in pg if id(e) not in dropped_pg] + kept_ps
    print("paperguides dupes dropped for papersorted full", dupes)
    for e in merged:
        e.pop("_months", None)
    rank = {"full": 0, "full-objective-first": 1, "internal": 2}
    merged.sort(key=lambda e: (-e["year"], rank.get(e.get("kind"), 1), e["code"], e["session"]))
    return merged


def validate(entries):
    pdfs = [e["pdf"] for e in entries]
    assert len(pdfs) == len(set(pdfs)), "duplicate pdf urls"
    for e in entries:
        assert e["code"] and e["name"] and 1990 <= e["year"] <= 2100 and e["pdf"].startswith("https://"), e
        assert e["semester"] is None or 1 <= e["semester"] <= 10, e


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--output", default="ku-questions.json")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--force", action="store_true", help="bypass shrink guard (manual only)")
    a = ap.parse_args()
    try:
        entries = build()
        validate(entries)
    except Exception as e:
        print("ABORT:", e)
        return 2
    old = []
    if os.path.exists(a.output):
        try:
            old = json.load(open(a.output))
        except Exception:
            old = []
    print(f"old={len(old)} new={len(entries)} subjects={len({e['code'] for e in entries})}")
    print("by year", dict(sorted(collections.Counter(e["year"] for e in entries).items())))
    if not a.force and (len(entries) < MIN_TOTAL or (old and len(entries) < SHRINK_FLOOR * len(old))):
        print(f"ABORT shrink guard: new {len(entries)} vs old {len(old)} - old index kept")
        return 2
    new_json = json.dumps(entries, ensure_ascii=False, separators=(",", ":"))
    if old and json.dumps(old, ensure_ascii=False, separators=(",", ":")) == new_json:
        print("no change - file untouched")
        return 0
    if a.dry_run:
        print("dry-run - not writing")
        return 0
    tmp = a.output + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(new_json)
    os.replace(tmp, a.output)
    print("wrote", a.output, os.path.getsize(a.output), "bytes")
    return 0


if __name__ == "__main__":
    sys.exit(main())
