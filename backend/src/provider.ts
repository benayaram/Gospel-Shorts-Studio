export class Invalid extends Error {}
export class SourceRequired extends Invalid {}
export class ProviderError extends Error {
  constructor(readonly status: number) {
    super("Provider unavailable");
  }
}
export async function gemini(
  model: string,
  prompt: string,
  config: object,
  media?: Buffer | { fileUri: string },
) {
  const res = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/" +
      encodeURIComponent(model) +
      ":generateContent",
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-goog-api-key": process.env.GEMINI_API_KEY!,
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              ...(media && !Buffer.isBuffer(media)
                ? [{ fileData: media }]
                : []),
              { text: prompt },
              ...(Buffer.isBuffer(media)
                ? [
                    {
                      inlineData: {
                        mimeType: "audio/wav",
                        data: media.toString("base64"),
                      },
                    },
                  ]
                : []),
            ],
          },
        ],
        generationConfig: config,
      }),
      signal: AbortSignal.timeout(
        media && !Buffer.isBuffer(media) ? 85000 : 55000,
      ),
    },
  );
  if (!res.ok) throw new ProviderError(res.status);
  return (await res.json()).candidates[0].content.parts as {
    text?: string;
    inlineData?: { mimeType: string; data: string };
  }[];
}
