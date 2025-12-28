# Voice Dictation App - Project Context

This file provides context for AI agents working on this project.

## Project Goal

Build a Windows Electron application for voice dictation that:
- Records audio from the microphone
- Transcribes speech locally using Whisper (whisper-node/whisper.cpp)
- Displays transcription in a text area for copying to AI chat interfaces
- Works completely offline after initial model download

## Tech Stack

- **Runtime**: Electron 28.x
- **Language**: TypeScript
- **STT Engine**: whisper.cpp pre-built binary (whisper-cli.exe)
- **Audio Conversion**: FFmpeg (for WebM → WAV conversion)
- **UI**: Vanilla HTML/CSS (no frameworks)
- **Packaging**: electron-builder for Windows NSIS installer
- **Whisper Model**: "small" (~466MB) for English only

## Project Structure

```
/src
  /main
    main.ts          # Electron main process entry
    whisper.ts       # Whisper transcription service + FFmpeg conversion
    ipc-handlers.ts  # IPC handler registration
  /renderer
    index.html       # Main window HTML
    renderer.ts      # Renderer process script
    styles.css       # Dark theme styling
  /preload
    preload.ts       # Preload script for secure IPC
/bin                 # Pre-built binaries
  whisper-cli.exe    # Whisper transcription binary
  whisper.dll        # Whisper library
  ggml.dll           # GGML library
  ggml-base.dll      # GGML base
  ggml-cpu.dll       # GGML CPU backend
  ffmpeg.exe         # FFmpeg for audio conversion (~183MB)
/models              # Whisper models directory (gitignored)
  ggml-small.bin     # Small model (~466MB)
/dist                # Compiled TypeScript output
/release             # Packaged application output
```

## Key Features

1. **Recording Modes**:
   - Click-to-toggle: Click to start, click again to stop
   - Push-to-talk: Hold mouse button to record, release to stop

2. **Audio Processing**:
   - Record using MediaRecorder API (WebM/Opus format)
   - Send raw WebM to main process
   - Convert to 16kHz mono WAV using FFmpeg (main process)
   - Transcribe WAV using whisper-cli.exe
   - Auto-transcribe when recording stops

3. **UI Design**:
   - Dark theme with colors: bg #0f0f1a, accent #6366f1
   - 500x600 pixel window (resizable)
   - Large record button with visual feedback
   - Status indicator (Ready/Recording/Transcribing)
   - Copy button with "Copied!" feedback

4. **Model Management**:
   - Auto-detect if model exists
   - Download with progress indicator
   - Model stored in /models directory

## IPC Channels

- `whisper:check-model` - Check if model is downloaded
- `whisper:download-model` - Download model with progress events
- `whisper:download-progress` - Progress event from main to renderer
- `whisper:transcribe` - Transcribe audio buffer
- `app:get-paths` - Get app paths for debugging
- `ai:reformat` - Reformat text using AI
- `ai:get-config` - Get AI configuration
- `ai:save-config` - Save AI configuration
- `ai:has-config` - Check if AI is configured

## NPM Scripts

- `npm run dev` - Start in development mode
- `npm run build` - Compile TypeScript
- `npm run start` - Run built app
- `npm run package` - Create Windows installer

---

## Implementation Progress

### Completed
- [x] Initialize project with package.json and dependencies
- [x] Set up TypeScript configuration
- [x] Create .gitignore file
- [x] Implement whisper.ts transcription service
- [x] Create Electron main process (main.ts)
- [x] Create IPC handlers
- [x] Create preload script
- [x] Build dark-themed UI (HTML/CSS)
- [x] Implement renderer with audio recording
- [x] Configure electron-builder for Windows
- [x] Create README.md with documentation

### Future Enhancements (Optional)
- [ ] Add app icon (place icon.ico in assets/)
- [ ] Add keyboard shortcut customization
- [ ] Add multiple language support
- [ ] Add audio waveform visualization
- [ ] Add transcription history/save feature

### Recently Implemented Features
- [x] **FEATURE_001**: Editable Transcript - Allow editing transcription before copy
- [x] **FEATURE_002**: AI Reformatting with Presets - Reformat text with AI using customizable presets

---

## Known Considerations

1. **Audio Format**: Whisper expects 16kHz mono WAV - FFmpeg handles conversion from WebM
2. **Web Audio API Limitation**: `decodeAudioData()` cannot decode WebM/Opus in Electron - use FFmpeg instead
3. **Binary Size**: App includes whisper-cli (~2MB DLLs) + FFmpeg (~183MB) + model (~466MB)
4. **Model Size**: ~466MB stored locally in /models directory
5. **Windows Only**: Build configured for Windows NSIS installer
6. **Sandbox**: Disabled in webPreferences to allow native module access
7. **No Runtime Dependencies**: All binaries are pre-packaged (no npm native modules)

## File Descriptions

| File | Purpose |
|------|---------|
| `src/main/main.ts` | Electron main process, window creation, app lifecycle |
| `src/main/whisper.ts` | Whisper integration, FFmpeg conversion, transcription |
| `src/main/ipc-handlers.ts` | IPC channel handlers for renderer communication |
| `src/main/ai-service.ts` | AI reformatting service (OpenAI/Anthropic API integration) |
| `src/preload/preload.ts` | Secure bridge between main and renderer |
| `src/renderer/index.html` | UI structure |
| `src/renderer/styles.css` | Dark theme styling |
| `src/renderer/renderer.ts` | UI logic, audio recording, state management |
| `bin/whisper-cli.exe` | Pre-built Whisper transcription binary |
| `bin/ffmpeg.exe` | Audio format conversion (WebM → WAV) |
| `models/ggml-small.bin` | Whisper small model for English |
| `ERROR_TRACKING.md` | Log of errors encountered and solutions |
| `features/` | Feature specifications for pending enhancements |

---

*Last updated: 2024-12-27 - Implemented editable transcript and AI reformatting with presets*
