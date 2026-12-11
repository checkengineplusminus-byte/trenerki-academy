"""Check the covers and enrolment links actually embedded in Polish course pages."""
import argparse
import hashlib
import json
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from urllib.request import Request, urlopen

ORIGIN = "https://trenerki.com"
ROOT = Path(__file__).resolve().parents[1] / "public"


class Programme(HTMLParser):
    def __init__(self):
        super().__init__()
        self.covers = []
        self.share = []
        self.links = []
        self.in_main = False

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == "main":
            self.in_main = True
        if tag == "img" and self.in_main and "course-programme-photo" in values.get("class", "").split():
            self.covers.append(values)
        if tag == "meta" and values.get("property") == "og:image":
            self.share.append(values.get("content"))
        if tag == "a" and self.in_main:
            self.links.append(urlsplit(values.get("href", "")))

    def handle_endtag(self, tag):
        if tag == "main":
            self.in_main = False


def read_resource(path, live, mime):
    if live:
        req = Request(ORIGIN + path, headers={"Cache-Control": "no-cache"})
        with urlopen(req, timeout=25) as response:
            if response.url != ORIGIN + path or response.headers.get_content_type() != mime:
                raise ValueError(f"unexpected redirect or content type at {path}")
            return response.read()
    return (ROOT / urlsplit(path).path.lstrip("/")).read_bytes()


def inspect(slug, asset, live):
    page = "/academy/" + ("" if slug == "ksiegowosc-od-podstaw" else "kursy/") + slug + ".html"
    document = Programme()
    document.feed(read_resource(page, live, "text/html").decode())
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
    data = read_resource(expected, live, "image/webp")
    if hashlib.sha256(data).hexdigest() != asset["visual_review"]["sha256"]:
        raise ValueError("served image differs from reviewed image")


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
    with ThreadPoolExecutor(max_workers=6) as pool:
        checks = {slug: pool.submit(inspect, slug, asset, args.live) for slug, asset in manifest.items()}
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
