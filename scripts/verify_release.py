#!/usr/bin/env python3
"""Check that the published GitHub release serves the checked-out integration.

Exits 0 only when the release tagged v<version> has a light_sequencer.zip holding exactly the
files of custom_components/light_sequencer at HEAD. Needs git and no token.
"""
import argparse
import hashlib
import http.client
import io
import json
from pathlib import Path
import subprocess
import sys
import time
import urllib.error
import urllib.request
import zipfile

ROOT = Path(__file__).resolve().parents[1]
FOLDER = "custom_components/light_sequencer"
API = "https://api.github.com/repos/amartins14/HA-Light-Sequencer"
ASSET = "light_sequencer.zip"
WAIT = 300  # Seconds to wait for the release workflow to attach the zip.
INTERVAL = 15  # GitHub allows 60 requests an hour without a token.


class VerifyError(Exception):
    """Why the release doesn't pass, in words for the person running the check."""


def git(*args):
    try:
        return subprocess.run(["git", "-C", str(ROOT), *args], capture_output=True, check=True).stdout
    except FileNotFoundError:
        raise VerifyError("git isn't installed or isn't on PATH.") from None
    except subprocess.CalledProcessError as err:
        raise VerifyError(f"git failed: {err.stderr.decode(errors='replace').strip()}") from None


def tracked():
    """Return ({path in the folder: git blob hash}, version) for the folder at HEAD."""
    files = {}
    listing = git("ls-tree", "-r", "-z", "--full-tree", f"HEAD:{FOLDER}")
    for entry in filter(None, listing.split(b"\0")):
        info, path = entry.split(b"\t", 1)
        files[path.decode()] = info.split()[2].decode()
    if "manifest.json" not in files:
        raise VerifyError(f"{FOLDER}/manifest.json isn't committed at HEAD.")
    return files, manifest_version(git("cat-file", "blob", files["manifest.json"]), "at HEAD")


def manifest_version(data, where):
    try:
        return str(json.loads(data)["version"])
    except (ValueError, KeyError, TypeError):
        raise VerifyError(f"manifest.json {where} has no readable version.") from None


def blob_hash(data):
    return hashlib.sha1(b"blob %d\0" % len(data) + data).hexdigest()


def compare(files, version, archive):
    """Raise VerifyError unless the zip holds exactly these files."""
    try:
        with zipfile.ZipFile(io.BytesIO(archive)) as zipped:
            entries = [info for info in zipped.infolist() if not info.is_dir()]
            found = {info.filename: zipped.read(info) for info in entries}
    except Exception as err:  # A damaged zip can raise many things.
        raise VerifyError(f"{ASSET} can't be read as a zip: {err}") from None
    if len(found) != len(entries):
        raise VerifyError(f"{ASSET} holds the same file more than once.")
    if "manifest.json" not in found:
        raise VerifyError(f"{ASSET} has no manifest.json at its root.")
    released = manifest_version(found["manifest.json"], f"in {ASSET}")
    if released != version:
        raise VerifyError(f"Version mismatch: {ASSET} holds {released}, the checkout is {version}.")
    problems = [
        f"{label}: {', '.join(sorted(paths))}"
        for label, paths in (
            ("missing from the zip", files.keys() - found.keys()),
            ("only in the zip", found.keys() - files.keys()),
            ("different", [p for p in files.keys() & found.keys() if blob_hash(found[p]) != files[p]]),
        )
        if paths
    ]
    if problems:
        raise VerifyError(f"{ASSET} doesn't match the checkout. {'; '.join(problems)}.")


def fetch(url):
    request = urllib.request.Request(url, headers={"User-Agent": "light-sequencer-verify"})
    with urllib.request.urlopen(request, timeout=30) as response:
        return response.read()


def download(version, wait, fetch=fetch, sleep=time.sleep, clock=time.monotonic):
    """Return the release's zip, trying again until it appears or the wait runs out."""
    tag = f"v{version}"
    deadline = clock() + wait
    while True:
        try:
            release = json.loads(fetch(f"{API}/releases/tags/{tag}"))
            url = next(
                (a["browser_download_url"] for a in release["assets"]
                 if a["name"] == ASSET and a["state"] == "uploaded"),
                None,
            )
            if url:
                return fetch(url)
            reason = f"Release {tag} has no {ASSET}."
        except urllib.error.HTTPError as err:
            if err.code in (403, 429):
                raise VerifyError(
                    f"GitHub refused the request (HTTP {err.code}), most likely its hourly limit "
                    "for requests without a token. Try again later."
                ) from None
            reason = (f"There is no published release {tag}." if err.code == 404
                      else f"GitHub answered HTTP {err.code}.")
        except (OSError, http.client.HTTPException) as err:
            reason = f"Couldn't reach GitHub: {err}."
        except (ValueError, KeyError, TypeError):
            reason = "GitHub's answer couldn't be understood."
        left = deadline - clock()
        if left <= 0:
            raise VerifyError(f"{reason} Gave up after {wait:g} seconds.")
        print(f"{reason} Waiting...", flush=True)
        sleep(min(INTERVAL, left))


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--timeout", type=float, default=WAIT, metavar="SECONDS",
                        help=f"how long to wait for the zip (default {WAIT})")
    args = parser.parse_args(argv)
    try:
        files, version = tracked()
        compare(files, version, download(version, args.timeout))
    except VerifyError as err:
        print(f"FAILED: {err}", file=sys.stderr)
        return 1
    print(f"OK: release v{version} serves the checked-out {FOLDER} ({len(files)} files).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
