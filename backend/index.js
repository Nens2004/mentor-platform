require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { createClient } = require("@supabase/supabase-js");

const app = express();
app.use(cors());
app.use(express.json());

// Checks the login token and makes a Supabase client that acts as that user,
// so the database security rules (RLS) apply to every request.
async function requireAuth(req, res, next) {
  const token = (req.headers.authorization || "").replace("Bearer ", "");
  if (!token) return res.status(401).json({ error: "No token" });

  const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });

  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) {
    return res.status(401).json({ error: "Invalid token" });
  }

  req.user = data.user;
  req.db = db;
  next();
}

app.get("/", (req, res) => res.send("Server is running"));

app.get("/me", requireAuth, (req, res) => {
  res.json({ id: req.user.id, email: req.user.email });
});

// Mentor creates a session
app.post("/sessions", requireAuth, async (req, res) => {
  const { title, duration_minutes } = req.body;

  const { data, error } = await req.db
    .from("sessions")
    .insert({
      mentor_id: req.user.id,
      title: title || "Mentoring session",
      duration_minutes: duration_minutes || 60,
    })
    .select()
    .single();

  if (error) return res.status(403).json({ error: "Only mentors can create sessions" });
  res.status(201).json(data);
});

// Get one session (used by the invite link page)
app.get("/sessions/:id", requireAuth, async (req, res) => {
  const { data, error } = await req.db
    .from("sessions")
    .select("*")
    .eq("id", req.params.id)
    .maybeSingle();

  if (error || !data) return res.status(404).json({ error: "Session not found" });
  res.json(data);
});

// Student joins using the link, which also starts the timer
app.post("/sessions/:id/join", requireAuth, async (req, res) => {
  const { data: session } = await req.db
    .from("sessions")
    .select("*")
    .eq("id", req.params.id)
    .maybeSingle();

  if (!session) return res.status(404).json({ error: "Session not found" });
  if (session.status === "ended") return res.status(400).json({ error: "Session has ended" });
  if (session.mentor_id === req.user.id || session.student_id === req.user.id) {
    return res.json(session); // already part of this session
  }
  if (session.student_id) return res.status(403).json({ error: "Session is full" });

  const now = new Date();
  const endsAt = new Date(now.getTime() + session.duration_minutes * 60000);

  const { data, error } = await req.db
    .from("sessions")
    .update({
      student_id: req.user.id,
      status: "active",
      started_at: now.toISOString(),
      ends_at: endsAt.toISOString(),
    })
    .eq("id", req.params.id)
    .is("student_id", null)
    .select()
    .maybeSingle();

  if (error || !data) return res.status(403).json({ error: "Could not join session" });
  res.json(data);
});

// Only the mentor can end the session
app.post("/sessions/:id/end", requireAuth, async (req, res) => {
  const { data, error } = await req.db
    .from("sessions")
    .update({ status: "ended" })
    .eq("id", req.params.id)
    .eq("mentor_id", req.user.id)
    .select()
    .maybeSingle();

  if (error || !data) return res.status(403).json({ error: "Only the mentor can end this session" });
  res.json(data);
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));