import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { idCardImage, selfieImage, cnicNumber } = await req.json();

    if (!idCardImage || !selfieImage) {
      return new Response(JSON.stringify({ error: "Both ID card image and selfie image are required." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      console.error("LOVABLE_API_KEY is not configured in secrets");
      return new Response(JSON.stringify({ error: "Server configuration error. Please contact support." }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    console.log("Starting face verification request...");
    console.log("CNIC provided for text matching:", cnicNumber || "none");

    const systemPrompt = `You are an advanced AI identity verification system for a secure blockchain-based voting platform. You will receive two images:
1. A CNIC (Computerized National Identity Card) image
2. A live selfie of a person

Your verification tasks:

TASK 1 - FACE MATCHING:
Compare the face on the CNIC card with the selfie and determine if they are the same person. Analyze:
- Facial bone structure and proportions (jawline, cheekbones, forehead)
- Eye shape, spacing, and position
- Nose shape and bridge width
- Mouth and lip shape
- Ear shape and position (if visible)
- Gender match
- Approximate age consistency (account for aging between ID photo and current selfie)
- Skin tone consistency
- Overall facial geometry and symmetry

TASK 2 - CNIC NUMBER VERIFICATION:
${cnicNumber ? `The voter entered CNIC number: "${cnicNumber}". Read the CNIC number printed on the ID card image and verify it matches the entered number EXACTLY. Look for the 13-digit number in format XXXXX-XXXXXXX-X on the card.` : "No CNIC number provided for text matching."}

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
              { type: "text", text: `Compare these two images for identity verification. The first is a CNIC card and the second is a live selfie. ${cnicNumber ? `Verify the CNIC number on the card matches: ${cnicNumber}` : ""}` },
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
                  reason: { type: "string", description: "Detailed explanation of the verification result including face and CNIC analysis" },
                  gender_match: { type: "boolean", description: "Whether the gender matches between the two images" },
                  age_consistent: { type: "boolean", description: "Whether the age appears consistent" },
                  cnic_match: { type: "boolean", description: "Whether the CNIC number on the card matches the entered CNIC number (true if no number provided)" },
                  cnic_on_card: { type: "string", description: "The CNIC number read from the card image, or empty string if unreadable" },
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

      if (response.status === 429) {
        return new Response(JSON.stringify({ 
          error: "Verification service is temporarily busy. Please wait a moment and try again.",
          retryable: true 
        }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ 
          error: "Verification service credits exhausted. Please contact the administrator.",
          retryable: false 
        }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ 
        error: `Verification service error (${response.status}). Please try again.`,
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
      return new Response(JSON.stringify(result), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    console.error("AI response missing tool call:", JSON.stringify(data.choices?.[0]?.message));
    return new Response(JSON.stringify({ 
      match: false, 
      reason: "Could not process images. The AI did not return a structured result.", 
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
      error: e instanceof Error ? e.message : "Unknown verification error",
      retryable: true 
    }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
