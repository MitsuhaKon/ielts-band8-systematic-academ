#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
validate_data.py — Strict SCHEMA_CONTRACT.md validator for Tier-1 Data Engineering deliverables.
Validates:
  - x:\\IELTS\\data\\github_sources.json
  - x:\\IELTS\\data\\vocab_catalog.json
  - x:\\IELTS\\data\\vocab\\<bookId>.json (all 13 wordbooks)
  - x:\\IELTS\\data\\synonyms_master.json
"""

import json
from pathlib import Path

ROOT_DIR = Path(r"x:\IELTS")
DATA_DIR = ROOT_DIR / "data"
VOCAB_DIR = DATA_DIR / "vocab"

EXPECTED_BOOKS = [
    "stage0_highschool",
    "stage1_cet4",
    "stage1_cet6_highfreq",
    "stage1_phrases",
    "stage2_ielts_bible",
    "stage2_listening_807",
    "stage2_listening_scenes",
    "stage2_oral_900",
    "stage3_reading_538",
    "stage3_wanglu_corpus",
    "stage3_awl_academic",
    "stage4_ielts_real_high",
    "stage4_ielts_7000_adv",
]


def main() -> None:
    # 1. Validate github_sources.json
    gs_path = DATA_DIR / "github_sources.json"
    with gs_path.open(encoding="utf-8") as f:
        gs = json.load(f)
    assert isinstance(gs.get("generatedAt"), str) and gs["generatedAt"]
    assert isinstance(gs.get("totalUniqueWords"), int) and gs["totalUniqueWords"] > 10000
    assert isinstance(gs.get("totalEntriesAcrossBooks"), int) and gs["totalEntriesAcrossBooks"] > 30000
    repos = gs.get("repositories", [])
    assert len(repos) == 8, f"Expected 8 repos, got {len(repos)}"
    for r in repos:
        for k in ["id", "repo", "url", "license", "stars", "usage", "localRawPath"]:
            assert k in r and r[k] != "", f"Missing {k} in repo {r}"
        assert (ROOT_DIR / r["localRawPath"]).exists(), f"Missing raw path {r['localRawPath']}"

    # 2. Validate vocab_catalog.json & 13 wordbooks
    cat_path = DATA_DIR / "vocab_catalog.json"
    with cat_path.open(encoding="utf-8") as f:
        cat = json.load(f)
    books = cat.get("books", [])
    assert [b["id"] for b in books] == EXPECTED_BOOKS, "Book IDs or order mismatch!"

    total_entries = 0
    total_size_bytes = gs_path.stat().st_size + cat_path.stat().st_size
    print("=== 13 ENRICHED WORDBOOKS SUMMARY ===")
    for b in books:
        for k in ["id", "title", "stage", "targetBand", "category", "sourceRepo", "description", "wordCount", "file"]:
            assert k in b and (b[k] != "" or b[k] == 0), f"Missing {k} in catalog {b}"
        bf = ROOT_DIR / b["file"]
        assert bf.exists(), f"Missing book file {bf}"
        fsize = bf.stat().st_size
        total_size_bytes += fsize
        with bf.open(encoding="utf-8") as f:
            entries = json.load(f)
        assert isinstance(entries, list) and len(entries) == b["wordCount"] and len(entries) > 0
        total_entries += len(entries)

        seen_ids = set()
        for e in entries:
            for ek in ["id", "word", "ukphone", "usphone", "trans", "pos", "phrases", "sentences", "tags", "chapter"]:
                assert ek in e, f"Missing {ek} in {b['id']} entry {e}"
            assert e["id"] not in seen_ids, f"Duplicate id {e['id']}"
            seen_ids.add(e["id"])
            assert isinstance(e["word"], str) and e["word"].strip()
            assert isinstance(e["ukphone"], str) and isinstance(e["usphone"], str)
            assert isinstance(e["trans"], list) and len(e["trans"]) >= 1 and all(isinstance(t, str) and t.strip() for t in e["trans"])
            assert isinstance(e["pos"], str)
            assert isinstance(e["phrases"], list) and all(
                isinstance(p, dict) and p.get("en") and p.get("zh") for p in e["phrases"]
            )
            assert isinstance(e["sentences"], list) and all(
                isinstance(s, dict) and s.get("en") and s.get("zh") for s in e["sentences"]
            )
            assert isinstance(e["tags"], list) and len(e["tags"]) >= 1
            assert isinstance(e["chapter"], str) and e["chapter"].strip()

        chapters = len({e["chapter"] for e in entries})
        ph_cnt = sum(1 for e in entries if e["phrases"])
        st_cnt = sum(1 for e in entries if e["sentences"])
        ip_cnt = sum(1 for e in entries if e["ukphone"])
        print(
            f"  {b['id']:<24} | Stage {b['stage']} | {len(entries):>5} entries | "
            f"{chapters:>3} chaps | IPA:{ip_cnt:>5} | Phrases:{ph_cnt:>5} | Sents:{st_cnt:>5} | {fsize/1024:>7.1f} KB"
        )

    assert total_entries == gs["totalEntriesAcrossBooks"]

    # 3. Validate synonyms_master.json
    syn_path = DATA_DIR / "synonyms_master.json"
    syn_size = syn_path.stat().st_size
    total_size_bytes += syn_size
    with syn_path.open(encoding="utf-8") as f:
        syn = json.load(f)
    groups = syn.get("groups", [])
    assert isinstance(groups, list) and len(groups) >= 125, f"Expected >=125 groups, got {len(groups)}"
    seen_syn_ids = set()
    cat_counts: dict[str, int] = {}
    for g in groups:
        for gk in ["id", "category", "basicWord", "meaning", "band6", "band75", "band85", "cambridgeParaphrase", "usageNote"]:
            assert gk in g and g[gk], f"Missing/empty {gk} in {g}"
        assert g["id"] not in seen_syn_ids, f"Duplicate syn id {g['id']}"
        seen_syn_ids.add(g["id"])
        cat_counts[g["category"]] = cat_counts.get(g["category"], 0) + 1
        for bk in ["band6", "band75", "band85"]:
            assert isinstance(g[bk], list) and len(g[bk]) >= 2
        cp = g["cambridgeParaphrase"]
        assert isinstance(cp, dict) and cp.get("questionText") and cp.get("passageText")

    print("\n=== SYNONYMS_MASTER.JSON SUMMARY ===")
    print(f"  Total Groups: {len(groups)} ({syn_size/1024:.1f} KB)")
    for c, cnt in cat_counts.items():
        print(f"    - {c}: {cnt} groups")

    print("\n=== SAMPLE VERIFICATION ===")
    with (VOCAB_DIR / "stage0_highschool.json").open(encoding="utf-8") as f:
        s0 = json.load(f)[0]
    print("  stage0_highschool[0]:", json.dumps(s0, ensure_ascii=False))
    print("  synonyms_master[0]:  ", json.dumps(groups[0], ensure_ascii=False))
    print(
        f"\nALL 16 JSON FILES VALIDATED 100% AGAINST SCHEMA_CONTRACT.md! "
        f"Total Entries: {total_entries:,} | Unique Words: {gs['totalUniqueWords']:,} | Total Disk Size: {total_size_bytes/(1024*1024):.2f} MB"
    )


if __name__ == "__main__":
    main()
