# Error Tracking Log

## Current Application State (2024-12-27)

### Architecture
The app uses **pre-built whisper.cpp Windows binaries** and **FFmpeg** for speech-to-text transcription:

```
STT/
├── bin/                          # Binaries
│   ├── whisper-cli.exe           # Whisper transcription binary (470KB)
│   ├── whisper.dll               # Whisper library (472KB)
│   ├── ggml.dll                  # GGML library (66KB)
│   ├── ggml-base.dll             # GGML base (516KB)
│   ├── ggml-cpu.dll              # GGML CPU backend (590KB)
│   └── ffmpeg.exe                # FFmpeg for audio conversion (~183MB)
├── models/                       # Whisper model files
│   └── ggml-small.bin            # Small model (466MB)
├── src/
│   ├── main/
│   │   ├── main.ts               # Electron main process
│   │   ├── whisper.ts            # Whisper integration + FFmpeg conversion
│   │   └── ipc-handlers.ts       # IPC communication
│   ├── renderer/
│   │   ├── renderer.ts           # UI logic + MediaRecorder
│   │   └── index.html            # UI template
│   └── preload/
│       └── preload.ts            # Secure bridge
├── dist/                         # Compiled output
├── package.json                  # No runtime dependencies
└── tsconfig.json                 # Standard CommonJS config
```

### How It Works
1. **Startup**: App checks if `bin/whisper-cli.exe` and `models/ggml-small.bin` exist
2. **Recording**: Browser MediaRecorder captures audio as WebM/Opus
3. **Conversion**: FFmpeg converts WebM/Opus to 16kHz mono WAV (in main process)
4. **Transcription**: `whisper-cli.exe` is spawned with WAV file path
5. **Output**: Text is captured from stdout and displayed

### Key Dependencies
- **Runtime**: None (all binaries pre-packaged)
- **Dev**: electron, typescript, electron-builder

### Packages Tried and Abandoned

| Package | Issue | Status |
|---------|-------|--------|
| `whisper-node` | Path bug + requires `make` on Windows | Abandoned |
| `@xenova/transformers` | ESM-only, incompatible with Electron's CommonJS | Abandoned |

---

## Error #1: TypeScript Compilation Errors on First Build

**Date:** 2024-12-26
**Command:** `npm run dev`
**Status:** RESOLVED

### Errors Encountered

```
1. node_modules/whisper-node/index.ts:9:83
   TS2366: Function lacks ending return statement and return type does not include 'undefined'.

2. node_modules/whisper-node/whisper.ts:4:46
   TS7053: Element implicitly has an 'any' type because expression of type 'string' can't be used to index type

3. src/main/main.ts:49:49
   TS2339: Property 'requestPermission' does not exist on type 'Session'.

4. src/main/whisper.ts:1:10
   TS2614: Module '"whisper-node"' has no exported member 'whisper'. Did you mean to use 'import whisper from "whisper-node"' instead?
```

### Root Causes

1. **whisper-node TypeScript issues**: The whisper-node package has TypeScript source files in node_modules that are being compiled by our tsconfig. These have type errors.

2. **Electron Session API**: `requestPermission` is not a valid method on Electron's Session object. This was incorrect API usage.

3. **whisper-node import**: The package uses a default export, not a named export.

### Solutions Attempted

#### Attempt 1: Basic fixes - PARTIALLY WORKED
- [x] Fix whisper import to use default import (`import whisper from 'whisper-node'`)
- [x] Replace `requestPermission` with `setPermissionRequestHandler` in main.ts

**Result:** Fixed our code errors, but node_modules TypeScript errors persisted.

#### Attempt 2: Create custom type declarations - WORKED
- [x] Created `src/types/whisper-node.d.ts` with proper type definitions
- [x] Added `typeRoots` and `paths` to tsconfig.json to use our declarations
- [x] Added `baseUrl: "."` to enable paths configuration

**Result:** TypeScript now uses our type declarations instead of the buggy node_modules source files.

### Final Solution

1. **Created custom type declaration** (`src/types/whisper-node.d.ts`):
   - Defines proper types for whisper-node module
   - Exports default function with correct signature

2. **Updated tsconfig.json**:
   ```json
   "typeRoots": ["./src/types", "./node_modules/@types"],
   "paths": {
     "whisper-node": ["./src/types/whisper-node.d.ts"]
   },
   "baseUrl": "."
   ```

3. **Fixed main.ts**:
   - Replaced non-existent `session.requestPermission()` with `session.setPermissionRequestHandler()`

4. **Fixed whisper.ts**:
   - Changed from named import `{ whisper }` to default import `whisper`

**Status:** RESOLVED - `npm run build` completes successfully.

