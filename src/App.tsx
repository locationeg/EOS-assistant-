import React, { useState, useEffect, useRef } from "react";
import {
  Calendar as CalendarIcon,
  CheckSquare,
  Mail,
  Mic,
  MicOff,
  Plus,
  Trash,
  Brain,
  Zap,
  TrendingUp,
  Sparkles,
  Camera,
  Upload,
  Clock,
  User,
  Folder,
  Layers,
  Settings,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  FileText,
  Edit3,
  X,
  ChevronRight,
  Info
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import {
  googleSignIn,
  logoutUser,
  initAuth,
  getAccessToken,
  fetchGoogleCalendarEvents,
  pushGoogleCalendarEvent,
  fetchGoogleTasks,
  pushGoogleTask,
  fetchRecentGmailMessages,
  GoogleCalendarEvent,
  GoogleTaskItem,
  GmailEmailMessage
} from "./lib/workspace";
import { Task, TaskStatus, TaskType, EOSRock, SecondBrainNote, CalendarEvent } from "./types";

// Seed local storage with premium Agile + EOS initial records if empty
const INITIAL_TASKS: Task[] = [
  {
    id: "task-1",
    title: "EOS Q2 Strategic Outline",
    description: "Align core OKRs and primary Rocks with executive operations targets.",
    status: "todo",
    type: "epic",
    priorityScore: 92,
    dueDate: "2026-06-05",
    dueTime: "11:00",
    notes: "Review with senior business advisors.",
    documents: [],
    category: "Strategy"
  },
  {
    id: "task-2",
    title: "Implement Live Workspace Sync Engine",
    description: "Set up Google Calendar triggers and Tasks list polling interfaces.",
    status: "in_progress",
    type: "story",
    priorityScore: 88,
    dueDate: "2026-05-30",
    dueTime: "17:00",
    notes: "Ensure access tokens reside securely strictly in memory caches.",
    documents: [],
    category: "Engineering",
    parentEpicId: "task-1"
  },
  {
    id: "task-3",
    title: "Audit Document Upload Layout Flow",
    description: "Camera snap triggers must feed correctly to Gemini multimodal parser for document analyses.",
    status: "todo",
    type: "bug",
    priorityScore: 78,
    dueDate: "2026-05-24",
    dueTime: "14:00",
    documents: [],
    category: "Engineering"
  },
  {
    id: "task-4",
    title: "Establish Q2 Target Marketing Pipeline",
    description: "Deploy cold metrics tracker to test inbound customer traffic signals.",
    status: "done",
    type: "task",
    priorityScore: 65,
    dueDate: "2026-05-20",
    dueTime: "09:00",
    documents: [],
    category: "Marketing"
  }
];

const INITIAL_ROCKS: EOSRock[] = [
  { id: "rock-1", title: "Scale MVP platform to 10k users", owner: "Founder", status: "on_track", quarter: "Q2-2026" },
  { id: "rock-2", title: "Integrate Real-Time Assistant Sync Engine", owner: "Cody", status: "on_track", quarter: "Q2-2026" },
  { id: "rock-3", title: "Complete seed funding round closing", owner: "Executive Pair", status: "off_track", quarter: "Q2-2026" }
];

const INITIAL_NOTES: SecondBrainNote[] = [
  {
    id: "note-1",
    title: "EOS Principles & Weekly L10 Agenda Setup",
    content: "The Level 10 Meeting agenda follows a strict structure: Segue (5m), Scorecard Review (5m), Rock Review (5m), Customer/Employee Headlines (5m), To-Do List Verification (5m), IDS (Identify, Discuss, Solve - 60m), and Conclude (5m). Always track priorities with scores.",
    tags: ["EOS", "Operations"],
    createdAt: "2026-05-21T10:00:00Z"
  },
  {
    id: "note-2",
    title: "Agile Kanban JIRA Hierarchies",
    content: "Always split complex tasks. Epics contain Stories. Stories represent end-user value. Bugs track developer corrections. Tasks correspond to simple administrative items. Priority scoring optimizes planning.",
    tags: ["Scrum", "Agile"],
    createdAt: "2026-05-22T08:30:00Z"
  }
];

export default function App() {
  // Unified App Data in State
  const [tasks, setTasks] = useState<Task[]>(() => {
    const saved = localStorage.getItem("assistant_tasks");
    return saved ? JSON.parse(saved) : INITIAL_TASKS;
  });

  const [rocks, setRocks] = useState<EOSRock[]>(() => {
    const saved = localStorage.getItem("assistant_rocks");
    return saved ? JSON.parse(saved) : INITIAL_ROCKS;
  });

  const [notes, setNotes] = useState<SecondBrainNote[]>(() => {
    const saved = localStorage.getItem("assistant_notes");
    return saved ? JSON.parse(saved) : INITIAL_NOTES;
  });

  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>(() => {
    const saved = localStorage.getItem("assistant_calendar");
    return saved ? JSON.parse(saved) : [];
  });

  // Persist State to local store
  useEffect(() => {
    localStorage.setItem("assistant_tasks", JSON.stringify(tasks));
  }, [tasks]);

  useEffect(() => {
    localStorage.setItem("assistant_rocks", JSON.stringify(rocks));
  }, [rocks]);

  useEffect(() => {
    localStorage.setItem("assistant_notes", JSON.stringify(notes));
  }, [notes]);

  useEffect(() => {
    localStorage.setItem("assistant_calendar", JSON.stringify(calendarEvents));
  }, [calendarEvents]);

  // Auth & Sync State
  const [user, setUser] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState(false);

  // Sync Data
  const [syncLoading, setSyncLoading] = useState(false);
  const [gEvents, setGEvents] = useState<GoogleCalendarEvent[]>([]);
  const [gTasks, setGTasks] = useState<GoogleTaskItem[]>([]);
  const [gmailMsgs, setGmailMsgs] = useState<GmailEmailMessage[]>([]);

  // Active Tab
  const [activeTab, setActiveTab] = useState<"dashboard" | "agile" | "second-brain" | "sync">("dashboard");

  // Voice Interaction State
  const [isListening, setIsListening] = useState(false);
  const [voiceQuery, setVoiceQuery] = useState("");
  const [commandFeedback, setCommandFeedback] = useState("");
  const [commandProcessing, setCommandProcessing] = useState(false);

  // Modals & New entries state
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [showTaskDetail, setShowTaskDetail] = useState(false);
  const [showNewTaskModal, setShowNewTaskModal] = useState(false);
  const [showNewRockModal, setShowNewRockModal] = useState(false);
  const [showNewNoteModal, setShowNewNoteModal] = useState(false);

  // New forms fields
  const [newTask, setNewTask] = useState({
    title: "",
    description: "",
    status: "todo" as TaskStatus,
    type: "story" as TaskType,
    priorityScore: 70,
    dueDate: "",
    dueTime: "",
    notes: "",
    category: "Engineering",
    parentEpicId: ""
  });

  const [newRock, setNewRock] = useState({
    title: "",
    owner: "Founder",
    quarter: "Q2-2026",
    status: "on_track" as const
  });

  const [newNote, setNewNote] = useState({
    title: "",
    content: "",
    tagsInput: ""
  });

  // Scanned doc state
  const [selectedDocFile, setSelectedDocFile] = useState<File | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [scanningDoc, setScanningDoc] = useState(false);
  const [scanResultMarkdown, setScanResultMarkdown] = useState("");
  const [attachedFilesMap, setAttachedFilesMap] = useState<Record<string, string>>({}); // cache for preview urls
  
  // Weekly L10 planning agenda state
  const [weeklyL10Report, setWeeklyL10Report] = useState("");
  const [generatingWeeklyReport, setGeneratingWeeklyReport] = useState(false);

  // Camera stream references
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Initialize Speech recognition hook
  const handleSpeechInput = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("This browser does not support the Web Speech API. You can type your command in the text field freely!");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
      setCommandFeedback("Listening for command...");
    };

    recognition.onerror = (e: any) => {
      console.error(e);
      setIsListening(false);
      setCommandFeedback("Error listening. Please try again or type manually.");
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognition.onresult = (event: any) => {
      const speechToText = event.results[0][0].transcript;
      setVoiceQuery(speechToText);
      setCommandFeedback(`Transcribed: "${speechToText}"`);
    };

    recognition.start();
  };

  // Submit Text/Voice Command to App server
  const submitVoiceCommand = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!voiceQuery.trim()) return;

    setCommandProcessing(true);
    setCommandFeedback("Mapping with Gemini AI intelligence...");

    try {
      const response = await fetch("/api/voice-command", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          textCommand: voiceQuery,
          currentDateTime: new Date().toISOString()
        })
      });

      if (!response.ok) throw new Error("HTTP failed processing AI voice command");
      const result = await response.json();

      setCommandFeedback(result.feedback || "Processed successfully.");

      // Act on the decoded operational schema
      if (result.action === "CREATE_TASK" && result.taskData) {
        const generatedTask: Task = {
          id: `task-${Date.now()}`,
          title: result.taskData.title || "Voice Created Task",
          description: result.taskData.description || "",
          status: "todo",
          type: result.taskData.type || "task",
          priorityScore: result.taskData.priorityScore || 50,
          dueDate: result.taskData.dueDate || new Date().toISOString().slice(0, 10),
          dueTime: result.taskData.dueTime || "12:00",
          category: result.taskData.category || "General",
          documents: []
        };
        setTasks(prev => [generatedTask, ...prev]);
        
        // Push sync if Google Token active and user agrees
        if (accessToken) {
          try {
            const syncTask = await pushGoogleTask(accessToken, generatedTask.title, generatedTask.description, generatedTask.dueDate);
            if (syncTask) {
              setTasks(prev => prev.map(t => t.id === generatedTask.id ? { ...t, googleTaskId: syncTask.id } : t));
              syncGoogleResources();
            }
          } catch (syncErr) {
            console.warn("Cancelled or failed syncing task to Google: ", syncErr);
          }
        }
      } else if (result.action === "CREATE_EVENT" && result.eventData) {
        const generatedEvt: CalendarEvent = {
          id: `evt-${Date.now()}`,
          title: result.eventData.title || "Voice Scheduler Event",
          start: result.eventData.start || new Date().toISOString().slice(0, 16),
          notes: result.eventData.notes || "",
          source: "local"
        };
        setCalendarEvents(prev => [generatedEvt, ...prev]);

        // Push sync to Google Live Calendar if active
        if (accessToken) {
          try {
            const syncEvent = await pushGoogleCalendarEvent(accessToken, generatedEvt.title, generatedEvt.start, generatedEvt.notes);
            if (syncEvent) {
              setCalendarEvents(prev => prev.map(e => e.id === generatedEvt.id ? { ...e, source: "google", googleEventId: syncEvent.id } : e));
              syncGoogleResources();
            }
          } catch (syncErr) {
            console.warn("Cancelled or failed syncing Google calendar: ", syncErr);
          }
        }
      } else if (result.action === "CREATE_ROCK" && result.rockData) {
        const generatedRock: EOSRock = {
          id: `rock-${Date.now()}`,
          title: result.rockData.title || "Voice Rock target",
          quarter: result.rockData.quarter || "Q2-2026",
          status: "on_track"
        };
        setRocks(prev => [...prev, generatedRock]);
      } else if (result.action === "ADD_NOTE" && result.noteData) {
        const generatedNote: SecondBrainNote = {
          id: `note-${Date.now()}`,
          title: result.noteData.title || "Voice Brain dump",
          content: result.noteData.content || "",
          tags: result.noteData.tags || ["Brain"],
          createdAt: new Date().toISOString()
        };
        setNotes(prev => [generatedNote, ...prev]);
      }

      setVoiceQuery("");
    } catch (err: any) {
      console.error(err);
      setCommandFeedback(`Error processing: ${err.message}`);
    } finally {
      setCommandProcessing(false);
    }
  };

  // Automated EOS L10 Weekly Planning generator endpoint
  const generateWeeklyL10Report = async () => {
    setGeneratingWeeklyReport(true);
    setWeeklyL10Report("");

    try {
      const res = await fetch("/api/weekly-planning", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tasks, rocks, notes })
      });
      if (!res.ok) throw new Error("Could not contact weekly planner engine");
      const result = await res.json();
      setWeeklyL10Report(result.report);
    } catch (err: any) {
      console.error(err);
      setWeeklyL10Report(`### Failed to generate planning agenda:\n${err.message}`);
    } finally {
      setGeneratingWeeklyReport(false);
    }
  };

  // Init auth credentials popup check on mount
  useEffect(() => {
    initAuth(
      (currentUser, token) => {
        setUser(currentUser);
        setAccessToken(token);
        setAuthLoading(false);
        setNeedsAuth(false);
      },
      () => {
        setAuthLoading(false);
        // Do not force show Auth as block, keep workspace operational for mock values.
      }
    );
  }, []);

  // Workspace Auth trigger flow
  const handleGoogleLogin = async () => {
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setAccessToken(result.accessToken);
        setNeedsAuth(false);
        // Instant sync with APIs
        syncGoogleResources(result.accessToken);
      }
    } catch (error) {
      console.error("Popup Sign-in failed: ", error);
    }
  };

  // Clear workspace credentials safely
  const handleGoogleLogout = async () => {
    await logoutUser();
    setUser(null);
    setAccessToken(null);
    setGEvents([]);
    setGTasks([]);
    setGmailMsgs([]);
  };

  // Pull elements in side-by-side dashboard tab
  const syncGoogleResources = async (activeToken?: string | null) => {
    const token = activeToken || accessToken;
    if (!token) {
      alert("No active Google session found. Please click 'Sign in with Google' to acquire Workspace access.");
      return;
    }

    setSyncLoading(true);
    try {
      const [events, taskLists, emails] = await Promise.all([
        fetchGoogleCalendarEvents(token).catch(() => [] as GoogleCalendarEvent[]),
        fetchGoogleTasks(token).catch(() => [] as GoogleTaskItem[]),
        fetchRecentGmailMessages(token).catch(() => [] as GmailEmailMessage[])
      ]);

      setGEvents(events);
      setGTasks(taskLists);
      setGmailMsgs(emails);
    } catch (err: any) {
      console.error("Sync API error: ", err);
    } finally {
      setSyncLoading(false);
    }
  };

  // Add Task manually
  const submitNewTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTask.title.trim()) return;

    const added: Task = {
      id: `task-${Date.now()}`,
      title: newTask.title,
      description: newTask.description,
      status: newTask.status,
      type: newTask.type,
      priorityScore: Number(newTask.priorityScore) || 50,
      dueDate: newTask.dueDate,
      dueTime: newTask.dueTime,
      notes: newTask.notes,
      category: newTask.category,
      parentEpicId: newTask.parentEpicId || undefined,
      documents: []
    };

    setTasks(prev => [added, ...prev]);
    setShowNewTaskModal(false);
    
    // Clear Form
    setNewTask({
      title: "",
      description: "",
      status: "todo",
      type: "story",
      priorityScore: 70,
      dueDate: "",
      dueTime: "",
      notes: "",
      category: "Engineering",
      parentEpicId: ""
    });

    // Auto Google Task synchronizer if agreed
    if (accessToken) {
      pushGoogleTask(accessToken, added.title, added.description, added.dueDate)
        .then(tItem => {
          setTasks(prev => prev.map(t => t.id === added.id ? { ...t, googleTaskId: tItem.id } : t));
          syncGoogleResources();
        })
        .catch(() => {});
    }
  };

  // Add Rock manually
  const submitNewRock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRock.title.trim()) return;

    const added: EOSRock = {
      id: `rock-${Date.now()}`,
      title: newRock.title,
      owner: newRock.owner,
      quarter: newRock.quarter,
      status: newRock.status
    };

    setRocks(prev => [...prev, added]);
    setShowNewRockModal(false);
    setNewRock({ title: "", owner: "Founder", quarter: "Q2-2026", status: "on_track" });
  };

  // Add Note manually
  const submitNewNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNote.title.trim()) return;

    const added: SecondBrainNote = {
      id: `note-${Date.now()}`,
      title: newNote.title,
      content: newNote.content,
      tags: newNote.tagsInput.split(",").map(t => t.trim()).filter(Boolean),
      createdAt: new Date().toISOString()
    };

    setNotes(prev => [added, ...prev]);
    setShowNewNoteModal(false);
    setNewNote({ title: "", content: "", tagsInput: "" });
  };

  // Update specific agile column drag-drop simulated clicks
  const moveTaskStatus = (taskId: string, newStatus: TaskStatus) => {
    setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: newStatus } : t));
  };

  // Deep update a single task item (dates, times, descriptions, priority index)
  const saveTaskDetails = (updated: Task) => {
    setTasks(prev => prev.map(t => t.id === updated.id ? updated : t));
    setSelectedTask(updated);
    alert("Agile Story specifications updated successfully.");
  };

  // Delete JIRA Task
  const deleteTask = (id: string) => {
    if (window.confirm("Warning: Are you sure you want to delete this Agile issue from the board?")) {
      setTasks(prev => prev.filter(t => t.id !== id));
      setShowTaskDetail(false);
      setSelectedTask(null);
    }
  };

  // Delete Note Second Brain
  const deleteNote = (id: string) => {
    if (window.confirm("Warning: Remove this second brain knowledge page permanently?")) {
      setNotes(prev => prev.filter(n => n.id !== id));
    }
  };

  // Delete Rock
  const deleteRock = (id: string) => {
    if (window.confirm("Warning: Delete this active EOS Rock metric?")) {
      setRocks(prev => prev.filter(r => r.id !== id));
    }
  };

  // Toggle Rock state
  const flipRockStatus = (id: string) => {
    setRocks(prev => prev.map(r => {
      if (r.id === id) {
        const nextStatus: 'on_track' | 'off_track' | 'done' = r.status === 'on_track' ? 'off_track' : r.status === 'off_track' ? 'done' : 'on_track';
        return { ...r, status: nextStatus };
      }
      return r;
    }));
  };

  // ============================================
  // CAMERA SCANNER FUNCTIONALITIES
  // ============================================

  // Trigger media devices webcam capture
  const startCamera = async () => {
    setCameraActive(true);
    setScanResultMarkdown("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err: any) {
      console.error("Camera access failed:", err);
      alert("Unable to open device webcam. Make sure frame permission is enabled or select an image file instead.");
      setCameraActive(false);
    }
  };

  // Stop camera media tracks
  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
    }
    setCameraActive(false);
  };

  // Capture instant photo from camera track
  const capturePhoto = async (targetActiveTaskId?: string) => {
    if (!videoRef.current || !canvasRef.current) return;
    const v = videoRef.current;
    const c = canvasRef.current;
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(v, 0, 0, c.width, c.height);

    const base64Str = c.toDataURL("image/png");
    stopCamera();

    // Analyze captured image via backend
    await scanImageBase64(base64Str, targetActiveTaskId);
  };

  // Handle local image file uploads directly
  const handleUploadedImageFile = async (e: React.ChangeEvent<HTMLInputElement>, targetActiveTaskId?: string) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedDocFile(file);
    const reader = new FileReader();
    reader.onload = async (event) => {
      const base64Str = event.target?.result as string;
      await scanImageBase64(base64Str, targetActiveTaskId);
    };
    reader.readAsDataURL(file);
  };

  // Post scanned image file directly to workspace Gemini proxy
  const scanImageBase64 = async (base64Data: string, targetActiveTaskId?: string) => {
    setScanningDoc(true);
    setScanResultMarkdown("Initiating document scanning algorithms...");
    try {
      const response = await fetch("/api/analyze-document", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileBase64: base64Data,
          mimeType: "image/png"
        })
      });

      if (!response.ok) throw new Error("Document analysis endpoint returned failure");
      const result = await response.json();

      setScanResultMarkdown(result.summary || "Scan complete. No output message.");

      // Add documents to relevant target active task
      if (targetActiveTaskId) {
        const entryDoc = {
          id: `doc-${Date.now()}`,
          name: selectedDocFile ? selectedDocFile.name : `Photographed Scan ${new Date().toLocaleDateString()}`,
          dataUrl: base64Data,
          extractedText: result.summary,
          uploadedAt: new Date().toISOString()
        };

        setTasks(prev => prev.map(t => {
          if (t.id === targetActiveTaskId) {
            return {
              ...t,
              documents: [...t.documents, entryDoc],
              notes: `${t.notes || ""}\n\n### Scanned info summary:\n${result.summary}`
            };
          }
          return t;
        }));

        // Instantly synchronise tasks detail popup to show scanned entries
        if (selectedTask?.id === targetActiveTaskId) {
          setSelectedTask(prev => prev ? {
            ...prev,
            documents: [...prev.documents, entryDoc],
            notes: `${prev.notes || ""}\n\n### Scanned info summary:\n${result.summary}`
          } : null);
        }
      }

      // Automatically construct secondary brain entry mapping
      const newExtractedBrainNote: SecondBrainNote = {
        id: `note-${Date.now()}`,
        title: `Decoded: ${selectedDocFile ? selectedDocFile.name : `Scan ${new Date().toLocaleDateString()}`}`,
        content: result.summary,
        tags: ["Scanned", "AI Extract", "Agile Docs"],
        createdAt: new Date().toISOString()
      };
      setNotes(prev => [newExtractedBrainNote, ...prev]);

      // Map suggested tasks automatically if Gemini suggested them
      if (result.suggestedTasks && result.suggestedTasks.length > 0) {
        result.suggestedTasks.forEach((st: any) => {
          const autoAgileTask: Task = {
            id: `task-auto-${Date.now()}-${Math.random()}`,
            title: st.title || "Scanned task payload",
            description: st.description || "Extracted from paper document snapshot.",
            status: "todo",
            type: st.type || "task",
            priorityScore: st.priorityScore || 80,
            dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
            category: st.category || "Scanned",
            documents: []
          };
          setTasks(prev => [autoAgileTask, ...prev]);
        });
      }

      alert("Gemini has parsed the document photo! Extracted summary has been written into Second Brain, and suggested Agile action cards have been added!");

    } catch (err: any) {
      console.error(err);
      setScanResultMarkdown(`Parsing Error encountered: ${err.message}. Showing simulation mockup.`);
    } finally {
      setScanningDoc(false);
      setSelectedDocFile(null);
    }
  };

  // Helper compute visual priority scores metrics
  const getScoreColor = (score: number) => {
    if (score >= 85) return "bg-rose-50 text-rose-600 border border-rose-100";
    if (score >= 65) return "bg-amber-50 text-amber-700 border border-amber-200";
    return "bg-slate-100 text-slate-600 border border-slate-200";
  };

  return (
    <div id="app-root" className="min-h-screen bg-[#F9FAFB] text-slate-900 font-sans antialiased overflow-x-hidden">
      
      {/* CORE FRAME LAYOUT */}
      <div className="max-w-7xl mx-auto px-4 py-6 md:py-8">
        
        {/* NATIVE HEADER */}
        <header className="flex flex-col md:flex-row md:items-center md:justify-between pb-6 mb-8 border-b border-slate-205/60 gap-4">
          <div>
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-indigo-600 rounded-xl shadow-md shadow-indigo-200">
                <Brain className="w-8 h-8 text-white" />
              </div>
              <div>
                <h1 className="text-2xl md:text-3xl font-black tracking-tight text-slate-900 uppercase">
                  EOS AGILE WORKSPACE
                </h1>
                <p className="text-xs text-slate-500 uppercase tracking-widest font-mono">
                  Enterprise OS Core × JIRA Sprint Board × Second Brain
                </p>
              </div>
            </div>
          </div>

          {/* GOOGLE WORKSPACE API STATUS WIDGET */}
          <div className="flex items-center gap-3 bg-white border border-slate-205/80 px-4 py-2.5 rounded-2xl shadow-sm">
            {user ? (
              <div className="flex items-center gap-3">
                {user.photoURL ? (
                  <img src={user.photoURL} alt="Profile" className="w-8 h-8 rounded-full border border-slate-200" referrerPolicy="no-referrer" />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-indigo-50 border border-indigo-150 flex items-center justify-center text-xs font-bold font-mono text-indigo-700">
                    {user.email?.charAt(0).toUpperCase()}
                  </div>
                )}
                <div>
                  <div className="text-xs font-semibold text-slate-855">{user.email}</div>
                  <div className="text-[10px] text-emerald-600 flex items-center gap-1 font-mono font-bold">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    LIVE Google Sync Enabled
                  </div>
                </div>
                <button
                  onClick={handleGoogleLogout}
                  className="ml-2 text-[10px] text-slate-400 hover:text-red-500 font-semibold font-mono underline cursor-pointer"
                >
                  Disconnect
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <div className="p-1 bg-slate-100 rounded-lg">
                  <Info className="w-4 h-4 text-amber-500" />
                </div>
                <div>
                  <div className="text-xs font-medium text-slate-600">Workspace sync disconnected</div>
                  <div className="text-[10px] text-amber-600 font-mono">Enables automated Calendar & Tasks sync</div>
                </div>
                <button
                  onClick={handleGoogleLogin}
                  className="bg-indigo-600 hover:bg-indigo-705 transition px-3 py-1 rounded-lg text-xs font-bold text-white cursor-pointer shadow-md shadow-indigo-100"
                >
                  Connect Active Sync
                </button>
              </div>
            )}
          </div>
        </header>

        {/* NATIVE APP MULTI-TAB CONTROLS */}
        <div className="mb-8 bg-white p-1.5 rounded-2xl flex flex-wrap gap-1 md:gap-2 border border-slate-205 shadow-sm">
          <button
            onClick={() => setActiveTab("dashboard")}
            className={`flex-1 min-w-[120px] transition px-4 py-3 rounded-xl font-bold text-sm tracking-wide flex items-center justify-center gap-2.5 cursor-pointer ${
              activeTab === "dashboard"
                ? "bg-indigo-50 text-indigo-700 border border-indigo-100 shadow-sm"
                : "text-slate-500 hover:text-slate-800 hover:bg-slate-50"
            }`}
          >
            <TrendingUp className="w-4 h-4" />
            EOS L10 Dashboard
          </button>
          <button
            onClick={() => setActiveTab("agile")}
            className={`flex-1 min-w-[120px] transition px-4 py-3 rounded-xl font-bold text-sm tracking-wide flex items-center justify-center gap-2.5 cursor-pointer ${
              activeTab === "agile"
                ? "bg-indigo-50 text-indigo-700 border border-indigo-100 shadow-sm"
                : "text-slate-500 hover:text-slate-800 hover:bg-slate-50"
            }`}
          >
            <Layers className="w-4 h-4" />
            Agile JIRA Board
          </button>
          <button
            onClick={() => setActiveTab("second-brain")}
            className={`flex-1 min-w-[120px] transition px-4 py-3 rounded-xl font-bold text-sm tracking-wide flex items-center justify-center gap-2.5 cursor-pointer ${
              activeTab === "second-brain"
                ? "bg-indigo-50 text-indigo-700 border border-indigo-100 shadow-sm"
                : "text-slate-500 hover:text-slate-800 hover:bg-slate-50"
            }`}
          >
            <Brain className="w-4 h-4" />
            Second Brain
          </button>
          <button
            onClick={() => setActiveTab("sync")}
            className={`flex-1 min-w-[120px] transition px-4 py-3 rounded-xl font-bold text-sm tracking-wide flex items-center justify-center gap-2.5 cursor-pointer ${
              activeTab === "sync"
                ? "bg-indigo-50 text-indigo-700 border border-indigo-100 shadow-sm"
                : "text-slate-500 hover:text-slate-800 hover:bg-slate-50"
            }`}
          >
            <RefreshCw className="w-4 h-4" />
            Google Live Workspace
          </button>
        </div>

        {/* VOICE COMMAND FLOATING AGENT BOX */}
        <section className="bg-white border border-slate-205 rounded-3xl p-6 mb-8 shadow-lg relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-full bg-gradient-to-l from-indigo-500/5 to-transparent pointer-events-none" />
          
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-3">
              <div className={`p-2.5 rounded-2xl ${isListening ? 'bg-red-50 text-red-500 animate-pulse' : 'bg-slate-100 text-indigo-600'}`}>
                {isListening ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
              </div>
              <div>
                <h3 className="text-base font-bold tracking-tight text-slate-800 flex items-center gap-2">
                  <span>Gemini Instant Voice Scheduler Command</span>
                  <span className="text-[10px] uppercase font-mono bg-indigo-50 text-indigo-700 font-extrabold px-1.5 py-0.5 rounded">Real-Time Sync</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Say words like: &quot;Create high priority story under Operations to review budget plans next Thursday at 3 PM&quot;
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSpeechInput}
                className={`px-5 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center gap-2 transition cursor-pointer ${
                  isListening ? "bg-red-600 hover:bg-red-500 text-white" : "bg-slate-100 hover:bg-slate-200 text-indigo-700"
                }`}
              >
                {isListening ? "Stop listening" : "Trigger Mic"}
              </button>
            </div>
          </div>

          <form onSubmit={submitVoiceCommand} className="flex gap-2">
            <input
              type="text"
              value={voiceQuery}
              onChange={(e) => setVoiceQuery(e.target.value)}
              placeholder="Write manual command text or trigger speech transcript..."
              className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 placeholder-slate-400 font-medium"
            />
            <button
              type="submit"
              disabled={commandProcessing || !voiceQuery.trim()}
              className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 transition px-6 py-3 rounded-xl font-bold text-xs uppercase tracking-widest text-white flex items-center gap-1.5 cursor-pointer shadow-md shadow-indigo-100"
            >
              {commandProcessing ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              Instruct AI
            </button>
          </form>

          {commandFeedback && (
            <motion.div
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-3 bg-slate-50 p-3 rounded-xl text-xs font-mono border border-indigo-100 text-indigo-700 flex items-start gap-2.5"
            >
              <Sparkles className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <span className="text-[10px] text-indigo-500 block uppercase font-extrabold tracking-wider">System AI feedback:</span>
                {commandFeedback}
              </div>
            </motion.div>
          )}
        </section>

        {/* TAB WORKSPACE PANELS */}
        <div className="min-h-[400px]">
          
          {/* ============================================ */}
          {/* TAB: DASHBOARD & EOS HUB */}
          {/* ============================================ */}
          {activeTab === "dashboard" && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* PRIMARY LEFT PANEL: EOS L10 SCORECARD */}
              <div className="lg:col-span-2 space-y-6">
                
                {/* METRICS HUB BENTO PANEL */}
                <div className="bg-white border border-slate-205 rounded-3xl p-6 relative overflow-hidden shadow-sm">
                  <div className="flex items-center justify-between mb-6">
                    <div>
                      <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                        <TrendingUp className="w-5 h-5 text-indigo-600" />
                        EOS Active L10 Metrics Scorecard
                      </h2>
                      <p className="text-xs text-slate-500">Quarterly commitments and priority measurements (Q2-2026)</p>
                    </div>
                    <button
                      onClick={() => setShowNewRockModal(true)}
                      className="bg-slate-100 hover:bg-slate-200 p-2.5 rounded-xl text-indigo-700 font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Add Rock Metric
                    </button>
                  </div>

                  {/* HIGH CONTRAST THREE COLUMN MATRIX */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                    <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 text-center">
                      <span className="text-[10px] text-slate-500 block uppercase tracking-widest font-mono font-bold">Agile Backlog count</span>
                      <strong className="text-3xl font-black text-indigo-600 font-mono tracking-tight">
                        {tasks.filter(t => t.status === "backlog").length}
                      </strong>
                    </div>
                    <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 text-center">
                      <span className="text-[10px] text-slate-500 block uppercase tracking-widest font-mono font-bold">Sprint Active Items</span>
                      <strong className="text-3xl font-black text-amber-600 font-mono tracking-tight">
                        {tasks.filter(t => t.status === "in_progress").length}
                      </strong>
                    </div>
                    <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 text-center">
                      <span className="text-[10px] text-slate-500 block uppercase tracking-widest font-mono font-bold">Agile Finished Metrics</span>
                      <strong className="text-3xl font-black text-emerald-600 font-mono tracking-tight">
                        {tasks.filter(t => t.status === "done").length}
                      </strong>
                    </div>
                  </div>

                  {/* ACTIVE ROCKS TRACKER */}
                  <div className="space-y-3">
                    <h3 className="text-xs uppercase tracking-widest text-slate-400 font-mono font-bold mb-2">⛰️ Critical Quarterly Rocks (3 Commitments)</h3>
                    {rocks.map((rock) => (
                      <div
                        key={rock.id}
                        className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex items-center justify-between hover:border-slate-300 hover:bg-white transition"
                      >
                        <div>
                          <h4 className="font-bold text-sm text-slate-800">{rock.title}</h4>
                          <span className="text-[10px] font-mono text-slate-500 mr-2">Quarter: {rock.quarter}</span>
                          <span className="text-[10px] font-mono text-slate-500">Holder: {rock.owner || "Unassigned"}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => flipRockStatus(rock.id)}
                            className={`px-3 py-1.5 rounded-lg text-[10px] uppercase font-bold tracking-widest font-mono border transition shrink-0 cursor-pointer ${
                              rock.status === "on_track"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : rock.status === "off_track"
                                ? "bg-rose-50 text-rose-750 border-rose-200"
                                : "bg-slate-100 text-slate-600 border-slate-200"
                            }`}
                          >
                            ● {rock.status.replace("_", " ")}
                          </button>
                          <button
                            onClick={() => deleteRock(rock.id)}
                            className="p-1.5 bg-slate-200/60 hover:bg-slate-200 text-slate-550 hover:text-red-500 rounded-lg transition"
                          >
                            <Trash className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* AUTOMATED WEEKLY REVIEWS & EOS L10 AGENDA REPORT */}
                <div className="bg-white border border-slate-205 rounded-3xl p-6 shadow-sm">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
                    <div>
                      <h2 className="text-lg font-bold text-slate-800">🤖 Automated Weekly EOS L10 Planner</h2>
                      <p className="text-xs text-slate-500">Summarizes scorecard commits, agile sidetracks, and plans with Gemini</p>
                    </div>
                    <button
                      onClick={generateWeeklyL10Report}
                      disabled={generatingWeeklyReport}
                      className="bg-emerald-600 hover:bg-emerald-705 px-5 py-2.5 rounded-xl font-bold text-xs uppercase tracking-widest text-white flex items-center gap-2 transition cursor-pointer shadow-md shadow-emerald-100"
                    >
                      {generatingWeeklyReport ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          Synthesizing Report...
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5" />
                          Compile EOS L10 Planning
                        </>
                      )}
                    </button>
                  </div>

                  {weeklyL10Report ? (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="bg-slate-50 border border-slate-200 p-5 rounded-2xl text-xs font-sans text-slate-700 space-y-3 leading-relaxed max-h-[350px] overflow-y-auto"
                    >
                      <div className="flex justify-between items-center pb-2 border-b border-slate-200">
                        <span className="text-[10px] text-emerald-600 font-bold block uppercase tracking-wider">Generated Agenda</span>
                        <button
                          onClick={() => setWeeklyL10Report("")}
                          className="text-slate-400 hover:text-slate-600 font-semibold"
                        >
                          Clear
                        </button>
                      </div>
                      <div className="whitespace-pre-wrap">{weeklyL10Report}</div>
                    </motion.div>
                  ) : (
                    <div className="bg-slate-50 border border-slate-200 border-dashed rounded-2xl p-8 text-center text-slate-400">
                      <Sparkles className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                      <p className="text-xs">No planning compiled yet. Click to compile real Agile and EOS summary recommendations based on your active board state.</p>
                    </div>
                  )}
                </div>
              </div>
              
              {/* RIGHT PANEL: GOOGLE CALENDAR TIMELINE PREVIEWS */}
              <div className="space-y-6">
                <div className="bg-white border border-slate-205 rounded-3xl p-6 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                      <CalendarIcon className="w-4.5 h-4.5 text-indigo-600" />
                      Daily Calendar Timeline
                    </h3>
                    {accessToken && (
                      <button
                        onClick={() => syncGoogleResources()}
                        className="text-xs text-indigo-600 hover:underline hover:text-indigo-800 cursor-pointer font-bold"
                      >
                        Reload Sync
                      </button>
                    )}
                  </div>

                  {/* QUICK ASSIGNER EVENT GENERATOR */}
                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 mb-4 text-xs space-y-2">
                    <span className="block font-bold text-[10px] uppercase text-indigo-600 font-mono">Create Calendar event</span>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const form = e.currentTarget;
                        const title = (form.elements.namedItem("eventTitle") as HTMLInputElement).value;
                        const date = (form.elements.namedItem("eventDate") as HTMLInputElement).value;
                        if (!title || !date) return;

                        const generated: CalendarEvent = {
                          id: `evt-${Date.now()}`,
                          title,
                          start: date,
                          source: "local"
                        };
                        setCalendarEvents(prev => [generated, ...prev]);
                        form.reset();

                        if (accessToken) {
                          pushGoogleCalendarEvent(accessToken, title, date)
                            .then(googleEv => {
                              setCalendarEvents(prev => prev.map(ev => ev.id === generated.id ? { ...ev, googleEventId: googleEv.id, source: "google" } : ev));
                              syncGoogleResources();
                            })
                            .catch(() => {});
                        }
                      }}
                      className="space-y-2"
                    >
                      <input
                        type="text"
                        name="eventTitle"
                        required
                        placeholder="e.g. Discuss Team Rocks"
                        className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800 font-medium"
                      />
                      <input
                        type="datetime-local"
                        name="eventDate"
                        required
                        className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800 font-medium"
                      />
                      <button
                        type="submit"
                        className="w-full bg-indigo-600 hover:bg-indigo-700 py-1.5 rounded-lg text-[10px] text-white uppercase font-bold tracking-widest transition cursor-pointer shadow-sm shadow-indigo-100"
                      >
                        Schedule Reminder
                      </button>
                    </form>
                  </div>

                  {/* MERGED EVENT ITEMS LIST */}
                  <div className="space-y-2 text-xs max-h-[350px] overflow-y-auto pr-1">
                    {/* Synchronized Items */}
                    {calendarEvents.length === 0 && gEvents.length === 0 && (
                      <div className="text-center text-slate-400 font-mono py-8">
                        No calendar entries found. Use voice commands to schedule something!
                      </div>
                    )}
                    {/* Custom Scheduled Items */}
                    {calendarEvents.map((evt) => (
                      <div key={evt.id} className="bg-slate-50 p-3 rounded-xl border border-slate-200 hover:border-slate-350 transition">
                        <div className="flex justify-between items-start">
                          <strong className="text-slate-800 block text-xs truncate max-w-[200px] font-bold">{evt.title}</strong>
                          <span className={`px-1.5 py-0.5 rounded text-[8px] font-mono tracking-widest font-extrabold uppercase ${
                            evt.source === "google" ? "bg-amber-50 text-amber-700 border border-amber-200" : "bg-slate-200 text-slate-655"
                          }`}>
                            {evt.source}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-slate-500 block mt-1 flex items-center gap-1 font-medium">
                          <Clock className="w-3 h-3 text-slate-400" />
                          {new Date(evt.start).toLocaleString()}
                        </span>
                        <div className="flex justify-end gap-1 mt-1">
                          <button
                            onClick={() => {
                              if (window.confirm("Delete this scheduled timeline agenda entry?")) {
                                setCalendarEvents(prev => prev.filter(e => e.id !== evt.id));
                              }
                            }}
                            className="text-[10px] text-slate-400 hover:text-red-500 hover:underline cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                    {/* Direct Synced items from Google API */}
                    {gEvents.map((gev) => (
                      <div key={gev.id} className="bg-indigo-50/40 p-3 rounded-xl border border-indigo-100">
                        <div className="flex justify-between items-start">
                          <strong className="text-indigo-950 block text-xs truncate max-w-[180px] font-bold">{gev.summary}</strong>
                          <span className="px-1.5 py-0.5 bg-indigo-100 text-indigo-700 text-[8px] font-mono tracking-widest font-extrabold uppercase rounded border border-indigo-200">
                            google
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-indigo-600 block mt-1 font-medium">
                          {gev.start?.dateTime ? new Date(gev.start.dateTime).toLocaleString() : gev.start?.date}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ============================================ */}
          {/* TAB: AGILE BOARD & SPRINTS */}
          {/* ============================================ */}
          {activeTab === "agile" && (
            <div className="space-y-6">
              
              {/* TOP ACTIONS PANEL AND INSTRUCTION */}
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div>
                  <h2 className="text-2xl font-bold text-slate-800 uppercase tracking-tight">Agile Issue Sprint Tracker</h2>
                  <p className="text-xs text-slate-500 font-medium">JIRA structure: organize stories, epics, priority indices with immediate visual action cards.</p>
                </div>
                <button
                  onClick={() => setShowNewTaskModal(true)}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-3 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 transition cursor-pointer shadow-md shadow-indigo-100"
                >
                  <Plus className="w-4 h-4" />
                  Create JIRA Issue
                </button>
              </div>

              {/* CORE KANBAN WORKFLOW */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                
                {/* COL: BACKLOG */}
                <div className="bg-[#E2E8F0]/40 border border-slate-205/85 rounded-2xl p-4 flex flex-col min-h-[500px]">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2 mb-3">
                    <h3 className="text-xs font-bold text-slate-600 tracking-wider font-mono uppercase">📥 BACKLOG</h3>
                    <span className="bg-slate-200/80 px-2 py-0.5 rounded text-xs font-mono font-bold text-slate-700">
                      {tasks.filter(t => t.status === "backlog").length}
                    </span>
                  </div>
                  <div className="space-y-3 flex-1 overflow-y-auto max-h-[600px] pr-1">
                    {tasks.filter(t => t.status === "backlog").map(task => renderAgileCard(task))}
                  </div>
                </div>

                {/* COL: TODO */}
                <div className="bg-[#E2E8F0]/40 border border-slate-205/85 rounded-2xl p-4 flex flex-col min-h-[500px]">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2 mb-3">
                    <h3 className="text-xs font-bold text-slate-600 tracking-wider font-mono uppercase">🎯 TODO</h3>
                    <span className="bg-slate-200/80 px-2 py-0.5 rounded text-xs font-mono font-bold text-slate-700">
                      {tasks.filter(t => t.status === "todo").length}
                    </span>
                  </div>
                  <div className="space-y-3 flex-1 overflow-y-auto max-h-[600px] pr-1">
                    {tasks.filter(t => t.status === "todo").map(task => renderAgileCard(task))}
                  </div>
                </div>

                {/* COL: IN PROGRESS */}
                <div className="bg-[#E2E8F0]/40 border border-slate-205/85 rounded-2xl p-4 flex flex-col min-h-[500px]">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2 mb-3">
                    <h3 className="text-xs font-bold text-slate-600 tracking-wider font-mono uppercase">🏃 IN PROGRESS</h3>
                    <span className="bg-slate-200/80 px-2 py-0.5 rounded text-xs font-mono font-bold text-slate-700">
                      {tasks.filter(t => t.status === "in_progress").length}
                    </span>
                  </div>
                  <div className="space-y-3 flex-1 overflow-y-auto max-h-[600px] pr-1">
                    {tasks.filter(t => t.status === "in_progress").map(task => renderAgileCard(task))}
                  </div>
                </div>

                {/* COL: DONE */}
                <div className="bg-[#E2E8F0]/40 border border-slate-205/85 rounded-2xl p-4 flex flex-col min-h-[500px]">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2 mb-3">
                    <h3 className="text-xs font-bold text-slate-600 tracking-wider font-mono uppercase">✅ DONE</h3>
                    <span className="bg-slate-200/80 px-2 py-0.5 rounded text-xs font-mono font-bold text-slate-700">
                      {tasks.filter(t => t.status === "done").length}
                    </span>
                  </div>
                  <div className="space-y-3 flex-1 overflow-y-auto max-h-[600px] pr-1">
                    {tasks.filter(t => t.status === "done").map(task => renderAgileCard(task))}
                  </div>
                </div>

              </div>

            </div>
          )}

          {/* ============================================ */}
          {/* TAB: SECOND BRAIN */}
          {/* ============================================ */}
          {activeTab === "second-brain" && (
            <div className="space-y-6">
              
              {/* BRAND HEADER & DOCUMENT SCANNER CONTROLLER */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* PHOTOGRAPHIC DOCUMENT CAPTURER & DIRECT KANBAN MAPPING */}
                <div className="bg-white border border-slate-205 rounded-3xl p-6 lg:col-span-1 space-y-4 shadow-sm">
                  <div>
                    <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                      <Camera className="w-5 h-5 text-indigo-600" />
                      Document Snapshot Scanner
                    </h3>
                    <p className="text-xs text-slate-500">Scan papers or notes to extract data with Gemini AI instantly.</p>
                  </div>

                  {/* ACTIVE CAMERA SCREEN OR BACKDROP */}
                  {cameraActive ? (
                    <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 relative overflow-hidden">
                      <video ref={videoRef} autoPlay className="w-full h-48 rounded-lg bg-slate-900 object-cover" />
                      <div className="mt-3 flex gap-2">
                        <button
                          onClick={() => capturePhoto()}
                          className="flex-1 bg-indigo-600 hover:bg-indigo-700 py-2.5 rounded-xl font-bold text-xs uppercase text-white cursor-pointer"
                        >
                          Snap Photo
                        </button>
                        <button
                          onClick={stopCamera}
                          className="px-4 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl text-xs uppercase font-bold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                      <canvas ref={canvasRef} className="hidden" />
                    </div>
                  ) : (
                    <div className="border border-slate-200 border-dashed rounded-2xl p-6 text-center space-y-3 bg-slate-50">
                      <div className="w-12 h-12 rounded-2xl bg-indigo-50 flex items-center justify-center mx-auto text-indigo-600">
                        <Upload className="w-6 h-6" />
                      </div>
                      <div className="text-xs space-y-1">
                        <p className="font-bold text-slate-800">Take doc photo or upload image file</p>
                        <p className="text-slate-550">Gemini extract tasks into Agile backlog</p>
                      </div>
                      <div className="flex flex-col gap-2 pt-1.5">
                        <button
                          onClick={startCamera}
                          className="bg-slate-250/80 hover:bg-slate-200 py-2.5 rounded-xl font-bold text-xs uppercase text-slate-700 flex items-center justify-center gap-1.5 cursor-pointer border border-slate-200"
                        >
                          <Camera className="w-4 h-4" />
                          Open Webcam
                        </button>
                        <label className="bg-white border border-slate-200 hover:bg-slate-50 py-2.5 rounded-xl font-bold text-xs uppercase text-indigo-700 cursor-pointer text-center block shadow-sm">
                          <span>Select Image File</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleUploadedImageFile}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>
                  )}

                  {/* SCANNING WORK IN PROGRESS STATUS */}
                  {scanningDoc && (
                    <div className="bg-amber-50 p-4 rounded-xl text-xs text-amber-700 flex items-center gap-2 border border-amber-250">
                      <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
                      <span className="font-mono">Extracting documents metadata...</span>
                    </div>
                  )}

                  {scanResultMarkdown && (
                    <div className="bg-slate-50 p-4 rounded-xl text-xs font-mono max-h-[300px] overflow-y-auto border border-slate-200 leading-relaxed text-slate-705">
                      <strong className="block text-[10px] uppercase text-indigo-600 mb-1">Extracted AI Output:</strong>
                      <div className="whitespace-pre-wrap">{scanResultMarkdown}</div>
                    </div>
                  )}
                </div>

                {/* VISUAL SECOND BRAIN LIST & KNOWLEDGE TREE */}
                <div className="bg-white border border-slate-205 rounded-3xl p-6 lg:col-span-2 space-y-4 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                        <Brain className="w-5 h-5 text-indigo-600" />
                        Second Brain Knowledge Repository
                      </h3>
                      <p className="text-xs text-slate-500">Synthesizes permanent workflows, templates, and processed document snippets</p>
                    </div>
                    <button
                      onClick={() => setShowNewNoteModal(true)}
                      className="bg-slate-100 hover:bg-slate-200 px-4 py-2.5 rounded-xl text-indigo-700 font-bold text-xs uppercase tracking-wide flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Add Note
                    </button>
                  </div>

                  {/* BRAIN NOTE CARDS BENTO GRID */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {notes.map(note => (
                      <div
                        key={note.id}
                        className="bg-slate-50 p-5 rounded-2xl border border-slate-200 hover:border-slate-300 hover:bg-white transition flex flex-col justify-between shadow-sm"
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between">
                            <h4 className="font-bold text-sm text-slate-800">{note.title}</h4>
                            <button
                              onClick={() => deleteNote(note.id)}
                              className="text-slate-400 hover:text-red-500 rounded p-1 transition cursor-pointer"
                            >
                              <Trash className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-wrap">
                            {note.content}
                          </p>
                        </div>

                        <div className="mt-4 pt-3 border-t border-slate-200 flex flex-wrap gap-2.5 items-center justify-between">
                          <div className="flex flex-wrap gap-1.5">
                            {note.tags.map(tag => (
                              <span
                                key={tag}
                                className="bg-slate-150 border border-slate-210 text-[9px] uppercase font-mono tracking-wider font-extrabold text-slate-500 px-2 py-0.5 rounded-md"
                              >
                                #{tag}
                              </span>
                            ))}
                          </div>
                          <span className="text-[9px] font-mono text-slate-400 block font-semibold">
                            {new Date(note.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

              </div>

            </div>
          )}

          {/* ============================================ */}
          {/* TAB: LIVE WORKSPACE SYNC ENDPOINTS */}
          {/* ============================================ */}
          {activeTab === "sync" && (
            <div className="space-y-6">
              
              {/* GOOGLE WORKSPACE API EXPOSURE DASHBOARD */}
              <div className="bg-white border border-slate-205 rounded-3xl p-6 shadow-sm">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-210 pb-4 mb-6">
                  <div>
                    <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                      <RefreshCw className="w-5 h-5 text-indigo-600" />
                      Direct Google Workspace Connections Overview
                    </h2>
                    <p className="text-xs text-slate-500">Live synchronization matrix. Connect once under your authentic Google profile safely.</p>
                  </div>
                  {user && (
                    <button
                      onClick={() => syncGoogleResources()}
                      disabled={syncLoading}
                      className="bg-indigo-600 hover:bg-indigo-700 px-5 py-2.5 rounded-xl font-bold text-xs uppercase tracking-widest text-white flex items-center gap-2 transition cursor-pointer shadow-md shadow-indigo-100"
                    >
                      {syncLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                      Pull Live Data
                    </button>
                  )}
                </div>

                {!user ? (
                  <div className="py-12 text-center bg-slate-50 rounded-2xl border border-slate-210 space-y-4">
                    <CheckSquare className="w-12 h-12 text-slate-400 mx-auto" />
                    <div>
                      <strong className="block text-sm text-slate-700">No session token loaded</strong>
                      <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto font-medium">Authorize Google OAuth below to read and submit calendar scheduling blocks and task synchronizations automatically.</p>
                    </div>
                    <button
                      onClick={handleGoogleLogin}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-xl font-bold text-sm tracking-wide shadow-md shadow-indigo-100 transition cursor-pointer"
                    >
                      Sign In with Google Account
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    
                    {/* GMAIL SYNC CONTAINER */}
                    <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200/80 space-y-4 shadow-sm">
                      <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2 border-b border-slate-210 pb-2">
                        <Mail className="w-4 h-4 text-emerald-600" />
                        Gmail Reference Scanner
                      </h3>
                      <div className="space-y-3 max-h-[400px] overflow-y-auto">
                        {gmailMsgs.length === 0 ? (
                          <div className="text-xs text-slate-400 font-mono text-center py-6">No pending email references synced. Click Pull Live Data above.</div>
                        ) : (
                          gmailMsgs.map(msg => (
                            <div key={msg.id} className="bg-white p-3 rounded-xl border border-slate-200 text-xs text-slate-700 shadow-sm hover:border-slate-350 transition">
                              <strong className="block text-[10px] text-slate-400 truncate">From: {msg.from}</strong>
                              <strong className="text-slate-800 block truncate my-0.5 font-bold">{msg.subject}</strong>
                              <p className="text-slate-500 text-[11px] leading-snug line-clamp-2">{msg.snippet}</p>
                              <button
                                onClick={() => {
                                  // Auto prompt voice query to process the email!
                                  setVoiceQuery(`Create task from email: ${msg.subject} - ${msg.snippet}`);
                                }}
                                className="mt-1.5 text-[10px] text-indigo-600 hover:text-indigo-805 underline uppercase font-bold cursor-pointer block"
                              >
                                Generate AI Task From This
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    {/* INTERACTIVE CALENDAR CONTAINER */}
                    <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200/80 space-y-4 shadow-sm">
                      <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2 border-b border-slate-210 pb-2">
                        <CalendarIcon className="w-4 h-4 text-amber-600" />
                        Active Google Calendar Items
                      </h3>
                      <div className="space-y-3 max-h-[400px] overflow-y-auto">
                        {gEvents.length === 0 ? (
                          <div className="text-xs text-slate-400 font-mono text-center py-6">No scheduled calendar events found on profile lists.</div>
                        ) : (
                          gEvents.map(evt => (
                            <div key={evt.id} className="bg-white p-3 rounded-xl border border-slate-200 text-xs text-slate-700 shadow-sm hover:border-slate-350 transition">
                              <strong className="text-slate-800 block font-bold">{evt.summary}</strong>
                              <span className="text-[10px] font-mono text-slate-400 block mt-1 font-semibold">
                                {evt.start?.dateTime ? new Date(evt.start.dateTime).toLocaleString() : evt.start?.date}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    {/* INTERACTIVE TASKS REGISTER */}
                    <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200/80 space-y-4 shadow-sm">
                      <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2 border-b border-slate-210 pb-2">
                        <CheckSquare className="w-4 h-4 text-indigo-600" />
                        Google Tasks Synchronized
                      </h3>
                      <div className="space-y-3 max-h-[400px] overflow-y-auto">
                        {gTasks.length === 0 ? (
                          <div className="text-xs text-slate-400 font-mono text-center py-6">Google Tasks list currently empty or unqueried.</div>
                        ) : (
                          gTasks.map(gt => (
                            <div key={gt.id} className="bg-white p-3 rounded-xl border border-slate-200 text-xs flex items-center justify-between shadow-sm hover:border-slate-350 transition">
                              <div>
                                <strong className="text-slate-800 block font-bold">{gt.title}</strong>
                                {gt.notes && <p className="text-[10px] text-slate-400 truncate max-w-[155px] font-semibold">{gt.notes}</p>}
                              </div>
                              <span className="text-[9px] px-1.5 py-0.5 uppercase bg-indigo-50 text-indigo-705 font-mono rounded font-extrabold border border-indigo-200">
                                {gt.status}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                  </div>
                )}
              </div>

            </div>
          )}

        </div>

      </div>

      {/* ============================================ */}
      {/* MODAL: TASK DETAIL slide-over / overlay */}
      {/* ============================================ */}
      {showTaskDetail && selectedTask && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white border border-slate-200 rounded-3xl p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto space-y-6 shadow-xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[10px] uppercase font-mono bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded border border-indigo-100 font-extrabold font-semibold">
                  {selectedTask.type} issue
                </span>
                <h3 className="text-xl font-bold text-slate-900 mt-1.5">{selectedTask.title}</h3>
                <span className="text-slate-500 text-xs block mt-1">Project Category: <strong className="font-bold text-slate-700">{selectedTask.category}</strong></span>
              </div>
              <button
                onClick={() => {
                  setShowTaskDetail(false);
                  setSelectedTask(null);
                }}
                className="p-1.5 text-slate-400 hover:text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* FORM SPECIFICATIONS */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveTaskDetails(selectedTask);
                setShowTaskDetail(false);
              }}
              className="space-y-4 text-xs"
            >
              <div>
                <label className="block text-slate-500 uppercase font-mono tracking-wider mb-1 font-bold">Title Name</label>
                <input
                  type="text"
                  value={selectedTask.title}
                  onChange={(e) => setSelectedTask({...selectedTask, title: e.target.value})}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-800 font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-500 uppercase font-mono tracking-wider mb-1 font-bold">Issue Status</label>
                  <select
                    value={selectedTask.status}
                    onChange={(e) => setSelectedTask({...selectedTask, status: e.target.value as TaskStatus})}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-850 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-semibold"
                  >
                    <option value="backlog">Backlog</option>
                    <option value="todo">Todo</option>
                    <option value="in_progress">In Progress</option>
                    <option value="done">Done</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-500 uppercase font-mono tracking-wider mb-1 font-bold">Priority Index (1-100)</label>
                  <input
                    type="number"
                    value={selectedTask.priorityScore}
                    onChange={(e) => setSelectedTask({...selectedTask, priorityScore: Number(e.target.value)})}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-800 font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-500 uppercase font-mono tracking-wider mb-1 font-bold">Due Date (Edit calendar sync)</label>
                  <input
                    type="date"
                    value={selectedTask.dueDate || ""}
                    onChange={(e) => setSelectedTask({...selectedTask, dueDate: e.target.value})}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-800 font-semibold focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 uppercase font-mono tracking-wider mb-1 font-bold">Due Time</label>
                  <input
                    type="time"
                    value={selectedTask.dueTime || ""}
                    onChange={(e) => setSelectedTask({...selectedTask, dueTime: e.target.value})}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-800 font-semibold focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-500 uppercase font-mono tracking-wider mb-1 font-bold">Sprint Description & Core objectives</label>
                <textarea
                  value={selectedTask.description || ""}
                  onChange={(e) => setSelectedTask({...selectedTask, description: e.target.value})}
                  rows={2}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-medium"
                />
              </div>

              <div>
                <label className="block text-slate-500 uppercase font-mono tracking-wider mb-1 font-bold">Contextual Notes / Second Brain Highlights</label>
                <textarea
                  value={selectedTask.notes || ""}
                  onChange={(e) => setSelectedTask({...selectedTask, notes: e.target.value})}
                  rows={3}
                  placeholder="Insert additional knowledge templates or summaries..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono text-[11px]"
                />
              </div>

              {/* LIVE CAMERA DOCUMENT SCANNER INTEGRATION PER TASK */}
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <strong className="text-slate-800 text-xs block font-bold">Document Scans & Photographic Attachments</strong>
                    <span className="text-[10px] text-slate-500 font-mono">Capture paper receipts or strategy specifications directly linking observations.</span>
                  </div>
                </div>

                {cameraActive ? (
                  <div className="bg-slate-900 p-3 rounded-xl border border-slate-200 relative">
                    <video ref={videoRef} autoPlay className="w-full h-36 rounded-lg bg-slate-900 object-cover" />
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        onClick={() => capturePhoto(selectedTask.id)}
                        className="bg-indigo-600 hover:bg-indigo-700 py-2 rounded-lg text-[10px] text-white font-bold uppercase cursor-pointer flex-1"
                      >
                        Capture Snap
                      </button>
                      <button
                        type="button"
                        onClick={stopCamera}
                        className="bg-slate-750 hover:bg-slate-700 px-3 py-2 text-slate-200 rounded-lg text-[10px] cursor-pointer"
                      >
                        Abort
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={startCamera}
                      className="bg-white hover:bg-slate-50 border border-slate-200 px-4 py-2 rounded-xl text-[10px] uppercase font-bold text-indigo-700 flex items-center gap-1 cursor-pointer shadow-sm"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      Capture Live Snap
                    </button>
                    <label className="bg-white hover:bg-slate-50 border border-slate-200 px-4 py-2 rounded-xl text-[10px] uppercase font-bold text-slate-700 cursor-pointer block shadow-sm">
                      <span>Upload Photo Doc</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleUploadedImageFile(e, selectedTask.id)}
                        className="hidden"
                      />
                    </label>
                  </div>
                )}

                {/* SCANNED ATTACHMENT LIST */}
                {selectedTask.documents && selectedTask.documents.length > 0 && (
                  <div className="space-y-2 mt-2">
                    <span className="block text-[10px] uppercase font-mono text-slate-400 font-bold">Linked Scans ({selectedTask.documents.length}):</span>
                    {selectedTask.documents.map((doc) => (
                      <div key={doc.id} className="bg-white p-2.5 rounded-xl border border-slate-150 flex items-center justify-between shadow-sm">
                        <div className="flex items-center gap-2">
                          <FileText className="w-4 h-4 text-emerald-600" />
                          <div>
                            <span className="text-slate-800 text-[11px] block font-bold truncate max-w-[250px]">{doc.name}</span>
                            <span className="text-[9px] font-mono text-slate-400 block font-semibold">Uploaded {new Date(doc.uploadedAt).toLocaleDateString()}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm("Delete this photographic document attachment?")) {
                              setSelectedTask({
                                ...selectedTask,
                                documents: selectedTask.documents.filter(d => d.id !== doc.id)
                              });
                            }
                          }}
                          className="text-slate-400 hover:text-red-500 text-[11px] font-bold cursor-pointer hover:underline"
                        >
                          Delete
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* ACTION TOGGLES */}
              <div className="bg-slate-50 p-4 rounded-xl border-t border-slate-200 flex flex-wrap gap-2.5 justify-between">
                <button
                  type="button"
                  onClick={() => deleteTask(selectedTask.id)}
                  className="bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-750 px-4 py-2.5 rounded-xl font-bold uppercase text-[10px] tracking-widest transition cursor-pointer"
                >
                  Delete Issue
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowTaskDetail(false);
                      setSelectedTask(null);
                    }}
                    className="p-3 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded-xl cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2.5 rounded-xl font-bold uppercase transition cursor-pointer shadow-md shadow-indigo-100 animate-none"
                  >
                    Save Specifications
                  </button>
                </div>
              </div>

            </form>
          </motion.div>
        </div>
      )}

      {/* ============================================ */}
      {/* MODAL: NEW JIRA TASK FORM */}
      {/* ===========================      {showNewTaskModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white border border-slate-200 rounded-3xl p-6 max-w-lg w-full text-xs space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-2 mb-2">
              <h3 className="text-base font-bold text-slate-800 flex items-center gap-1.5">
                <Layers className="w-5 h-5 text-indigo-605" />
                Create New Agile Issue Card
              </h3>
              <button onClick={() => setShowNewTaskModal(false)} className="p-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer transition">
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>

            <form onSubmit={submitNewTask} className="space-y-4">
              <div>
                <label className="block text-slate-500 uppercase font-mono tracking-wider mb-1 font-bold">Issue Title</label>
                <input
                  type="text"
                  required
                  value={newTask.title}
                  onChange={(e) => setNewTask({...newTask, title: e.target.value})}
                  placeholder="e.g. Build API Route handles"
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-800 font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-500 uppercase font-mono tracking-wider mb-1 font-bold">Issue Type</label>
                  <select
                    value={newTask.type}
                    onChange={(e) => setNewTask({...newTask, type: e.target.value as TaskType})}
                    className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-lg text-slate-800 font-semibold focus:outline-none"
                  >
                    <option value="story">Agile Story</option>
                    <option value="epic">JIRA Epic</option>
                    <option value="task">Subtask / Core chore</option>
                    <option value="bug">Bug ticket</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-500 uppercase font-mono tracking-wider mb-1 font-bold">Agile Category</label>
                  <select
                    value={newTask.category}
                    onChange={(e) => setNewTask({...newTask, category: e.target.value})}
                    className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-lg text-slate-850 font-semibold focus:outline-none"
                  >
                    <option value="Strategy">Strategy</option>
                    <option value="Engineering">Engineering</option>
                    <option value="Marketing">Marketing</option>
                    <option value="Operations">Operations</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-500 uppercase font-mono tracking-wider mb-1 font-bold">Priority Score (1-100)</label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={newTask.priorityScore}
                    onChange={(e) => setNewTask({...newTask, priorityScore: Number(e.target.value)})}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-800 font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 uppercase font-mono tracking-wider mb-1 font-bold">Status Column</label>
                  <select
                    value={newTask.status}
                    onChange={(e) => setNewTask({...newTask, status: e.target.value as TaskStatus})}
                    className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-lg text-slate-800 font-semibold focus:outline-none"
                  >
                    <option value="backlog">Backlog</option>
                    <option value="todo">Todo</option>
                    <option value="in_progress">In Progress</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-500 uppercase font-mono tracking-wider mb-1 font-bold">Due Date</label>
                  <input
                    type="date"
                    value={newTask.dueDate}
                    onChange={(e) => setNewTask({...newTask, dueDate: e.target.value})}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-800 font-semibold focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 uppercase font-mono tracking-wider mb-1 font-bold">Due Time</label>
                  <input
                    type="time"
                    value={newTask.dueTime}
                    onChange={(e) => setNewTask({...newTask, dueTime: e.target.value})}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-800 font-semibold focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-500 uppercase font-mono tracking-wider mb-1 font-bold">Objectives Description</label>
                <textarea
                  value={newTask.description}
                  onChange={(e) => setNewTask({...newTask, description: e.target.value})}
                  placeholder="Summarize target user story value metric..."
                  rows={2}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-semibold"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewTaskModal(false)}
                  className="px-4 py-2.5 bg-slate-205 hover:bg-slate-300 text-slate-705 font-bold rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2.5 rounded-xl font-bold uppercase cursor-pointer shadow-md shadow-indigo-100"
                >
                  Insert Issue
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* ============================================ */}
      {/* MODAL: NEW EOS ROCK FORM */}
      {/* ============================================ */}
      {showNewRockModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white border border-slate-200 rounded-3xl p-6 max-w-sm w-full text-xs space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <h3 className="text-sm font-bold text-slate-850">Add Quarterly Rock KPI</h3>
              <button onClick={() => setShowNewRockModal(false)} className="p-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer transition">
                <X className="w-4 h-4 text-slate-505" />
              </button>
            </div>

            <form onSubmit={submitNewRock} className="space-y-4">
              <div>
                <label className="block text-slate-500 uppercase font-mono tracking-wider mb-1 font-bold">Rock Commitment Title</label>
                <input
                  type="text"
                  required
                  value={newRock.title}
                  onChange={(e) => setNewRock({...newRock, title: e.target.value})}
                  placeholder="e.g. Seal 3 enterprise partners."
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-800 font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-500 uppercase font-mono tracking-wider mb-1 font-bold">Quarter</label>
                  <input
                    type="text"
                    required
                    value={newRock.quarter}
                    onChange={(e) => setNewRock({...newRock, quarter: e.target.value})}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-800 font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 uppercase font-mono tracking-wider mb-1 font-bold">Owner Assigned</label>
                  <input
                    type="text"
                    required
                    value={newRock.owner}
                    onChange={(e) => setNewRock({...newRock, owner: e.target.value})}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-800 font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewRockModal(false)}
                  className="px-4 py-2.5 bg-slate-205 hover:bg-slate-300 text-slate-705 font-bold rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2.5 rounded-xl font-bold uppercase transition cursor-pointer shadow-md shadow-indigo-100"
                >
                  Insert Rock
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* ============================================ */}
      {/* MODAL: NEW BRAIN NOTE FORM */}
      {/* ============================================ */}
      {showNewNoteModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white border border-slate-200 rounded-3xl p-6 max-w-md w-full text-xs space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <h3 className="text-sm font-bold text-slate-850">Add Second Brain Knowledge page</h3>
              <button onClick={() => setShowNewNoteModal(false)} className="p-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer transition">
                <X className="w-4 h-4 text-slate-505" />
              </button>
            </div>

            <form onSubmit={submitNewNote} className="space-y-4">
              <div>
                <label className="block text-slate-500 uppercase font-mono tracking-wider mb-1 font-bold">Note Subject Title</label>
                <input
                  type="text"
                  required
                  value={newNote.title}
                  onChange={(e) => setNewNote({...newNote, title: e.target.value})}
                  placeholder="e.g. Core Product Design Decisions"
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-800 font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-505"
                />
              </div>

              <div>
                <label className="block text-slate-500 uppercase font-mono tracking-wider mb-1 font-bold">Tags / Labels (Separated by comma)</label>
                <input
                  type="text"
                  value={newNote.tagsInput}
                  onChange={(e) => setNewNote({...newNote, tagsInput: e.target.value})}
                  placeholder="e.g. Design, Strategy, Planning"
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-800 font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-505"
                />
              </div>

              <div>
                <label className="block text-slate-500 uppercase font-mono tracking-wider mb-1 font-bold">Knowledge Markdown Content</label>
                <textarea
                  required
                  value={newNote.content}
                  onChange={(e) => setNewNote({...newNote, content: e.target.value})}
                  rows={4}
                  placeholder="Enter detailed facts, concepts, resources..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-800 focus:outline-none focus:border-indigo-500 font-mono text-xs leading-relaxed"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewNoteModal(false)}
                  className="px-4 py-2.5 bg-slate-205 hover:bg-slate-300 text-slate-705 font-bold rounded-xl outline-none"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2.5 rounded-xl font-bold uppercase transition cursor-pointer shadow-md shadow-indigo-100"
                >
                  Add Page
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

    </div>
  );

  // Helper renderer for Agile cards in Kanban cols
  function renderAgileCard(task: Task) {
    return (
      <div
        key={task.id}
        onClick={() => {
          setSelectedTask(task);
          setShowTaskDetail(true);
        }}
        className="bg-white p-4 rounded-2xl border border-slate-200 hover:border-indigo-400 hover:shadow-md transition duration-150 cursor-pointer space-y-3 relative group shadow-sm bg-linear-to-b from-white to-slate-50/50"
      >
        <div className="flex items-start justify-between">
          <span className="px-2 py-0.5 rounded text-[8px] font-mono tracking-wider font-extrabold uppercase bg-slate-100 border border-slate-210 text-slate-500">
            {task.type}
          </span>
          <span className={`px-2 py-0.5 rounded text-[8px] font-mono font-bold ${getScoreColor(task.priorityScore)}`}>
            Score: {task.priorityScore}
          </span>
        </div>

        <div>
          <h4 className="font-bold text-sm text-slate-800 group-hover:text-indigo-600 transition">
            {task.title}
          </h4>
          <p className="text-xs text-slate-500 line-clamp-2 mt-1 leading-relaxed">
            {task.description}
          </p>
        </div>

        <div className="pt-2 border-t border-slate-150 flex items-center justify-between text-[10px] text-slate-400 font-mono">
          <span className="flex items-center gap-1 font-semibold text-slate-450">
            <Folder className="w-3.5 h-3.5 text-slate-400" />
            {task.category}
          </span>
          {task.dueDate && (
            <span className="flex items-center gap-1 text-slate-500 font-bold">
              <CalendarIcon className="w-3.5 h-3.5 text-slate-400" />
              {task.dueDate} {task.dueTime}
            </span>
          )}
        </div>

        {/* DETECTED SENSORY DOCUMENT ATTACHMENTS BADGE */}
        {task.documents && task.documents.length > 0 && (
          <div className="bg-emerald-50 text-emerald-700 text-[10px] px-2.5 py-1 rounded-lg border border-emerald-110 flex items-center gap-1 font-mono font-bold">
            <FileText className="w-3.5 h-3.5 text-emerald-600" />
            {task.documents.length} Photo Docs Attached
          </div>
        )}

        {/* DRAG-DROP STATE CHANGER BUTTONS */}
        <div className="pt-2 flex gap-1 justify-end opacity-0 group-hover:opacity-100 transition absolute right-3 bottom-1 bg-white/95 py-1 pl-2 rounded-lg backdrop-blur-xs">
          {task.status !== "backlog" && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                moveTaskStatus(task.id, "backlog");
              }}
              title="Move to Backlog"
              className="p-1 px-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded cursor-pointer transition"
            >
              📥
            </button>
          )}
          {task.status !== "todo" && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                moveTaskStatus(task.id, "todo");
              }}
              title="Move to Todo"
              className="p-1 px-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded cursor-pointer transition"
            >
              🎯
            </button>
          )}
          {task.status !== "in_progress" && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                moveTaskStatus(task.id, "in_progress");
              }}
              title="Move to Active"
              className="p-1 px-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded cursor-pointer transition"
            >
              🏃
            </button>
          )}
          {task.status !== "done" && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                moveTaskStatus(task.id, "done");
              }}
              title="Complete"
              className="p-1 px-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded cursor-pointer transition"
            >
              ✅
            </button>
          )}
        </div>
      </div>
    );
  }
}
