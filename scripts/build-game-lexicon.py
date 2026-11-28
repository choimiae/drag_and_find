#!/usr/bin/env python3
"""Extract two-syllable noun headwords from the official KRDict JSON ZIP."""
import argparse
import json
import re
import unicodedata
from pathlib import Path
from zipfile import ZipFile


def as_list(value):
    return value if isinstance(value, list) else [value]


def extract_entries(document):
    for entry in document["LexicalResource"]["Lexicon"]["LexicalEntry"]:
        features = {feat["att"]: feat["val"] for feat in as_list(entry["feat"])}
        if features.get("lexicalUnit") != "단어":
            continue
        if features.get("partOfSpeech") not in {"명사", "고유 명사", "고유명사"}:
            continue
        identifier = int(entry["val"])
        for lemma in as_list(entry["Lemma"]):
            for feat in as_list(lemma["feat"]):
                if feat["att"] != "writtenForm":
                    continue
                word = unicodedata.normalize("NFC", feat["val"])
                if re.fullmatch(r"[가-힣]{2}", word):
                    yield word, identifier


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    entries = {}
    with ZipFile(args.archive) as archive:
        members = [name for name in archive.namelist() if name.endswith(".json")]
        versions = {re.search(r"_(\d{8})\.json$", name).group(1) for name in members}
        if len(versions) != 1:
            parser.error("expected one snapshot date in the JSON filenames")
        for name in members:
            with archive.open(name) as member:
                for word, identifier in extract_entries(json.load(member)):
                    entries[word] = min(entries.get(word, identifier), identifier)
    if not entries:
        parser.error("no matching entries found")
    result = {"version": versions.pop(), "license": "CC-BY-SA-2.0-KR", "entries": entries}
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2, sort_keys=True) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
