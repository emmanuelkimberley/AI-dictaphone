import { spawn } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { app } from 'electron';

export interface TranscriptionResult {
  success: boolean;
  text?: string;
  error?: string;
}

export interface DownloadProgress {
  percent: number;
  downloaded: number;
  total: number;
}

function getBinPath(): string {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'bin');
  }
  return path.join(__dirname, '..', '..', 'bin');
}

function getModelsPath(): string {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'models');
  }
  return path.join(__dirname, '..', '..', 'models');
}

function getWhisperExePath(): string {
  return path.join(getBinPath(), 'whisper-cli.exe');
}

function getModelPath(): string {
  return path.join(getModelsPath(), 'ggml-small.bin');
}

export function checkModelExists(): boolean {
  const modelPath = getModelPath();
  const exePath = getWhisperExePath();
  console.log('[whisper] Checking paths:');
  console.log('[whisper]   Model:', modelPath, '- exists:', fs.existsSync(modelPath));
  console.log('[whisper]   Binary:', exePath, '- exists:', fs.existsSync(exePath));
  return fs.existsSync(modelPath) && fs.existsSync(exePath);
}

export function getModelInfo(): { exists: boolean; path: string; size?: number } {
  const modelPath = getModelPath();
  const exePath = getWhisperExePath();

  console.log('[whisper] getModelInfo:');
  console.log('[whisper]   Model path:', modelPath);
  console.log('[whisper]   Binary path:', exePath);

  const modelExists = fs.existsSync(modelPath);
  const binaryExists = fs.existsSync(exePath);

  console.log('[whisper]   Model exists:', modelExists);
  console.log('[whisper]   Binary exists:', binaryExists);

  // Both model and binary must exist
  if (modelExists && binaryExists) {
    const stats = fs.statSync(modelPath);
    return { exists: true, path: modelPath, size: stats.size };
  }

  return { exists: false, path: modelPath };
}

// For pre-packaged binary approach, model is already included
// This function is kept for API compatibility but just verifies files exist
export async function downloadModel(
  onProgress?: (progress: DownloadProgress) => void
): Promise<{ success: boolean; error?: string }> {
  const modelPath = getModelPath();
  const exePath = getWhisperExePath();

  // Simulate progress for UI feedback
  if (onProgress) {
    onProgress({ percent: 50, downloaded: 0, total: 0 });
  }

  if (!fs.existsSync(exePath)) {
    return {
      success: false,
      error: `Whisper binary not found at: ${exePath}. Please ensure the bin folder is properly set up.`
    };
  }

  if (!fs.existsSync(modelPath)) {
    return {
      success: false,
      error: `Model file not found at: ${modelPath}. Please ensure the models folder contains ggml-small.bin.`
    };
  }

  if (onProgress) {
    onProgress({ percent: 100, downloaded: 0, total: 0 });
  }

  return { success: true };
}

export async function transcribeAudio(audioPath: string, language: string = 'auto'): Promise<TranscriptionResult> {
  const modelPath = getModelPath();
  const exePath = getWhisperExePath();
  const binPath = getBinPath();

  console.log('[whisper] transcribeAudio called');
  console.log('[whisper]   Audio path:', audioPath);
  console.log('[whisper]   Model path:', modelPath);
  console.log('[whisper]   Exe path:', exePath);
  console.log('[whisper]   Bin path (cwd):', binPath);
  console.log('[whisper]   Language:', language);

  if (!fs.existsSync(exePath)) {
    console.error('[whisper]   ERROR: Binary not found');
    return {
      success: false,
      error: `Whisper binary not found: ${exePath}`
    };
  }

  if (!fs.existsSync(modelPath)) {
    console.error('[whisper]   ERROR: Model not found');
    return {
      success: false,
      error: 'Whisper model not found. Please ensure the model is properly installed.'
    };
  }

  if (!fs.existsSync(audioPath)) {
    console.error('[whisper]   ERROR: Audio file not found');
    return {
      success: false,
      error: `Audio file not found: ${audioPath}`
    };
  }

  // Check audio file size
  const audioStats = fs.statSync(audioPath);
  console.log('[whisper]   Audio file size:', audioStats.size, 'bytes');

  return new Promise((resolve) => {
    const args = [
      '-m', modelPath,
      '-f', audioPath,
      '-l', language,  // Use the selected language ('auto' for auto-detection)
      '-np',           // No prints (suppress extra output)
      '-nt',           // No timestamps in output
      '--no-gpu'       // Disable GPU to avoid potential issues
    ];

    console.log('[whisper]   Spawning whisper-cli with args:', args.join(' '));

    let stdout = '';
    let stderr = '';
    let resolved = false;

    const whisperProcess = spawn(exePath, args, {
      cwd: binPath,  // Set working directory to bin folder for DLL access
      windowsHide: true
    });

    console.log('[whisper]   Process spawned, PID:', whisperProcess.pid);

    // Add timeout (2 minutes for transcription)
    const timeout = setTimeout(() => {
      if (!resolved) {
        resolved = true;
        console.error('[whisper]   Process timed out after 120 seconds');
        whisperProcess.kill();
        resolve({
          success: false,
          error: 'Transcription timed out after 120 seconds'
        });
      }
    }, 120000);

    whisperProcess.stdout.on('data', (data: Buffer) => {
      const chunk = data.toString();
      console.log('[whisper]   stdout chunk:', chunk);
      stdout += chunk;
    });

    whisperProcess.stderr.on('data', (data: Buffer) => {
      const chunk = data.toString();
      console.log('[whisper]   stderr chunk:', chunk);
      stderr += chunk;
    });

    whisperProcess.on('close', (code: number | null) => {
      clearTimeout(timeout);
      if (resolved) return;
      resolved = true;

      console.log('[whisper]   Process closed with code:', code);
      console.log('[whisper]   Final stdout:', stdout);
      console.log('[whisper]   Final stderr:', stderr);

      if (code === 0) {
        // Parse the output - whisper outputs text directly when using -np -nt
        const text = stdout.trim();
        resolve({
          success: true,
          text: text
        });
      } else {
        resolve({
          success: false,
          error: `Transcription failed (exit code ${code}): ${stderr || stdout}`
        });
      }
    });

    whisperProcess.on('error', (err: Error) => {
      clearTimeout(timeout);
      if (resolved) return;
      resolved = true;

      console.error('[whisper]   Process error:', err);
      resolve({
        success: false,
        error: `Failed to start whisper process: ${err.message}`
      });
    });
  });
}

