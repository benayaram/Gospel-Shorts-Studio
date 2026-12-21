import type { Word } from "./assGenerator";

async function loadModel() {
  const base = self.location.origin + "/core/";
  const { env, pipeline }: typeof import("@huggingface/transformers") =
    await import(/* webpackIgnore: true */ base + "transformers.min.js");
  env.allowLocalModels = false;
  env.backends.onnx.wasm!.wasmPaths = base;
  env.backends.onnx.wasm!.numThreads = 1;
  return pipeline(
    "automatic-speech-recognition",
    "onnx-community/whisper-tiny",
    {
      device: "wasm",
      dtype: "q8",
    },
  );
}

let model: ReturnType<typeof loadModel> | undefined;
self.onmessage = async ({
  data,
}: {
  data: { audio: Float32Array; language: string };
}) => {
  try {
    const recognize = await (model ??= loadModel());
    const result = await recognize(data.audio, {
      language: data.language.toLowerCase(),
      task: "transcribe",
      return_timestamps: true,
      chunk_length_s: 30,
      stride_length_s: 5,
    });
    const chunks = (Array.isArray(result) ? result[0] : result).chunks || [];
    const duration = data.audio.length / 16000;
    const words: Word[] = [];
    chunks.forEach((chunk, i) => {
      const start = Math.max(words.at(-1)?.end ?? 0, chunk.timestamp[0] ?? 0);
      const end = Math.min(
        duration,
        chunk.timestamp[1] ?? chunks[i + 1]?.timestamp[0] ?? duration,
      );
      if (end <= start || !chunk.text.trim()) return;
      const tokens = chunk.text.trim().split(/\s+/);
      tokens.forEach((text, j) =>
        words.push({
          text,
          start: start + ((end - start) * j) / tokens.length,
          end:
            j === tokens.length - 1
              ? end
              : start + ((end - start) * (j + 1)) / tokens.length,
        }),
      );
    });
    self.postMessage(words);
  } catch {
    self.postMessage(null);
  }
};
