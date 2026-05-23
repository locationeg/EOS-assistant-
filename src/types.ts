export type TaskStatus = 'backlog' | 'todo' | 'in_progress' | 'done';
export type TaskType = 'epic' | 'story' | 'bug' | 'task';

export interface DocumentEntry {
  id: string;
  name: string;
  dataUrl: string; // Base64 representation of the scanned document/image
  extractedText?: string;
  uploadedAt: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  type: TaskType;
  priorityScore: number; // EOS computed priority index (e.g. Impact + Urgency - Effort)
  parentEpicId?: string; // JIRA hierarchical structure
  dueDate?: string;
  dueTime?: string;
  notes?: string;
  documents: DocumentEntry[];
  category: string; // Organize tasks into main categories or projects
  googleTaskId?: string;
  googleCalendarEventId?: string;
}

export interface EOSRock {
  id: string;
  title: string;
  owner?: string;
  status: 'on_track' | 'off_track' | 'done';
  quarter: string;
}

export interface SecondBrainNote {
  id: string;
  title: string;
  content: string;
  tags: string[];
  createdAt: string;
  linkedTaskId?: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  start: string; // ISO string or simple YYYY-MM-DD
  end?: string;
  notes?: string;
  source: 'local' | 'google';
  googleEventId?: string;
}

export interface AuthState {
  isAuthenticated: boolean;
  user: {
    name?: string;
    email?: string;
    photoURL?: string;
  } | null;
  accessToken: string | null;
  loading: boolean;
}