function getFfmpegPath(): string {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'bin', 'ffmpeg.exe');
  }
  return path.join(__dirname, '..', '..', 'bin', 'ffmpeg.exe');
}

// Convert WebM to WAV using FFmpeg
async function convertWebmToWav(webmPath: string, wavPath: string): Promise<boolean> {
  const ffmpegPath = getFfmpegPath();

  // Check if FFmpeg exists
  if (!fs.existsSync(ffmpegPath)) {
    console.error('[whisper] FFmpeg not found at:', ffmpegPath);
    return false;
  }

  return new Promise((resolve) => {
    const args = [
      '-i', webmPath,
      '-ar', '16000',      // 16kHz sample rate
      '-ac', '1',          // mono
      '-f', 'wav',         // WAV format
      '-y',                // overwrite output
      wavPath
    ];

    console.log('[whisper] Running FFmpeg:', ffmpegPath, args.join(' '));

    const ffmpeg = spawn(ffmpegPath, args, {
      windowsHide: true
    });

    ffmpeg.on('close', (code) => {
      console.log('[whisper] FFmpeg exited with code:', code);
      resolve(code === 0);
    });

    ffmpeg.on('error', (err) => {
      console.error('[whisper] FFmpeg error:', err);
      resolve(false);
    });
  });
}

export async function transcribeBuffer(
  audioBuffer: Buffer,
  tempDir: string,
  language: string = 'auto'
): Promise<TranscriptionResult> {
  const timestamp = Date.now();
  const webmPath = path.join(tempDir, `recording_${timestamp}.webm`);
  const wavPath = path.join(tempDir, `recording_${timestamp}.wav`);

  console.log('[whisper] transcribeBuffer called');
  console.log('[whisper]   Buffer size:', audioBuffer.length, 'bytes');
  console.log('[whisper]   Language:', language);

  try {
    // Check if this is a WAV file (starts with RIFF) or WebM (starts with 0x1A45DFA3)
    const isWav = audioBuffer.length > 4 && audioBuffer.toString('utf8', 0, 4) === 'RIFF';
    const isWebM = audioBuffer.length > 4 && audioBuffer[0] === 0x1A && audioBuffer[1] === 0x45;

    console.log('[whisper]   Format detection - isWav:', isWav, 'isWebM:', isWebM);

    let audioPath: string;

    if (isWav) {
      // Already WAV, write directly
      audioPath = wavPath;
      fs.writeFileSync(wavPath, audioBuffer);
      console.log('[whisper]   WAV file written:', wavPath);
    } else if (isWebM) {
      // Need to convert WebM to WAV
      fs.writeFileSync(webmPath, audioBuffer);
      console.log('[whisper]   WebM file written:', webmPath);

      // Check if FFmpeg is available
      const ffmpegPath = getFfmpegPath();
      if (!fs.existsSync(ffmpegPath)) {
        // FFmpeg not available, return error with instructions
        fs.unlinkSync(webmPath);
        return {
          success: false,
          error: 'FFmpeg is required for audio conversion. Please add ffmpeg.exe to the bin folder.'
        };
      }

      const converted = await convertWebmToWav(webmPath, wavPath);
      if (!converted) {
        if (fs.existsSync(webmPath)) fs.unlinkSync(webmPath);
        return {
          success: false,
          error: 'Failed to convert audio format'
        };
      }

      // Clean up WebM
      if (fs.existsSync(webmPath)) fs.unlinkSync(webmPath);
      audioPath = wavPath;
    } else {
      // Unknown format, try as WAV anyway
      audioPath = wavPath;
      fs.writeFileSync(wavPath, audioBuffer);
      console.log('[whisper]   Unknown format, saved as WAV');
    }

    // Transcribe the file
    const result = await transcribeAudio(audioPath, language);
    console.log('[whisper]   Transcription result:', result);

    // Clean up
    if (fs.existsSync(wavPath)) fs.unlinkSync(wavPath);

    return result;
  } catch (error) {
    console.error('[whisper]   Error in transcribeBuffer:', error);
    // Clean up temp files on error
    if (fs.existsSync(webmPath)) fs.unlinkSync(webmPath);
    if (fs.existsSync(wavPath)) fs.unlinkSync(wavPath);

    const errorMessage = error instanceof Error ? error.message : String(error);
    return {
      success: false,
      error: `Transcription failed: ${errorMessage}`
    };
  }
}