**Note:** This solution was later superseded - we switched away from whisper-node entirely (see Error #2 and #3).

---

## Error #2: whisper.cpp Not Initialized (Native Binary Missing)

**Date:** 2024-12-27
**Command:** `npm run dev`
**Status:** RESOLVED

### Error Message
```
cd: no such file or directory: C:/Users/Emman/linuxCoding/STT/node_modules/whisper-node/dist/lib/whisper.cpp
[whisper-node] Problem. whisper.pp not initialized. Current shelljs directory:  C:\Users\Emman\linuxCoding\STT\node_modules\whisper-node\dist
exec: Unable to find a path to the node binary. Please manually set config.execPath
[whisper-node] Attempting to run 'make' command in /whisper directory...
[whisper-node] Problem. 'make' command failed. Please run 'make' command in /whisper directory. Current shelljs directory:  C:\Users\Emman\linuxCoding\STT\node_modules\whisper-node\dist
wait-on dist/main/main.js && electron . exited with code 1
```

### Root Cause
**Two separate issues identified:**

1. **Path bug in whisper-node package** (`node_modules/whisper-node/shell.ts:38`):
   ```js
   shell.cd(__dirname + WHISPER_CPP_PATH);  // WHISPER_CPP_PATH = "/lib/whisper.cpp"
   ```
   When compiled, `__dirname` is `dist/`, so it tries to access `dist/lib/whisper.cpp`,
   but the actual source is at `lib/whisper.cpp` (should be `../lib/whisper.cpp` relative to dist).

2. **Windows incompatibility**: The package tries to run `make` to compile whisper.cpp,
   which requires Unix build tools (gcc, make) not available on Windows by default.

### Solutions Attempted
- [x] Attempt 1: Investigated directory structure - IDENTIFIED ROOT CAUSE
- [x] Attempt 2: Switched to @xenova/transformers package - PARTIAL SUCCESS (had ESM issues, see Error #3)

### Initial Solution (Later Superseded)

**Replaced `whisper-node` with `@xenova/transformers`** (pure JS/WebAssembly implementation):

1. **Uninstalled whisper-node and installed @xenova/transformers**:
   ```bash
   npm uninstall whisper-node
   npm install @xenova/transformers
   ```

2. **Rewrote `src/main/whisper.ts`** to use the new API:
   - Changed from whisper-node's direct API to transformers.js pipeline API
   - Uses `Xenova/whisper-small` model from Hugging Face
   - Implemented dynamic import for ESM compatibility (the package is ESM-only, but our project uses CommonJS)
   - Model downloads automatically on first use and is cached

3. **Updated tsconfig.json**:
   - Removed whisper-node path mappings (no longer needed)
   - Removed custom type declarations

4. **Deleted obsolete files**:
   - Removed `src/types/whisper-node.d.ts`

**Key Changes in whisper.ts:**
```typescript
// Dynamic import for ESM module in CommonJS project
async function loadTransformers() {
  const transformers = await import('@xenova/transformers');
  return transformers;
}

// Initialize using pipeline API
const { pipeline } = await loadTransformers();
transcriber = await pipeline('automatic-speech-recognition', 'Xenova/whisper-small', {
  progress_callback: (progressData) => { /* ... */ }
});

// Transcribe using data URL
const result = await transcriber(dataUrl, {
  language: 'english',
  task: 'transcribe'
});
```

**Benefits of this solution:**
- No native compilation required (works on Windows, macOS, Linux)
- No dependency on external build tools (make, gcc)
- Pure JavaScript/WebAssembly execution
- Automatic model download and caching
- Cross-platform compatibility

**UPDATE:** This solution had issues - see Error #3 below.

---

## Error #3: @xenova/transformers ESM/CommonJS Runtime Error

**Date:** 2024-12-27
**Command:** Clicking "Download Model" button in app
**Status:** RESOLVED

### Error Message
```
Model initialization failed: require() of ES Module C:\Users\Emman\linuxCoding\STT\node_modules\@xenova\transformers\src\transformers.js from C:\Users\Emman\linuxCoding\STT\dist\main\whisper.js not supported. Instead change the require of transformers.js in C:\Users\Emman\linuxCoding\STT\dist\main\whisper.js to a dynamic import() which is available in all CommonJS modules.
```

### Root Cause
The `@xenova/transformers` package is ESM-only (ES Modules), but our Electron app uses CommonJS.
Even with dynamic `import()` in TypeScript source, Electron's Node.js environment doesn't properly
handle the ESM module at runtime.

### Solutions Attempted
- [x] Attempt 1: Used dynamic `import('@xenova/transformers')` - FAILED (still converts to require at runtime)
- [x] Attempt 2: Switch to pre-built whisper.cpp binary - SUCCESS

### Final Solution

**Replaced @xenova/transformers with pre-built whisper.cpp Windows binary:**

1. **Downloaded whisper.cpp Windows binaries** (v1.8.2):
   ```
   bin/
   ├── whisper-cli.exe    # Main transcription binary
   ├── whisper.dll        # Whisper library
   ├── ggml.dll           # GGML library
   ├── ggml-base.dll      # GGML base
   └── ggml-cpu.dll       # GGML CPU backend
   ```

2. **Downloaded Whisper model** (ggml-small.bin, 466MB):
   ```
   models/
   └── ggml-small.bin
   ```

3. **Rewrote `src/main/whisper.ts`** to use `child_process.spawn`:
   ```typescript
   import { spawn } from 'child_process';

   // Call whisper-cli.exe with audio file
   const args = [
     '-m', modelPath,    // Model file
     '-f', audioPath,    // Audio input
     '-l', 'en',         // Language
     '-np',              // No extra prints
     '-nt',              // No timestamps
     '--no-gpu'          // CPU-only for compatibility
   ];

   const process = spawn(exePath, args, {
     cwd: getBinPath(),  // DLLs must be accessible
     windowsHide: true
   });
   ```

4. **Updated package.json** for Electron packaging:
   ```json
   "extraResources": [
     { "from": "models", "to": "models", "filter": ["**/*"] },
     { "from": "bin", "to": "bin", "filter": ["**/*"] }
   ]
   ```

5. **Removed @xenova/transformers** dependency:
   ```bash
   npm uninstall @xenova/transformers
   ```

**Benefits of this solution:**
- No ESM/CommonJS compatibility issues
- Native C++ performance (faster than WebAssembly)
- Model and binary pre-packaged with app (no download required by user)
- Works offline immediately after installation
- Simpler architecture (just spawn a process)

---

## Error #4: Audio Decoding Hangs - App Freezes on "Transcribing..."

**Date:** 2024-12-27
**Symptom:** After recording, app turns blue (shows "Transcribing...") and nothing else happens
**Status:** RESOLVED

### Error Behavior
1. User clicks Record → Recording works normally
2. User clicks Stop → App shows "Transcribing..." status (blue indicator)
3. App hangs indefinitely, never completes transcription
4. No error messages displayed

### Root Cause
**Web Audio API's `decodeAudioData()` cannot decode WebM/Opus audio in Electron 28.**

The original flow was:
1. MediaRecorder captures audio as WebM/Opus
2. Renderer tries to decode WebM using `AudioContext.decodeAudioData()`
3. `decodeAudioData()` hangs silently - neither success nor error callback fires
4. App waits forever

**Why this happens:** Chromium's Web Audio API has limited codec support. WebM/Opus (the default MediaRecorder output) is not reliably decodable via `decodeAudioData()` in all Chromium/Electron versions.

### Solutions Attempted

#### Attempt 1: Add timeouts to decodeAudioData - FAILED
- Added 10-30 second timeouts
- Timeout would fire, but user experience was poor (long wait before error)

#### Attempt 2: Use ScriptProcessorNode for raw PCM capture - FAILED
- Tried capturing raw PCM samples directly during recording
- **Crashed the renderer process** - DevTools showed "disconnected from page"
- ScriptProcessorNode is deprecated and unstable in Electron

#### Attempt 3: Use FFmpeg for audio conversion - SUCCESS
- Keep MediaRecorder (WebM/Opus) for recording (stable)
- Send raw WebM data to main process
- Main process uses FFmpeg to convert WebM → WAV (16kHz mono)
- Pass WAV to whisper-cli

### Final Solution

**Added FFmpeg to handle audio format conversion in the main process:**

1. **Downloaded FFmpeg for Windows** (~183MB):
   ```bash
   # Added to bin/ffmpeg.exe
   ```

2. **Updated renderer.ts** - Simplified to just send raw WebM:
   ```typescript
   // Record with MediaRecorder (WebM/Opus)
   state.mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });

   // On stop, send raw WebM blob to main process
   const audioBlob = new Blob(state.audioChunks, { type: 'audio/webm' });
   const arrayBuffer = await audioBlob.arrayBuffer();
   await window.electronAPI.whisper.transcribe(arrayBuffer);
   ```

3. **Updated whisper.ts** - Added FFmpeg conversion:
   ```typescript
   // Detect format and convert if needed
   const isWebM = buffer[0] === 0x1A && buffer[1] === 0x45;

   if (isWebM) {
     // Write WebM to temp file
     fs.writeFileSync(webmPath, audioBuffer);

     // Convert with FFmpeg
     const args = ['-i', webmPath, '-ar', '16000', '-ac', '1', '-f', 'wav', '-y', wavPath];
     spawn(ffmpegPath, args);

     // Then transcribe the WAV
   }
   ```

4. **Updated package.json** for packaging:
   ```json
   "extraResources": [
     { "from": "bin", "to": "bin", "filter": ["**/*"] }
   ]
   ```

### Key Insights

| Approach | Result | Issue |
|----------|--------|-------|
| `decodeAudioData()` | Hangs | WebM/Opus not supported |
| ScriptProcessorNode | Crashes | Deprecated, unstable |
| FFmpeg conversion | Works | Adds ~183MB to app size |

**Lesson learned:** Don't rely on browser APIs for audio format conversion. Use proven tools like FFmpeg in the main process.

---

*Template for future errors:*

## Error #N: [Title]

**Date:** YYYY-MM-DD
**Command:** `command that caused error`
**Status:** OPEN | IN PROGRESS | RESOLVED

### Error Message
```
paste error here
```

### Root Cause
Description of why the error occurred.

### Solutions Attempted
- [ ] Attempt 1: Description - FAILED/WORKED
- [ ] Attempt 2: Description - FAILED/WORKED

### Final Solution
What ultimately fixed the issue.
