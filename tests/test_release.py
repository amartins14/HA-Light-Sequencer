"""The version and the release zip name are each declared in several places. They must agree."""
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
INTEGRATION = ROOT / "custom_components" / "light_sequencer"


def read(path):
    return path.read_text(encoding="utf-8")


def test_versions_agree():
    version = json.loads(read(INTEGRATION / "manifest.json"))["version"]
    assert re.findall(r'^VERSION = "([^"]+)"$', read(INTEGRATION / "const.py"), re.M) == [version]
    readme = read(ROOT / "README.md")
    assert re.findall(r"badge/version-([\d.]+)-", readme) == [version]
    assert re.findall(r'alt="Version ([\d.]+)"', readme) == [version]
    # The newest entry, which has to carry a date.
    newest = re.search(r"^## (.+)$", read(ROOT / "CHANGELOG.md"), re.M).group(1)
    assert re.fullmatch(rf"{re.escape(version)} \(\d{{4}}-\d{{2}}-\d{{2}}\)", newest)


def test_hacs_installs_the_zip_the_release_workflow_attaches():
    hacs = json.loads(read(ROOT / "hacs.json"))
    assert hacs["zip_release"] is True
    assert hacs["filename"] == "light_sequencer.zip"
    assert f'/{hacs["filename"]}" --clobber' in read(ROOT / ".github" / "workflows" / "release.yml")
