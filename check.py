import json
from pathlib import Path

CONTENT = Path(__file__).resolve().parent / "content"
SESSION_IDS = ("D1_S1", "D1_S2", "D2_S1", "D2_S2")


def notebooks():
    paths = sorted(CONTENT.glob("*.ipynb"))
    if len(paths) != len(SESSION_IDS):
        raise ValueError("Expected four session notebooks")
    for session_id in SESSION_IDS:
        path, = CONTENT.glob(f"Py_{session_id}_*_JupyterLite.ipynb")
        if path.is_symlink():
            raise ValueError(f"Unexpected notebook symlink: {path}")
        doc = json.loads(path.read_text(encoding="utf-8"))
        if doc["nbformat"] != 4 or any(cell.get("outputs") for cell in doc["cells"]):
            raise ValueError(f"Expected a clean nbformat 4 notebook: {path}")
        yield path, doc


if __name__ == "__main__":
    for path, doc in notebooks():
        print(path.name, len(doc["cells"]))
