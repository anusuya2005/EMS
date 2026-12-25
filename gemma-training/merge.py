# Adds what was learned in Colab (LoRA) into a copy of the full Gemma model.
# new weight = old weight + (B x A) * alpha / r      Needs only numpy.
# Run:  python merge.py
import glob, json, os, shutil, struct
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.join(HERE, "trained", "base")        # the full model from Hugging Face
OUT = os.path.join(HERE, "trained", "merged")       # base + what was learned
ADAPTER = glob.glob(os.path.join(HERE, "trained", "adapter", "**", "adapter_model.safetensors"), recursive=True)[0]


def header_of(path):
    with open(path, "rb") as file:
        size = struct.unpack("<Q", file.read(8))[0]
        header = json.loads(file.read(size))
    header.pop("__metadata__", None)
    return header, 8 + size


def to_float(raw, dtype):
    if dtype == "BF16":
        return (np.frombuffer(raw, "<u2").astype(np.uint32) << 16).view(np.float32)
    return np.frombuffer(raw, "<f4").copy()


def from_float(values, dtype):
    if dtype == "BF16":  # round to the nearest BF16 number
        bits = values.view(np.uint32)
        return ((bits + 0x7FFF + ((bits >> 16) & 1)) >> 16).astype("<u2").tobytes()
    return values.astype("<f4").tobytes()


# 1. read what was learned: pairs of small tables A and B
config = json.load(open(os.path.join(os.path.dirname(ADAPTER), "adapter_config.json")))
scale = config["lora_alpha"] / config["r"]
header, start = header_of(ADAPTER)
learned = {}
with open(ADAPTER, "rb") as file:
    for key, info in header.items():
        name, side = key.rsplit(".lora_", 1)
        name = name.removeprefix("base_model.model.model.").replace("language_model.layers.", "language_model.model.layers.")
        file.seek(start + info["data_offsets"][0])
        raw = file.read(info["data_offsets"][1] - info["data_offsets"][0])
        learned.setdefault(name + ".weight", {})[side[0]] = to_float(raw, info["dtype"]).reshape(info["shape"])

# 2. copy the full model, then change the copy (the download stays as it was)
shutil.rmtree(OUT, ignore_errors=True)
shutil.copytree(BASE, OUT)
done = set()
for shard in sorted(glob.glob(os.path.join(OUT, "*.safetensors"))):
    header, start = header_of(shard)
    with open(shard, "r+b") as file:
        for name, info in header.items():
            if name not in learned:
                continue
            first, last = info["data_offsets"]
            file.seek(start + first)
            weight = to_float(file.read(last - first), info["dtype"]).reshape(info["shape"])
            change = learned[name]["B"] @ learned[name]["A"]
            assert change.shape == weight.shape, (name, change.shape, weight.shape)
            file.seek(start + first)
            file.write(from_float((weight + scale * change).astype(np.float32), info["dtype"]))
            done.add(name)
    print("finished", os.path.basename(shard), flush=True)

missing = set(learned) - done
assert not missing, f"{len(missing)} learned tables did not match the model, for example {sorted(missing)[:3]}"
print(f"Merged {len(done)} of {len(learned)} learned tables into {OUT}")
