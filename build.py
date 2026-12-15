"""Build the participant portal and its JupyterLite workspace into _site."""
import csv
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
            anchor = f"cell-{number}"
            is_markdown = cell["cell_type"] == "markdown"
            if is_markdown:
                match = EXERCISE.search(source)
                if match:
                    num, level, name = match.groups()
                    exercises.append(dict(number=num, level=level, name=name.replace("`", ""), anchor=anchor))
                heading = re.match(r"^#{1,3} ((?:Block \d+|Setup|Learning objectives|Cheat sheet|Take-home assignment)\b[^\n]*)", source)
                if heading:
                    outline.append((anchor, heading[1].replace("`", "")))
            cells.append(dict(anchor=anchor, markdown=is_markdown, body=render_markdown(source) if is_markdown else source))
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

    with tempfile.TemporaryDirectory() as tmp:
        staging = Path(tmp) / "content"
        (staging / "data").mkdir(parents=True)
        for session in sessions:
            shutil.copy2(CONTENT / session["file"], staging)
        for filename in [f"{name}.csv" for name in DATASETS] + ["data_dictionary.md"]:
            shutil.copy2(CONTENT / "data" / filename, staging / "data")
        subprocess.run([Path(sysconfig.get_path("scripts")) / "jupyter-lite", "build",
                        "--contents", staging, "--output-dir", SITE], cwd=tmp, check=True)

    env = Environment(loader=FileSystemLoader(PORTAL), autoescape=select_autoescape(["html"]))
    shared = dict(sessions=sessions, datasets=datasets, total=sum(len(s["exercises"]) for s in sessions))
    def page(filename, template, nav, **kwargs):
        html = env.get_template(template).render(**shared, nav=nav, **kwargs)
        (SITE / filename).write_text(html, encoding="utf-8")

    page("index.html", "index.html", "Overview")
    page("exercises.html", "exercises.html", "Exercises")
    dictionary = (CONTENT / "data/data_dictionary.md").read_text(encoding="utf-8")
    page("resources.html", "resources.html", "Resources", dictionary=render_markdown(dictionary))
    for session in sessions:
        page(session["page"], "session.html", "Overview", session=session)
    shutil.copy2(PORTAL / "portal.css", SITE)
    print(f"Portal built in {SITE}")


if __name__ == "__main__":
    build()
