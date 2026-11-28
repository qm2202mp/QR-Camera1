
const express = require("express");

const app = express();

app.use(express.json({ limit: "7mb" }));

const PORT = process.env.PORT || 3000;
const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const CHAT_ID = process.env.TELEGRAM_CHAT_ID;
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN;

app.use((req, res, next) => {
    const origin = req.headers.origin;

    if (origin === ALLOWED_ORIGIN) {
        res.setHeader("Access-Control-Allow-Origin", origin);
        res.setHeader("Vary", "Origin");
    }

    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    if (req.method === "OPTIONS") {
        return res.sendStatus(204);
    }

    if (origin !== ALLOWED_ORIGIN) {
        return res.status(403).json({
            success: false,
            error: "Origin not allowed"
        });
    }

    next();
});

app.get("/", (req, res) => {
    res.send("QR Camera API is running");
});

app.post("/send-photo", async (req, res) => {
    try {
        if (!BOT_TOKEN || !CHAT_ID) {
            return res.status(500).json({
                success: false,
                error: "Server configuration missing"
            });
        }

        const { photo } = req.body;

        if (typeof photo !== "string") {
            return res.status(400).json({
                success: false,
                error: "Photo is required"
            });
        }

        const match = photo.match(
            /^data:image\/(jpeg|png);base64,([A-Za-z0-9+/=]+)$/
        );

        if (!match) {
            return res.status(400).json({
                success: false,
                error: "Invalid image"
            });
        }

        const imageBuffer = Buffer.from(match[2], "base64");

        if (
            imageBuffer.length === 0 ||
            imageBuffer.length > 5 * 1024 * 1024
        ) {
            return res.status(400).json({
                success: false,
                error: "Image must be under 5 MB"
            });
        }

        const form = new FormData();

        form.append("chat_id", CHAT_ID);

        form.append(
            "photo",
            new Blob([imageBuffer], {
                type: match[1] === "jpeg" ? "image/jpeg" : "image/png"
            }),
            "camera-photo." + match[1]
        );

        const telegramResponse = await fetch(
            `https://api.telegram.org/bot${BOT_TOKEN}/sendPhoto`,
            {
                method: "POST",
                body: form
            }
        );

        const result = await telegramResponse.json();

        if (!telegramResponse.ok || !result.ok) {
            throw new Error("Telegram sending failed");
        }

        res.json({ success: true });

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            success: false,
            error: "Could not send photo"
        });
    }
});

app.listen(PORT, () => {
    console.log("API running on port " + PORT);
});
