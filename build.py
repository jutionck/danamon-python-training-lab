"""Build the participant portal and its JupyterLite workspace into _site."""
import csv
import hashlib
import json
import re
import shutil
import subprocess
import sysconfig
import tempfile
from pathlib import Path

from jinja2 import Environment, FileSystemLoader, select_autoescape
from markdown import markdown

from check import CONTENT, notebooks

ROOT = CONTENT.parent
PORTAL = ROOT / "portal"
SITE = ROOT / "_site"
SESSIONS = [
    ("Python foundations", "Choose data structures, handle messy inputs, and use generators to process transactions.", "dict"),
    ("NumPy & pandas", "Explore banking data with vectorized operations, grouped summaries, and table joins.", "df[]"),
    ("Production patterns", "Use classes, decorators, structured logging, and tests to build reliable components.", "@fn"),
    ("ETL capstone", "Bring the pieces together in txnpipe, a tested pipeline for banking transactions.", "ETL"),
]
DATASETS = ("transactions", "accounts", "customers")
EXERCISE = re.compile(r"^#{1,6} Exercise ([\d.]+) \(([^)]+)\):\s*(.+)$", re.M)


def render_markdown(source):
    # The notebooks use HTML disclosures with Markdown in the answer body.
    source = source.replace("<details>", '<details markdown="1">')
    return markdown(source, extensions=["tables", "fenced_code", "md_in_html", "sane_lists"])


def read_sessions():
    sessions = []
    for index, (path, doc) in enumerate(notebooks()):
        title, description, token = SESSIONS[index]
        page = f"session-{index + 1}.html"
        cells, exercises, outline = [], [], []
        for number, cell in enumerate(doc["cells"], 1):
            source = "".join(cell["source"])
            anchor = f"source-{cell['id']}" if cell.get("id") else f"cell-{number}"
            is_markdown = cell["cell_type"] == "markdown"
            if is_markdown:
                match = EXERCISE.search(source)
                if match:
                    num, level, name = match.groups()
                    exercises.append(dict(number=num, level=level, name=name.replace("`", ""), anchor=anchor))
                heading = re.match(r"^#{1,3} ((?:Block \d+|Setup|Learning objectives|Cheat sheet|Take-home assignment)\b[^\n]*)", source)
                if heading:
                    outline.append((anchor, heading[1].replace("`", "")))
            cells.append(dict(anchor=anchor, legacy_anchor=f"cell-{number}",
                              digest=hashlib.sha256((cell["cell_type"] + source).encode()).hexdigest()[:16],
                              markdown=is_markdown, body=render_markdown(source) if is_markdown else source))
        sessions.append(dict(title=title, description=description, token=token, page=page,
                             file=path.name, day=index // 2 + 1, number=index % 2 + 1,
                             cells=cells, exercises=exercises, outline=outline))
    return sessions


def build():
    sessions = read_sessions()
    datasets = []
    for name in DATASETS:
        path = CONTENT / "data" / f"{name}.csv"
        with path.open(encoding="utf-8", newline="") as stream:
            reader = csv.reader(stream)
            next(reader)
            datasets.append(dict(name=name, rows=sum(1 for _ in reader)))

    data_dir = CONTENT / "data"
    data_files = [f"{name}.csv" for name in DATASETS] + ["data_dictionary.md"]
    data_versions = {name: hashlib.sha256((data_dir / name).read_bytes()).hexdigest() for name in data_files}
    catalog = {"sessions": {}, "data": data_versions}
    for session in sessions:
        name = session["file"]
        bundle = hashlib.sha256((CONTENT / name).read_bytes())
        bundle.update(json.dumps(data_versions, sort_keys=True).encode())
        session["edition"] = f"editions/{bundle.hexdigest()[:16]}/{name}"
        catalog["sessions"][name] = {
            "title": session["title"], "page": session["page"], "edition": session["edition"],
            "cells": {cell["anchor"]: cell["digest"] for cell in session["cells"]},
        }

    # A portal-only change must also reach tabs that were open before deployment.
    release = hashlib.sha256(json.dumps(catalog, sort_keys=True).encode())
    for source in [Path(__file__), *sorted(PORTAL.glob("*"))]:
        if source.is_file():
            release.update(source.read_bytes())
    revision = release.hexdigest()[:16]
    catalog["revision"] = revision

    with tempfile.TemporaryDirectory() as tmp:
        staging = Path(tmp) / "content"
        (staging / "data").mkdir(parents=True)
        for session in sessions:
            shutil.copy2(CONTENT / session["file"], staging)
        for filename in data_files:
            shutil.copy2(CONTENT / "data" / filename, staging / "data")
        for session in sessions:
            edition = staging / session["edition"]
            edition.parent.mkdir(parents=True)
            shutil.copy2(staging / session["file"], edition)
            shutil.copytree(staging / "data", edition.parent / "data")
        subprocess.run([Path(sysconfig.get_path("scripts")) / "jupyter-lite", "build",
                        "--contents", staging, "--output-dir", SITE], cwd=tmp, check=True)

    env = Environment(loader=FileSystemLoader(PORTAL), autoescape=select_autoescape(["html"]))
    shared = dict(sessions=sessions, datasets=datasets, revision=revision, total=sum(len(s["exercises"]) for s in sessions))
    def page(filename, template, nav, **kwargs):
        html = env.get_template(template).render(**shared, nav=nav, **kwargs)
        (SITE / filename).write_text(html, encoding="utf-8")

    page("index.html", "index.html", "Overview")
    page("exercises.html", "exercises.html", "Exercises")
    dictionary = (CONTENT / "data/data_dictionary.md").read_text(encoding="utf-8")
    page("resources.html", "resources.html", "Resources", dictionary=render_markdown(dictionary))
    for session in sessions:
        page(session["page"], "session.html", "Overview", session=session)
    for asset in ("portal.css", "enigma-camp.jpg", "danamon.jpg", "live.css", "live.js"):
        shutil.copy2(PORTAL / asset, SITE)
    shutil.copy2(PORTAL / "updates.js", SITE)
    (SITE / "course-version.json").write_text(json.dumps({"revision": revision}))
    (SITE / "course-catalog.json").write_text(json.dumps(catalog, separators=(",", ":")))
    # JupyterLite owns this entry point. Attach the viewer without reloading the
    # application or writing to any notebook model, kernel or browser file store.
    lab = SITE / "lab/index.html"
    hooks = env.get_template("lab-updates.html").render(catalog=catalog, revision=revision)
    lab.write_text(lab.read_text(encoding="utf-8").replace("</body>", hooks + "</body>"), encoding="utf-8")
    shutil.copy2(PORTAL / "lab-updates.css", SITE)
    print(f"Portal built in {SITE}")


if __name__ == "__main__":
    build()
