"""Explicit setup only. The application never downloads models during inference."""

from hashlib import sha1, sha256
from pathlib import Path
from urllib.request import urlopen

REVISION = "1110a243fdf4706b3f48f1d95db1a4f5529b4d41"
ROOT = Path(__file__).parent / "model_cache"


def install():
    ROOT.mkdir(exist_ok=True)
    for name, size, expected in [
        (
            "onnx/model_quint8_avx2.onnx",
            23046789,
            "b941bf19f1f1283680f449fa6a7336bb5600bdcd5f84d10ddc5cd72218a0fd21",
        ),
        ("tokenizer.json", 466247, "cb202bfe2e3c98645018a6d12f182a434c9d3e02"),
    ]:
        with urlopen(
            f"https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/resolve/{REVISION}/{name}",
            timeout=90,
        ) as r:
            data = r.read(size + 1)
        digest = (
            sha256(data)
            if name.endswith(".onnx")
            else sha1(f"blob {size}\0".encode() + data, usedforsecurity=False)
        )
        if len(data) != size or digest.hexdigest() != expected:
            raise ValueError("Unexpected model artifact")
        (ROOT / Path(name).name).write_bytes(data)
        print(name, len(data))


if __name__ == "__main__":
    install()
