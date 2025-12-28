# AI Dictaphone

A local voice dictation tool for Windows that transcribes speech to text using OpenAI's Whisper model. Features multilingual support and AI-powered text reformatting.

## Features

- **Local Processing**: All transcription happens on your machine - no internet required after initial setup
- **Multilingual Support**: Supports 12+ languages including English, French, German, Spanish, Chinese, Japanese, and more
- **Two Recording Modes**:
  - Click-to-toggle: Click to start, click again to stop
  - Push-to-talk: Hold button to record, release to transcribe
- **AI Text Reformatting**: Send transcriptions to AI providers (OpenAI, Anthropic, Google Gemini, DeepSeek) for reformatting
- **Customizable Presets**: Create reusable AI prompts for common reformatting tasks
- **Multi-Provider Support**: Configure multiple AI providers and send to any of them
- **One-Click Copy**: Easily copy transcription to clipboard
- **Dark Theme**: Modern dark interface that's easy on the eyes
- **Keyboard Shortcuts**: Use spacebar to control recording

## Prerequisites

- **Node.js**: v18.0.0 or higher
- **Windows**: 10 or 11 (64-bit)
- **Disk Space**: ~700MB (for Whisper model + binaries)
- **Microphone**: Any working microphone

## Installation

1. **Clone the repository**

```bash
git clone https://github.com/yourusername/AI-dictaphone.git
cd AI-dictaphone
```

2. **Install dependencies**

```bash
npm install
```

3. **Download required binaries**

Create a `bin/` folder and download:
- `whisper-cli.exe` and DLLs from [whisper.cpp releases](https://github.com/ggerganov/whisper.cpp/releases)
- `ffmpeg.exe` from [FFmpeg builds](https://www.gyan.dev/ffmpeg/builds/)

4. **Download the Whisper model**

Create a `models/` folder and download `ggml-small.bin` from [Hugging Face](https://huggingface.co/ggerganov/whisper.cpp/tree/main).

5. **Build and run**

```bash
npm run start
```

## Development

### Run in Development Mode

```bash
npm run dev
```

This starts the TypeScript compiler in watch mode and launches the Electron app with DevTools.

### Build Only

```bash
npm run build
```

### Create Windows Installer

```bash
npm run package
```

The installer will be created in the `release/` folder.

## Usage

### Recording

**Click-to-Toggle Mode** (default):
1. Click the red record button to start recording
2. Speak clearly into your microphone
3. Click the button again to stop and transcribe

**Push-to-Talk Mode**:
1. Switch to "Push to Talk" mode using the toggle
2. Hold down the record button while speaking
3. Release to stop and transcribe

### Language Selection

Select your language from the dropdown menu:
- **Auto-detect**: Let Whisper detect the language automatically
- Or choose a specific language for better accuracy

### AI Reformatting

1. Click the AI icon in the toolbar to access reformatting options
2. Create custom presets with your own prompts
3. Configure AI providers in Settings (API keys required)
4. Use "Send to AI" to send transcriptions to multiple providers at once

### Keyboard Shortcuts

- **Spacebar**: Start/stop recording (when text area not focused)
- **Escape**: Close modals/dropdowns
- **Ctrl+C**: Copy selected text

## Project Structure

```
AI-dictaphone/
├── src/
│   ├── main/
│   │   ├── main.ts           # Electron main process
│   │   ├── whisper.ts        # Whisper transcription service
│   │   ├── ai-service.ts     # AI provider integrations
│   │   └── ipc-handlers.ts   # IPC communication handlers
│   ├── renderer/
│   │   ├── index.html        # Main UI
│   │   ├── renderer.ts       # UI logic & audio recording
│   │   ├── ai-response.html  # AI response window
│   │   ├── ai-response.ts    # AI response window logic
│   │   └── styles.css        # Dark theme styling
│   └── preload/
│       ├── preload.ts        # Main window IPC bridge
│       └── preload-response.ts # Response window IPC bridge
├── bin/                       # Whisper & FFmpeg binaries (not in repo)
├── models/                    # Whisper models (not in repo)
├── assets/                    # App icons
├── dist/                      # Compiled JavaScript
└── release/                   # Built installers
```

## Supported AI Providers

- **OpenAI** (GPT-3.5, GPT-4, etc.)
- **Anthropic** (Claude 3 Haiku, Sonnet, Opus)
- **Google Gemini** (Gemini 1.5 Flash, Pro)
- **DeepSeek** (DeepSeek Chat)

API keys are stored locally in your user data folder and never uploaded.

## Troubleshooting

### "Microphone access denied"
- Check Windows microphone privacy settings
- Ensure the app has permission to access the microphone

### Transcription not working
- Verify `whisper-cli.exe` is in the `bin/` folder
- Check that `ggml-small.bin` is in the `models/` folder
- Ensure FFmpeg is available for audio conversion

### AI reformatting not working
- Configure your API key in AI Settings
- Test the key using the "Test Key" button
- Check your internet connection

## License

MIT License - See LICENSE file for details.

## Acknowledgments

- [OpenAI Whisper](https://github.com/openai/whisper) - Speech recognition model
- [whisper.cpp](https://github.com/ggerganov/whisper.cpp) - C++ port of Whisper
- [Electron](https://www.electronjs.org/) - Desktop app framework
- [FFmpeg](https://ffmpeg.org/) - Audio conversion
