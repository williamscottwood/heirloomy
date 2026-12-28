// The ONLY file that knows which speech-to-text provider we use.
// To switch providers, rewrite transcribe() here; nothing else changes.
//
// Provider: Deepgram Nova-3, pre-recorded endpoint (one request per clip).
// Docs: https://developers.deepgram.com/reference/speech-to-text/listen-pre-recorded

// mip_opt_out keeps recordings out of Deepgram's model training: they are held
// only while being transcribed. The privacy policy promises this; keep it.
// https://developers.deepgram.com/docs/the-deepgram-model-improvement-partnership-program
const DEEPGRAM_URL = "https://api.deepgram.com/v1/listen?model=nova-3&language=en&smart_format=true&mip_opt_out=true";

export class TranscriptionError extends Error {}

type DeepgramResponse = {
  metadata?: { duration?: number };
  results?: {
    channels?: { alternatives?: { transcript?: string }[] }[];
  };
};

export type Transcript = {
  /** "" if no speech was detected. */
  text: string;
  /** Length of the clip as billed by the provider; null if it didn't say. */
  durationMs: number | null;
};

/** Turns an audio clip into text. */
export async function transcribe(audio: Blob): Promise<Transcript> {
  const apiKey = Deno.env.get("DEEPGRAM_API_KEY");
  if (!apiKey) {
    throw new TranscriptionError("DEEPGRAM_API_KEY secret is not set");
  }

  const response = await fetch(DEEPGRAM_URL, {
    method: "POST",
    headers: {
      Authorization: `Token ${apiKey}`,
      "Content-Type": audio.type || "audio/mp4",
    },
    body: audio,
  });

  if (!response.ok) {
    // Logged server-side only; never sent to the client.
    const detail = await response.text();
    throw new TranscriptionError(`Deepgram returned ${response.status}: ${detail.slice(0, 500)}`);
  }

  const result = (await response.json()) as DeepgramResponse;
  const seconds = result.metadata?.duration;
  return {
    text: result.results?.channels?.[0]?.alternatives?.[0]?.transcript?.trim() ?? "",
    durationMs: typeof seconds === "number" ? Math.round(seconds * 1000) : null,
  };
}
