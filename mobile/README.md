# Holy Word for Android

The app uses https://gospel-shorts-studio.onrender.com for transcript analysis, thumbnail prompts and images, and projects. Each install keeps a private project token in Android secure storage. Reinstalling can lose access to previous projects. Local media stays on the device.

Choose **YouTube** for a public video or completed livestream. AI clipping checks public captions, then asks Gemini to analyze the video by its canonical public link when caption timing is unavailable. Open each result on YouTube at the estimated start time. Private videos, streams still in progress, or recordings outside model limits may need the source file.

Choose **On device** or **Use the video file instead** to analyze a local recording. With the optional transcript field empty, **Transcribe audio and find clips** sends up to 90 seconds of mono audio at a time to Render for Groq Whisper or Gemini. The video remains on the device. Temporary audio sections are removed after extraction and excluded from project saves. Pasting a transcript, SRT or WebVTT skips speech recognition. Use the website for local Whisper transcription.

Choose AI clipping and set a focus, length range and maximum number of clips. The server uses the [AI Clipping Skill rubric](../README.md#ai-clipping) with Gemini. Check the scores, source transcript and preview on each card. Changing a boundary snaps to a word and clears the original score. The app blocks overlaps and checks the exported size and duration with FFprobe. Basic sentence cuts are available without Gemini for transcripts with at least three thoughts.

Attach the matching source before exporting. Tap the preview to play or pause. Choose clips, edit hooks and effects, then render and share MP4, PNG, TXT or a ZIP. Effects are applied on export. Rendered files are temporary, so share them to permanent storage. Reattach source files and regenerate thumbnails after reopening a saved project.

## Build

Use Flutter stable with Dart 3.11 or later, JDK 17, Android SDK, Python 3 and Bash. From this directory run

```sh
bash setup.sh
flutter analyze
flutter test
flutter build apk --debug
```

Setup generates the Android host from the installed Flutter template, adds internet access and sets minimum API 24. The GitHub Actions workflow publishes a test APK under Holy-Word-Android after a successful run. Distribution requires release signing and compliance with the bundled full GPL FFmpeg library and font licenses.
