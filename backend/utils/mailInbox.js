const { ImapFlow } = require("imapflow");

const FILE_TYPES = ["application/pdf", "image/jpeg", "image/png"];
const MAX_BYTES = 5 * 1024 * 1024;

// The attached documents of one mail (small pictures in signatures are skipped)
const attachmentsIn = (node, found = []) => {
    if (!node) return found;
    (node.childNodes || []).forEach((child) => attachmentsIn(child, found));
    const name = node.dispositionParameters?.filename || node.parameters?.name;
    if (!node.childNodes && FILE_TYPES.includes(node.type) && (node.disposition === "attachment" || name)) {
        if (node.size > 20 * 1024 || node.disposition === "attachment") {
            found.push({ part: node.part || "1", name: name || "document", mimeType: node.type });
        }
    }
    return found;
};

const readAll = async (stream) => {
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    return Buffer.concat(chunks);
};

// Reads ONLY mails sent from this address, after the request went out. Other mails are not opened.
const readMailFrom = async (address, since, seen) => {
    const client = new ImapFlow({
        host: "imap.gmail.com",
        port: 993,
        secure: true,
        logger: false,
        auth: { user: process.env.MAIL_USER, pass: (process.env.MAIL_PASSWORD || "").replace(/\s/g, "") }
    });
    client.on("error", (error) => console.error("Mail connection:", error.message));
    await client.connect();

    const mails = [];
    try {
        const lock = await client.getMailboxLock("INBOX", { readOnly: true });
        try {
            const uids = await client.search({ from: address, since }, { uid: true }) || [];
            for (const uid of uids) {
                const message = await client.fetchOne(uid, { envelope: true, bodyStructure: true, internalDate: true }, { uid: true });
                if (message.envelope.from?.[0]?.address?.toLowerCase() !== address) continue;
                // Gmail searches by day, so check the time as well
                if (new Date(message.internalDate) < since) continue;
                const id = message.envelope.messageId || `uid-${uid}`;
                if (seen.has(id)) continue;

                const files = [];
                for (const attachment of attachmentsIn(message.bodyStructure).slice(0, 15)) {
                    const { content } = await client.download(uid, attachment.part, { uid: true });
                    const data = await readAll(content);
                    files.push({ name: attachment.name, mimeType: attachment.mimeType, data: data.length <= MAX_BYTES ? data : null });
                }
                mails.push({ id, files });
            }
        } finally {
            lock.release();
        }
    } finally {
        await client.logout().catch(() => {});
    }
    return mails;
};

module.exports = { readMailFrom, attachmentsIn };
