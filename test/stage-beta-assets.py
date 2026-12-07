"""Upload exact native-accepted images to existing drafts, never publish a release."""
import hashlib
import json
from pathlib import Path
import subprocess
from mac_icons import archive_dmg

repo = "kefen/AI-Usage-Monitor"
def gh(*args):
    return subprocess.check_output(["gh", *args], text=True)

run = json.loads(gh("api", f"repos/{repo}/actions/runs/47762132872"))
assert run["conclusion"] == "success"
assert run["head_sha"] == "8f3a14c45c4b17317404652dfa9c38a41dabee04"
expected = {
    "5": ("da0470667f5e8fc4501d59a4496399cb9d46f70e378c1e61fdc9756924efc556", "95884e0a2061717936876ed39238b43eaab0f9e85326919871cea626e72ee14f"),
    "6": ("4476e6faa1976a24649e7b447eb19bf8427bfaef530ebe704a711cabcf2193ac", "69504efe868e5a0407da28591f5a18ed9ebcdb32bf99504f9bd7b5da8cde680b"),
}
icon = Path("desktop-beta/app/assets/Monitor.icns").read_bytes()
assert icon[:4] == b"icns"
releases = json.loads(gh("api", f"repos/{repo}/releases?per_page=30"))
prepared = []
for n, hashes in expected.items():
    version = f"0.16.19-beta.{n}"
    release, = [r for r in releases if r["tag_name"] == "v" + version]
    assert release["draft"] and release["prerelease"]
    assets = []
    for label, digest in zip(["Apple-Silicon", "Intel"], hashes):
        dmg = Path(f"accepted/AI-Usage-Monitor-{version}-r2-macOS-{label}.dmg")
        assert hashlib.sha256(dmg.read_bytes()).hexdigest() == digest
        assets.extend([dmg, archive_dmg(dmg, icon)])
    prepared.append((version, release["id"], assets))
for version, release_id, assets in prepared:
    gh("release", "upload", "v" + version, *map(str, assets), "--repo", repo, "--clobber")
    release = json.loads(gh("api", f"repos/{repo}/releases/{release_id}"))
    for file in assets:
        a, = [a for a in release["assets"] if a["name"] == file.name]
        assert a["digest"] == "sha256:" + hashlib.sha256(file.read_bytes()).hexdigest()
    entries = sorted([a for a in release["assets"] if not a["name"].endswith("SHA256SUMS.txt")], key=lambda a: a["name"])
    assert len(entries) == 6 and all(a["digest"].startswith("sha256:") for a in entries)
    sums = Path(f"accepted/AI-Usage-Monitor-{version}-SHA256SUMS.txt")
    sums.write_text("".join(a["digest"][7:] + "  " + a["name"] + "\n" for a in entries))
    gh("release", "upload", "v" + version, str(sums), "--repo", repo, "--clobber")
    print(version, "exact accepted Mac images staged; release remains draft", flush=True)
