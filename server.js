
const express = require("express");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(cors());
app.use(express.json({ limit: "15mb" }));
app.use(express.static(__dirname));

const API = "https://apihub.agnes-ai.com";
const MODEL = "agnes-video-2.5-flash";

app.get("/", (req, res) => {
  res.send("MARSHAL AI VIDEO API is running");
});

app.post("/api/video", async (req, res) => {
  try {
    const { prompt, seconds, aspect_ratio } = req.body;

    if (!process.env.AGNES_API_KEY) {
      return res.status(500).json({ error: "API key is missing" });
    }

    if (!prompt || !String(prompt).trim()) {
      return res.status(400).json({ error: "Enter a video prompt" });
    }

    const duration = Number(seconds || 5);

    if (duration < 4 || duration > 12) {
      return res.status(400).json({
        error: "Video duration must be 4 to 12 seconds"
      });
    }

    const response = await fetch(`${API}/v1/videos`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.AGNES_API_KEY}`,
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

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json(data);
    }

    res.json({ ...data, model: MODEL });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/video/status", async (req, res) => {
  try {
    const { video_id } = req.query;

    if (!video_id) {
      return res.status(400).json({ error: "video_id is required" });
    }

    const url = new URL(`${API}/agnesapi`);
    url.searchParams.set("video_id", video_id);
    url.searchParams.set("model_name", MODEL);

    const response = await fetch(url, {
      headers: {
        "Authorization": `Bearer ${process.env.AGNES_API_KEY}`
      }
    });

    const data = await response.json();
    res.status(response.status).json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`MARSHAL AI VIDEO running on ${PORT}`);
});
  
