import type { Profile } from "./assGenerator";
self.onmessage = async ({
  data,
}: {
  data: { audio: Float32Array; language: Profile["language"] };
}) => {
  try {
    const base = self.location.origin + "/core/";
    const { env, pipeline }: typeof import("@huggingface/transformers") =
      await import(/* webpackIgnore: true */ base + "transformers.min.js");
    env.allowLocalModels = false;
    env.backends.onnx.wasm!.wasmPaths = base;
    env.backends.onnx.wasm!.numThreads = 1;
    const recognize = await pipeline(
      "automatic-speech-recognition",
      "onnx-community/whisper-tiny",
      { device: "wasm", dtype: "q8" },
    );
    const result = await recognize(data.audio, {
      language: data.language.toLowerCase(),
      task: "transcribe",
      return_timestamps: true,
      chunk_length_s: 30,
      stride_length_s: 5,
    });
    const chunks = (Array.isArray(result) ? result[0] : result).chunks || [];
    const format = (seconds: number) =>
      new Date(seconds * 1000).toISOString().slice(11, 23);
    const text = chunks
      .map((c, i) => {
        const end =
          c.timestamp[1] ??
          chunks[i + 1]?.timestamp[0] ??
          data.audio.length / 16000;
        return (
          format(c.timestamp[0] || 0) +
          " --> " +
          format(end) +
          "\n" +
          c.text.trim()
        );
      })
      .join("\n\n");
    self.postMessage(text);
  } catch {
    self.postMessage("");
  }
};
