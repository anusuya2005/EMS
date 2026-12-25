# Makes fake practice documents (stamped SAMPLE) with their right answers.
# Run:  python make_samples.py
import json, os, random, shutil, zipfile
from PIL import Image, ImageDraw, ImageEnhance, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
random.seed(7)  # same pictures every run
shutil.rmtree(os.path.join(HERE, "data"), ignore_errors=True)

PROMPT = ('Look at this document picture. Reply only with JSON like '
          '{"type": "", "readable": true, "name": "", "number": ""}. '
          '"type" is one of: Aadhaar, PAN, Marksheet, Experience letter, Other. '
          '"readable" is false if the text is blurry or part of the document is cut off; '
          'then name and number are "". "number" is only for Aadhaar and PAN.')

NAMES = ["Ravi Testkumar", "Meena Sample", "Arun Example", "Sara Dummy",
         "Kiran Demo", "Divya Mock", "Suresh Trial", "Anita Practice"]
TEST_NAMES = ["Rahul Specimen", "Neha Dummyone", "Vikram Testcase", "Pooja Mockup"]
FONTS = ["arial.ttf", "times.ttf", "calibri.ttf", "verdana.ttf", "tahoma.ttf", "consola.ttf"]
TEST_FONTS = ["georgia.ttf", "trebuc.ttf"]
TYPES = ["Aadhaar", "PAN", "Marksheet", "Experience letter", "Other"]


def date():
    return "%02d/%02d/%d" % (random.randint(1, 28), random.randint(1, 12), random.randint(1990, 2004))


def content(kind, name):
    """The lines printed on one document, and its number (only Aadhaar and PAN)."""
    if kind == "Aadhaar":
        # real Aadhaar numbers never start with 0, so this can never be a real one
        number = "0000 %04d %04d" % (random.randint(0, 9999), random.randint(0, 9999))
        return ["Unique Identification Authority of India", "AADHAAR", f"Name: {name}", f"DOB: {date()}", number], number
    if kind == "PAN":
        number = "XXXXX%04dX" % random.randint(0, 9999)  # not a valid real PAN
        return ["INCOME TAX DEPARTMENT", "Permanent Account Number Card", f"Name: {name}", f"DOB: {date()}", number], number
    if kind == "Marksheet":
        marks = "Maths %d   Physics %d   English %d" % tuple(random.randint(45, 98) for _ in range(3))
        return ["Demo University", "Statement of Marks", f"Student: {name}", marks, "Result: PASS"], ""
    if kind == "Experience letter":
        return ["Demo Software Pvt Ltd", "Experience Certificate", f"This certifies that {name}",
                "worked as a Software Developer", "from 01/06/2022 to 31/05/2025"], ""
    place = random.choice(["City Public Library", "Green Gym Club", "Sunrise Book Store"])
    return [place, "Member Card", f"Name: {name}", f"Joined: {date()}", "Member No: %d" % random.randint(1000, 9999)], ""


def draw(lines, fonts):
    """One clean card. Also returns where the text starts and where the 4th line is."""
    font_file = random.choice(fonts)
    font = lambda size: ImageFont.truetype("C:/Windows/Fonts/" + font_file, size)
    card = Image.new("RGB", (900, 560), random.choice(["white", "#fdf6e3", "#eef6ff", "#f0fff0", "#f6f0ff"]))
    pen = ImageDraw.Draw(card)
    pen.rectangle([8, 8, 891, 551], outline=random.choice(["navy", "darkgreen", "maroon", "gray", "black"]), width=4)
    left, y, extra = random.randint(35, 80), random.randint(30, 55), random.randint(-4, 6)
    tops = []
    for position, line in enumerate(lines):
        size = (34 if position == 0 else 44 if position == 1 else 36) + extra
        while pen.textlength(line, font=font(size)) > 870 - left:
            size -= 2
        tops.append(y)
        pen.text((left, y), line, fill="black", font=font(size))
        y += size + 36
    pen.text((left, 495), "SAMPLE - NOT A REAL DOCUMENT", fill="red", font=font(26))
    stamp = Image.new("RGBA", card.size)
    ImageDraw.Draw(stamp).text((190, 200), "SAMPLE", fill=(220, 0, 0, 55), font=font(140))
    stamp = stamp.rotate(random.randint(12, 26))
    card.paste(stamp, (0, 0), stamp)
    return card, left, tops[3]


def photo(card, left, fourth_line, how):
    """Make the clean card look like a phone photo of it."""
    if how == "blurry":
        card = card.filter(ImageFilter.GaussianBlur(random.uniform(10, 15)))
    elif how != "cut off":
        card = card.filter(ImageFilter.GaussianBlur(random.uniform(0, 1.2)))  # a little soft, still readable
    table = random.choice(["gray", "#5a4632", "#333333", "#c9c2b5", "white"])
    angle = random.uniform(7, 15) * random.choice([-1, 1]) if how == "tilted" else random.uniform(-1.5, 1.5)
    if how == "cut off":
        angle = 0
    card = card.rotate(angle, expand=True, fillcolor=table, resample=Image.BICUBIC)
    pad = random.randint(0, 60)
    picture = Image.new("RGB", (card.width + 2 * pad, card.height + 2 * pad), table)
    picture.paste(card, (pad, pad))
    if how == "cut off":
        if random.random() < 0.5:  # bottom missing: the last lines are gone
            picture = picture.crop((0, 0, picture.width, pad + fourth_line - random.randint(0, 15)))
        else:  # left side missing: every line loses its beginning
            picture = picture.crop((pad + left + random.randint(140, 260), 0, picture.width, picture.height))
    return ImageEnhance.Brightness(picture).enhance(random.uniform(0.8, 1.12))


def make(folder, plan, names, fonts):
    os.makedirs(os.path.join(HERE, "data", folder), exist_ok=True)
    items = []
    for count, (kind, how) in enumerate(plan, 1):
        name = random.choice(names)
        lines, number = content(kind, name)
        file = f"{folder}/{count:03}.jpg"
        photo(*draw(lines, fonts), how).save(os.path.join(HERE, "data", file), quality=88)
        readable = how in ("clear", "tilted")
        answer = {"type": kind, "readable": readable,
                  "name": name if readable else "", "number": number if readable else ""}
        items.append({"file": file, "how": how, "answer": answer})
    return items


answers = {
    "prompt": PROMPT,
    # 200 pictures to learn from: 10 of each kind of damage for each type
    "train": make("train", [(kind, how) for kind in TYPES for how in ["clear", "tilted", "blurry", "cut off"] * 10],
                  NAMES, FONTS),
    # 50 pictures never used for learning, to test with
    "test": make("test", [(kind, how) for kind in TYPES
                          for how in ["clear"] * 2 + ["tilted"] * 3 + ["blurry"] * 2 + ["cut off"] * 3],
                 TEST_NAMES, TEST_FONTS),
}
with open(os.path.join(HERE, "data", "answers.json"), "w") as file:
    json.dump(answers, file, indent=1)

with zipfile.ZipFile(os.path.join(HERE, "samples.zip"), "w") as zipped:
    zipped.write(os.path.join(HERE, "data", "answers.json"), "answers.json")
    for item in answers["train"] + answers["test"]:
        zipped.write(os.path.join(HERE, "data", item["file"]), item["file"])

print(len(answers["train"]), "training and", len(answers["test"]), "test pictures -> samples.zip")
