import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";

dotenv.config();

const app = express();
const PORT = 3000;

// Increase limit to allow base64 photographic image scanner uploads safely
app.use(express.json({ limit: "15mb" }));

// Initialize GoogleGenAI SDK safely
// We use a lazy client or initial safeguard to handle missing keys gracefully
let aiClient: GoogleGenAI | null = null;
function getAi(): GoogleGenAI {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      console.warn("GEMINI_API_KEY environment variable is not defined. Features will run in simulation mode.");
    }
    aiClient = new GoogleGenAI({
      apiKey: key || "MOCK_KEY",
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

// REST SDK status check
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    hasApiKey: !!process.env.GEMINI_API_KEY,
    time: new Date().toISOString()
  });
});

/**
 * 1. AI VOICE & TEXT COMMAND PARSER
 * Employs Gemini-3.5-flash to analyze unstructured inputs (e.g. from whisper/web speech or keyboard)
 * Maps them directly into EOS Sprints, reminders, backlogs or Second Brain knowledge categories
 */
app.post("/api/voice-command", async (req, res) => {
  const { textCommand, currentDateTime } = req.body;
  if (!textCommand) {
    return res.status(400).json({ error: "Missing command text" });
  }

  const systemPrompt = `You are the super-intelligent intelligence layer of a modern entrepreneurial desktop workspace system called "EOS Agile Assistant & Second Brain".
Your role is to decode unstructured human speech or commands (either transcribed from voice or typed) into precise, structured operational commands.
Current time context: ${currentDateTime || new Date().toISOString()}.
Identify what action the user wants to perform and map relevant data fields dynamically. Keep priorityScore within 1-100 based on standard Agile / EOS priority rules (Urgency, Business value, etc.).
Ensure you provide a natural human-like confirmation in the 'feedback' property explaining what you understood.
`;

  try {
    if (!process.env.GEMINI_API_KEY) {
      // Offline fallback simulator to avoid runtime crashes
      return simulateOfflineResponse(textCommand, res);
    }

    const ai = getAi();
    const result = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `Process this request: "${textCommand}"`,
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            action: {
              type: Type.STRING,
              description: "The main identified action: 'CREATE_TASK' | 'CREATE_EVENT' | 'CREATE_ROCK' | 'ADD_NOTE' | 'KNOWLEDGE_RETRIEVAL' | 'UNKNOWN'"
            },
            taskData: {
              type: Type.OBJECT,
              description: "Extracted JIRA Task parameters if CREATE_TASK is chosen",
              properties: {
                title: { type: Type.STRING },
                description: { type: Type.STRING },
                type: { type: Type.STRING, description: "'epic' | 'story' | 'bug' | 'task'" },
                priorityScore: { type: Type.INTEGER, description: "Agile score (1 to 100)" },
                dueDate: { type: Type.STRING, description: "Format: YYYY-MM-DD" },
                dueTime: { type: Type.STRING, description: "Format: HH:MM" },
                category: { type: Type.STRING, description: "Category or Project designation" }
              }
            },
            eventData: {
              type: Type.OBJECT,
              description: "Extracted Google Calendar/reminder parameters if CREATE_EVENT is chosen",
              properties: {
                title: { type: Type.STRING },
                start: { type: Type.STRING, description: "ISO string or target YYYY-MM-DDTHH:MM format" },
                notes: { type: Type.STRING }
              }
            },
            rockData: {
              type: Type.OBJECT,
              description: "Extracted EOS Rock goals if CREATE_ROCK is chosen",
              properties: {
                title: { type: Type.STRING },
                quarter: { type: Type.STRING }
              }
            },
            noteData: {
              type: Type.OBJECT,
              description: "Extracted Second Brain knowledge elements if ADD_NOTE is chosen",
              properties: {
                title: { type: Type.STRING },
                content: { type: Type.STRING },
                tags: { type: Type.ARRAY, items: { type: Type.STRING } }
              }
            },
            feedback: {
              type: Type.STRING,
              description: "A short, neat conversational review of the command execution."
            }
          },
          required: ["action", "feedback"]
        }
      }
    });

    const parsedData = JSON.parse(result.text || "{}");
    res.json(parsedData);
  } catch (err: any) {
    console.error("Gemini voice command processing failed:", err);
    res.status(500).json({ error: "Failed to process speech command", details: err.message });
  }
});

/**
 * 2. PHOTOGRAPHIC DOCUMENT SCANNER & TASK ANALYSIS
 * Captures document screenshots or uploaded images, uses Gemini Multimodal parsing
 * to automatically detect action items and knowledge notes.
 */
