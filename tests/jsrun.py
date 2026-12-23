"""Run real functions from static/app.js under Node, without a browser.

Mark a self-contained part of app.js with `/* test:begin NAME */` and `/* test:end NAME */`, then:

    run_js('scaleText([{method: "V60", rating: 9}])', "util", "scale")

The named blocks are loaded in order and the expression comes back through JSON.
"""
import json
import re
import subprocess
from pathlib import Path

APP_JS = Path(__file__).resolve().parent.parent / "static" / "app.js"


def js_block(name):
    found = re.findall(rf"/\* test:begin {name} \*/\n(.*?)/\* test:end {name} \*/", APP_JS.read_text(encoding="utf-8"), re.S)
    assert len(found) == 1, f"expected one test block named {name!r} in app.js, found {len(found)}"
    return found[0]


def run_js(expression, *blocks):
    script = '"use strict";\n' + "".join(map(js_block, blocks)) + f"process.stdout.write(JSON.stringify({expression}));\n"
    res = subprocess.run(["node", "-"], input=script, capture_output=True, text=True)
    assert res.returncode == 0, f"node failed:\n{res.stderr}"
    return json.loads(res.stdout)
