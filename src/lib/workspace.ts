import { initializeApp, getApp, getApps } from "firebase/app";
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
  signOut
} from "firebase/auth";
import firebaseConfig from "../../firebase-applet-config.json";

// Initialize Firebase App safely, preventing double-initialization errors
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);

const provider = new GoogleAuthProvider();
// Include the requested Google Workspace scopes
provider.addScope("https://www.googleapis.com/auth/calendar.events");
provider.addScope("https://www.googleapis.com/auth/tasks");
provider.addScope("https://www.googleapis.com/auth/gmail.readonly");
provider.addScope("https://www.googleapis.com/auth/gmail.send");

let isSigningIn = false;
let cachedAccessToken: string | null = null;

// Initialize auth state listener
export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else {
        // Since Firebase token doesn't persist access token directly in standard refresh,
        // we fallback on trigger and wait for Google Sign In popups to reload the session token safely.
        if (onAuthFailure) onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure();
    }
  });
};

// Sign in via Google popup and extract the Google Workspace Access Token
export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error("Failed to retrieve Google Workspace access token from credentials provider.");
    }

    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error: any) {
    console.error("Firebase Workspace Auth popup login failed:", error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

export const logoutUser = async () => {
  await signOut(auth);
  cachedAccessToken = null;
};

// ============================================
// GOOGLE CALENDAR ENDPOINTS
// ============================================

export interface GoogleCalendarEvent {
  id: string;
  summary: string;
  description?: string;
  start: { dateTime?: string; date?: string };
  end: { dateTime?: string; date?: string };
}

export const fetchGoogleCalendarEvents = async (token: string): Promise<GoogleCalendarEvent[]> => {
  try {
    const res = await fetch("https://www.googleapis.com/calendar/v3/calendars/primary/events?maxResults=20&orderBy=startTime&singleEvents=true", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(`HTTP Error ${res.status} fetching calendars`);
    const data = await res.json();
    return data.items || [];
  } catch (err) {
    console.error("Failed to sync Google Calendar events:", err);
    throw err;
  }
};

export const pushGoogleCalendarEvent = async (
  token: string, 
  title: string, 
  startDateTime: string, 
  notes?: string
): Promise<GoogleCalendarEvent> => {
  // Safe user-confirmation check is mandatory
  const confirmed = window.confirm(
    `Confirm synchronization: Would you like to schedule and create this event "${title}" in your real Google Calendar account?`
  );
  if (!confirmed) {
    throw new Error("Google Calendar sync was cancelled by the user.");
  }

  // Calculate 1 hr duration
  const start = new Date(startDateTime);
  const end = new Date(start.getTime() + 60 * 60 * 1000);

  try {
    const res = await fetch("https://www.googleapis.com/calendar/v3/calendars/primary/events", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        summary: title,
        description: notes || "Created automatically with EOS Agile Assistant",
        start: { dateTime: start.toISOString() },
        end: { dateTime: end.toISOString() }
      })
    });
    if (!res.ok) throw new Error(`HTTP Error ${res.status} syncing event`);
    return await res.json();
  } catch (err) {
    console.error("Failed to push calendar event to active Google profile:", err);
    throw err;
  }
};

// ============================================
// GOOGLE TASKS ENDPOINTS
// ============================================

export interface GoogleTaskItem {
  id: string;
  title: string;
  notes?: string;
  due?: string;
  status: string;
}

export const fetchGoogleTasks = async (token: string): Promise<GoogleTaskItem[]> => {
  try {
    const res = await fetch("https://www.googleapis.com/tasks/v1/lists/@default/tasks?maxResults=30", {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) {
      // In case default list isn't queried correctly or empty setup, return an empty array
      return [];
    }
    const data = await res.json();
    return data.items || [];
  } catch (err) {
    console.error("Failed Google tasks sync query: ", err);
    return [];
  }
};

export const pushGoogleTask = async (
  token: string,
  title: string,
  notes?: string,
  dueDate?: string
): Promise<GoogleTaskItem> => {
  const confirmed = window.confirm(
    `Confirm synchronization: Would you like to create your new task "${title}" inside your real Google Tasks account?`
  );
  if (!confirmed) {
    throw new Error("Google Tasks sync cancelled.");
  }

  try {
    const formattedDue = dueDate ? new Date(dueDate).toISOString() : undefined;
    const res = await fetch("https://www.googleapis.com/tasks/v1/lists/@default/tasks", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        title,
        notes: notes || "EOS Agile Tracker note",
        due: formattedDue
      })
    });
    if (!res.ok) throw new Error("HTTP sync failed creating task");
    return await res.json();
  } catch (err) {
    console.error("Failed pushing task item to Google registry: ", err);
    throw err;
  }
};

// ============================================
// GMAIL SYNC ENDPOINTS
// ============================================

export interface GmailEmailMessage {
  id: string;
  snippet: string;
  subject?: string;
  from?: string;
}

export const fetchRecentGmailMessages = async (token: string): Promise<GmailEmailMessage[]> => {
  try {
    const res = await fetch("https://www.googleapis.com/gmail/v1/users/me/messages?maxResults=8", {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} emails fetch error`);
    
    const data = await res.json();
    const list = data.messages || [];
    const hydratedList: GmailEmailMessage[] = [];

    // Hydrate snippets
    for (const msg of list) {
      const detailsRes = await fetch(`https://www.googleapis.com/gmail/v1/users/me/messages/${msg.id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (detailsRes.ok) {
        const item = await detailsRes.json();
        const headers = item.payload?.headers || [];
        const subject = headers.find((h: any) => h.name.toLowerCase() === "subject")?.value || "No Subject";
        const from = headers.find((h: any) => h.name.toLowerCase() === "from")?.value || "Unknown Sender";
        
        hydratedList.push({
          id: item.id,
          snippet: item.snippet,
          subject,
          from
        });
      }
    }
    return hydratedList;
  } catch (err) {
    console.error("Failed fetching sync messages from Gmail provider: ", err);
    return [];
  }
};
