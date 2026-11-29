// Supabase Edge Function: indic-asr
// Secure server-side Indian language speech recognition (ASR) for BOLSETU
// Proxies audio securely to BHASHINI (ULCA) or Gemini Indic without exposing credentials to frontend.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface TranscriptionRequest {
  audioBase64: string;
  mimeType?: string;
  language: "en-IN" | "hi-IN" | "kn-IN";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = (await req.json()) as TranscriptionRequest;
    const { audioBase64, mimeType = "audio/webm", language = "en-IN" } = body;

    // 1. Validation: Empty audio check
    if (!audioBase64 || !audioBase64.trim() || audioBase64.length < 50) {
      return new Response(
        JSON.stringify({
          error: "EMPTY_AUDIO",
          message: "No audio data received or recording was empty.",
          diagnostic: "The recorded audio contained 0 valid bytes. Please speak clearly into the microphone.",
          canRetry: true,
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 2. Validation: Language support check
    const supportedLangs = ["en-IN", "hi-IN", "kn-IN"];
    if (!supportedLangs.includes(language)) {
      return new Response(
        JSON.stringify({
          error: "UNSUPPORTED_LANGUAGE",
          message: `Language "${language}" is not supported.`,
          diagnostic: "Supported languages are English (en-IN), Hindi (hi-IN), and Kannada (kn-IN).",
          canRetry: false,
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Read server-side secrets (Never exposed to client)
    const BHASHINI_API_KEY = Deno.env.get("BHASHINI_API_KEY");
    const BHASHINI_USER_ID = Deno.env.get("BHASHINI_USER_ID");
    const BHASHINI_PIPELINE_ID = Deno.env.get("BHASHINI_PIPELINE_ID");
    const BHASHINI_INFERENCE_URL =
      Deno.env.get("BHASHINI_INFERENCE_URL") ||
      "https://dhruva-api.bhashini.gov.in/services/inference/pipeline";

    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");

    // 3. Provider Choice: BHASHINI (ULCA) ASR
    if (BHASHINI_API_KEY) {
      const langCodeMap: Record<string, string> = {
        "hi-IN": "hi",
        "kn-IN": "kn",
        "en-IN": "en",
      };
      const sourceLang = langCodeMap[language] || "en";

      const bhashiniPayload = {
        pipelineTasks: [
          {
            taskType: "asr",
            config: {
              language: {
                sourceLanguage: sourceLang,
              },
              ...(BHASHINI_PIPELINE_ID ? { serviceId: BHASHINI_PIPELINE_ID } : {}),
            },
          },
        ],
        inputData: {
          audio: [
            {
              audioContent: audioBase64,
            },
          ],
        },
      };

      try {
        const bhashiniRes = await fetch(BHASHINI_INFERENCE_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: BHASHINI_API_KEY,
            ...(BHASHINI_USER_ID ? { userID: BHASHINI_USER_ID } : {}),
          },
          body: JSON.stringify(bhashiniPayload),
        });

        if (!bhashiniRes.ok) {
          const errText = await bhashiniRes.text();
          console.error("BHASHINI API error:", bhashiniRes.status, errText);
          throw new Error(`BHASHINI returned HTTP ${bhashiniRes.status}: ${errText}`);
        }

        const data = await bhashiniRes.json();
        const transcript =
          data?.pipelineResponse?.[0]?.output?.[0]?.source ||
          data?.pipelineResponse?.[0]?.output?.[0]?.transcript ||
          "";

        if (!transcript.trim()) {
          return new Response(
            JSON.stringify({
              error: "NO_SPEECH_DETECTED",
              message: "BHASHINI speech engine did not detect distinct words.",
              diagnostic: "Audio was received but no recognizable speech was transcribed. Speak closer to the microphone.",
              canRetry: true,
            }),
            { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        return new Response(
          JSON.stringify({
            transcript: transcript.trim(),
            language,
            provider: "bhashini",
            audioSizeBytes: Math.round((audioBase64.length * 3) / 4),
          }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } catch (err: any) {
        console.error("BHASHINI invocation failure:", err);
        // If Gemini key is also available, failover to Gemini
        if (!GEMINI_API_KEY) {
          return new Response(
            JSON.stringify({
              error: "UPSTREAM_ASR_FAILURE",
              message: "Failed to communicate with BHASHINI Indic ASR pipeline.",
              diagnostic: err?.message || "Upstream network failure.",
              canRetry: true,
            }),
            { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      }
    }

    // 4. Provider Choice: Gemini Multimodal Indic Speech ASR (Server-side)
    if (GEMINI_API_KEY) {
      const cleanMime = mimeType.split(";")[0] || "audio/webm";
      const langInstructions: Record<string, string> = {
        "hi-IN": "Hindi (Devanagari script, e.g. राजू ने 120 रुपये का दो किलो चावल उधार लिया)",
        "kn-IN": "Kannada (Kannada script, e.g. ರಾಜು 120 ರೂಪಾಯಿ ಅಕ್ಕಿ ಸಾಲ ತಗೊಂಡಿದ್ದಾರೆ)",
        "en-IN": "Indian English (e.g. Raju took two kilos of rice worth 120 rupees on credit)",
      };

      const prompt = `You are the core speech-to-text engine for BOLSETU, an Indian kirana store ledger application.
Transcribe the speech in this audio clip into text.
Language: ${langInstructions[language] || "Indian English"}.
Rules:
1. Return ONLY the transcribed words.
2. Do not add quotes, markdown, greetings, or explanations.
3. Transcribe numbers, product names (rice, dal, sugar, oil, atta, etc.), and customer names accurately.
4. If there is no audible speech in the audio, respond with exactly: [NO_SPEECH]`;

      // Dynamically discover available models for this API key from Google AI Studio
      let discoveredModels: string[] = [];
      try {
        const listRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models?key=${GEMINI_API_KEY}`
        );
        if (listRes.ok) {
          const listData = await listRes.json();
          discoveredModels = (listData?.models || [])
            .filter((m: any) => m.supportedGenerationMethods?.includes("generateContent"))
            .map((m: any) => m.name.replace("models/", ""));
        }
      } catch (e) {
        console.warn("Failed to query models list:", e);
      }

      // Prioritize active flash models for fast and accurate Indic audio transcription
      const candidateModels = Array.from(
        new Set([
          "gemini-flash-lite-latest",
          "gemini-3.8-flash",
          "gemini-2.5-flash",
          "gemini-1.5-flash",
          ...discoveredModels.filter((m) => m.includes("flash")),
          ...discoveredModels,
        ])
      );

      let lastErrorText = "";
      for (const model of candidateModels) {
        const geminiEndpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_API_KEY}`;

        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 15000);

          const geminiRes = await fetch(geminiEndpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    { text: prompt },
                    {
                      inlineData: {
                        mimeType: cleanMime,
                        data: audioBase64,
                      },
                    },
                  ],
                },
              ],
              generationConfig: {
                temperature: 0.1,
              },
            }),
          });
          clearTimeout(timeoutId);

          if (!geminiRes.ok) {
            lastErrorText = await geminiRes.text();
            console.warn(`Gemini model ${model} HTTP ${geminiRes.status}:`, lastErrorText);
            continue;
          }

          const geminiData = await geminiRes.json();
          const rawTranscript =
            geminiData?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";

          if (!rawTranscript || rawTranscript === "[NO_SPEECH]") {
            return new Response(
              JSON.stringify({
                error: "NO_SPEECH_DETECTED",
                message: "No clear speech was detected in the recording.",
                diagnostic: "Microphone audio was received, but no words were recognized. Please speak clearly into the microphone.",
                canRetry: true,
              }),
              { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          }

          return new Response(
            JSON.stringify({
              transcript: rawTranscript,
              language,
              provider: `gemini-${model}`,
              audioSizeBytes: Math.round((audioBase64.length * 3) / 4),
            }),
            { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        } catch (err: any) {
          lastErrorText = err?.message || String(err);
        }
      }

      // If all candidate models failed:
      return new Response(
        JSON.stringify({
          error: "UPSTREAM_ASR_FAILURE",
          message: "Server-side audio transcription failed across Gemini models.",
          diagnostic: `Discovered models: [${discoveredModels.slice(0, 10).join(", ")}]. Last error: ${lastErrorText}`,
          canRetry: true,
        }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 5. Neither BHASHINI nor GEMINI is configured in Supabase Secrets
    return new Response(
      JSON.stringify({
        error: "CREDENTIALS_NOT_CONFIGURED",
        message: "Server-side Indic speech recognition credentials are not configured.",
        diagnostic:
          "Neither BHASHINI_API_KEY nor GEMINI_API_KEY is configured in Supabase Edge Function Secrets. " +
          "To enable multilingual voice recognition for Hindi, Kannada and English: " +
          "Configure BHASHINI_API_KEY (from bhashini.gov.in) or GEMINI_API_KEY in your Supabase dashboard.",
        canRetry: true,
        suggestTextFallback: true,
        configured: false,
      }),
      { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    console.error("Unexpected edge function error:", err);
    return new Response(
      JSON.stringify({
        error: "INTERNAL_ERROR",
        message: "Internal server error during speech transcription.",
        diagnostic: err?.message || "Unexpected server error.",
        canRetry: true,
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