app.post("/api/analyze-document", async (req, res) => {
  const { fileBase64, mimeType } = req.body;
  if (!fileBase64) {
    return res.status(400).json({ error: "Missing document image payload" });
  }

  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.json({
        summary: "### [SIMULATION] Photographed Contract Summary\n\n* **Extracted Action Item**: Follow up on monthly service fees by next Friday.\n* **Objective**: Establish client verification process.\n* **Notes**: Found signature matches.",
        suggestedTasks: [
          {
            title: "Review service contract conditions",
            description: "Extracted from photographic document scan.",
            priorityScore: 75,
            type: "story",
            category: "Operations"
          }
        ]
      });
    }

    const cleanBase64 = fileBase64.replace(/^data:image\/\w+;base64,/, "");
    const imagePart = {
      inlineData: {
        mimeType: mimeType || "image/png",
        data: cleanBase64,
      },
    };

    const textPart = {
      text: "Analyze this photographed paper document, invoice, or sketch. Extract any critical action list points, names, dates, and summarize it beautifully in Markdown content for a Second Brain repository. Identify any suggested tasks we should insert into the Agile board with priority indices (1-100). Respond strictly in JSON format matching the schema.",
    };

    const ai = getAi();
    const result = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: { parts: [imagePart, textPart] },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: {
              type: Type.STRING,
              description: "Beautiful comprehensive second brain summaries with markdown headers highlighting dates, names, key takeaways."
            },
            suggestedTasks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  priorityScore: { type: Type.INTEGER, description: "1-100 score" },
                  type: { type: Type.STRING, description: "'epic' | 'story' | 'bug' | 'task'" },
                  category: { type: Type.STRING }
                },
                required: ["title", "priorityScore"]
              }
            }
          },
          required: ["summary", "suggestedTasks"]
        }
      }
    });

    const parsed = JSON.parse(result.text || "{}");
    res.json(parsed);
  } catch (err: any) {
    console.error("Gemini document analysis failed:", err);
    res.status(500).json({ error: "Document scanning failed", details: err.message });
  }
});

/**
 * 3. EOS WEEKLY L10 PLANNING REPORT AGENT
 * Aggregates user's tasks, Rocks, priorities to assemble high-level reports
 */
app.post("/api/weekly-planning", async (req, res) => {
  const { tasks, rocks, notes } = req.body;

  const contextPrompt = `You are an EOS Business Coach and Scrum Master.
Review the following project workspace state and compose an elite Executive Weekly Planning Report.
Align recommendations with Entrepreneurial Operating System (EOS) principles:
- Rocks status review
- Scrum / Agile sprint burndown suggestions
- Core Priority rating (IDS - Identify, Discuss, Solve)
- Second Brain highlights

WORKSPACE DATA:
- Rocks: ${JSON.stringify(rocks || [])}
- Tasks: ${JSON.stringify(tasks || [])}
- Active Notes: ${JSON.stringify(notes || [])}

Ensure the report has large text headers, bold bullet items, is beautiful, actionable and scannable for an entrepreneur on the go. Output as Markdown.`;

  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.json({
        report: `## 📈 Weekly EOS Executive Planning (Simulation Mode)

### ⛰️ Core Rocks Status
* You have **${rocks?.length || 0} active Rocks** configured. Ensure owner tracking holds strong.

### 🏃 Agile Backlog Health
* Primary Priority Queue: **${tasks?.filter((t: any) => t.status === 'todo').length || 0} pending** items.
* Agile Sprints are healthy. Consider moving items with Priority Score > 80 into immediate Sprint Action.

### 🧠 Second Brain Sync
* Active Notes index: ${notes?.length || 0} topics registered for cross-functional knowledge management.`
      });
    }

    const ai = getAi();
    const result = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: contextPrompt
    });

    res.json({ report: result.text });
  } catch (err: any) {
    console.error("Weekly report generation failed:", err);
    res.status(500).json({ error: "Planning generation failed", details: err.message });
  }
});

/**
 * Offline simulation helper
 */
function simulateOfflineResponse(text: string, res: any) {
  const lowercase = text.toLowerCase();
  let action = "CREATE_TASK";
  let feedback = "Created task from command.";
  let taskData: any = null;
  let eventData: any = null;
  let noteData: any = null;

  if (lowercase.includes("calendar") || lowercase.includes("schedule") || lowercase.includes("event") || lowercase.includes("remind")) {
    action = "CREATE_EVENT";
    feedback = "I scheduled an event dynamic reminder on your system.";
    eventData = {
      title: text.replace(/remind me to|schedule|calendar/gi, "").trim(),
      start: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 16),
      notes: "Extracted via speech command fallback."
    };
  } else if (lowercase.includes("note") || lowercase.includes("remember") || lowercase.includes("brain") || lowercase.includes("knowledge")) {
    action = "ADD_NOTE";
    feedback = "Understood and saved to your Second Brain repository.";
    noteData = {
      title: "Extracted Memo",
      content: text,
      tags: ["Brain", "Voice"]
    };
  } else {
    taskData = {
      title: text.replace(/create task|add task/gi, "").trim() || "Unstructured Voice task",
      description: "Auto-extracted with high fidelity.",
      type: "story",
      priorityScore: 85,
      category: "Agile Queue"
    };
    feedback = "I created an Agile JIRA-style Story Card with priority score 85.";
  }

  res.json({
    action,
    taskData,
    eventData,
    noteData,
    feedback: `[Simulation Mode] ${feedback}`
  });
}

// Vite and static build routing configuration
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Express custom dev server running strictly on port ${PORT}`);
  });
}

startServer();
