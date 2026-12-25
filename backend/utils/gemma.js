const fs = require("fs");
const http = require("http");

// The same words the model was trained with (see gemma-training/make_samples.py)
const PROMPT = 'Look at this document picture. Reply only with JSON like '
    + '{"type": "", "readable": true, "name": "", "number": ""}. '
    + '"type" is one of: Aadhaar, PAN, Marksheet, Experience letter, Other. '
    + '"readable" is false if the text is blurry or part of the document is cut off; '
    + 'then name and number are "". "number" is only for Aadhaar and PAN.';

// Gemma runs on this computer (Ollama), so documents are not sent to anyone else.
// "gemma3-docs" is our fine-tuned model (see gemma-training/README.md).
const TRAINED = "gemma3-docs";
const PLAIN = "gemma3"; // used only if the trained model is not on this computer

// http is used instead of fetch, because a slow computer can need over 5 minutes
const post = (body) => new Promise((resolve, reject) => {
    const request = http.request(`${process.env.OLLAMA_URL || "http://127.0.0.1:11434"}/api/generate`,
        { method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(900000) },
        (response) => {
            let text = "";
            response.setEncoding("utf8");
            response.on("data", (chunk) => { text += chunk; });
            response.on("end", () => resolve({ status: response.statusCode, text }));
        });
    request.on("error", () => reject(new Error("Gemma did not answer. Is Ollama running?")));
    request.end(JSON.stringify(body));
});

const askGemma = async (filePath) => {
    const body = {
        prompt: PROMPT,
        images: [fs.readFileSync(filePath).toString("base64")],
        format: "json",
        stream: false,
        options: { temperature: 0 }
    };
    let model = process.env.GEMMA_MODEL || TRAINED;
    let response = await post({ ...body, model });
    if (response.status === 404 && model === TRAINED) {
        model = PLAIN;
        response = await post({ ...body, model });
    }
    if (response.status !== 200) throw new Error(`Gemma did not answer (${response.status}).`);
    return { ...JSON.parse(JSON.parse(response.text).response), model };
};

module.exports = { askGemma };
