from functools import lru_cache
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2] / "model_cache"


class MiniLM:
    def __init__(self):
        import onnxruntime as ort
        from tokenizers import Tokenizer

        options = ort.SessionOptions()
        options.intra_op_num_threads = 2
        options.inter_op_num_threads = 1
        self.session = ort.InferenceSession(
            str(ROOT / "model_quint8_avx2.onnx"),
            options,
            providers=["CPUExecutionProvider"],
        )
        self.tokens = Tokenizer.from_file(str(ROOT / "tokenizer.json"))
        self.tokens.enable_truncation(max_length=48)
        self.tokens.enable_padding()

    def encode(self, texts):
        groups = []
        for i in range(0, len(texts), 12):
            batch = self.tokens.encode_batch(texts[i : i + 12])
            ids = np.array([t.ids for t in batch], dtype=np.int64)
            mask = np.array([t.attention_mask for t in batch], dtype=np.int64)
            hidden = self.session.run(
                None,
                {
                    "input_ids": ids,
                    "attention_mask": mask,
                    "token_type_ids": np.zeros_like(ids),
                },
            )[0]
            vector = (hidden * mask[:, :, None]).sum(axis=1)
            groups.append(
                vector / np.maximum(np.linalg.norm(vector, axis=1, keepdims=True), 1e-8)
            )
        return np.concatenate(groups)


@lru_cache(maxsize=1)
def encoder():
    return MiniLM()
