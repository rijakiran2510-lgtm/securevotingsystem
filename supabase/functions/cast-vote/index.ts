import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { cnic, candidateId } = await req.json();

    if (!cnic || !/^\d{5}-\d{7}-\d{1}$/.test(cnic)) {
      return new Response(JSON.stringify({ error: "Invalid CNIC format" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!candidateId) {
      return new Response(JSON.stringify({ error: "Candidate is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Verify voter exists and is verified
    const { data: voter } = await supabaseAdmin
      .from("voters")
      .select("id, verification_status")
      .eq("cnic", cnic)
      .single();

    if (!voter) {
      return new Response(JSON.stringify({ error: "Voter not found. Please register first." }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (voter.verification_status !== "verified") {
      return new Response(JSON.stringify({ error: "Voter identity not verified." }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Check if already voted
    const { data: existingVote } = await supabaseAdmin
      .from("votes")
      .select("id")
      .eq("voter_id", voter.id)
      .single();

    if (existingVote) {
      return new Response(JSON.stringify({ error: "You have already cast your vote." }), {
        status: 409,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Verify candidate exists
    const { data: candidate } = await supabaseAdmin
      .from("candidates")
      .select("id")
      .eq("id", candidateId)
      .single();

    if (!candidate) {
      return new Response(JSON.stringify({ error: "Invalid candidate." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Generate transaction hash
    const hashArray = new Uint8Array(32);
    crypto.getRandomValues(hashArray);
    const hash = "0x" + Array.from(hashArray).map(b => b.toString(16).padStart(2, "0")).join("");

    const { error } = await supabaseAdmin.from("votes").insert({
      voter_id: voter.id,
      candidate_id: candidateId,
      transaction_hash: hash,
    });

    if (error) {
      if (error.code === "23505") {
        return new Response(JSON.stringify({ error: "You have already cast your vote." }), {
          status: 409,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      throw error;
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("Cast vote error:", e);
    return new Response(JSON.stringify({ error: "Failed to cast vote. Please try again." }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
