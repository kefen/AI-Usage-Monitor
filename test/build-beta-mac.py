"""Repackage the pinned accepted runtime with the current desktop-beta payload."""
import hashlib
import json
import os
from pathlib import Path
import plistlib
import shutil
import struct
import subprocess
import sys
import tempfile
import urllib.request
from mac_icons import archive_dmg

label = sys.argv[1]
bases = {
    "Apple-Silicon": ("24c75fc4624072f13d99fbd411d94e63539795a2318930ff26fc1d3688b7bf1e", 0x100000c),
    "Intel": ("eec18ec25e159362ba286399272eaf46602bca037025c07cf4034f5f55bf4a3e", 0x1000007),
}
expected, cpu = bases[label]
root = Path(__file__).resolve().parents[1]
payload = root / "desktop-beta/app"
version = json.loads((payload / "package.json").read_text())["version"]
assert version == "0.16.19-beta.7"
out = root / "dist/beta7"
out.mkdir(parents=True, exist_ok=True)


def run(*args):
    subprocess.run([str(a) for a in args], check=True)


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


with tempfile.TemporaryDirectory() as temp:
    tmp = Path(temp)
    base = tmp / "base.dmg"
    name = f"AI-Usage-Monitor-0.16.19-beta.6-r2-macOS-{label}.dmg"
    url = f"https://github.com/kefen/AI-Usage-Monitor/releases/download/v0.16.19-beta.6/{name}"
    with urllib.request.urlopen(url, timeout=120) as response, base.open("wb") as target:
        shutil.copyfileobj(response, target)
    assert digest(base) == expected, "Accepted runtime digest changed"
    mount, volume = tmp / "mount", tmp / "volume"
    mount.mkdir()
    volume.mkdir()
    app = volume / "AI Usage Monitor.app"
    run("hdiutil", "attach", "-readonly", "-nobrowse", "-mountpoint", mount, base)
    try:
        run("ditto", "--norsrc", "--noextattr", mount / app.name, app)
    finally:
        run("hdiutil", "detach", mount)
    resources = app / "Contents/Resources"
    destination = resources / "app"
    assert destination.is_dir() and destination.is_relative_to(tmp)
    shutil.rmtree(destination)
    shutil.copytree(payload, destination, ignore=shutil.ignore_patterns("*.test.mjs"))
    for file in payload.rglob("*"):
        if file.is_file() and not file.name.endswith(".test.mjs"):
            assert digest(file) == digest(destination / file.relative_to(payload))
    info = app / "Contents/Info.plist"
    props = plistlib.loads(info.read_bytes())
    props.update(CFBundleVersion=version, CFBundleShortVersionString=version,
                 CFBundleIconFile="Monitor.icns")
    props.pop("CFBundleIconName", None)
    info.write_bytes(plistlib.dumps(props))
    binary = app / "Contents/MacOS" / props["CFBundleExecutable"]
    with binary.open("rb") as stream:
        assert struct.unpack("<II", stream.read(8)) == (0xfeedfacf, cpu)
    icon = (payload / "assets/Monitor.icns").read_bytes()
    (resources / "Monitor.icns").write_bytes(icon)
    (volume / ".VolumeIcon.icns").write_bytes(icon)
    (volume / "Applications").symlink_to("/Applications")
    run("xattr", "-cr", app)
    run("codesign", "--force", "--deep", "--sign", "-", app)
    run("codesign", "--verify", "--deep", "--strict", app)
    run("SetFile", "-a", "C", volume)
    dmg = out / f"AI-Usage-Monitor-{version}-r2-macOS-{label}.dmg"
    run("hdiutil", "create", "-fs", "HFS+", "-volname", "AI Usage Monitor",
        "-srcfolder", volume, "-format", "UDZO", dmg)
    run("hdiutil", "verify", dmg)
    run("hdiutil", "attach", "-readonly", "-nobrowse", "-mountpoint", mount, dmg)
    try:
        installed = mount / app.name
        run("codesign", "--verify", "--deep", "--strict", installed)
        assert plistlib.loads((installed / "Contents/Info.plist").read_bytes())["CFBundleShortVersionString"] == version
        for file in payload.rglob("*"):
            if file.is_file() and not file.name.endswith(".test.mjs"):
                assert digest(file) == digest(installed / "Contents/Resources/app" / file.relative_to(payload))
        assert (mount / ".VolumeIcon.icns").read_bytes() == icon
        assert (installed / "Contents/Resources/Monitor.icns").read_bytes() == icon
    finally:
        run("hdiutil", "detach", mount)
    archive = archive_dmg(dmg, icon)
    print(json.dumps({"version": version, "architecture": label,
                      "dmgSha256": digest(dmg), "zipSha256": digest(archive),
                      "payloadVerified": True, "uiAcceptance": False}), flush=True)
