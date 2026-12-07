"""Stage the exact accepted beta.7 assets into its existing draft only."""
import hashlib
import json
from pathlib import Path
import subprocess

repo = "kefen/AI-Usage-Monitor"
version = "0.16.19-beta.7"


def gh(*args):
    return subprocess.check_output(["gh", *args], text=True)


run = json.loads(gh("api", f"repos/{repo}/actions/runs/47784571987"))
assert run["conclusion"] == "success"
assert run["head_sha"] == "2f30cdc8061783806231828123a7fb419f8ab690"
hashes = {
    "Apple-Silicon.dmg": "90696a22172002154057474c016b49f41064f3eb6069a1d3bb03ee138d998d2a",
    "Apple-Silicon.zip": "157cd15f604baedd7686ca2924a823dd793e387a0d0dd91d795e2bfc92d41143",
    "Intel.dmg": "b64a61851dcbaaf6fc1b6de2a85128d08698d9147b474588f703ba2b1f5de027",
    "Intel.zip": "424244609f672c06461b4174771ac914841ccdf7115499af266a6a1ae7c7ffb2",
}
releases = json.loads(gh("api", f"repos/{repo}/releases?per_page=30"))
release, = [r for r in releases if r["tag_name"] == "v" + version]
assert release["draft"] and release["prerelease"]
files = []
for suffix, digest in hashes.items():
    file = Path(f"accepted/AI-Usage-Monitor-{version}-r2-macOS-{suffix}")
    assert hashlib.sha256(file.read_bytes()).hexdigest() == digest
    files.append(file)
gh("release", "upload", "v" + version, *map(str, files), "--repo", repo)
release = json.loads(gh("api", f"repos/{repo}/releases/{release['id']}"))
for file in files:
    asset, = [a for a in release["assets"] if a["name"] == file.name]
    assert asset["digest"] == "sha256:" + hashlib.sha256(file.read_bytes()).hexdigest()
entries = sorted(release["assets"], key=lambda a: a["name"])
assert len(entries) == 6 and all(a["digest"].startswith("sha256:") for a in entries)
sums = Path(f"accepted/AI-Usage-Monitor-{version}-SHA256SUMS.txt")
sums.write_text("".join(a["digest"][7:] + "  " + a["name"] + "\n" for a in entries))
gh("release", "upload", "v" + version, str(sums), "--repo", repo)
print("Seven beta.7 assets staged and hashes verified; release remains draft", flush=True)
