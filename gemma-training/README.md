# Fine-tuned document reader

In onboarding, a new joiner mails their documents. A fine-tuned AI model reads each
picture and answers two things: **which document is it** and **can it be read**.
HR still approves every document.

## What was used

| Part | Choice |
|---|---|
| Base model | Gemma 3 4B by Google (reads pictures and text) |
| Method | Fine-tuning with LoRA: only small extra tables are trained (r = 16) |
| Training | Google Colab with a free T4 graphics card, using Unsloth |
| Data | Made-up SAMPLE cards: 200 to train, 50 to test. No real documents |
| Runs on | The HR computer, with Ollama. Documents are not sent to anyone |

The five answers it learned: Aadhaar, PAN, Marksheet, Experience letter, Other.

## Result (50 test pictures, in Colab)

| | Right type and right "readable" |
|---|---|
| Before training | 26 of 50 (52%) |
| After training | 45 of 50 (90%) |

## Result on the HR laptop (10 of the test pictures, in Ollama)

| Picture | Plain Gemma 3 | Fine-tuned |
|---|---|---|
| Clear and tilted (5) | 4 right | 5 right |
| Blurry (2) | 0 right | 1 right |
| Cut off (3) | 0 right | 0 right |
| **All 10** | **4 right** | **6 right** |

The laptop score is lower than in Colab. Ten pictures are a small sample, and the
cause of the difference has not been checked. Cut-off pictures are the weak point.

## Files

| File | What it does |
|---|---|
| `make_samples.py` | Draws the sample cards and their correct answers |
| `train_gemma.ipynb` | Trains the model in Colab and scores it before and after |
| `merge.py` | Adds what was learned into the full model |
| `to_gguf.py` | Writes the trained layers into the file format Ollama reads |
| `Modelfile` | Tells Ollama how to build `gemma3-docs` |
| `test_laptop.py` | Scores a model on 10 test pictures on this computer |

The app calls the model from `backend/utils/gemma.js`.

## Build it again

1. `python make_samples.py`
2. Run `train_gemma.ipynb` in Colab. Unzip the downloaded file into `trained/adapter/`.
3. Download the files of `unsloth/gemma-3-4b-it` from Hugging Face into `trained/base/`.
4. `python -I merge.py`
5. `python -I to_gguf.py <gemma3 model file> <gemma3 picture-reader file>`
   (the two `FROM` lines of `ollama show gemma3 --modelfile`)
6. `ollama create gemma3-docs -f Modelfile`

## Limits

- The test pictures were drawn by the same program as the training pictures.
  Photos of real documents have not been tested.
- The score does not measure whether the name and number are read correctly.
- It cannot tell whether a document is genuine.
- On a laptop without a graphics card it takes a few minutes for each picture.

Training code is based on the Unsloth Gemma 3 vision notebook (LGPL-3.0).
Gemma is provided under and subject to the [Gemma Terms of Use](https://ai.google.dev/gemma/terms).
