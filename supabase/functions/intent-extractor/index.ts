// Supabase Edge Function: intent-extractor
// Provider-independent natural voice intent extraction for BOLSETU
// Deployed to: https://<project-ref>.functions.supabase.co/intent-extractor

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface ExtractionRequest {
  transcript: string;
  language: "en-IN" | "hi-IN" | "kn-IN";
  customers?: Array<{ id: string; name: string }>;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { transcript, language, customers = [] } = (await req.json()) as ExtractionRequest;

    if (!transcript || !transcript.trim()) {
      return new Response(
        JSON.stringify({ error: "Transcript is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");

    // If an external LLM key is configured in Supabase secrets, invoke Gemini API
    if (GEMINI_API_KEY) {
      const prompt = `
You are BOLSETU AI, an assistant for Indian kirana shopkeepers.
Extract structured credit transaction or inquiry details from this spoken text:
Language: ${language}
Transcript: "${transcript}"
Known Shop Customers: ${JSON.stringify(customers.map((c) => c.name))}

Return strictly valid JSON with this exact schema:
{
  "intent": "credit_sale" | "repayment" | "balance_query" | "transaction_history",
  "customer_name": string | null,
  "matched_customer_id": string | null,
  "description": string | null,
  "quantity": number | null,
  "unit": string | null,
  "amount": number | null,
  "currency": "INR",
  "language": "${language}",
  "confidence": number,
  "follow_up_question": string | null
}
`;

      const candidateModels = [
        "gemini-3.8-flash",
        "gemini-2.5-flash",
        "gemini-1.5-flash",
      ];

      for (const model of candidateModels) {
        try {
          const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_API_KEY}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: { responseMimeType: "application/json" },
              }),
            }
          );

          if (response.ok) {
            const data = await response.json();
            const textContent = data.candidates?.[0]?.content?.parts?.[0]?.text;
            if (textContent) {
              const parsed = JSON.parse(textContent);
              return new Response(
                JSON.stringify({ ...parsed, provider: "gemini-live-ai" }),
                { headers: { ...corsHeaders, "Content-Type": "application/json" } }
              );
            }
          }
        } catch {
          // try next model
        }
      }
    }

    // Fallback: If no server API key configured, return indicator so client knows
    return new Response(
      JSON.stringify({
        status: "no_ai_key_configured",
        message: "Supabase GEMINI_API_KEY secret not set. Use client deterministic demo parser.",
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err.message || "Extraction failed" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
