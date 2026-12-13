"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000";

type Profile = {
  full_name: string | null;
  role: "mentor" | "student";
};

export default function DashboardPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [duration, setDuration] = useState(60);
  const [link, setLink] = useState("");
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    async function load() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        router.replace("/login");
        return;
      }

      const { data } = await supabase
        .from("profiles")
        .select("full_name, role")
        .eq("id", session.user.id)
        .single();

      setProfile(data);
      setLoading(false);
    }
    load();
  }, [router]);

  async function createSession() {
    setError("");
    setLink("");
    setCreating(true);

    const {
      data: { session },
    } = await supabase.auth.getSession();

    try {
      const res = await fetch(`${API}/sessions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({
          title: title || "Mentoring session",
          duration_minutes: duration,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Could not create session");
      setLink(`${window.location.origin}/session/${body.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    }
    setCreating(false);
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-gray-600">Loading...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 p-6">
      <div className="mx-auto max-w-2xl space-y-6 rounded-xl bg-white p-6 shadow">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Welcome, {profile?.full_name ?? "User"}
          </h1>
          <p className="text-gray-700">
            You are logged in as a{" "}
            <span className="font-semibold capitalize">{profile?.role}</span>.
          </p>
        </div>

        {profile?.role === "mentor" ? (
          <section className="space-y-3 rounded-lg border p-4">
            <h2 className="text-lg font-semibold text-gray-900">
              Create a session
            </h2>
            <input
              className="w-full rounded border p-2 text-gray-900"
              placeholder="Session title (e.g. React basics)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <select
              className="w-full rounded border p-2 text-gray-900"
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
            >
              <option value={30}>30 minutes</option>
              <option value={60}>60 minutes</option>
              <option value={90}>90 minutes</option>
            </select>
            <button
              onClick={createSession}
              disabled={creating}
              className="rounded bg-blue-600 px-4 py-2 font-medium text-white disabled:opacity-50"
            >
              {creating ? "Creating..." : "Create session"}
            </button>

            {error && <p className="text-sm text-red-600">{error}</p>}

            {link && (
              <div className="space-y-2 rounded bg-green-50 p-3">
                <p className="text-sm text-gray-700">
                  Share this link with your student:
                </p>
                <p className="break-all text-sm font-medium text-gray-900">
                  {link}
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => navigator.clipboard.writeText(link)}
                    className="rounded border px-3 py-1 text-sm text-gray-900"
                  >
                    Copy link
                  </button>
                  <a
                    href={link}
                    className="rounded bg-gray-800 px-3 py-1 text-sm text-white"
                  >
                    Open session
                  </a>
                </div>
              </div>
            )}
          </section>
        ) : (
          <p className="rounded-lg border p-4 text-gray-700">
            Ask your mentor for a session link, then open it in this browser.
          </p>
        )}

        <button
          onClick={handleLogout}
          className="rounded bg-gray-800 px-4 py-2 text-white"
        >
          Log out
        </button>
      </div>
    </main>
  );
}