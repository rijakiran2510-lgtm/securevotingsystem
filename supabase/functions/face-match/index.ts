import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { idCardImage, selfieImage } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "system",
            content: `You are an AI identity verification system for a secure voting platform. You will receive two images:
1. An ID card/CNIC card image
2. A live selfie of a person

Your task is to compare the face on the ID card with the selfie and determine if they are the same person. Analyze:
- Facial structure and proportions
- Gender match
- Approximate age consistency
- Key facial features (eyes, nose, mouth shape)
- Overall resemblance

You MUST respond by calling the verify_identity function with your analysis.`
          },
          {
            role: "user",
            content: [
              { type: "text", text: "Compare these two images. The first is an ID card and the second is a live selfie. Determine if they are the same person." },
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
              description: "Return the face verification result",
              parameters: {
                type: "object",
                properties: {
                  match: { type: "boolean", description: "Whether the faces match (true = same person)" },
                  confidence: { type: "number", description: "Confidence score from 0 to 100" },
                  reason: { type: "string", description: "Brief explanation of the verification result" },
                  gender_match: { type: "boolean", description: "Whether the gender matches between the two images" },
                  age_consistent: { type: "boolean", description: "Whether the age appears consistent" },
                },
                required: ["match", "confidence", "reason", "gender_match", "age_consistent"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "verify_identity" } },
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limited, please try again later." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "AI credits exhausted." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const text = await response.text();
      console.error("AI error:", response.status, text);
      throw new Error("AI gateway error");
    }

    const data = await response.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    
    if (toolCall?.function?.arguments) {
      const result = JSON.parse(toolCall.function.arguments);
      return new Response(JSON.stringify(result), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ match: false, reason: "Could not process images", confidence: 0 }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("Face match error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
