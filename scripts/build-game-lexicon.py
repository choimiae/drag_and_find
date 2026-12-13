#!/usr/bin/env python3
"""Extract nouns for legacy missions and first-initial themes from the KRDict JSON ZIP."""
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
                if re.fullmatch(r"[가-힣]+", word):
                    yield word, identifier, entry


def extract_meanings(entry):
    meanings = []
    for sense in as_list(entry.get("Sense", [])):
        definition = next(
            (feat["val"].strip() for feat in as_list(sense["feat"])
             if feat["att"] == "definition" and feat["val"].strip()),
            None,
        )
        if not definition:
            continue
        meaning = {"definition": definition}
        for example in as_list(sense.get("SenseExample", [])):
            fields = {feat["att"]: feat.get("val", "").strip() for feat in as_list(example["feat"])}
            if fields.get("type") == "문장" and fields.get("example"):
                meaning["example"] = fields["example"]
                break
        meanings.append(meaning)
    return meanings


INITIALS = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ"


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2, sort_keys=True) + "\n",
                    encoding="utf-8", newline="\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--meanings", type=Path)
    parser.add_argument("--mission", action="append", default=[])
    parser.add_argument("--initial", action="append", choices=list(INITIALS), default=[])
    args = parser.parse_args()
    if bool(args.meanings) != bool(args.mission or args.initial):
        parser.error("--meanings and at least one --mission or --initial must be supplied together")
    entries = {}
    meanings = {}
    with ZipFile(args.archive) as archive:
        members = [name for name in archive.namelist() if name.endswith(".json")]
        versions = {re.search(r"_(\d{8})\.json$", name).group(1) for name in members}
        if len(versions) != 1:
            parser.error("expected one snapshot date in the JSON filenames")
        for name in members:
            with archive.open(name) as member:
                for word, identifier, entry in extract_entries(json.load(member)):
                    initials = "".join(INITIALS[(ord(char) - 0xAC00) // 588] for char in word)
                    collectible = initials in args.mission or initials[0] in args.initial
                    if len(word) != 2 and not collectible:
                        continue
                    if word in entries and entries[word] <= identifier:
                        continue
                    entries[word] = identifier
                    if args.meanings and collectible:
                        meanings[word] = extract_meanings(entry)
    if not entries:
        parser.error("no matching entries found")
    metadata = {"version": versions.pop(), "license": "CC-BY-SA-2.0-KR"}
    write_json(args.output, {**metadata, "entries": entries})
    if args.meanings:
        if not meanings or any(not value for value in meanings.values()):
            parser.error("collectible words must have definitions")
        write_json(args.meanings, {**metadata, "entries": meanings})


if __name__ == "__main__":
    main()
