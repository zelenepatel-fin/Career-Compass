import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API chat endpoint proxying to Gemini
  app.post("/api/chat", async (req, res) => {
    try {
      const { message, history, systemInstruction: clientSystemInstruction } = req.body;
      const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
      if (!apiKey) {
        return res.status(500).json({ error: "Gemini API key is not configured. Please add it to your Secrets." });
      }

      const ai = new GoogleGenAI({
        apiKey: apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      const systemInstruction = clientSystemInstruction || `You are the "Career Compass AI Engine", an expert, premium, and highly tactical Career Counselor & Executive Coach.
Your mission is to help users bridge the gap between their ambitious career goals and daily concrete execution.
When chatting:
- Always be structured, highly practical, empathetic, and ultra-professional.
- Use clean Markdown tags (such as headings, bulleted lists, inline bold text) to deliver scannable guidance.
- Break down complex trajectories (e.g., getting into FAANG, switching to ML, launching a boutique design studio) into concrete hard-skills lists, curated resources, and small daily mini-goals.
- Actively encourage continuous learning, progress monitoring, and small wins. Keep your formatting stunningly readable.`;

      const contents = [];
      if (history && Array.isArray(history)) {
        for (const msg of history) {
          contents.push({
            role: msg.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: msg.content }]
          });
        }
      }
      contents.push({
        role: "user",
        parts: [{ text: message }]
      });

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: contents,
        config: {
          systemInstruction: systemInstruction,
          temperature: 0.7,
        }
      });

      res.json({ text: response.text });
    } catch (err: any) {
      console.error("Gemini server error: ", err);
      res.status(500).json({ error: err.message || "Unable to reach Gemini Coach" });
    }
  });

  // Set up static files or Vite middleware
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server launched on port ${PORT}`);
  });
}

startServer();
