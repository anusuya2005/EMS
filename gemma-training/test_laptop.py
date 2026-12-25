# Scores a Gemma model on this laptop (Ollama) with 10 of the test pictures.
# Run:  python test_laptop.py                  (plain gemma3, about 1 minute a picture)
#       python test_laptop.py gemma3-docs      (the trained one)
import base64, json, os, sys, time, urllib.request

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data")
answers = json.load(open(os.path.join(DATA, "answers.json")))
# two pictures of each type, with every kind of damage
tests = [answers["test"][i] for i in (0, 7, 12, 15, 21, 28, 33, 36, 44, 49)]
model = sys.argv[1] if len(sys.argv) > 1 else "gemma3:latest"
tests = tests[int(sys.argv[2]) - 1 if len(sys.argv) > 2 else 0:]  # optional: picture to start from

good = names = readable = 0
for item in tests:
    picture = base64.b64encode(open(os.path.join(DATA, item["file"]), "rb").read()).decode()
    body = {"model": model, "prompt": answers["prompt"], "images": [picture],
            "format": "json", "stream": False, "options": {"temperature": 0}}
    request = urllib.request.Request("http://127.0.0.1:11434/api/generate", json.dumps(body).encode(),
                                     {"Content-Type": "application/json"})
    start = time.time()
    got = json.loads(json.load(urllib.request.urlopen(request, timeout=900))["response"])
    want = item["answer"]
    ok = got.get("type") == want["type"] and got.get("readable") == want["readable"]
    good += ok
    if want["readable"]:  # was the name copied correctly?
        readable += 1
        names += str(got.get("name", "")).strip().lower() == want["name"].lower()
    print("RIGHT" if ok else "WRONG", "|", want["type"], item["how"], "| Gemma:", got.get("type"),
          "readable" if got.get("readable") else "NOT readable", f"| {time.time() - start:.0f}s", flush=True)
print(f"{model}: type and readable right {good} of {len(tests)}, name right {names} of {readable}")
