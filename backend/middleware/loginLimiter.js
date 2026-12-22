// Blocks password guessing: 5 wrong tries for one email from one computer = wait 15 minutes.
// The counts live in memory, so they reset when the server restarts.
const MAX_TRIES = 5;
const WAIT_MS = 15 * 60 * 1000;
const attempts = new Map();

const loginLimiter = (req, res, next) => {
    const key = `${req.ip}|${String(req.body?.email || "").trim().toLowerCase()}`;
    const now = Date.now();
    let entry = attempts.get(key);

    if (!entry || now > entry.resetAt) entry = { count: 0, resetAt: now + WAIT_MS };

    if (entry.count >= MAX_TRIES) {
        const minutes = Math.ceil((entry.resetAt - now) / 60000);
        return res.status(429).json({ message: `Too many wrong tries. Try again in ${minutes} minutes.` });
    }

    // After the login runs: count a wrong password, forget the count after a success
    res.on("finish", () => {
        if (res.statusCode === 401) attempts.set(key, { ...entry, count: entry.count + 1 });
        if (res.statusCode === 200) attempts.delete(key);
    });

    next();
};

module.exports = loginLimiter;
