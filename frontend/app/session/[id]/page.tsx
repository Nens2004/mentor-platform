"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000";

type SessionData = {
  id: string;
  mentor_id: string;
  student_id: string | null;
  title: string;
  status: "waiting" | "active" | "ended";
  duration_minutes: number;
  ends_at: string | null;
};

function SessionContent() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [session, setSession] = useState<SessionData | null>(null);
  const [userId, setUserId] = useState("");
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [timeLeft, setTimeLeft] = useState("");

  useEffect(() => {
    async function load() {
      const {
        data: { session: auth },
      } = await supabase.auth.getSession();

      if (!auth) {
        router.replace("/login");
        return;
      }

      setUserId(auth.user.id);
      setToken(auth.access_token);
      const headers = { Authorization: `Bearer ${auth.access_token}` };

      const res = await fetch(`${API}/sessions/${id}/join`, {
        method: "POST",
        headers,
      });

      if (!res.ok) {
        const read = await fetch(`${API}/sessions/${id}`, { headers });
        if (read.ok) {
          setSession(await read.json());
          const body = await res.json().catch(() => ({}));
          setError(body.error ?? "Could not join this session");
        } else {
          setError("Session not found");
        }
        setLoading(false);
        return;
      }

      setSession(await res.json());
      setLoading(false);
    }
    load();
  }, [id, router]);

  useEffect(() => {
    if (!session?.ends_at || session.status !== "active") return;
    const end = new Date(session.ends_at).getTime();

    function tick() {
      const diff = end - Date.now();
      if (diff <= 0) {
        setTimeLeft("Time is up");
        return;
      }
      const m = Math.floor(diff / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setTimeLeft(`${m}:${s.toString().padStart(2, "0")}`);
    }
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [session]);

  async function endSession() {
    const res = await fetch(`${API}/sessions/${id}/end`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) setSession(await res.json());
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-gray-600">Loading session...</p>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-3">
        <p className="text-red-600">{error || "Session not found"}</p>
        <a href="/dashboard" className="text-blue-600 underline">
          Back to dashboard
        </a>
      </main>
    );
  }

  const isMentor = session.mentor_id === userId;

  return (
    <main className="min-h-screen bg-gray-50 p-6">
      <div className="mx-auto max-w-2xl space-y-4 rounded-xl bg-white p-6 shadow">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{session.title}</h1>
            <p className="text-sm text-gray-600">
              You are the {isMentor ? "mentor" : "student"} in this session
            </p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-sm font-medium ${
              session.status === "active"
                ? "bg-green-100 text-green-800"
                : session.status === "waiting"
                ? "bg-yellow-100 text-yellow-800"
                : "bg-gray-200 text-gray-700"
            }`}
          >
            {session.status}
          </span>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        {session.status === "waiting" && (
          <p className="text-gray-700">
            Waiting for the student to join. Share the link of this page with them.
          </p>
        )}

        {session.status === "active" && (
          <p className="text-lg font-semibold text-gray-900">
            Time left: {timeLeft}
          </p>
        )}

        {session.status === "ended" && (
          <p className="text-gray-700">This session has ended.</p>
        )}

        <div className="flex gap-3">
          {isMentor && session.status !== "ended" && (
            <button
              onClick={endSession}
              className="rounded bg-red-600 px-4 py-2 text-white"
            >
              End session
            </button>
          )}
          <a
            href="/dashboard"
            className="rounded border px-4 py-2 text-gray-900"
          >
            Back to dashboard
          </a>
        </div>
      </div>
    </main>
  );
}

export default function SessionPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center">
          <p className="text-gray-600">Loading session...</p>
        </main>
      }
    >
      <SessionContent />
    </Suspense>
  );
}