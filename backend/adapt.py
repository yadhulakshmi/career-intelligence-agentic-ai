"""CPU-only last-block fine-tuning of Google BERT Tiny."""

import time

import numpy as np
from safetensors.numpy import load_file
from scipy.special import erf, softmax
from tokenizers import BertWordPieceTokenizer

from download_career import CACHE


def norm(x):
    inv = 1 / np.sqrt(x.var(-1, keepdims=True) + 1e-12)
    return (x - x.mean(-1, keepdims=True)) * inv, inv


def prefix(text):
    w = load_file(CACHE / "model.safetensors")
    tokenizer = BertWordPieceTokenizer(str(CACHE / "vocab.txt"), lowercase=True)
    tokenizer.enable_truncation(max_length=64)
    tokenizer.enable_padding()

    def dense(x, k):
        return x @ w[k + ".weight"].T + w[k + ".bias"]

    def ln(x, k):
        return norm(x)[0] * w[k + ".weight"] + w[k + ".bias"]

    hidden = []
    residual = []
    for start in range(0, len(text), 8):
        batch = tokenizer.encode_batch(text[start : start + 8])
        ids = np.array([b.ids for b in batch])
        mask = np.array([b.attention_mask for b in batch], dtype="f")
        n, length = ids.shape
        e = "bert.embeddings."
        x = ln(
            w[e + "word_embeddings.weight"][ids]
            + w[e + "position_embeddings.weight"][:length]
            + w[e + "token_type_embeddings.weight"][0],
            e + "LayerNorm",
        )
        for i in range(2):
            k = f"bert.encoder.layer.{i}."
            q, key, v = [
                dense(x, k + "attention.self." + a)
                .reshape(n, length, 2, 64)
                .transpose(0, 2, 1, 3)
                for a in ("query", "key", "value")
            ]
            att = softmax(
                q @ key.swapaxes(-2, -1) / 8 + (mask[:, None, None, :] - 1) * 10000,
                axis=-1,
            )
            z = (att @ v).transpose(0, 2, 1, 3).reshape(n, length, 128)
            x = ln(
                x + dense(z, k + "attention.output.dense"),
                k + "attention.output.LayerNorm",
            )
            if i:
                x = x[:, 0]
            h = dense(x, k + "intermediate.dense")
            h = 0.5 * h * (1 + erf(h / 1.41421356237))
            if not i:
                x = ln(x + dense(h, k + "output.dense"), k + "output.LayerNorm")
        hidden.append(h)
        residual.append(x)
    return (
        np.vstack(hidden),
        np.vstack(residual),
        [
            w[k + "output." + s].copy()
            for s in (
                "dense.weight",
                "dense.bias",
                "LayerNorm.weight",
                "LayerNorm.bias",
            )
        ],
    )


def adapt(text, y, split, metrics):
    start = time.perf_counter()
    t, v, test = split
    h, r, (weight, bias, gamma, beta) = prefix(text)
    original = weight.copy()
    head = np.zeros((128, 5), dtype="f")
    intercept = np.zeros(5, dtype="f")
    truth = np.eye(5, dtype="f")[np.unique(y, return_inverse=True)[1]]
    result = {}
    params = [head, intercept, weight, bias]

    def forward():
        z, inv = norm(r + h @ weight.T + bias)
        cls = z * gamma + beta
        return softmax(cls @ head + intercept, axis=1), cls, z, inv

    for stage, rates in [
        ("frozen", [0.005, 0.005]),
        ("adapted", [0.001, 0.001, 0.0002, 0.0002]),
    ]:
        first = [0] * 4
        second = [0] * 4
        best = -1
        for epoch in range(101):
            probs, cls, z, inv = forward()
            score = metrics(y[v], probs[v])["f1"]
            if score > best:
                best = score
                snapshot = [p.copy() for p in params]
                chosen = epoch
            if epoch == 100:
                break
            d = (probs[t] - truth[t]) / len(t)
            g = (d @ head.T) * gamma
            dx = inv[t] * (
                g - g.mean(1, keepdims=True) - z[t] * (g * z[t]).mean(1, keepdims=True)
            )
            gradients = [cls[t].T @ d, d.sum(0), dx.T @ h[t], dx.sum(0)]
            for i, lr in enumerate(rates):
                first[i] = 0.9 * first[i] + 0.1 * gradients[i]
                second[i] = 0.999 * second[i] + 0.001 * gradients[i] ** 2
                params[i] -= (
                    lr
                    * first[i]
                    / (1 - 0.9 ** (epoch + 1))
                    / (np.sqrt(second[i] / (1 - 0.999 ** (epoch + 1))) + 1e-8)
                )
        for p, s in zip(params, snapshot):
            p[:] = s
        probs = forward()[0]
        result[stage] = dict(
            epoch=chosen,
            parameters=sum(p.size for p in params[: len(rates)]),
            train=metrics(y[t], probs[t]),
            validation=metrics(y[v], probs[v]),
            test=metrics(y[test], probs[test]),
        )
        print(stage, chosen, result[stage]["test"]["f1"])
    result["weightDelta"] = float(np.linalg.norm(weight - original))
    result["seconds"] = time.perf_counter() - start
    np.savez(
        CACHE / "adapted.npz", head=head, intercept=intercept, weight=weight, bias=bias
    )
    return result
