"""Finder metadata for cross-built HFS+ images and their downloadable files."""
import struct
from zipfile import ZipFile


def root_icon_flag(image, enable=False):
    # xorriso emits a contiguous HFS+ catalog. Find the root folder by CNID,
    # not by its label or a byte pattern that could occur in file contents.
    with image.open("r+b" if enable else "rb") as f:
        def read(offset, size):
            f.seek(offset)
            data = f.read(size)
            assert len(data) == size
            return data

        unit, = struct.unpack(">H", read(2, 2))
        for n in range(1, 16):
            p = read(n * unit, 80)
            if p[:2] == b"PM" and p[48:80].rstrip(b"\0") == b"Apple_HFS":
                start = unit * struct.unpack_from(">I", p, 8)[0]
                break
        else:
            raise ValueError("Missing HFS+ partition")
        header = read(start + 1024, 512)
        assert header[:2] in (b"H+", b"HX")
        block, = struct.unpack_from(">I", header, 40)
        extent, count = struct.unpack_from(">II", header, 288)
        catalog = start + extent * block
        leaf, = struct.unpack(">I", read(catalog + 24, 4))
        size, = struct.unpack(">H", read(catalog + 32, 2))
        assert leaf and (leaf + 1) * size <= count * block
        pos = catalog + leaf * size
        node = read(pos, size)
        assert node[8] == 255
        for i in range(struct.unpack_from(">H", node, 10)[0]):
            rec, = struct.unpack_from(">H", node, size - 2*(i+1))
            key_len, parent = struct.unpack_from(">HI", node, rec)
            value = rec + 2 + key_len
            if parent != 1 or node[value:value+2] != b"\0\1":
                continue
            assert struct.unpack_from(">I", node, value + 8)[0] == 2
            flags, = struct.unpack_from(">H", node, value + 56)
            if enable:
                f.seek(pos + value + 56)
                f.write(struct.pack(">H", flags | 0x400))
            else:
                assert flags & 0x400, "Root folder lacks kHasCustomIcon"
            return
        raise ValueError("Missing HFS+ root folder")


def finder_metadata(icon):
    # Classic resource map: one 'icns' resource, kCustomIconResource (-16455).
    data = struct.pack(">I", len(icon)) + icon
    header = struct.pack(">4I", 256, 256 + len(data), len(data), 50)
    types = struct.pack(">H4sHH", 0, b"icns", 0, 10)
    ref = struct.pack(">hHII", -16455, 0xffff, 0, 0)
    resource = (header.ljust(256, b"\0") + data + header + bytes(8)
                + struct.pack(">HH", 28, 50) + types + ref)
    finder = bytes(8) + struct.pack(">H", 0x400) + bytes(22)
    # AppleDouble v2, FinderInfo followed by resource fork.
    return (struct.pack(">II16sH", 0x51607, 0x20000, b"Mac OS X        ", 2)
            + struct.pack(">6I", 9, 50, 32, 2, 82, len(resource)) + finder + resource)


def archive_dmg(dmg, icon):
    target = dmg.with_suffix(".zip")
    tmp = target.with_suffix(".zip.tmp")
    sidecar = "__MACOSX/._" + dmg.name
    with ZipFile(tmp, "w") as out:
        out.write(dmg, dmg.name)
        out.writestr(sidecar, finder_metadata(icon))
    with ZipFile(tmp) as result:
        assert result.testzip() is None
        meta = result.read(sidecar)
        entries = {tag: meta[pos:pos+n] for tag, pos, n in
                   struct.iter_unpack(">III", meta[26:50])}
        assert struct.unpack_from(">H", entries[9], 8)[0] & 0x400
        fork = entries[2]
        data, m, _, _ = struct.unpack_from(">IIII", fork)
        types = m + struct.unpack_from(">H", fork, m + 24)[0]
        assert fork[types+2:types+6] == b"icns"
        ref = types + struct.unpack_from(">H", fork, types + 8)[0]
        assert struct.unpack_from(">h", fork, ref)[0] == -16455
        data += struct.unpack_from(">I", fork, ref+4)[0] & 0xffffff
        length, = struct.unpack_from(">I", fork, data)
        assert fork[data+4:data+4+length] == icon
    tmp.replace(target)
    return target
