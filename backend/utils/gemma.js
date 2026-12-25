const fs = require("fs");

// The same words the model was trained with (see gemma-training/make_samples.py)
const PROMPT = 'Look at this document picture. Reply only with JSON like '
    + '{"type": "", "readable": true, "name": "", "number": ""}. '
    + '"type" is one of: Aadhaar, PAN, Marksheet, Experience letter, Other. '
    + '"readable" is false if the text is blurry or part of the document is cut off; '
    + 'then name and number are "". "number" is only for Aadhaar and PAN.';

// Gemma runs on this computer (Ollama), so documents are not sent to anyone else
const askGemma = async (filePath) => {
    const response = await fetch(`${process.env.OLLAMA_URL || "http://127.0.0.1:11434"}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            model: process.env.GEMMA_MODEL || "gemma3",
            prompt: PROMPT,
            images: [fs.readFileSync(filePath).toString("base64")],
            format: "json",
            stream: false,
            options: { temperature: 0 }
        }),
        signal: AbortSignal.timeout(280000)
    });
    if (!response.ok) throw new Error(`Gemma did not answer (${response.status}). Is Ollama running?`);
    return JSON.parse((await response.json()).response);
};

module.exports = { askGemma };
