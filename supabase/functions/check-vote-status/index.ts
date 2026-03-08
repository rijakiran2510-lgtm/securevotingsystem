import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { cnic } = await req.json();

    if (!cnic || !/^\d{5}-\d{7}-\d{1}$/.test(cnic)) {
      return new Response(JSON.stringify({ error: "Invalid CNIC format" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: voter } = await supabaseAdmin
      .from("voters")
      .select("id, verification_status")
      .eq("cnic", cnic)
      .single();

    if (!voter) {
      return new Response(JSON.stringify({ exists: false, hasVoted: false }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: vote } = await supabaseAdmin
      .from("votes")
      .select("id")
      .eq("voter_id", voter.id)
      .single();

    return new Response(JSON.stringify({
      exists: true,
      voterId: voter.id,
      verified: voter.verification_status === "verified",
      hasVoted: !!vote,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("Check vote status error:", e);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
