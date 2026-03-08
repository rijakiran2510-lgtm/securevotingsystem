import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB in base64 chars
const CNIC_REGEX = /^\d{5}-\d{7}-\d{1}$/;

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { idCardImage, selfieImage, cnicNumber, voterName, voterEmail, voterPhone } = await req.json();

    // Input validation
    if (!idCardImage || !selfieImage) {
      return new Response(JSON.stringify({ error: "Both ID card image and selfie image are required." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (idCardImage.length > MAX_IMAGE_SIZE || selfieImage.length > MAX_IMAGE_SIZE) {
      return new Response(JSON.stringify({ error: "Image too large. Maximum size is 5MB." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Sanitize CNIC - strip anything non-numeric/dash
    const safeCnic = cnicNumber ? cnicNumber.replace(/[^0-9-]/g, "") : "";
    if (safeCnic && !CNIC_REGEX.test(safeCnic)) {
      return new Response(JSON.stringify({ error: "Invalid CNIC format." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      console.error("LOVABLE_API_KEY is not configured");
      return new Response(JSON.stringify({ error: "Verification service unavailable. Please try again later." }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Server-side duplicate check
    if (safeCnic) {
      const { data: existingVoter } = await supabaseAdmin
        .from("voters")
        .select("id")
        .eq("cnic", safeCnic)
        .single();

      if (existingVoter) {
        const { data: existingVote } = await supabaseAdmin
          .from("votes")
          .select("id")
          .eq("voter_id", existingVoter.id)
          .single();

        if (existingVote) {
          return new Response(JSON.stringify({
            match: false,
            error: "This CNIC has already cast a vote.",
            confidence: 0,
            cnic_match: false,
            cnic_on_card: "",
          }), {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
      }
    }

    console.log("Starting face verification request...");

    const systemPrompt = `You are an advanced AI identity verification system for a secure blockchain-based voting platform. You will receive two images:
1. A CNIC (Computerized National Identity Card) image
2. A live selfie of a person

Your verification tasks:

TASK 1 - FACE MATCHING:
Compare the face on the CNIC card with the selfie and determine if they are the same person. Analyze facial bone structure, proportions, eye shape, nose shape, mouth shape, gender match, age consistency, and overall facial geometry.

TASK 2 - CNIC NUMBER VERIFICATION:
${safeCnic ? `The voter entered CNIC number: "${safeCnic}". Read the CNIC number printed on the ID card image and verify it matches the entered number EXACTLY. Look for the 13-digit number in format XXXXX-XXXXXXX-X on the card.` : "No CNIC number provided for text matching."}

Be strict but fair. Only confirm a match if you are reasonably confident (>70%) that the faces belong to the same person AND the CNIC numbers match (if provided).

You MUST respond by calling the verify_identity function with your analysis.`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: [
              { type: "text", text: `Compare these two images for identity verification. The first is a CNIC card and the second is a live selfie. ${safeCnic ? `Verify the CNIC number on the card matches: ${safeCnic}` : ""}` },
              { type: "image_url", image_url: { url: idCardImage } },
              { type: "image_url", image_url: { url: selfieImage } },
            ],
          },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "verify_identity",
              description: "Return the comprehensive identity verification result",
              parameters: {
                type: "object",
                properties: {
                  match: { type: "boolean", description: "Whether the faces match (true = same person) AND CNIC number matches if provided" },
                  confidence: { type: "number", description: "Confidence score from 0 to 100" },
                  reason: { type: "string", description: "Detailed explanation of the verification result" },
                  gender_match: { type: "boolean", description: "Whether the gender matches between the two images" },
                  age_consistent: { type: "boolean", description: "Whether the age appears consistent" },
                  cnic_match: { type: "boolean", description: "Whether the CNIC number on the card matches the entered CNIC number" },
                  cnic_on_card: { type: "string", description: "The CNIC number read from the card image" },
                },
                required: ["match", "confidence", "reason", "gender_match", "age_consistent", "cnic_match", "cnic_on_card"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "verify_identity" } },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`AI gateway error - Status: ${response.status}, Body: ${errorText}`);

      return new Response(JSON.stringify({ 
        error: "Verification service temporarily unavailable. Please try again.",
        retryable: true 
      }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await response.json();
    console.log("AI response received successfully");

    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    
    if (toolCall?.function?.arguments) {
      const result = JSON.parse(toolCall.function.arguments);
      console.log("Verification result:", JSON.stringify({ match: result.match, confidence: result.confidence, cnic_match: result.cnic_match }));

      // If verification succeeded, handle voter record server-side
      if (result.match && result.cnic_match !== false && safeCnic) {
        const timestamp = Date.now();
        const sanitizedCnic = safeCnic.replace(/-/g, "");
        const idCardPath = `id-cards/${timestamp}-${sanitizedCnic}.jpg`;
        const selfiePath = `selfies/${timestamp}-${sanitizedCnic}.jpg`;

        // Store file paths for the voter
        const { data: existingVoter } = await supabaseAdmin
          .from("voters")
          .select("id")
          .eq("cnic", safeCnic)
          .single();

        if (existingVoter) {
          await supabaseAdmin
            .from("voters")
            .update({
              verification_status: "verified",
              id_card_image_url: idCardPath,
              selfie_url: selfiePath,
            })
            .eq("cnic", safeCnic);
        } else if (voterName && voterEmail && voterPhone) {
          await supabaseAdmin.from("voters").insert({
            name: voterName,
            cnic: safeCnic,
            email: voterEmail,
            phone: voterPhone,
            verification_status: "verified",
            id_card_image_url: idCardPath,
            selfie_url: selfiePath,
          });
        }

        // Return storage paths so client can upload images
        result.storagePaths = { idCardPath, selfiePath };
      }

      return new Response(JSON.stringify(result), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    console.error("AI response missing tool call");
    return new Response(JSON.stringify({ 
      match: false, 
      reason: "Could not process verification. Please try again.", 
      confidence: 0,
      cnic_match: false,
      cnic_on_card: "",
      retryable: true 
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("Face match error:", e instanceof Error ? e.stack : e);
    return new Response(JSON.stringify({ 
      error: "Verification failed. Please try again.",
      retryable: true 
    }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
