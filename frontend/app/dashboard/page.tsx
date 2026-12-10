"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Profile = {
  full_name: string | null;
  role: "mentor" | "student";
};

export default function DashboardPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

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
      <div className="mx-auto max-w-2xl space-y-4 rounded-xl bg-white p-6 shadow">
        <h1 className="text-2xl font-bold text-gray-900">
          Welcome, {profile?.full_name ?? "User"}
        </h1>
        <p className="text-gray-700">
          You are logged in as a{" "}
          <span className="font-semibold capitalize">{profile?.role}</span>.
        </p>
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