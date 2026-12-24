"""Explicit public-data setup. No account or document data is read."""

from hashlib import sha1, sha256
from pathlib import Path
from urllib.request import urlopen

CACHE = Path(__file__).parent / "model_cache"
BASE = "https://www.onetcenter.org/dl_files/database/db_29_3_text/"
REV = "30b0a37ccaaa32f332884b96992754e246e48c5f"
BERT = f"https://huggingface.co/google/bert_uncased_L-2_H-128_A-2/resolve/{REV}/"
ARTIFACTS = [
    (
        BASE,
        "Occupation Data.txt",
        265794,
        "63e6029d3d30ff5c7cf39b5304a733b77a409e01c65ae7095fe92f6d18d74a66",
    ),
    (
        BASE,
        "Technology Skills.txt",
        2594265,
        "fe7c37380174a03bea9c7138cddfb46d7c75d23a02d192b35bddab2b735d8fda",
    ),
    (
        BERT,
        "model.safetensors",
        17739144,
        "7fb69ad9f6866d8983183c930e33828f326470bf6ad8bbb2ad4ed957a92e9414",
    ),
    (BERT, "vocab.txt", 231508, "fb140275c155a9c7c5a3b3e0e77a9e839594a938"),
]


def prepare():
    CACHE.mkdir(exist_ok=True)
    for base, name, size, expected in ARTIFACTS:
        target = CACHE / name
        if target.exists():
            data = target.read_bytes()
        else:
            with urlopen(base + name.replace(" ", "%20"), timeout=90) as response:
                data = response.read(size + 1)
        digest = (
            sha256(data)
            if len(expected) == 64
            else sha1(f"blob {size}\0".encode() + data, usedforsecurity=False)
        )
        if len(data) != size or digest.hexdigest() != expected:
            raise ValueError("Unexpected artifact: " + name)
        if not target.exists():
            target.write_bytes(data)
        print(name, size)


if __name__ == "__main__":
    prepare()
