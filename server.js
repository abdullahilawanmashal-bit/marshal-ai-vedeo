
const express = require("express");
const cors = require("cors");

const app = express();

app.use(cors());
app.use(express.json({ limit: "15mb" }));
app.use(express.static(__dirname));

const API = "https://apihub.agnes-ai.com";
const MODEL = "agnes-video-2.5-flash";

app.get("/", (req, res) => {
  res.sendFile(__dirname + "/index.html");
});

app.get("/api/health", (req, res) => {
  res.json({ status: "online" });
});

app.post("/api/video", async (req, res) => {
  try {
    const { prompt, seconds, aspect_ratio } = req.body || {};

    if (!process.env.AGNES_API_KEY) {
      return res.status(500).json({
        error: "API key is missing"
      });
    }

    if (!prompt || !String(prompt).trim()) {
      return res.status(400).json({
        error: "Please enter a video prompt"
      });
    }

    const duration = Number(seconds || 5);

    if (duration < 4 || duration > 12) {
      return res.status(400).json({
        error: "Duration must be between 4 and 12 seconds"
      });
    }

    const response = await fetch(`${API}/v1/videos`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.AGNES_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: MODEL,
        prompt: String(prompt),
        mode: "text",
        seconds: String(duration),
        size: "720P",
        aspect_ratio: aspect_ratio || "9:16",
        n: 1
      })
    });

    const raw = await response.text();

    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      data = { error: raw };
    }

    if (!response.ok) {
      console.error("AGNES ERROR:", response.status, data);

      if (
        response.status === 503 &&
        data.code === "video_queue_full"
      ) {
        return res.status(503).json({
          error: "Agnes AI is busy right now. Please wait 5–10 minutes, then try once."
        });
      }

      return res.status(response.status).json({
        error: data.message || "Agnes API failed",
        details: data
      });
    }

    return res.json(data);

  } catch (error) {
    console.error("SERVER ERROR:", error);

    return res.status(500).json({
      error: error.message || "Server error"
    });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`MARSHAL AI VIDEO running on ${PORT}`);
});
