"""Check the covers and enrolment links actually embedded in Polish course pages."""
import argparse
import hashlib
import json
import re
from html import unescape
import subprocess
from tempfile import TemporaryDirectory
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

ORIGIN = "https://trenerki.com"
ROOT = Path(__file__).resolve().parents[1] / "public"


class Programme(HTMLParser):
    def __init__(self):
        super().__init__()
        self.covers = []
        self.main_images = []
        self.share_alt = []
        self.share = []
        self.links = []
        self.in_main = False

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == "main":
            self.in_main = True
        if tag == "img" and self.in_main:
            self.main_images.append(values)
            if "course-programme-photo" in values.get("class", "").split():
                self.covers.append(values)
        if tag == "meta" and values.get("property") == "og:image:alt":
            self.share_alt.append(values.get("content"))
        if tag == "meta" and values.get("property") == "og:image":
            self.share.append(values.get("content"))
        if tag == "a" and self.in_main:
            self.links.append(urlsplit(values.get("href", "")))

    def handle_endtag(self, tag):
        if tag == "main":
            self.in_main = False


def read_resource(path, directory):
    return (directory / urlsplit(path).path.lstrip("/")).read_bytes()


def inspect(slug, asset, directory):
    page = "/academy/" + ("" if slug == "ksiegowosc-od-podstaw" else "kursy/") + slug + ".html"
    document = Programme()
    document.feed(read_resource(page, directory).decode())
    if len(document.covers) != 1:
        raise ValueError(f"found {len(document.covers)} course photos in main content")
    img = document.covers[0]
    expected = "/academy/photos/" + asset["file"] + "?v=" + asset["visual_review"]["sha256"][:12]
    if img.get("src") != expected or document.share != [ORIGIN + expected]:
        raise ValueError("course page and share preview must point to the reviewed cover")
    if not img.get("alt") or img["alt"] != asset["alt"]:
        raise ValueError("missing or mismatched accessible description")
    if (img.get("width"), img.get("height")) != (str(asset["width"]), str(asset["height"])):
        raise ValueError("intrinsic width or height differs from reviewed image")
    if not any(not link.netloc and link.path in ("/kup", "/konto") and
               parse_qs(link.query).get("course") == [slug] and
               (link.path == "/kup" or parse_qs(link.query).get("next") == ["kup"])
               for link in document.links):
        raise ValueError("missing an enrolment link for this course")
    data = read_resource(expected, directory)
    if hashlib.sha256(data).hexdigest() != asset["visual_review"]["sha256"]:
        raise ValueError("served image differs from reviewed image")


def inspect_norway(slug, locale, alt, directory):
    document = Programme()
    page = f"/academy/norge/{slug}/{locale}.html"
    html = read_resource(page, directory).decode()
    document.feed(html)
    cover = f"/academy/covers/norge/{slug}"
    if len(document.main_images) != 1:
        raise ValueError(f"{page}: expected one course cover")
    image = document.main_images[0]
    if (image.get("src") != cover + "-1600.webp" or image.get("alt") != alt
            or image.get("srcset") != f"{cover}-800.webp 800w, {cover}-1600.webp 1600w"
            or document.share != [ORIGIN + cover + "-1600.webp"] or document.share_alt != [alt]):
        raise ValueError(f"{page}: incorrect picture, mobile rendition or localized description")
    for link in document.links:
        if link.path == "/norge-pilot" and "lekcja" in parse_qs(link.query):
            raise ValueError(f"{page}: direct lesson link in the public programme")
    # Match each ordered list to its own course and locale, including every stage boundary.
    source = json.loads((ROOT.parent / "content/norway-public-programmes.json").read_text())
    expected = next(p["lessons"] for p in source if p["slug"] == slug and p["locale"] == locale)
    stages = re.findall(r'<ol start="(\d+)">(.*?)</ol>\s*<p class="stage-exam">[^<]+</p>', html, re.S)
    if len(stages) != 8 or html.count('class="final-exam"') != 1:
        raise ValueError(f"{page}: eight stage exams and one final required")
    lessons = []
    for stage, (start, rows) in enumerate(stages, 1):
        if int(start) != len(lessons) + 1:
            raise ValueError(f"{page}: incorrect lesson numbering in stage {stage}")
        lessons.extend([stage, unescape(title)] for title in re.findall(r"<li>([^<]+)</li>", rows))
    if len(lessons) != 30 or lessons != expected:
        raise ValueError(f"{page}: incomplete or unordered curriculum")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--live", action="store_true")
    args = parser.parse_args()
    manifest = json.loads((ROOT / "academy/course-photo-manifest.json").read_text())["courses"]
    directory = ROOT / "academy/kursy"
    detail_pages = {p.stem for p in directory.glob("*.html")
                    if '<meta name="robots" content="noindex">' not in p.read_text()}
    if set(manifest) != detail_pages | {"ksiegowosc-od-podstaw"}:
        raise SystemExit("Programme pages and cover manifest differ")
    norwegian = json.loads((ROOT.parent / "content/norway-programme-cover-alt.json").read_text())
    norwegian_pages = set((ROOT / "academy/norge").glob("*/*.html"))
    expected_pages = {ROOT / "academy/norge" / slug / (lang + ".html")
                      for slug in norwegian for lang in ("nb", "pl", "en")}
    if not norwegian or norwegian_pages != expected_pages:
        raise SystemExit("Norwegian programme inventory and cover descriptions differ")
    with TemporaryDirectory() as temporary:
        source = Path(temporary) if args.live else ROOT
        if args.live:
            subprocess.run(["node", str(Path(__file__).with_name("fetch-programme-media.mjs")), temporary], check=True)
        for slug, descriptions in norwegian.items():
            if set(descriptions) != {"pl", "nb", "en"} or any(not value.strip() for value in descriptions.values()):
                raise SystemExit(f"Missing cover translation for {slug}")
            for locale, alt in descriptions.items():
                inspect_norway(slug, locale, alt, source)
        print(f"{len(norwegian_pages)} Norwegian programme pages, localized covers, 30 titles, 8 stage exams and final passed.")
        with ThreadPoolExecutor(max_workers=6) as pool:
            checks = {slug: pool.submit(inspect, slug, asset, source) for slug, asset in manifest.items()}
            failures = []
            for slug, check in checks.items():
                try:
                    check.result()
                except (OSError, ValueError) as error:
                    failures.append(f"{slug}: {error}")
    print(f"{len(checks) - len(failures)}/{len(checks)} programme pages, enrolment links and original cover files passed ({'live' if args.live else 'local'}).")
    if failures:
        raise SystemExit("\n".join(failures))


if __name__ == "__main__":
    main()
