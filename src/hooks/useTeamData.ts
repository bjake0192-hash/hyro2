// src/hooks/useTeamData.ts
import { useState, useEffect } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export type Member = {
  id: string;
  full_name: string;
  email: string;
  is_admin: boolean;
};

export type Job = {
  id: string;
  title: string;
  date: string;
  assigned_to: string;
};

export function useTeamData(corporateId: string) {
  const [team, setTeam] = useState<Member[]>([]);
  const [jobs, setJobs] = useState<Record<string, Job[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!corporateId) return;

    async function fetchTeam() {
      setLoading(true);
      try {
        // Fetch child accounts
        const { data: childAccounts, error: childError } = await supabase
          .from("profiles")
          .select("id, full_name, email, is_admin")
          .eq("parent_account_id", corporateId);

        if (childError) throw childError;
        if (!childAccounts) throw new Error("No child accounts found");

        setTeam(childAccounts);

        // Fetch jobs for these accounts
        const childIds = childAccounts.map((c) => c.id);
        const { data: bookings, error: bookingsError } = await supabase
          .from("bookings")
          .select("id, title, start_date as date, assigned_to")
          .in("assigned_to", childIds);

        if (bookingsError) throw bookingsError;

        // Map jobs to their respective child account
        const jobsMap: Record<string, Job[]> = {};
        childIds.forEach((id) => {
          jobsMap[id] = [];
        });

        bookings?.forEach((job) => {
          if (job.assigned_to) {
            jobsMap[job.assigned_to] = jobsMap[job.assigned_to] || [];
            jobsMap[job.assigned_to].push(job);
          }
        });

        setJobs(jobsMap);
      } catch (err: any) {
        setError(err.message || "Failed to load team data");
      } finally {
        setLoading(false);
      }
    }

    fetchTeam();
  }, [corporateId]);

  return { team, jobs, loading, error };
}