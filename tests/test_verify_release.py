"""The release check, with GitHub and git faked: the test containers have neither to offer."""
import importlib.util
import io
import json
from pathlib import Path
import subprocess
import urllib.error
import zipfile

import pytest

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "verify_release.py"
spec = importlib.util.spec_from_file_location("verify_release", SCRIPT)
verify = importlib.util.module_from_spec(spec)
spec.loader.exec_module(verify)

FILES = {"manifest.json": b'{"version": "1.2.3"}', "frontend/panel.js": b"export {};\n"}
HASHES = {path: verify.blob_hash(data) for path, data in FILES.items()}
ZIP_URL = "https://example.invalid/light_sequencer.zip"


def zipped(files):
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        archive.writestr("frontend/", b"")  # git archive adds folder entries.
        for path, data in files.items():
            archive.writestr(path, data)
    return buffer.getvalue()


def release(*names, state="uploaded"):
    assets = [{"name": n, "state": state, "browser_download_url": ZIP_URL} for n in names]
    return json.dumps({"assets": assets}).encode()


def http_error(code):
    return urllib.error.HTTPError("url", code, "error", {}, None)


class GitHub:
    """Answers the release lookups in turn (the last one repeats) and keeps its own clock."""

    def __init__(self, *answers, archive=b"zip"):
        self.answers, self.archive = list(answers), archive
        self.now, self.urls = 0.0, []

    def fetch(self, url):
        self.urls.append(url)
        if url == ZIP_URL:
            answer = self.archive
        else:
            answer = self.answers.pop(0) if len(self.answers) > 1 else self.answers[0]
        if isinstance(answer, Exception):
            raise answer
        return answer

    def sleep(self, seconds):
        self.now += seconds

    def download(self, wait=60):
        return verify.download("1.2.3", wait, self.fetch, self.sleep, lambda: self.now)


def test_blob_hash_is_gits():
    assert verify.blob_hash(b"") == "e69de29bb2d1d6434b8b29ae775ad8c2e48c5391"
    assert verify.blob_hash(b"hello\n") == "ce013625030ba8dba906f756967f9e9ca394464a"


def test_the_same_files_pass():
    verify.compare(HASHES, "1.2.3", zipped(FILES))


@pytest.mark.parametrize(
    ("files", "reason"),
    [
        ({**FILES, "frontend/panel.js": b"export {};\r\n"}, "different: frontend/panel.js"),
        ({"manifest.json": FILES["manifest.json"]}, "missing from the zip: frontend/panel.js"),
        ({**FILES, "extra.pyc": b""}, "only in the zip: extra.pyc"),
        ({**FILES, "manifest.json": b'{"version": "1.2.2"}'}, "holds 1.2.2, the checkout is 1.2.3"),
        ({**FILES, "manifest.json": b"{}"}, "no readable version"),
        ({f"light_sequencer/{p}": d for p, d in FILES.items()}, "no manifest.json at its root"),
    ],
)
def test_other_files_fail(files, reason):
    with pytest.raises(verify.VerifyError, match=reason):
        verify.compare(HASHES, "1.2.3", zipped(files))


def test_a_repeated_file_fails():
    with pytest.warns(UserWarning):
        buffer = io.BytesIO(zipped(FILES))
        with zipfile.ZipFile(buffer, "a") as archive:
            archive.writestr("frontend/panel.js", FILES["frontend/panel.js"])
    with pytest.raises(verify.VerifyError, match="more than once"):
        verify.compare(HASHES, "1.2.3", buffer.getvalue())


def test_something_that_is_not_a_zip_fails():
    with pytest.raises(verify.VerifyError, match="can't be read as a zip"):
        verify.compare(HASHES, "1.2.3", b"<html>")


def test_waits_for_the_release_and_then_the_asset():
    github = GitHub(
        http_error(404),
        release(),
        release("light_sequencer.zip", state="starter"),
        release("light_sequencer.zip"),
    )
    assert github.download() == b"zip"
    assert github.urls[0].endswith("/repos/amartins14/HA-Light-Sequencer/releases/tags/v1.2.3")
    assert github.now == 3 * verify.INTERVAL


@pytest.mark.parametrize(
    ("answer", "reason"),
    [
        (http_error(404), "no published release v1.2.3"),
        (release("other.zip"), "has no light_sequencer.zip"),
        (http_error(502), "HTTP 502"),
        (urllib.error.URLError("offline"), "Couldn't reach GitHub"),
        (b"not json", "couldn't be understood"),
    ],
)
def test_gives_up_after_the_wait(answer, reason):
    github = GitHub(answer)
    with pytest.raises(verify.VerifyError, match=f"{reason}.*Gave up after 40 seconds"):
        github.download(wait=40)
    assert github.now == 40


@pytest.mark.parametrize("code", [403, 429])
def test_a_refusal_fails_at_once(code):
    github = GitHub(http_error(code))
    with pytest.raises(verify.VerifyError, match="hourly limit"):
        github.download()
    assert len(github.urls) == 1


def test_reads_the_tracked_files_and_version_from_head(monkeypatch):
    listing = b"".join(f"100644 blob {sha}\t{path}\0".encode() for path, sha in HASHES.items())

    def run(command, **kwargs):
        out = listing if "ls-tree" in command else FILES["manifest.json"]
        return subprocess.CompletedProcess(command, 0, stdout=out)

    monkeypatch.setattr(verify.subprocess, "run", run)
    assert verify.tracked() == (HASHES, "1.2.3")


@pytest.mark.parametrize(
    ("error", "reason"),
    [
        (FileNotFoundError(), "git isn't installed"),
        (subprocess.CalledProcessError(128, "git", stderr=b"fatal: nope"), "git failed: fatal: nope"),
    ],
)
def test_git_trouble_is_a_plain_failure(monkeypatch, capsys, error, reason):
    def run(*args, **kwargs):
        raise error

    monkeypatch.setattr(verify.subprocess, "run", run)
    assert verify.main([]) == 1
    assert reason in capsys.readouterr().err


@pytest.mark.parametrize(("files", "status"), [(FILES, 0), ({**FILES, "extra": b""}, 1)])
def test_exit_status(monkeypatch, capsys, files, status):
    monkeypatch.setattr(verify, "tracked", lambda: (HASHES, "1.2.3"))
    monkeypatch.setattr(verify, "download", lambda version, wait: zipped(files))
    assert verify.main([]) == status
    out, err = capsys.readouterr()
    assert (out if status == 0 else err).startswith("OK:" if status == 0 else "FAILED:")
