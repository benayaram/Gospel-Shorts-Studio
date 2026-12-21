# Holy Word for Android

The app uses https://gospel-shorts-studio.onrender.com for transcript analysis, thumbnail prompts and images, and projects. Each install keeps a private project token in Android secure storage. Reinstalling can lose access to previous projects. Local media stays on the device.

Use a public captioned YouTube link, attach a video and paste a transcript, SRT or WebVTT, or explicitly enable cloud transcription for a local video without captions. That switch sends 90-second audio sections to Render for Groq Whisper or Gemini. Audio sections are deleted locally after extraction and excluded from project saves.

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
