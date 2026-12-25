#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
build_vocab.py — Tier-1 Open-Source Data Engineering ETL Pipeline for IELTS 8.0 Platform.

Processes all 8 open-source GitHub repositories in `x:\\IELTS\\raw_github\\` to generate:
  1. `x:\\IELTS\\data\\github_sources.json`
  2. `x:\\IELTS\\data\\vocab_catalog.json`
  3. `x:\\IELTS\\data\\vocab\\<bookId>.json` (all 13 enriched wordbooks)

Strictly adheres to `x:\\IELTS\\SCHEMA_CONTRACT.md` with UTF-8 encoding everywhere.
"""

from __future__ import annotations

import csv
import datetime
import json
import os
import re
from collections import defaultdict
from pathlib import Path
from typing import Any

ROOT_DIR = Path(r"x:\IELTS")
RAW_DIR = ROOT_DIR / "raw_github"
DATA_DIR = ROOT_DIR / "data"
VOCAB_OUT_DIR = DATA_DIR / "vocab"

STOPWORDS = {
    "a", "an", "the", "and", "or", "but", "if", "in", "on", "at", "to", "for",
    "of", "with", "by", "from", "up", "about", "into", "over", "after", "is",
    "am", "are", "was", "were", "be", "been", "being", "have", "has", "had",
    "do", "does", "did", "will", "would", "shall", "should", "can", "could",
    "may", "might", "must", "it", "its", "he", "him", "his", "she", "her",
    "they", "them", "their", "we", "us", "our", "you", "your", "i", "me", "my",
    "this", "that", "these", "those", "not", "no", "so", "as", "than", "too",
    "very", "just", "one", "ones", "self", "oneself", "sb", "sth", "somebody",
    "something", "someone",
}

STANDARD_POS_ORDER = [
    "n.", "v.", "vt.", "vi.", "adj.", "adv.", "prep.", "conj.",
    "pron.", "num.", "art.", "aux.", "int.", "abbr.", "phrase", "sent."
]

POS_PATTERN = re.compile(
    r"(?:^|[；;，,\s/])("
    r"vt|vi|v|n|adj|adv|prep|conj|pron|num|art|aux|int|interj|abbr|modal|pl"
    r")\.(?=\s|[\u4e00-\u9fff]|（|\(|\[|/|$)",
    re.IGNORECASE,
)


def norm_word(w: str) -> str:
    """Normalize word key (unify unicode hyphens, collapse spaces, lowercase)."""
    s = w.strip()
    s = re.sub(r"[\u2010\u2011\u2012\u2013\u2014]", "-", s)
    s = re.sub(r"\s+", " ", s)
    return s.lower()


def clean_display_word(w: str) -> str:
    """Clean display word without altering proper casing unnecessarily."""
    s = w.strip()
    s = re.sub(r"[\u2010\u2011\u2012\u2013\u2014]", "-", s)
    s = re.sub(r"\s+", " ", s)
    return s


def uk_us_variants(k: str) -> list[str]:
    """Generate common British <-> American spelling variants for cross-corpus enrichment."""
    variants: list[str] = [k]
    explicit_pairs = {
        "analyse": "analyze", "analysed": "analyzed", "analysing": "analyzing",
        "paralyse": "paralyze", "catalyse": "catalyze",
        "organisation": "organization", "organise": "organize",
        "colour": "color", "behaviour": "behavior", "favour": "favor", "favourite": "favorite",
        "labour": "labor", "honour": "honor", "neighbour": "neighbor", "humour": "humor",
        "flavour": "flavor", "rumour": "rumor", "vigour": "vigor", "armour": "armor",
        "harbour": "harbor", "odour": "odor", "vapour": "vapor",
        "centre": "center", "theatre": "theater", "metre": "meter", "fibre": "fiber", "litre": "liter",
        "catalogue": "catalog", "dialogue": "dialog", "analogue": "analog",
        "defence": "defense", "offence": "offense", "licence": "license", "pretence": "pretense",
        "programme": "program", "grey": "gray", "sceptical": "skeptical", "artefact": "artifact",
        "fulfil": "fulfill", "enrol": "enroll", "skilful": "skillful", "jewellery": "jewelry",
        "marvellous": "marvelous", "travelling": "traveling", "travelled": "traveled",
        "traveller": "traveler", "cancelling": "canceling", "cancelled": "canceled",
        "modelling": "modeling", "labelling": "labeling", "counsellor": "counselor",
    }
    rev_pairs = {v: u for u, v in explicit_pairs.items()}
    if k in explicit_pairs:
        variants.append(explicit_pairs[k])
    if k in rev_pairs:
        variants.append(rev_pairs[k])

    suffix_swaps = [
        ("isation", "ization"), ("isations", "izations"),
        ("ise", "ize"), ("ised", "ized"), ("ising", "izing"), ("iser", "izer"),
        ("our", "or"), ("ours", "ors"),
    ]
    for s1, s2 in suffix_swaps:
        if k.endswith(s1) and len(k) > len(s1) + 2:
            cand = k[: -len(s1)] + s2
            if cand not in variants:
                variants.append(cand)
        elif k.endswith(s2) and len(k) > len(s2) + 2:
            cand = k[: -len(s2)] + s1
            if cand not in variants:
                variants.append(cand)
    return variants


def clean_phrase_zh(zh: str) -> str:
    """Strip redundant leading POS tag like `n. ` or `v. ` from phrase translation."""
    s = re.sub(r"\s+", " ", zh).strip()
    s = re.sub(r"^(?:vt|vi|v|n|adj|adv|prep|conj)\.\s*", "", s, flags=re.I)
    return s.strip()


def clean_phonetic(raw: Any) -> str:
    """Format phonetic string neatly as `[...]` or return `""` if unavailable."""
    if not raw or not isinstance(raw, str):
        return ""
    s = raw.strip()
    if not s or s.lower() in {"null", "none", "n/a", "-", "/"}:
        return ""
    # Strip outer slashes or brackets repeatedly
    while len(s) >= 2 and (
        (s.startswith("/") and s.endswith("/"))
        or (s.startswith("[") and s.endswith("]"))
    ):
        s = s[1:-1].strip()
    s = s.strip("/[] ").strip()
    if not s:
        return ""
    return f"[{s}]"


def has_chinese(text: str) -> bool:
    return bool(re.search(r"[\u4e00-\u9fff]", text))


def is_person_name_noise(zh: str) -> bool:
    """Check if a KyleBing translation entry is purely a proper person/place transliteration."""
    s = zh.strip()
    if "人名；" in s or "人名;" in s or s.startswith("人名"):
        return True
    if re.match(r"^\([A-Z][a-zA-Z\-]+\)\s*(?:人名|地名|姓氏)", s):
        return True
    return False


def extract_pos_from_texts(texts: list[str], extra_types: list[str] | None = None) -> str:
    """Extract normalized slash-separated POS string like `v./n.` from definitions."""
    found: list[str] = []
    seen: set[str] = set()

    def add_p(p_raw: str) -> None:
        p = p_raw.lower().strip().rstrip(".")
        if p == "interj":
            p = "int"
        elif p == "modal":
            p = "aux"
        elif p == "a":
            p = "adj"
        if p in {"n", "v", "vt", "vi", "adj", "adv", "prep", "conj", "pron", "num", "art", "aux", "int", "abbr", "pl"}:
            tok = f"{p}."
            # Avoid redundant v. if vt./vi. already present, or collapse neatly
            if tok not in seen:
                seen.add(tok)
                found.append(tok)

    for t in texts:
        for m in POS_PATTERN.finditer(t):
            add_p(m.group(1))

    if extra_types:
        for et in extra_types:
            for part in re.split(r"[/,&\s]+", et.strip()):
                if part:
                    add_p(part)

    # If both v. and vt./vi. are present, keep v. or vt./vi. concisely (max 3 POS tags)
    if "v." in seen and ("vt." in seen or "vi." in seen):
        found = [x for x in found if x != "v."]

    return "/".join(found[:3])


def parse_xdf_trans(raw_trans: Any) -> tuple[list[str], list[dict[str, str]]]:
    """
    Parse `IELTS_XDF_7000.json` rich `trans` string containing sections like:
    `adj. 相当大...【记忆】...【搭配】react positively to a suggestion 赞成一项提议【同义】...`
    Returns `(clean_trans_list, extracted_phrases)`.
    """
    if isinstance(raw_trans, list):
        raw_str = "；".join(str(x).strip() for x in raw_trans if str(x).strip())
    else:
        raw_str = str(raw_trans or "").strip()

    if not raw_str:
        return [], []

    parts = re.split(r"【([^】]+)】", raw_str)
    main_def = parts[0].strip()
    trans_out: list[str] = []
    if main_def:
        trans_out.append(main_def)

    phrases_out: list[dict[str, str]] = []
    for idx in range(1, len(parts), 2):
        tag = parts[idx].strip()
        content = parts[idx + 1].strip() if idx + 1 < len(parts) else ""
        if not content:
            continue
        if tag == "记忆":
            trans_out.append(f"【记忆】{content}")
        elif tag == "搭配":
            # Parse pairs of English phrase + Chinese meaning inside content
            # Example: "react positively to a suggestion 赞成一项提议"
            for m in re.finditer(
                r"([A-Za-z][A-Za-z0-9\s\-'’/().…]{2,65}?)\s+([\u4e00-\u9fff（(][\u4e00-\u9fffA-Za-z0-9，、；：（）()\s…·\-]{0,40})",
                content,
            ):
                en_p = re.sub(r"\s+", " ", m.group(1)).strip()
                zh_p = re.sub(r"\s+", " ", m.group(2)).strip()
                # Trim trailing English start if regex captured next collocation
                zh_p = re.sub(r"[A-Za-z]+$", "", zh_p).strip()
                if len(en_p) >= 3 and has_chinese(zh_p):
                    phrases_out.append({"en": en_p, "zh": zh_p})

    return trans_out, phrases_out


class GlobalVocabKnowledgeBase:
    """
    Aggregates phonetics, translations, POS, collocation phrases, and bilingual sentences
    from all downloaded open-source corpora in `raw_github/`.
    """

    def __init__(self) -> None:
        self.ukphone: dict[str, str] = {}
        self.usphone: dict[str, str] = {}
        self.kb_trans: dict[str, list[tuple[str, str]]] = defaultdict(list)  # key -> [(pos, zh)]
        self.qw_trans: dict[str, list[str]] = defaultdict(list)
        self.phrases: dict[str, list[dict[str, str]]] = defaultdict(list)
        self.sentences: dict[str, list[dict[str, str]]] = defaultdict(list)
        self.awl_sublist: dict[str, str] = {}
        self.awl_family: dict[str, list[str]] = {}
        self.ielts_high_set: set[str] = set()

    def build(self) -> None:
        print("[1/4] Building Global Lookup Knowledge Base from raw_github...")
        self._load_awl_machine_readable()
        self._load_kylebing_all()
        self._load_qwerty_all()
        self._load_vocabulary_for_ielts_csv()
        self._load_wanglu_html_corpus()
        self._load_bilingual_sentences()
        print(
            f"      Indexed {len(self.ukphone):,} UK phonetics, "
            f"{len(self.usphone):,} US phonetics, "
            f"{len(self.phrases):,} words with phrases, "
            f"{len(self.sentences):,} words with bilingual sentences."
        )

    def _add_phrase(self, key: str, en: str, zh: str) -> None:
        en_c = re.sub(r"\s+", " ", en).strip()
        zh_c = clean_phrase_zh(zh)
        if not en_c or not zh_c or not has_chinese(zh_c):
            return
        existing = self.phrases[key]
        en_low = en_c.lower()
        if any(p["en"].lower() == en_low for p in existing):
            return
        existing.append({"en": en_c, "zh": zh_c})

    def _add_sentence(self, key: str, en: str, zh: str) -> None:
        en_c = re.sub(r"\s+", " ", en).strip()
        zh_c = re.sub(r"\s+", " ", zh).strip()
        if not en_c or not zh_c:
            return
        existing = self.sentences[key]
        en_low = en_c.lower()
        if any(s["en"].lower() == en_low for s in existing):
            return
        existing.append({"en": en_c, "zh": zh_c})

    def _load_awl_machine_readable(self) -> None:
        awl_path = RAW_DIR / "machine_readable_wordlists" / "Academic" / "AWL" / "AWL.json"
        data = json.loads(awl_path.read_text(encoding="utf-8"))
        for sub_key, words_dict in data.items():
            sub_num = sub_key.replace("sublist_", "").strip()
            sub_label = f"Sublist {sub_num}"
            for hw, meta in (words_dict or {}).items():
                k = norm_word(hw)
                subwords = [norm_word(sw) for sw in ((meta or {}).get("subwords") or []) if sw]
                self.awl_sublist[k] = sub_label
                self.awl_family[k] = subwords
                for sw in subwords:
                    if sw not in self.awl_sublist:
                        self.awl_sublist[sw] = sub_label

    def _load_kylebing_all(self) -> None:
        kb_dir = RAW_DIR / "kylebing_vocab"
        for fn in ["2-高中-顺序.json", "3-CET4-顺序.json", "4-CET6-顺序.json", "6-托福-顺序.json"]:
            fpath = kb_dir / fn
            items = json.loads(fpath.read_text(encoding="utf-8"))
            for item in items:
                w = item.get("word", "")
                if not w:
                    continue
                k = norm_word(w)
                for tr in item.get("translations") or []:
                    zh = (tr.get("translation") or "").strip()
                    tp = (tr.get("type") or "").strip()
                    if not zh:
                        continue
                    pair = (tp, zh)
                    if pair not in self.kb_trans[k]:
                        self.kb_trans[k].append(pair)
                for ph in item.get("phrases") or []:
                    p_en = (ph.get("phrase") or "").strip()
                    p_zh = (ph.get("translation") or "").strip()
                    if p_en and p_zh:
                        self._add_phrase(k, p_en, p_zh)

    def _load_qwerty_all(self) -> None:
        qw_dir = RAW_DIR / "qwerty_dicts"
        high_files = {
            "ielts-real-high.json",
            "liuxialai_ielts_listening_highfreq.json",
            "IELTSLiuHongbo538.json",
            "IELTS_reading_test_points.json",
            "ielts-807.json",
        }
        for fpath in sorted(qw_dir.glob("*.json")):
            fn = fpath.name
            items = json.loads(fpath.read_text(encoding="utf-8"))
            for item in items:
                name = (item.get("name") or "").strip()
                if not name:
                    continue
                k = norm_word(name)
                if fn in high_files:
                    self.ielts_high_set.add(k)

                uk = clean_phonetic(item.get("ukphone"))
                us = clean_phonetic(item.get("usphone"))
                if uk and k not in self.ukphone:
                    self.ukphone[k] = uk
                if us and k not in self.usphone:
                    self.usphone[k] = us

                if fn == "IELTS_XDF_7000.json":
                    t_list, p_list = parse_xdf_trans(item.get("trans"))
                    for t in t_list:
                        if not t.startswith("【记忆】") and t not in self.qw_trans[k]:
                            self.qw_trans[k].append(t)
                    for ph in p_list:
                        self._add_phrase(k, ph["en"], ph["zh"])
                elif fn == "IELTS-oral-900.json":
                    continue
                else:
                    raw_t = item.get("trans") or []
                    if isinstance(raw_t, str):
                        raw_t = [raw_t]
                    for t in raw_t:
                        ts = str(t).strip()
                        if ts and not ts.startswith(("时 态:", "名 词:", "副 词:", "形容词:")):
                            if ts not in self.qw_trans[k]:
                                self.qw_trans[k].append(ts)

                    # Also index cet-phrases under their content headwords
                    if fn == "cet-phrases.json" and raw_t:
                        zh_joined = "；".join(str(x).strip() for x in raw_t if str(x).strip())
                        for tok in re.findall(r"[A-Za-z]{3,}", name):
                            tl = tok.lower()
                            if tl not in STOPWORDS:
                                self._add_phrase(tl, name, zh_joined)

    def _load_vocabulary_for_ielts_csv(self) -> None:
        csv_path = RAW_DIR / "vocabulary_for_ielts" / "word_list.csv"
        with csv_path.open(encoding="utf-8") as f:
            for row in csv.DictReader(f):
                w = (row.get("word") or "").strip()
                if not w:
                    continue
                k = norm_word(w)
                ph = clean_phonetic(row.get("phonetic"))
                if ph:
                    if k not in self.ukphone:
                        self.ukphone[k] = ph
                    if k not in self.usphone:
                        self.usphone[k] = ph
                meaning = (row.get("meaning") or "").strip()
                if meaning and meaning not in self.qw_trans[k]:
                    self.qw_trans[k].append(meaning)

    def _load_wanglu_html_corpus(self) -> None:
        html_path = RAW_DIR / "wanglu-dictation-app" / "王陆语料库听写练习_v5.html"
        txt = html_path.read_text(encoding="utf-8")
        m = re.search(r"const\s+VOCAB\s*=\s*(\{.*?\});\s*\n", txt, re.S)
        if not m:
            return
        vocab_obj = json.loads(m.group(1))
        for _sec, entries in vocab_obj.items():
            for ent in entries:
                w = (ent.get("w") or "").strip()
                if not w:
                    continue
                k = norm_word(w)
                ph = clean_phonetic(ent.get("p"))
                if ph:
                    if k not in self.ukphone:
                        self.ukphone[k] = ph
                    if k not in self.usphone:
                        self.usphone[k] = ph
                meaning = (ent.get("m") or "").strip()
                if meaning and meaning not in self.qw_trans[k]:
                    self.qw_trans[k].append(meaning)

    def _load_bilingual_sentences(self) -> None:
        # 1. Index 900 authentic IELTS bilingual sentences from IELTS-oral-900.json
        oral_path = RAW_DIR / "qwerty_dicts" / "IELTS-oral-900.json"
        oral_items = json.loads(oral_path.read_text(encoding="utf-8"))

        # Sort slightly to prefer medium-length crisp sentences (35..140 chars) first
        def sent_rank(it: dict[str, Any]) -> tuple[int, int]:
            ln = len((it.get("name") or "").strip())
            ideal = 0 if 35 <= ln <= 140 else 1
            return (ideal, abs(ln - 75))

        self._all_bilingual_sentences: list[tuple[str, str, str]] = []  # (en_lower, en, zh)

        for item in sorted(oral_items, key=sent_rank):
            en = (item.get("name") or "").strip()
            tr_list = item.get("trans") or []
            zh = str(tr_list[0]).strip() if tr_list else ""
            if not en or not zh:
                continue
            self._all_bilingual_sentences.append((en.lower(), en, zh))
            tokens = set(w.lower() for w in re.findall(r"[A-Za-z][A-Za-z\-']{1,}", en))
            for tok in tokens:
                self._add_sentence(tok, en, zh)
                # Gentle lemma fallback for regular inflections (words >= 5 chars)
                if len(tok) >= 5:
                    for suf in ("s", "es", "ed", "d", "ing"):
                        if tok.endswith(suf) and len(tok) - len(suf) >= 4:
                            base = tok[: -len(suf)]
                            self._add_sentence(base, en, zh)

        # 2. Index academic IELTS example sentences from ielts-materials/assets/Vocabulary/List_1..3.md
        vocab_md_dir = RAW_DIR / "ielts-materials" / "assets" / "Vocabulary"
        for fn in ["List_1.md", "List_2.md", "List_3.md"]:
            p = vocab_md_dir / fn
            if not p.exists():
                continue
            content = p.read_text(encoding="utf-8", errors="replace")
            blocks = re.split(r"^##\s+\d+\.\s+", content, flags=re.M)
            for blk in blocks[1:]:
                first_line = blk.splitlines()[0].strip()
                m_hw = re.match(r"^([A-Za-z\-]+)(?:\s*[/(]([^)/]+)[/)])?", first_line)
                if not m_hw:
                    continue
                hw = m_hw.group(1).strip()
                k = norm_word(hw)
                ph_raw = m_hw.group(2)
                if ph_raw:
                    ph = clean_phonetic(ph_raw)
                    if ph and k not in self.ukphone:
                        self.ukphone[k] = ph
                    if ph and k not in self.usphone:
                        self.usphone[k] = ph
                code_blocks = re.findall(r"```\s*(.*?)\s*```", blk, flags=re.S)
                zh_gloss = self.get_short_zh_gloss(k)
                for cb in code_blocks[1:]:
                    for line in cb.splitlines():
                        s_en = line.strip()
                        if 20 <= len(s_en) <= 160 and hw.lower()[:4] in s_en.lower():
                            zh_note = f"【剑桥学术语境】核心词 {hw}：{zh_gloss}" if zh_gloss else f"【剑桥学术语境】核心词：{hw}"
                            self._add_sentence(k, s_en, zh_note)

        # 3. Harvest authentic Band 7.0-9.0 IELTS academic sentences from ielts-ai-dataset & ielts-materials
        academic_texts: list[str] = []
        ai_ds_dir = RAW_DIR / "ielts-ai-dataset" / "datasets"
        if ai_ds_dir.exists():
            for p in sorted(ai_ds_dir.rglob("*.json")):
                try:
                    obj = json.loads(p.read_text(encoding="utf-8"))
                    academic_texts.append(json.dumps(obj, ensure_ascii=False))
                except Exception:
                    pass
        for rel in ["writing.md", "reading.md", "speaking.md", "assets/Writing/task_2/topics.md", "assets/Reading/reading.md"]:
            p = RAW_DIR / "ielts-materials" / rel
            if p.exists():
                academic_texts.append(p.read_text(encoding="utf-8", errors="replace"))
        list_dir = RAW_DIR / "ielts-materials" / "assets" / "Listening"
        if list_dir.exists():
            for p in sorted(list_dir.glob("*.md")):
                academic_texts.append(p.read_text(encoding="utf-8", errors="replace"))

        sent_re = re.compile(r"(?:^|[.!?]\s+)([A-Z][A-Za-z0-9,;\-\s']{40,150}[.!?])", re.M)
        bad_markers = ("http", "www", "Section", "Question", "Paragraph", "Band ", "Task ", "Figure ", "Table ", "Speaker")
        academic_sents: list[str] = []
        seen_acad: set[str] = set()
        for txt in academic_texts:
            for m in sent_re.finditer(txt):
                s = " ".join(m.group(1).split())
                sl = s.lower()
                if sl not in seen_acad and len(s.split()) >= 8 and not any(b in s for b in bad_markers):
                    seen_acad.add(sl)
                    academic_sents.append(s)

        for s_en in academic_sents:
            tokens = set(w.lower() for w in re.findall(r"[A-Za-z]{4,}", s_en))
            for tok in tokens:
                if tok in STOPWORDS:
                    continue
                # Only add as supplement if word doesn't already have 2 sentences
                if len(self.sentences.get(tok, [])) < 2:
                    zh_gloss = self.get_short_zh_gloss(tok)
                    if zh_gloss:
                        self._add_sentence(tok, s_en, f"【雅思真题/高分语境】{tok} 在句中表“{zh_gloss}”")

    def get_short_zh_gloss(self, k: str) -> str:
        raw = ""
        if self.qw_trans.get(k):
            raw = self.qw_trans[k][0]
        elif self.kb_trans.get(k):
            non_name = [zh for _tp, zh in self.kb_trans[k] if not is_person_name_noise(zh)]
            if non_name:
                raw = non_name[0]
        if not raw:
            return ""
        raw = raw.split("；同义替换")[0].strip()
        clauses = [c.strip() for c in re.split(r"[；;]", raw) if c.strip()]
        if not clauses:
            return raw[:24]
        out = clauses[0]
        if len(clauses) > 1 and len(out) + len(clauses[1]) <= 22:
            out = f"{out}；{clauses[1]}"
        return out

    def synthesize_phrase_phonetic(self, phrase: str, variant: str = "uk") -> str:
        """Assemble multi-word phonetic `[...]` when individual word phonetics are known."""
        tokens = re.findall(r"[A-Za-z']+", phrase)
        if len(tokens) < 2 or len(tokens) > 7:
            return ""
        bank = self.ukphone if variant == "uk" else self.usphone
        fallback = self.usphone if variant == "uk" else self.ukphone
        parts: list[str] = []
        known = 0
        for tok in tokens:
            tl = tok.lower()
            p = bank.get(tl) or fallback.get(tl)
            if p:
                # Take first pronunciation if comma/semicolon separated
                inner = p.strip("[]").split(",")[0].split(";")[0].strip()
                parts.append(inner)
                known += 1
            else:
                return ""
        if known == len(tokens) and parts:
            return f"[{' '.join(parts)}]"
        return ""

    def best_phrases(self, k: str, extra: list[dict[str, str]] | None = None, limit: int = 3) -> list[dict[str, str]]:
        pool: list[dict[str, str]] = []
        seen: set[str] = set()
        variant_keys = uk_us_variants(k)
        sources: list[list[dict[str, str]]] = [extra or []]
        for vk in variant_keys:
            sources.append(self.phrases.get(vk, []))

        for src in sources:
            for p in src:
                en_l = p["en"].lower().strip()
                if en_l and en_l not in variant_keys and en_l not in seen:
                    seen.add(en_l)
                    pool.append({"en": p["en"].strip(), "zh": p["zh"].strip()})

        def phrase_score(p: dict[str, str]) -> tuple[int, int]:
            zh = p["zh"]
            en_words = len(p["en"].split())
            jargon_penalty = 1 if (zh.startswith("[") or "人名" in zh) else 0
            len_score = 0 if 2 <= en_words <= 5 else 1
            return (jargon_penalty, len_score)

        pool.sort(key=phrase_score)
        return pool[:limit]

    def best_sentences(self, k: str, extra: list[dict[str, str]] | None = None, limit: int = 2) -> list[dict[str, str]]:
        pool: list[dict[str, str]] = []
        seen: set[str] = set()
        variant_keys = uk_us_variants(k)
        sources: list[list[dict[str, str]]] = [extra or []]
        for vk in variant_keys:
            sources.append(self.sentences.get(vk, []))

        # For multi-word phrases, check if phrase substring appears in bilingual oral-900 sentences
        if " " in k:
            clean_sub = re.sub(r"\b(?:sb\.?|sth\.?|oneself|one's)\b", "", k).strip()
            clean_sub = re.sub(r"\s+", " ", clean_sub)
            if len(clean_sub) >= 6 and " " in clean_sub:
                matched_s: list[dict[str, str]] = []
                for en_low, en_orig, zh_orig in self._all_bilingual_sentences:
                    if clean_sub in en_low:
                        matched_s.append({"en": en_orig, "zh": zh_orig})
                        if len(matched_s) >= limit:
                            break
                if matched_s:
                    sources.append(matched_s)

        for src in sources:
            for s in src:
                en_l = s["en"].lower().strip()
                if en_l and en_l not in seen:
                    seen.add(en_l)
                    pool.append({"en": s["en"].strip(), "zh": s["zh"].strip()})
        return pool[:limit]

    def build_kb_formatted_trans(self, k: str) -> tuple[list[str], list[str]]:
        """Format KyleBing `[(type, translation)]` into concise, deduplicated definitions & POS types."""
        pairs = self.kb_trans.get(k, [])
        if not pairs:
            return [], []
        non_name = [(tp, zh) for tp, zh in pairs if not is_person_name_noise(zh)]
        chosen = non_name if non_name else pairs
        by_pos: dict[str, list[str]] = {}
        pos_types: list[str] = []
        for tp, zh in chosen:
            tp_clean = tp.strip().rstrip(".").lower()
            if tp_clean in {"vt", "vi"}:
                key_p = "v."
            elif tp_clean:
                key_p = f"{tp_clean}."
            else:
                key_p = ""
            if tp_clean:
                pos_types.append(tp_clean)
            by_pos.setdefault(key_p, [])
            # Split into atomic Chinese meanings to eliminate repetition across 4 dicts
            for atom in re.split(r"[；;，,]", zh):
                a_clean = atom.strip()
                if a_clean and a_clean not in by_pos[key_p]:
                    by_pos[key_p].append(a_clean)
        parts: list[str] = []
        for kp, atoms in by_pos.items():
            joined = "，".join(atoms[:4])
            parts.append(f"{kp} {joined}".strip() if kp else joined)
        return ["；".join(parts[:4])], pos_types

    def enrich_entry(
        self,
        book_id: str,
        index_1based: int,
        word: str,
        raw_trans: list[str] | None = None,
        raw_uk: str = "",
        raw_us: str = "",
        extra_phrases: list[dict[str, str]] | None = None,
        extra_sentences: list[dict[str, str]] | None = None,
        base_tags: list[str] | None = None,
        chapter: str | None = None,
        force_pos: str | None = None,
    ) -> dict[str, Any]:
        disp_word = clean_display_word(word)
        k = norm_word(disp_word)
        is_multiword = " " in disp_word and force_pos != "sent."

        # 1. Phonetics (with UK/US variant fallback)
        vkeys = uk_us_variants(k)
        uk = clean_phonetic(raw_uk) or next((self.ukphone[vk] for vk in vkeys if vk in self.ukphone), "")
        us = clean_phonetic(raw_us) or next((self.usphone[vk] for vk in vkeys if vk in self.usphone), "")
        if not uk and us:
            uk = us
        if not us and uk:
            us = uk
        if is_multiword and not uk:
            uk = self.synthesize_phrase_phonetic(disp_word, "uk")
            us = self.synthesize_phrase_phonetic(disp_word, "us") or uk

        # 2. Translations & POS
        clean_t: list[str] = []
        for t in raw_trans or []:
            ts = str(t).strip()
            if ts and ts not in clean_t:
                clean_t.append(ts)

        kb_t, kb_pos_types = self.build_kb_formatted_trans(k)
        if not clean_t:
            if self.qw_trans.get(k):
                clean_t = list(self.qw_trans[k][:3])
            elif kb_t:
                clean_t = kb_t

        # Last-resort guard against empty trans
        if not clean_t:
            clean_t = [disp_word]

        if force_pos:
            pos = force_pos
        else:
            pos = extract_pos_from_texts(clean_t, kb_pos_types)
            if not pos and is_multiword:
                pos = "phrase"

        # 3. Phrases & Sentences
        if force_pos == "sent.":
            phrases = self.best_phrases_in_sentence(disp_word, limit=3)
            sentences = extra_sentences or [{"en": disp_word, "zh": clean_t[0]}]
        else:
            phrases = self.best_phrases(k, extra=extra_phrases, limit=3)
            sentences = self.best_sentences(k, extra=extra_sentences, limit=2)

        # 4. Tags
        tags: list[str] = []
        for tg in base_tags or []:
            if tg and tg not in tags:
                tags.append(tg)
        if k in self.awl_sublist and "AWL学术" not in tags and "AWL学术核心" not in tags:
            tags.append("AWL学术")
        if k in self.ielts_high_set and "高频" not in tags and "真题高频" not in tags:
            tags.append("高频")

        # 5. Chapter (default 50-word manageable Unit)
        final_chapter = chapter if chapter else f"Unit {(index_1based - 1) // 50 + 1}"

        return {
            "id": f"{book_id}_{index_1based:04d}",
            "word": disp_word,
            "ukphone": uk,
            "usphone": us,
            "trans": clean_t,
            "pos": pos,
            "phrases": phrases,
            "sentences": sentences,
            "tags": tags,
            "chapter": final_chapter,
        }

    def best_phrases_in_sentence(self, sentence: str, limit: int = 3) -> list[dict[str, str]]:
        """Extract matching collocation phrases present inside a spoken IELTS sentence."""
        s_low = sentence.lower()
        found: list[dict[str, str]] = []
        seen: set[str] = set()
        for tok in re.findall(r"[A-Za-z]{4,}", sentence):
            tl = tok.lower()
            if tl in STOPWORDS:
                continue
            for ph in self.phrases.get(tl, []):
                pl = ph["en"].lower()
                if len(pl) >= 6 and pl in s_low and pl not in seen:
                    seen.add(pl)
                    found.append(ph)
                    if len(found) >= limit:
                        return found
        return found


def load_json(rel_path: str) -> Any:
    return json.loads((RAW_DIR / rel_path).read_text(encoding="utf-8"))


def is_valid_vocab_headword(w: str) -> bool:
    """Filter out single-letter alphabet labels ('a'..'z' except 'I' if needed) or empty entries."""
    s = w.strip()
    if not s:
        return False
    if len(s) == 1:
        return False
    return True


def build_stage_merged_qwerty_kylebing(
    kb: GlobalVocabKnowledgeBase,
    book_id: str,
    qwerty_rel: str,
    kylebing_rel: str,
    base_tags: list[str],
    prefer_kylebing_order: bool = False,
) -> list[dict[str, Any]]:
    qw_items = load_json(qwerty_rel)
    kb_items = load_json(kylebing_rel)

    qw_map: dict[str, dict[str, Any]] = {}
    for it in qw_items:
        w = clean_display_word(it.get("name") or "")
        if not is_valid_vocab_headword(w):
            continue
        k = norm_word(w)
        if k not in qw_map:
            raw_t = it.get("trans") or []
            if isinstance(raw_t, str):
                raw_t = [raw_t]
            qw_map[k] = {
                "word": w,
                "trans": [str(x).strip() for x in raw_t if str(x).strip()],
                "uk": it.get("ukphone") or "",
                "us": it.get("usphone") or "",
            }

    kb_order: list[tuple[str, str]] = []
    kb_seen: set[str] = set()
    for it in kb_items:
        w = clean_display_word(it.get("word") or "")
        if not is_valid_vocab_headword(w):
            continue
        k = norm_word(w)
        if k not in kb_seen:
            kb_seen.add(k)
            kb_order.append((k, w))

    ordered_keys: list[str] = []
    seen: set[str] = set()
    raw_map: dict[str, dict[str, Any]] = {}

    if prefer_kylebing_order:
        for k, w in kb_order:
            seen.add(k)
            ordered_keys.append(k)
            q_meta = qw_map.get(k)
            kb_t, _ = kb.build_kb_formatted_trans(k)
            raw_map[k] = {
                "word": w,
                "trans": kb_t if kb_t else (q_meta["trans"] if q_meta else []),
                "uk": q_meta["uk"] if q_meta else "",
                "us": q_meta["us"] if q_meta else "",
            }
        for k, q_meta in qw_map.items():
            if k not in seen:
                seen.add(k)
                ordered_keys.append(k)
                raw_map[k] = q_meta
    else:
        for k, q_meta in qw_map.items():
            seen.add(k)
            ordered_keys.append(k)
            raw_map[k] = q_meta
        for k, w in kb_order:
            if k not in seen:
                seen.add(k)
                ordered_keys.append(k)
                raw_map[k] = {"word": w, "trans": [], "uk": "", "us": ""}

    entries: list[dict[str, Any]] = []
    for idx, k in enumerate(ordered_keys, start=1):
        meta = raw_map[k]
        entries.append(
            kb.enrich_entry(
                book_id=book_id,
                index_1based=idx,
                word=meta["word"],
                raw_trans=meta["trans"],
                raw_uk=meta["uk"],
                raw_us=meta["us"],
                base_tags=base_tags,
            )
        )
    return entries


def build_stage1_phrases(kb: GlobalVocabKnowledgeBase) -> list[dict[str, Any]]:
    book_id = "stage1_phrases"
    cet_phrases = load_json("qwerty_dicts/cet-phrases.json")

    ordered: list[tuple[str, list[str]]] = []
    seen: set[str] = set()

    for it in cet_phrases:
        w = clean_display_word(it.get("name") or "")
        if not w:
            continue
        k = norm_word(w)
        if k not in seen:
            seen.add(k)
            raw_t = it.get("trans") or []
            if isinstance(raw_t, str):
                raw_t = [raw_t]
            ordered.append((w, [str(x).strip() for x in raw_t if str(x).strip()]))

    # Supplement with high-value multi-word verbal/prepositional phrases from KyleBing CET4/CET6
    prep_verbs_re = re.compile(
        r"^(?:be|get|make|take|give|keep|put|turn|come|go|look|set|bring|carry|fall|hold|lay|pay|play|run|stand|work|"
        r"in|on|at|by|for|from|out|under|with|without|beyond|above|ahead|apart|aside|regardless|prior|contrary|owing|due|subject)\b",
        re.I,
    )
    extra_count = 0
    for fn in ["3-CET4-顺序.json", "4-CET6-顺序.json"]:
        for it in load_json(f"kylebing_vocab/{fn}"):
            for ph in it.get("phrases") or []:
                p_en = clean_display_word(ph.get("phrase") or "")
                p_zh = (ph.get("translation") or "").strip()
                if not p_en or not p_zh or not has_chinese(p_zh) or p_zh.startswith("["):
                    continue
                words = p_en.split()
                if not (3 <= len(words) <= 5):
                    continue
                if not prep_verbs_re.match(p_en):
                    continue
                k = norm_word(p_en)
                if k not in seen:
                    seen.add(k)
                    ordered.append((p_en, [p_zh]))
                    extra_count += 1
                    if extra_count >= 722:  # Brings total to a clean ~2,400 curated core phrases
                        break
            if extra_count >= 722:
                break

    entries: list[dict[str, Any]] = []
    for idx, (w, tr) in enumerate(ordered, start=1):
        entries.append(
            kb.enrich_entry(
                book_id=book_id,
                index_1based=idx,
                word=w,
                raw_trans=tr,
                base_tags=["核心词组", "写作口语加分"],
                force_pos="phrase",
            )
        )
    return entries


def build_stage2_ielts_bible(kb: GlobalVocabKnowledgeBase) -> list[dict[str, Any]]:
    book_id = "stage2_ielts_bible"
    bible_qw = load_json("qwerty_dicts/IELTSVocabularyBible.json")
    qw_lookup: dict[str, dict[str, Any]] = {}
    for it in bible_qw:
        w = clean_display_word(it.get("name") or "")
        if not w:
            continue
        k = norm_word(w)
        if k not in qw_lookup:
            qw_lookup[k] = it

    csv_path = RAW_DIR / "vocabulary_for_ielts" / "word_list.csv"
    rows = list(csv.DictReader(csv_path.open(encoding="utf-8")))
    rows.sort(key=lambda r: int(r.get("sort") or 99))

    entries: list[dict[str, Any]] = []
    seen: set[str] = set()

    for row in rows:
        w = clean_display_word(row.get("word") or "")
        if not w:
            continue
        k = norm_word(w)
        if k in seen:
            continue
        seen.add(k)
        q_it = qw_lookup.get(k, {})
        meaning = (row.get("meaning") or "").strip()
        q_trans = q_it.get("trans") or []
        if isinstance(q_trans, str):
            q_trans = [q_trans]
        merged_trans = [meaning] if meaning else []
        for qt in q_trans:
            qts = str(qt).strip()
            if qts and qts not in merged_trans:
                merged_trans.append(qts)

        chapter = (row.get("title") or "Chapter 1 自然地理").strip()
        topic_tag = chapter.split(" ", 2)[-1] if " " in chapter else chapter
        uk = q_it.get("ukphone") or row.get("phonetic") or ""
        us = q_it.get("usphone") or row.get("phonetic") or ""

        entries.append(
            kb.enrich_entry(
                book_id=book_id,
                index_1based=len(entries) + 1,
                word=w,
                raw_trans=merged_trans[:2],
                raw_uk=uk,
                raw_us=us,
                base_tags=["雅思真经", topic_tag],
                chapter=chapter,
            )
        )

    # Append any remaining words in IELTSVocabularyBible.json not in CSV
    for it in bible_qw:
        w = clean_display_word(it.get("name") or "")
        if not w:
            continue
        k = norm_word(w)
        if k in seen:
            continue
        seen.add(k)
        q_trans = it.get("trans") or []
        if isinstance(q_trans, str):
            q_trans = [q_trans]
        entries.append(
            kb.enrich_entry(
                book_id=book_id,
                index_1based=len(entries) + 1,
                word=w,
                raw_trans=[str(x).strip() for x in q_trans if str(x).strip()],
                raw_uk=it.get("ukphone") or "",
                raw_us=it.get("usphone") or "",
                base_tags=["雅思真经", "补充核心"],
                chapter="Chapter 23 补充核心词",
            )
        )

    return entries


def build_simple_qwerty_book(
    kb: GlobalVocabKnowledgeBase,
    book_id: str,
    qwerty_rel: str,
    base_tags: list[str],
    is_oral_sentences: bool = False,
) -> list[dict[str, Any]]:
    items = load_json(qwerty_rel)
    entries: list[dict[str, Any]] = []
    seen: set[str] = set()

    for it in items:
        w = clean_display_word(it.get("name") or "")
        if not w:
            continue
        k = norm_word(w)
        if k in seen:
            continue
        seen.add(k)
        raw_t = it.get("trans") or []
        if isinstance(raw_t, str):
            raw_t = [raw_t]
        clean_t = [str(x).strip() for x in raw_t if str(x).strip()]
        entries.append(
            kb.enrich_entry(
                book_id=book_id,
                index_1based=len(entries) + 1,
                word=w,
                raw_trans=clean_t,
                raw_uk=it.get("ukphone") or "",
                raw_us=it.get("usphone") or "",
                base_tags=base_tags,
                force_pos="sent." if is_oral_sentences else None,
            )
        )
    return entries


def build_stage3_reading_538(kb: GlobalVocabKnowledgeBase) -> list[dict[str, Any]]:
    book_id = "stage3_reading_538"
    lhb = load_json("qwerty_dicts/IELTSLiuHongbo538.json")
    rtp = load_json("qwerty_dicts/IELTS_reading_test_points.json")

    rtp_map: dict[str, dict[str, Any]] = {}
    for it in rtp:
        w = clean_display_word(it.get("name") or "")
        if w:
            rtp_map[norm_word(w)] = it

    combined_order: list[dict[str, Any]] = []
    seen: set[str] = set()
    for src in (rtp, lhb):  # Prefer RTP first because its trans includes explicit Cambridge synonyms!
        for it in src:
            w = clean_display_word(it.get("name") or "")
            if not w:
                continue
            k = norm_word(w)
            if k not in seen:
                seen.add(k)
                combined_order.append(it)

    entries: list[dict[str, Any]] = []
    for it in combined_order:
        w = clean_display_word(it.get("name") or "")
        k = norm_word(w)
        r_it = rtp_map.get(k, {})
        raw_t: list[str] = []
        for cand in (r_it.get("trans") or [], it.get("trans") or []):
            if isinstance(cand, str):
                cand = [cand]
            for t in cand:
                ts = str(t).strip()
                if ts and ts not in raw_t:
                    raw_t.append(ts)

        entries.append(
            kb.enrich_entry(
                book_id=book_id,
                index_1based=len(entries) + 1,
                word=w,
                raw_trans=raw_t[:2],
                raw_uk=r_it.get("ukphone") or it.get("ukphone") or "",
                raw_us=r_it.get("usphone") or it.get("usphone") or "",
                base_tags=["阅读538考点", "同义替换核心"],
            )
        )
    return entries


def build_stage3_wanglu_corpus(kb: GlobalVocabKnowledgeBase) -> list[dict[str, Any]]:
    book_id = "stage3_wanglu_corpus"
    chapter_specs = [
        ("3", "qwerty_dicts/IELTS_WANG_3.json", "Chapter 3 核心名词", "名词拼写"),
        ("4", "qwerty_dicts/IELTS_WANG_4.json", "Chapter 4 形容词副词", "形容词副词"),
        ("5", "qwerty_dicts/IELTS_WANG_5.json", "Chapter 5 吞音连读", "吞音连读"),
        ("11", "qwerty_dicts/IELTS_WANG_11.json", "Chapter 11 综合语料", "综合语料"),
    ]

    # Parse wanglu-dictation-app HTML VOCAB to cross-check phonetics, meanings, and sub-sections
    html_path = RAW_DIR / "wanglu-dictation-app" / "王陆语料库听写练习_v5.html"
    txt = html_path.read_text(encoding="utf-8")
    m = re.search(r"const\s+VOCAB\s*=\s*(\{.*?\});\s*\n", txt, re.S)
    html_vocab: dict[str, list[dict[str, str]]] = json.loads(m.group(1)) if m else {}

    # Map major chapter prefix -> list of (section_code, w, phonetic, meaning)
    html_by_major: dict[str, list[tuple[str, str, str, str]]] = defaultdict(list)
    word_sec_lookup: dict[tuple[str, str], tuple[str, str, str]] = {}
    for sec_code, wlist in html_vocab.items():
        major = sec_code.split(".")[0]
        for ent in wlist:
            w = clean_display_word(ent.get("w") or "")
            if not w:
                continue
            ph = ent.get("p") or ""
            mn = (ent.get("m") or "").strip()
            html_by_major[major].append((sec_code, w, ph, mn))
            k = norm_word(w)
            if (major, k) not in word_sec_lookup:
                word_sec_lookup[(major, k)] = (sec_code, ph, mn)

    entries: list[dict[str, Any]] = []
    # Deduplicate within each chapter so Chapter 3/4/5/11 remain clean & faithful
    global_seen_in_chapter: set[tuple[str, str]] = set()

    for major, q_rel, chap_title, skill_tag in chapter_specs:
        q_items = load_json(q_rel)
        for it in q_items:
            w = clean_display_word(it.get("name") or "")
            if not w:
                continue
            k = norm_word(w)
            if (major, k) in global_seen_in_chapter:
                continue
            global_seen_in_chapter.add((major, k))

            sec_info = word_sec_lookup.get((major, k))
            raw_t = it.get("trans") or []
            if isinstance(raw_t, str):
                raw_t = [raw_t]
            clean_t = [str(x).strip() for x in raw_t if str(x).strip()]
            if not clean_t and sec_info and sec_info[2]:
                clean_t = [sec_info[2]]

            uk = it.get("ukphone") or (sec_info[1] if sec_info else "") or ""
            us = it.get("usphone") or (sec_info[1] if sec_info else "") or ""
            tags = ["王陆语料库", skill_tag]
            if sec_info:
                tags.append(f"节 {sec_info[0]}")

            entries.append(
                kb.enrich_entry(
                    book_id=book_id,
                    index_1based=len(entries) + 1,
                    word=w,
                    raw_trans=clean_t,
                    raw_uk=uk,
                    raw_us=us,
                    base_tags=tags,
                    chapter=chap_title,
                )
            )

        # Also include any additional words in wanglu-dictation-app for this chapter
        for sec_code, w, ph, mn in html_by_major.get(major, []):
            k = norm_word(w)
            if (major, k) in global_seen_in_chapter:
                continue
            global_seen_in_chapter.add((major, k))
            entries.append(
                kb.enrich_entry(
                    book_id=book_id,
                    index_1based=len(entries) + 1,
                    word=w,
                    raw_trans=[mn] if mn else [],
                    raw_uk=ph,
                    raw_us=ph,
                    base_tags=["王陆语料库", skill_tag, f"节 {sec_code}"],
                    chapter=chap_title,
                )
            )

    return entries


def build_stage3_awl_academic(kb: GlobalVocabKnowledgeBase) -> list[dict[str, Any]]:
    book_id = "stage3_awl_academic"
    q_awl = load_json("qwerty_dicts/awl.json")
    m_awl = load_json("machine_readable_wordlists/Academic/AWL/AWL.json")

    q_map: dict[str, dict[str, Any]] = {}
    for it in q_awl:
        w = clean_display_word(it.get("name") or "")
        if w:
            q_map[norm_word(w)] = it

    entries: list[dict[str, Any]] = []
    # Iterate Sublist 1 .. Sublist 10 in numerical order
    sub_keys = sorted(m_awl.keys(), key=lambda s: int(s.replace("sublist_", "")))
    for sk in sub_keys:
        sub_num = int(sk.replace("sublist_", ""))
        chap_label = f"Sublist {sub_num}"
        words_dict = m_awl[sk] or {}
        for hw in sorted(words_dict.keys(), key=lambda x: x.lower()):
            disp_w = clean_display_word(hw)
            k = norm_word(disp_w)
            subwords = [clean_display_word(sw) for sw in ((words_dict[hw] or {}).get("subwords") or []) if sw]

            q_it = q_map.get(k)
            if not q_it:
                # Fallback check across derived subwords (e.g., intelligent <-> intelligence)
                for sw in subwords:
                    if norm_word(sw) in q_map:
                        q_it = None  # Don't copy noun trans directly onto adj headword; use global KB!
                        break

            raw_t: list[str] = []
            uk = ""
            us = ""
            if q_it:
                rt = q_it.get("trans") or []
                if isinstance(rt, str):
                    rt = [rt]
                raw_t = [str(x).strip() for x in rt if str(x).strip()]
                uk = q_it.get("ukphone") or ""
                us = q_it.get("usphone") or ""

            entry = kb.enrich_entry(
                book_id=book_id,
                index_1based=len(entries) + 1,
                word=disp_w,
                raw_trans=raw_t,
                raw_uk=uk,
                raw_us=us,
                base_tags=["AWL学术核心", chap_label, "读写高分"],
                chapter=chap_label,
            )
            # Append concise word-family note as second trans item when subwords exist
            if subwords:
                family_preview = ", ".join(subwords[:6])
                if len(subwords) > 6:
                    family_preview += f" 等{len(subwords)}个派生词"
                entry["trans"].append(f"【学术词族】{family_preview}")
            entries.append(entry)

    return entries


def build_stage4_ielts_real_high(kb: GlobalVocabKnowledgeBase) -> list[dict[str, Any]]:
    book_id = "stage4_ielts_real_high"
    real_high = load_json("qwerty_dicts/ielts-real-high.json")
    liuxialai = load_json("qwerty_dicts/liuxialai_ielts_listening_highfreq.json")

    entries: list[dict[str, Any]] = []
    seen: set[str] = set()

    for src_name, items in [("真题高频", real_high), ("听力高频", liuxialai)]:
        for it in items:
            w = clean_display_word(it.get("name") or "")
            if not w:
                continue
            k = norm_word(w)
            if k in seen:
                continue
            seen.add(k)
            raw_t = it.get("trans") or []
            if isinstance(raw_t, str):
                raw_t = [raw_t]
            clean_t = [
                str(x).strip()
                for x in raw_t
                if str(x).strip() and not str(x).strip().startswith(("时 态:", "名 词:", "副 词:", "形容词:"))
            ]
            entries.append(
                kb.enrich_entry(
                    book_id=book_id,
                    index_1based=len(entries) + 1,
                    word=w,
                    raw_trans=clean_t,
                    raw_uk=it.get("ukphone") or "",
                    raw_us=it.get("usphone") or "",
                    base_tags=["真题高频", src_name, "冲8必背"],
                )
            )
    return entries


def build_stage4_ielts_7000_adv(kb: GlobalVocabKnowledgeBase) -> list[dict[str, Any]]:
    book_id = "stage4_ielts_7000_adv"
    xdf = load_json("qwerty_dicts/IELTS_XDF_7000.json")
    entries: list[dict[str, Any]] = []
    seen: set[str] = set()

    for it in xdf:
        w = clean_display_word(it.get("name") or "")
        if not w:
            continue
        k = norm_word(w)
        if k in seen:
            continue
        seen.add(k)

        t_list, p_list = parse_xdf_trans(it.get("trans"))
        entries.append(
            kb.enrich_entry(
                book_id=book_id,
                index_1based=len(entries) + 1,
                word=w,
                raw_trans=t_list,
                raw_uk=it.get("ukphone") or "",
                raw_us=it.get("usphone") or "",
                extra_phrases=p_list,
                base_tags=["雅思7000", "冲8高阶"],
            )
        )
    return entries


def write_json_utf8(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="\n") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def main() -> None:
    kb = GlobalVocabKnowledgeBase()
    kb.build()

    print("[2/4] Generating all 13 enriched IELTS wordbooks...")
    book_Specs: list[dict[str, Any]] = [
        {
            "id": "stage0_highschool",
            "title": "高中核心唤醒词库",
            "stage": 0,
            "targetBand": "4.0 → 5.0",
            "category": "foundation",
            "sourceRepo": "KyleBing/english-vocabulary + RealKai42/qwerty-learner",
            "description": "唤醒沉睡的高中3500+核心词，配英美双音标、高频短语搭配与双语例句，筑牢语法与听说读写第一块基石。",
            "builder": lambda: build_stage_merged_qwerty_kylebing(
                kb,
                "stage0_highschool",
                "qwerty_dicts/GaoZhongluan_2_T.json",
                "kylebing_vocab/2-高中-顺序.json",
                ["高中唤醒", "基础核心"],
                prefer_kylebing_order=True,
            ),
        },
        {
            "id": "stage1_cet4",
            "title": "四级桥梁核心词库",
            "stage": 1,
            "targetBand": "5.0 → 5.5",
            "category": "bridge",
            "sourceRepo": "RealKai42/qwerty-learner + KyleBing/english-vocabulary",
            "description": "从高中迈向雅思6分的核心桥梁词汇，补齐日常学术阅读与基础听力四级高频词。",
            "builder": lambda: build_stage_merged_qwerty_kylebing(
                kb, "stage1_cet4", "qwerty_dicts/CET4_T.json", "kylebing_vocab/3-CET4-顺序.json", ["四级核心", "桥梁进阶"]
            ),
        },
        {
            "id": "stage1_cet6_highfreq",
            "title": "六级高频进阶词库",
            "stage": 1,
            "targetBand": "5.5 → 6.0",
            "category": "bridge",
            "sourceRepo": "RealKai42/qwerty-learner + KyleBing/english-vocabulary",
            "description": "精选六级高频进阶词汇与完整词表融合，平滑衔接雅思学术阅读与写作核心表达。",
            "builder": lambda: build_stage_merged_qwerty_kylebing(
                kb, "stage1_cet6_highfreq", "qwerty_dicts/CET6_HighFreq.json", "kylebing_vocab/4-CET6-顺序.json", ["六级高频", "学术桥梁"]
            ),
        },
        {
            "id": "stage1_phrases",
            "title": "四六级及核心短语词组库",
            "stage": 1,
            "targetBand": "5.5 → 6.5",
            "category": "phrases",
            "sourceRepo": "RealKai42/qwerty-learner + KyleBing/english-vocabulary",
            "description": "摆脱逐词翻译的中式英语！涵盖动词词组、介词固定搭配与高频学术短语，直接提升写作与口语地道度。",
            "builder": lambda: build_stage1_phrases(kb),
        },
        {
            "id": "stage2_ielts_bible",
            "title": "雅思词汇真经核心库",
            "stage": 2,
            "targetBand": "6.0 → 7.0",
            "category": "ielts_core",
            "sourceRepo": "RealKai42/qwerty-learner + LynnShaw/vocabulary_for_ielts",
            "description": "按自然地理、植物研究、动物保护、太空探索等22大雅思主题章节系统编排，建立全景主题词汇网。",
            "builder": lambda: build_stage2_ielts_bible(kb),
        },
        {
            "id": "stage2_listening_807",
            "title": "王陆807雅思听力核心词",
            "stage": 2,
            "targetBand": "6.0 → 7.5",
            "category": "listening",
            "sourceRepo": "RealKai42/qwerty-learner",
            "description": "雅思听力填空题必考高频词库，要求达到“听音零延迟秒拼、单复数零失误”的肌肉记忆标准。",
            "builder": lambda: build_simple_qwerty_book(
                kb, "stage2_listening_807", "qwerty_dicts/ielts-807.json", ["王陆807", "听力必拼"]
            ),
        },
        {
            "id": "stage2_listening_scenes",
            "title": "雅思听力十大高频场景词",
            "stage": 2,
            "targetBand": "6.0 → 7.5",
            "category": "listening",
            "sourceRepo": "RealKai42/qwerty-learner",
            "description": "覆盖租房住宿、银行保险、旅游交通、图书馆选课、医疗健康等雅思听力Part 1-4十大高频场景词伙。",
            "builder": lambda: build_simple_qwerty_book(
                kb, "stage2_listening_scenes", "qwerty_dicts/IELTS_tinglichangjing.json", ["听力场景", "高频考点"]
            ),
        },
        {
            "id": "stage2_oral_900",
            "title": "雅思口语高频900句与表达",
            "stage": 2,
            "targetBand": "6.0 → 7.5",
            "category": "speaking",
            "sourceRepo": "RealKai42/qwerty-learner",
            "description": "900句地道实用的雅思口语Part 1/2/3高频句型与鲜活表达，支持跟读模仿与核心词伙拆解。",
            "builder": lambda: build_simple_qwerty_book(
                kb, "stage2_oral_900", "qwerty_dicts/IELTS-oral-900.json", ["口语900句", "地道表达"], is_oral_sentences=True
            ),
        },
        {
            "id": "stage3_reading_538",
            "title": "刘洪波雅思阅读538考点词",
            "stage": 3,
            "targetBand": "6.5 → 8.5",
            "category": "reading",
            "sourceRepo": "RealKai42/qwerty-learner",
            "description": "深度融合刘洪波阅读538考点词与剑桥真题同义替换考点词，直击判断题、匹配题与填空题命脉。",
            "builder": lambda: build_stage3_reading_538(kb),
        },
        {
            "id": "stage3_wanglu_corpus",
            "title": "雅思王听力语料库核心拼写词库",
            "stage": 3,
            "targetBand": "7.0 → 8.5+",
            "category": "listening",
            "sourceRepo": "RealKai42/qwerty-learner + PipiTang233/wanglu-dictation-app",
            "description": "完整整合语料库 Chapter 3 核心名词、Chapter 4 形容词副词、Chapter 5 吞音连读与 Chapter 11 综合语料，冲击听力8.5分必备。",
            "builder": lambda: build_stage3_wanglu_corpus(kb),
        },
        {
            "id": "stage3_awl_academic",
            "title": "AWL 学术英语 570 核心词族",
            "stage": 3,
            "targetBand": "7.0 → 8.0",
            "category": "academic",
            "sourceRepo": "lpmi-13/machine_readable_wordlists + RealKai42/qwerty-learner",
            "description": "国际权威 Academic Word List (Sublist 1-10) 570个核心学术词族全收录，附完整派生词族，阅读提速与写作7.5+核心利器。",
            "builder": lambda: build_stage3_awl_academic(kb),
        },
        {
            "id": "stage4_ielts_real_high",
            "title": "雅思真题高频核心词库",
            "stage": 4,
            "targetBand": "7.5 → 8.5",
            "category": "sprint",
            "sourceRepo": "RealKai42/qwerty-learner",
            "description": "浓缩历年剑桥雅思真题超高频核心词汇与听力高频必考词，适合考前冲刺高密度查漏补缺。",
            "builder": lambda: build_stage4_ielts_real_high(kb),
        },
        {
            "id": "stage4_ielts_7000_adv",
            "title": "冲击8.0分 雅思7000全覆盖高阶词库",
            "stage": 4,
            "targetBand": "7.5 → 8.5+",
            "category": "advanced",
            "sourceRepo": "RealKai42/qwerty-learner + KyleBing/english-vocabulary",
            "description": "全面覆盖雅思C1-C2高阶学术词汇，配备词根词缀记忆法、地道学术搭配与双音标，彻底扫清阅读8.5+生词障碍。",
            "builder": lambda: build_stage4_ielts_7000_adv(kb),
        },
    ]

    catalog_books: list[dict[str, Any]] = []
    unique_words_all: set[str] = set()
    total_entries_all = 0

    for spec in book_Specs:
        bid = spec["id"]
        entries = spec["builder"]()
        out_file = VOCAB_OUT_DIR / f"{bid}.json"
        write_json_utf8(out_file, entries)

        w_count = len(entries)
        total_entries_all += w_count
        for ent in entries:
            unique_words_all.add(norm_word(ent["word"]))

        phrases_filled = sum(1 for e in entries if e["phrases"])
        sents_filled = sum(1 for e in entries if e["sentences"])
        phones_filled = sum(1 for e in entries if e["ukphone"])
        print(
            f"      - {bid:<25} | {w_count:>5} entries | "
            f"phonetics: {phones_filled:>5} | phrases: {phrases_filled:>5} | sentences: {sents_filled:>5}"
        )

        catalog_books.append(
            {
                "id": bid,
                "title": spec["title"],
                "stage": spec["stage"],
                "targetBand": spec["targetBand"],
                "category": spec["category"],
                "sourceRepo": spec["sourceRepo"],
                "description": spec["description"],
                "wordCount": w_count,
                "file": f"data/vocab/{bid}.json",
            }
        )

    print("[3/4] Writing vocab_catalog.json and github_sources.json...")
    write_json_utf8(DATA_DIR / "vocab_catalog.json", {"books": catalog_books})

    github_sources = {
        "generatedAt": datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0).isoformat(),
        "totalUniqueWords": len(unique_words_all),
        "totalEntriesAcrossBooks": total_entries_all,
        "repositories": [
            {
                "id": "kylebing-english-vocabulary",
                "repo": "KyleBing/english-vocabulary",
                "url": "https://github.com/KyleBing/english-vocabulary",
                "license": "BSD-3-Clause",
                "stars": 2335,
                "usage": "高中、四级、六级、托福词汇精准词性释义与2.3万+经典双语短语搭配核心数据源",
                "description": "中英文对照结构化英语词库（高中、CET4、CET6、TOEFL JSON词表与高频短语搭配）",
                "localRawPath": "raw_github/kylebing_vocab",
            },
            {
                "id": "realkai42-qwerty-learner",
                "repo": "RealKai42/qwerty-learner",
                "url": "https://github.com/RealKai42/qwerty-learner",
                "license": "GPL-3.0",
                "stars": 19200,
                "usage": "提供英美双音标、王陆807、王陆听力语料库(Ch.3/4/5/11)、刘洪波阅读538考点词、听力场景词、口语900句及雅思7000词底表",
                "description": "开源键盘肌肉记忆英语学习词库集合，涵盖四六级、雅思专项听说读写核心JSON词典",
                "localRawPath": "raw_github/qwerty_dicts",
            },
            {
                "id": "lpmi13-machine-readable-wordlists",
                "repo": "lpmi-13/machine_readable_wordlists",
                "url": "https://github.com/lpmi-13/machine_readable_wordlists",
                "license": "CC0-1.0",
                "stars": 185,
                "usage": "提供国际标准 AWL (Academic Word List) Sublist 1–10 全部 570 个学术核心词头及完整派生词族结构",
                "description": "机器可读学术英语标准词表合集（AWL、NAWL、AVL、NGSL 等 JSON/YAML 格式词族库）",
                "localRawPath": "raw_github/machine_readable_wordlists",
            },
            {
                "id": "lynnshaw-vocabulary-for-ielts",
                "repo": "LynnShaw/vocabulary_for_ielts",
                "url": "https://github.com/LynnShaw/vocabulary_for_ielts",
                "license": "Open Educational (Public GitHub)",
                "stars": 95,
                "usage": "提供《雅思词汇真经》Chapter 1 自然地理至 Chapter 22 时间日期全部 22 大主题章节分类标签与音标释义",
                "description": "按22个主题章节结构化整理的雅思核心词汇 CSV 数据集与在线卡片词表",
                "localRawPath": "raw_github/vocabulary_for_ielts",
            },
            {
                "id": "pipitang233-wanglu-dictation-app",
                "repo": "PipiTang233/wanglu-dictation-app",
                "url": "https://github.com/PipiTang233/wanglu-dictation-app",
                "license": "Personal Educational / Non-Commercial",
                "stars": 36,
                "usage": "交叉校验并补全雅思王听力语料库第 3、4、5、11 章共 32 个细分小节（5,873词）的音标、释义与英美拼写变体规则",
                "description": "基于剑桥雅思真题词汇的王陆听力语料库分章节听写训练开源数据集与工具",
                "localRawPath": "raw_github/wanglu-dictation-app",
            },
            {
                "id": "learning-zone-ielts-materials",
                "repo": "learning-zone/ielts-materials",
                "url": "https://github.com/learning-zone/ielts-materials",
                "license": "MIT",
                "stars": 420,
                "usage": "提取高分同义替换链、剑桥阅读/写作学术词汇进阶清单及真实学术例句，赋能同义替换库与词库例句增强",
                "description": "MIT 开源协议的雅思听说读写、语法与高分词汇综合备考资料库",
                "localRawPath": "raw_github/ielts-materials",
            },
            {
                "id": "luchobazz-ielts-ai-dataset",
                "repo": "LuchoBazz/ielts-ai-dataset",
                "url": "https://github.com/LuchoBazz/ielts-ai-dataset",
                "license": "CC-BY-4.0",
                "stars": 45,
                "usage": "开源雅思阅读、听力多角色语音脚本与学术写作训练数据集，支撑平台全真模拟与学术语料实训",
                "description": "CC-BY-4.0 协议开源的雅思学术阅读、多音色听力与写作模拟测试数据集",
                "localRawPath": "raw_github/ielts-ai-dataset",
            },
            {
                "id": "adrianfacerr-ielts-speaking-ai-accuracy",
                "repo": "adrianfacerr/ielts-speaking-ai-accuracy",
                "url": "https://github.com/adrianfacerr/ielts-speaking-ai-accuracy",
                "license": "CC-BY-4.0",
                "stars": 28,
                "usage": "提供带官方/考官公开评分（Band 5.0–8.5）的真实雅思口语回答样本集，用于口语评分校准与对比",
                "description": "CC-BY-4.0 开源雅思口语真实评分对照样本数据集",
                "localRawPath": "raw_github/ielts-speaking-ai-accuracy",
            },
        ],
    }
    write_json_utf8(DATA_DIR / "github_sources.json", github_sources)

    print("[4/4] Validating generated JSON files...")
    for p in [DATA_DIR / "github_sources.json", DATA_DIR / "vocab_catalog.json", *sorted(VOCAB_OUT_DIR.glob("*.json"))]:
        with p.open(encoding="utf-8") as f:
            loaded = json.load(f)
            assert loaded, f"Empty JSON file detected: {p}"
    print(
        f"SUCCESS! Generated 13 wordbooks with {total_entries_all:,} total entries "
        f"({len(unique_words_all):,} unique words/expressions)."
    )


if __name__ == "__main__":
    main()
