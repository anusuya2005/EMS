# Puts the trained weights into a copy of the Gemma files that Ollama already has
# (GGUF format), because this Ollama cannot read the merged folder itself.
# Only the layers that were trained are replaced.   Run after merge.py:
#   python -I to_gguf.py <gemma3 model blob> <gemma3 picture-reader blob>
import json, os, struct, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.join(HERE, "trained", "base")
MERGED = os.path.join(HERE, "trained", "merged")
OUT = os.path.join(HERE, "trained", "gguf")
F32, F16, Q8_0 = 0, 1, 8


def safetensors_index(folder):
    index = {}
    for file_name in sorted(os.listdir(folder)):
        if not file_name.endswith(".safetensors"):
            continue
        path = os.path.join(folder, file_name)
        with open(path, "rb") as file:
            size = struct.unpack("<Q", file.read(8))[0]
            header = json.loads(file.read(size))
        header.pop("__metadata__", None)
        for name, info in header.items():
            index[name] = (path, 8 + size, info)
    return index


def tensor(index, name):
    path, start, info = index[name]
    first, last = info["data_offsets"]
    with open(path, "rb") as file:
        file.seek(start + first)
        raw = file.read(last - first)
    if info["dtype"] == "BF16":
        values = (np.frombuffer(raw, "<u2").astype(np.uint32) << 16).view(np.float32)
    else:
        values = np.frombuffer(raw, "<f4")
    return values.reshape(info["shape"])


def read_gguf(path):
    file = open(path, "rb")
    number = lambda fmt: struct.unpack("<" + fmt, file.read(struct.calcsize(fmt)))[0]
    text = lambda: file.read(number("Q")).decode()
    kinds = {0: "B", 1: "b", 2: "H", 3: "h", 4: "I", 5: "i", 6: "f", 7: "?", 10: "Q", 11: "q", 12: "d"}

    def value(kind):
        if kind == 8:
            return text()
        if kind == 9:
            item = number("I")
            return [value(item) for _ in range(number("Q"))]
        return number(kinds[kind])

    assert file.read(4) == b"GGUF"
    number("I")
    tensor_count, key_count = number("Q"), number("Q")
    keys = {}
    for _ in range(key_count):
        key = text()
        keys[key] = value(number("I"))
    header_end = file.tell()
    tensors = []
    for _ in range(tensor_count):
        name = text()
        dims = [number("Q") for _ in range(number("I"))]
        tensors.append([name, dims, number("I"), number("Q")])
    align = keys.get("general.alignment", 32)
    data_start = -(-file.tell() // align) * align
    size = os.path.getsize(path)
    ordered = sorted(t[3] for t in tensors) + [size - data_start]
    for t in tensors:  # length = up to the next tensor
        t.append(ordered[ordered.index(t[3]) + 1] - t[3])
    file.seek(0)
    head = file.read(header_end)
    return file, head, tensors, data_start, align


def hf_name(name):
    """GGUF tensor name -> Hugging Face tensor name."""
    parts = name.split(".")
    if parts[0] == "blk":
        layer, part = parts[1], parts[2]
        kind = {"attn_q": "self_attn.q_proj", "attn_k": "self_attn.k_proj", "attn_v": "self_attn.v_proj",
                "attn_output": "self_attn.o_proj", "ffn_gate": "mlp.gate_proj", "ffn_up": "mlp.up_proj",
                "ffn_down": "mlp.down_proj"}.get(part)
        return kind and f"language_model.model.layers.{layer}.{kind}.{parts[-1]}"
    if parts[:2] == ["v", "blk"]:
        layer, part = parts[2], parts[3]
        kind = {"attn_q": "self_attn.q_proj", "attn_k": "self_attn.k_proj", "attn_v": "self_attn.v_proj",
                "attn_out": "self_attn.out_proj", "ffn_down": "mlp.fc1", "ffn_up": "mlp.fc2"}.get(part)
        return kind and f"vision_tower.vision_model.encoder.layers.{layer}.{kind}.{parts[-1]}"
    return None


def to_q8(values):
    """Ollama's 8-bit format: for every 32 numbers, one scale and 32 small whole numbers."""
    blocks = values.reshape(-1, 32).astype(np.float32)
    scale = np.abs(blocks).max(axis=1) / 127
    inverse = np.divide(1, scale, out=np.zeros_like(scale), where=scale > 0)
    out = np.zeros(len(blocks), dtype=[("d", "<f2"), ("q", "i1", 32)])
    out["d"] = scale
    out["q"] = np.clip(np.rint(blocks * inverse[:, None]), -127, 127)
    return out.tobytes()


learned = safetensors_index(os.path.dirname(next(
    os.path.join(root, f) for root, _, files in os.walk(os.path.join(HERE, "trained", "adapter"))
    for f in files if f == "adapter_model.safetensors")))
trained_names = {key.rsplit(".lora_", 1)[0].removeprefix("base_model.model.model.")
                 .replace("language_model.layers.", "language_model.model.layers.") + ".weight" for key in learned}
base, merged = safetensors_index(BASE), safetensors_index(MERGED)
os.makedirs(OUT, exist_ok=True)
used = set()

for source, target in zip(sys.argv[1:3], ["model.gguf", "mmproj.gguf"]):
    file, head, tensors, data_start, align = read_gguf(source)

    # safety check: unchanged numbers must be the same as in the downloaded Gemma
    checked = 0
    for name, dims, kind, offset, length in tensors:
        other = hf_name(name)
        if kind == F16 and other in base:
            file.seek(data_start + offset)
            old = np.frombuffer(file.read(int(np.prod(dims)) * 2), "<f2").astype(np.float32)
            want = tensor(base, other)
            assert list(want.shape) == dims[::-1], (name, want.shape, dims)
            assert np.abs(old - want.ravel()).max() < 0.01, f"{name} does not match {other}"
            checked += 1
    print(f"{target}: {checked} tensors compared with the download, all the same", flush=True)

    infos, plan, position = [], [], 0
    for name, dims, kind, offset, length in tensors:
        other = hf_name(name)
        if other in trained_names:
            count = int(np.prod(dims))
            new_kind = F16 if name.startswith("v.") else Q8_0
            size = count * 2 if new_kind == F16 else count // 32 * 34
            plan.append((other, new_kind, size))
            used.add(other)
        else:
            new_kind, size = kind, length
            plan.append((None, offset, size))
        infos.append((name, dims, new_kind, position))
        position = -(-(position + size) // align) * align

    with open(os.path.join(OUT, target), "wb") as out:
        out.write(head)
        for name, dims, kind, offset in infos:
            raw = name.encode()
            out.write(struct.pack("<Q", len(raw)) + raw + struct.pack("<I", len(dims)))
            out.write(struct.pack(f"<{len(dims)}Q", *dims) + struct.pack("<IQ", kind, offset))
        out.write(b"\0" * (-out.tell() % align))
        start = out.tell()
        for (name, dims, kind, offset), (other, extra, size) in zip(infos, plan):
            out.seek(start + offset)
            if other is None:  # not trained: copy as it is
                file.seek(data_start + extra)
                out.write(file.read(size))
            else:
                values = tensor(merged, other)
                assert list(values.shape) == dims[::-1], (name, values.shape, dims)
                out.write(values.astype("<f2").tobytes() if extra == F16 else to_q8(values))
        out.truncate(start + position)
    print(f"{target}: written, {os.path.getsize(os.path.join(OUT, target)) / 1e9:.2f} GB", flush=True)

assert used == trained_names, f"not placed: {sorted(trained_names - used)[:4]}"
print(f"All {len(used)} trained layers are in the new files.")
