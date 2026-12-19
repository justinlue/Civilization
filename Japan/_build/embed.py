"""Refresh the offline map after changing either JSON data file."""
import json
from pathlib import Path

root = Path(__file__).resolve().parent
page = root.parent / "index.html"
html = page.read_text(encoding="utf-8")
for key, filename in [("geometry", "mapgeo.json"), ("content", "content.json")]:
    start = html.index(">", html.index(f'<script id="{key}"')) + 1
    end = html.index("</script>", start)
    data = json.loads((root / filename).read_text(encoding="utf-8"))
    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    html = html[:start] + payload.replace("<", r"\u003c") + html[end:]
page.write_text(html, encoding="utf-8")
