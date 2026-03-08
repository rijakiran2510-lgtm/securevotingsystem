import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const [candidatesRes, votesRes, votersCount] = await Promise.all([
      supabaseAdmin.from("candidates").select("id, name"),
      supabaseAdmin.from("votes").select("candidate_id"),
      supabaseAdmin.from("voters").select("*", { count: "exact", head: true }),
    ]);

    const candidates = candidatesRes.data || [];
    const votes = votesRes.data || [];

    const candidatesWithVotes = candidates.map((c) => ({
      id: c.id,
      name: c.name,
      votes: votes.filter((v) => v.candidate_id === c.id).length,
    }));

    return new Response(JSON.stringify({
      candidates: candidatesWithVotes,
      totalVotes: votes.length,
      totalVoters: votersCount.count || 0,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("Public stats error:", e);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
