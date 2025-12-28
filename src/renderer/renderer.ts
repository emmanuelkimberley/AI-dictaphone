// Types from preload
interface DownloadProgress {
  percent: number;
  downloaded: number;
  total: number;
}

interface ModelInfo {
  exists: boolean;
  path: string;
  size?: number;
}

interface TranscriptionResult {
  success: boolean;
  text?: string;
  error?: string;
}

// Preset types
interface Preset {
  id: string;
  name: string;
  prompt: string;
}

// Local storage key for presets
const PRESETS_STORAGE_KEY = 'voice-dictation-presets';

// Default presets
const DEFAULT_PRESETS: Preset[] = [
  {
    id: 'default-1',
    name: 'Clear for AI',
    prompt: 'Restructure this text to be clearly understood by an AI. Keep the meaning intact but improve clarity and structure.'
  },
  {
    id: 'default-2',
    name: 'Main Points',
    prompt: 'Extract and list the main points from this text as clear bullet points.'
  },
  {
    id: 'default-3',
    name: 'Fix Grammar',
    prompt: 'Fix any grammar, spelling, and punctuation errors in this text. Keep the original meaning and style.'
  }
];

// App State
type RecordingMode = 'click' | 'push';
type AppStatus = 'initializing' | 'ready' | 'recording' | 'transcribing' | 'error';
type TranscriptionLanguage = 'auto' | 'en' | 'fr' | 'de' | 'es' | 'it' | 'pt' | 'nl' | 'pl' | 'ru' | 'zh' | 'ja' | 'ko';

interface AppState {
  mode: RecordingMode;
  status: AppStatus;
  isRecording: boolean;
  modelReady: boolean;
  mediaRecorder: MediaRecorder | null;
  audioChunks: Blob[];
  audioContext: AudioContext | null;
  recordingMimeType: string;
  // For raw PCM capture
  pcmChunks: Float32Array[];
  mediaStream: MediaStream | null;
  scriptProcessor: ScriptProcessorNode | null;
  mediaStreamSource: MediaStreamAudioSourceNode | null;
  // Language selection
  language: TranscriptionLanguage;
}

const state: AppState = {
  mode: 'click',
  status: 'initializing',
  isRecording: false,
  modelReady: false,
  mediaRecorder: null,
  audioChunks: [],
  audioContext: null,
  recordingMimeType: '',
  pcmChunks: [],
  mediaStream: null,
  scriptProcessor: null,
  mediaStreamSource: null,
  language: 'auto'
};

// DOM Elements
const elements = {
  downloadSection: document.getElementById('download-section') as HTMLDivElement,
  downloadBtn: document.getElementById('download-btn') as HTMLButtonElement,
  progressContainer: document.getElementById('progress-container') as HTMLDivElement,
  progressFill: document.getElementById('progress-fill') as HTMLDivElement,
  progressText: document.getElementById('progress-text') as HTMLSpanElement,
  modeClickBtn: document.getElementById('mode-click') as HTMLButtonElement,
  modePushBtn: document.getElementById('mode-push') as HTMLButtonElement,
  languageSelect: document.getElementById('language') as HTMLSelectElement,
  recordBtn: document.getElementById('record-btn') as HTMLButtonElement,
  recordHint: document.getElementById('record-hint') as HTMLParagraphElement,
  status: document.getElementById('status') as HTMLSpanElement,
  transcription: document.getElementById('transcription') as HTMLTextAreaElement,
  copyBtn: document.getElementById('copy-btn') as HTMLButtonElement,
  copyIcon: document.getElementById('copy-icon') as unknown as SVGElement,
  checkIcon: document.getElementById('check-icon') as unknown as SVGElement,
  clearBtn: document.getElementById('clear-btn') as HTMLButtonElement,
  errorSection: document.getElementById('error-section') as HTMLDivElement,
  errorText: document.getElementById('error-text') as HTMLSpanElement,
  // AI Dropdown elements
  aiDropdownBtn: document.getElementById('ai-dropdown-btn') as HTMLButtonElement,
  aiDropdownMenu: document.getElementById('ai-dropdown-menu') as HTMLDivElement,
  presetListDropdown: document.getElementById('preset-list-dropdown') as HTMLDivElement,
  managePresetsBtn: document.getElementById('manage-presets-btn') as HTMLButtonElement,
  aiSetupBtn: document.getElementById('ai-setup-btn') as HTMLButtonElement,
  // Preset Modal elements
  presetsModal: document.getElementById('presets-modal') as HTMLDivElement,
  closeModalBtn: document.getElementById('close-modal-btn') as HTMLButtonElement,
  presetsList: document.getElementById('presets-list') as HTMLDivElement,
  newPresetName: document.getElementById('new-preset-name') as HTMLInputElement,
  newPresetPrompt: document.getElementById('new-preset-prompt') as HTMLTextAreaElement,
  savePresetBtn: document.getElementById('save-preset-btn') as HTMLButtonElement,
  // Edit Preset Modal elements
  editPresetModal: document.getElementById('edit-preset-modal') as HTMLDivElement,
  closeEditModalBtn: document.getElementById('close-edit-modal-btn') as HTMLButtonElement,
  editPresetId: document.getElementById('edit-preset-id') as HTMLInputElement,
  editPresetName: document.getElementById('edit-preset-name') as HTMLInputElement,
  editPresetPrompt: document.getElementById('edit-preset-prompt') as HTMLTextAreaElement,
  updatePresetBtn: document.getElementById('update-preset-btn') as HTMLButtonElement,
  aiProcessing: document.getElementById('ai-processing') as HTMLDivElement,
  // AI Settings elements
  aiSettingsBtn: document.getElementById('ai-settings-btn') as HTMLButtonElement,
  aiSettingsModal: document.getElementById('ai-settings-modal') as HTMLDivElement,
  closeSettingsBtn: document.getElementById('close-settings-btn') as HTMLButtonElement,
  aiProvider: document.getElementById('ai-provider') as HTMLSelectElement,
  apiKey: document.getElementById('api-key') as HTMLInputElement,
  aiModel: document.getElementById('ai-model') as HTMLInputElement,
  saveAiSettingsBtn: document.getElementById('save-ai-settings-btn') as HTMLButtonElement,
  aiNotConfigured: document.getElementById('ai-not-configured') as HTMLDivElement,
  aiControls: document.getElementById('ai-controls') as HTMLDivElement,
  testKeyBtn: document.getElementById('test-key-btn') as HTMLButtonElement,
  testKeyStatus: document.getElementById('test-key-status') as HTMLDivElement,
  // Send to AI elements
  sendToAISection: document.getElementById('send-to-ai-section') as HTMLDivElement,
  sendToAITrigger: document.getElementById('send-to-ai-trigger') as HTMLButtonElement,
  sendToAIModal: document.getElementById('send-to-ai-modal') as HTMLDivElement,
  closeSendModalBtn: document.getElementById('close-send-modal-btn') as HTMLButtonElement,
  providerCheckboxes: document.getElementById('provider-checkboxes') as HTMLDivElement,
  noProvidersMessage: document.getElementById('no-providers-message') as HTMLDivElement,
  sendPromptPreset: document.getElementById('send-prompt-preset') as HTMLSelectElement,
  sendPrompt: document.getElementById('send-prompt') as HTMLTextAreaElement,
  sendToProvidersBtn: document.getElementById('send-to-providers-btn') as HTMLButtonElement,
  aiResponseTemplate: document.getElementById('ai-response-template') as HTMLTemplateElement,
  aiResponseContainer: document.getElementById('ai-response-container') as HTMLDivElement
};

// Store for per-provider API keys and models (in-memory while modal is open)
type AIProvider = 'openai' | 'anthropic' | 'gemini' | 'deepseek';
let currentAIConfig: {
  provider: AIProvider;
  apiKeys: { [key in AIProvider]?: string };
  models?: { [key in AIProvider]?: string };
} = {
  provider: 'openai',
  apiKeys: {},
  models: {}
};

// Utility Functions
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function updateStatus(status: AppStatus, message?: string): void {
  state.status = status;
  elements.status.className = `status ${status}`;

  const statusMessages: Record<AppStatus, string> = {
    initializing: 'Initializing...',
    ready: 'Ready',
    recording: 'Recording...',
    transcribing: 'Transcribing...',
    error: message || 'Error'
  };

  elements.status.textContent = message || statusMessages[status];
}

function showError(message: string): void {
  elements.errorSection.classList.remove('hidden');
  elements.errorText.textContent = message;
  updateStatus('error', message);
}

function hideError(): void {
  elements.errorSection.classList.add('hidden');
}

function updateRecordHint(): void {
  if (!state.modelReady) {
    elements.recordHint.textContent = 'Download model first';
  } else if (state.mode === 'click') {
    elements.recordHint.textContent = state.isRecording
      ? 'Click to stop recording'
      : 'Click to start recording';
  } else {
    elements.recordHint.textContent = state.isRecording
      ? 'Release to stop and transcribe'
      : 'Hold to record';
  }
}

// Audio Processing
async function convertToWav(audioBlob: Blob): Promise<ArrayBuffer> {
  console.log('[renderer] convertToWav started');
  updateStatus('transcribing', 'Preparing audio...');

  // Create audio context if not exists
  if (!state.audioContext) {
    console.log('[renderer] Creating new AudioContext');
    state.audioContext = new AudioContext();
  }

  const audioContext = state.audioContext;
  console.log('[renderer] AudioContext state:', audioContext.state);
  console.log('[renderer] AudioContext sampleRate:', audioContext.sampleRate);

  // Resume AudioContext if suspended (browser autoplay policy)
  if (audioContext.state === 'suspended') {
    console.log('[renderer] Resuming suspended AudioContext...');
    await audioContext.resume();
    console.log('[renderer] AudioContext resumed, state:', audioContext.state);
  }

  // Decode the audio data
  console.log('[renderer] Getting arrayBuffer from blob...');
  const arrayBuffer = await audioBlob.arrayBuffer();
  console.log('[renderer] ArrayBuffer size:', arrayBuffer.byteLength);
  updateStatus('transcribing', 'Decoding audio...');

  console.log('[renderer] Decoding audio data...');
  let audioBuffer: AudioBuffer;
  try {
    // Use callback-based API for better compatibility and add timeout (10 seconds)
    audioBuffer = await new Promise<AudioBuffer>((resolve, reject) => {
      let settled = false;
      const timeoutId = setTimeout(() => {
        if (!settled) {
          settled = true;
          console.error('[renderer] decodeAudioData TIMED OUT after 10 seconds');
          reject(new Error('Audio decoding timed out. Your browser may not support this audio format.'));
        }
      }, 10000);

      // Copy the buffer since decodeAudioData may detach it
      const bufferCopy = arrayBuffer.slice(0);
      console.log('[renderer] Calling decodeAudioData with buffer copy of size:', bufferCopy.byteLength);

      try {
        audioContext.decodeAudioData(
          bufferCopy,
          (decoded) => {
            if (!settled) {
              settled = true;
              clearTimeout(timeoutId);
              console.log('[renderer] decodeAudioData success callback fired');
              resolve(decoded);
            }
          },
          (error) => {
            if (!settled) {
              settled = true;
              clearTimeout(timeoutId);
              console.error('[renderer] decodeAudioData error callback:', error);
              reject(error || new Error('Failed to decode audio data'));
            }
          }
        );
      } catch (syncError) {
        if (!settled) {
          settled = true;
          clearTimeout(timeoutId);
          console.error('[renderer] decodeAudioData threw synchronously:', syncError);
          reject(syncError);
        }
      }
    });
  } catch (decodeError) {
    console.error('[renderer] decodeAudioData failed:', decodeError);
    throw new Error(`Failed to decode audio: ${decodeError instanceof Error ? decodeError.message : String(decodeError)}`);
  }
  console.log('[renderer] Audio decoded - duration:', audioBuffer.duration, 's, channels:', audioBuffer.numberOfChannels, 'sampleRate:', audioBuffer.sampleRate);

  // Resample to 16kHz mono
  const targetSampleRate = 16000;
  const targetLength = Math.ceil(audioBuffer.duration * targetSampleRate);
  console.log('[renderer] Creating OfflineAudioContext for resampling to', targetSampleRate, 'Hz, length:', targetLength);

  const offlineContext = new OfflineAudioContext(
    1, // mono
    targetLength,
    targetSampleRate
  );

  const source = offlineContext.createBufferSource();
  source.buffer = audioBuffer;
  source.connect(offlineContext.destination);
  source.start();

  console.log('[renderer] Starting offline rendering...');
  let renderedBuffer: AudioBuffer;
  try {
    const renderPromise = offlineContext.startRendering();
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('Offline rendering timed out after 30 seconds')), 30000);
    });
    renderedBuffer = await Promise.race([renderPromise, timeoutPromise]);
  } catch (renderError) {
    console.error('[renderer] startRendering failed:', renderError);
    throw new Error(`Failed to render audio: ${renderError instanceof Error ? renderError.message : String(renderError)}`);
  }
  console.log('[renderer] Offline rendering complete, duration:', renderedBuffer.duration);

  const samples = renderedBuffer.getChannelData(0);
  console.log('[renderer] Got', samples.length, 'samples');

  // Convert to WAV format
  console.log('[renderer] Creating WAV buffer...');
  const wavBuffer = createWavBuffer(samples, targetSampleRate);
  console.log('[renderer] WAV buffer created, size:', wavBuffer.byteLength);

  return wavBuffer;
}

function createWavBuffer(samples: Float32Array, sampleRate: number): ArrayBuffer {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  // WAV header
  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(view, 8, 'WAVE');
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // Subchunk1Size
  view.setUint16(20, 1, true); // AudioFormat (PCM)
  view.setUint16(22, 1, true); // NumChannels (mono)
  view.setUint32(24, sampleRate, true); // SampleRate
  view.setUint32(28, sampleRate * 2, true); // ByteRate
  view.setUint16(32, 2, true); // BlockAlign
  view.setUint16(34, 16, true); // BitsPerSample
  writeString(view, 36, 'data');
  view.setUint32(40, samples.length * 2, true);

  // Convert Float32 samples to Int16
  const offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }

  return buffer;
}

function writeString(view: DataView, offset: number, string: string): void {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
}

// Recording Functions - Using MediaRecorder (simpler, more stable)
async function startRecording(): Promise<void> {
  console.log('[renderer] startRecording called');

  try {
    hideError();

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        sampleRate: 16000,  // Request 16kHz directly
        channelCount: 1
      }
    });
    console.log('[renderer] Got media stream');

    state.audioChunks = [];
    state.recordingMimeType = 'audio/webm';

    state.mediaRecorder = new MediaRecorder(stream, {
      mimeType: 'audio/webm'
    });

    state.mediaRecorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        state.audioChunks.push(event.data);
      }
    };

    state.mediaRecorder.onstop = async () => {
      stream.getTracks().forEach(track => track.stop());

      if (state.audioChunks.length > 0) {
        // Send raw WebM to main process for conversion
        await processRecordingWebM();
      } else {
        showError('No audio was recorded. Please try again.');
      }
    };

    state.mediaRecorder.start(100);
    state.isRecording = true;
    elements.recordBtn.classList.add('recording');
    updateStatus('recording');
    updateRecordHint();
    console.log('[renderer] Recording started');
  } catch (error) {
    console.error('[renderer] startRecording error:', error);
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('Permission') || msg.includes('NotAllowed')) {
      showError('Microphone access denied. Please allow microphone access.');
    } else {
      showError(`Failed to start recording: ${msg}`);
    }
  }
}

function stopRecording(): void {
  console.log('[renderer] stopRecording called');
  if (state.mediaRecorder && state.isRecording) {
    state.mediaRecorder.stop();
    state.isRecording = false;
    elements.recordBtn.classList.remove('recording');
    updateRecordHint();
  }
}

// Process WebM audio - send raw to main process
async function processRecordingWebM(): Promise<void> {
  console.log('[renderer] processRecordingWebM started');
  updateStatus('transcribing', 'Processing audio...');
  elements.recordBtn.disabled = true;

  try {
    const audioBlob = new Blob(state.audioChunks, { type: 'audio/webm' });
    console.log('[renderer] Audio blob size:', audioBlob.size);

    // Convert blob to ArrayBuffer and send to main process
    // Main process will handle the conversion
    const arrayBuffer = await audioBlob.arrayBuffer();
    console.log('[renderer] Sending WebM to main process...');

    updateStatus('transcribing', 'Transcribing...');
    const result = await window.electronAPI.whisper.transcribe(arrayBuffer, state.language);
    console.log('[renderer] Result:', result);

    if (result.success) {
      const newText = result.text?.trim() || '';
      if (newText) {
        const currentText = elements.transcription.value;
        elements.transcription.value = currentText
          ? `${currentText} ${newText}`
          : newText;
        elements.copyBtn.disabled = false;
        // Update Send to AI button state after programmatic transcription update
        updateSendToAIButtonState();
      }
      updateStatus('ready');
    } else {
      showError(result.error || 'Transcription failed');
    }
  } catch (error) {
    console.error('[renderer] processRecordingWebM error:', error);
    showError(`Processing failed: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    elements.recordBtn.disabled = false;
    updateRecordHint();
  }
}

// New function to process raw PCM data (no decodeAudioData needed!)
async function processRecordingPCM(): Promise<void> {
  console.log('[renderer] processRecordingPCM started');
  updateStatus('transcribing', 'Processing audio...');
  elements.recordBtn.disabled = true;

  try {
    // Combine all PCM chunks into a single Float32Array
    const totalLength = state.pcmChunks.reduce((acc, chunk) => acc + chunk.length, 0);
    console.log('[renderer] Total PCM samples:', totalLength);

    if (totalLength === 0) {
      throw new Error('No audio samples recorded');
    }

    const combinedSamples = new Float32Array(totalLength);
    let offset = 0;
    for (const chunk of state.pcmChunks) {
      combinedSamples.set(chunk, offset);
      offset += chunk.length;
    }

    // Get the source sample rate
    const sourceSampleRate = state.audioContext?.sampleRate || 48000;
    const duration = totalLength / sourceSampleRate;
    console.log('[renderer] Audio duration:', duration.toFixed(2), 'seconds at', sourceSampleRate, 'Hz');

    // Resample to 16kHz for Whisper
    const targetSampleRate = 16000;
    updateStatus('transcribing', 'Resampling audio...');
    console.log('[renderer] Resampling from', sourceSampleRate, 'Hz to', targetSampleRate, 'Hz');

    let finalSamples: Float32Array;
    if (sourceSampleRate === targetSampleRate) {
      finalSamples = combinedSamples;
    } else {
      // Simple linear interpolation resampling
      const ratio = sourceSampleRate / targetSampleRate;
      const newLength = Math.floor(totalLength / ratio);
      finalSamples = new Float32Array(newLength);

      for (let i = 0; i < newLength; i++) {
        const srcIndex = i * ratio;
        const srcIndexFloor = Math.floor(srcIndex);
        const srcIndexCeil = Math.min(srcIndexFloor + 1, totalLength - 1);
        const t = srcIndex - srcIndexFloor;
        finalSamples[i] = combinedSamples[srcIndexFloor] * (1 - t) + combinedSamples[srcIndexCeil] * t;
      }
      console.log('[renderer] Resampled to', finalSamples.length, 'samples');
    }

    // Create WAV buffer from resampled PCM samples
    updateStatus('transcribing', 'Creating WAV...');
    console.log('[renderer] Creating WAV buffer from PCM samples');
    const wavBuffer = createWavBuffer(finalSamples, targetSampleRate);
    console.log('[renderer] WAV buffer size:', wavBuffer.byteLength, 'bytes');

    // Send to main process for transcription
    updateStatus('transcribing', 'Transcribing...');
    console.log('[renderer] Sending to main process for transcription...');
    const result: TranscriptionResult = await window.electronAPI.whisper.transcribe(wavBuffer, state.language);
    console.log('[renderer] Transcription result:', result);

    if (result.success) {
      const newText = result.text?.trim() || '';
      if (newText) {
        // Append to existing transcription with space
        const currentText = elements.transcription.value;
        elements.transcription.value = currentText
          ? `${currentText} ${newText}`
          : newText;
        elements.copyBtn.disabled = false;
        // Update Send to AI button state after programmatic transcription update
        updateSendToAIButtonState();
      }
      updateStatus('ready');
    } else {
      showError(result.error || 'Transcription failed');
    }
  } catch (error) {
    console.error('[renderer] Error in processRecordingPCM:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    showError(`Processing failed: ${errorMessage}`);
  } finally {
    // Clear PCM chunks
    state.pcmChunks = [];
    elements.recordBtn.disabled = false;
    updateRecordHint();
  }
}

// Legacy function for MediaRecorder approach (kept for reference)
async function processRecording(): Promise<void> {
  console.log('[renderer] processRecording started');
  console.log('[renderer] Audio chunks count:', state.audioChunks.length);

  if (state.audioChunks.length === 0) {
    console.error('[renderer] No audio chunks recorded!');
    showError('No audio was recorded. Please try again.');
    return;
  }

  updateStatus('transcribing');
  elements.recordBtn.disabled = true;

  // Add overall timeout for the entire process (3 minutes)
  const overallTimeout = setTimeout(() => {
    console.error('[renderer] Overall transcription timeout reached (3 minutes)');
    showError('Transcription timed out. Please try a shorter recording.');
    elements.recordBtn.disabled = false;
    updateRecordHint();
  }, 180000);

  try {
    // Combine audio chunks
    console.log('[renderer] Combining', state.audioChunks.length, 'audio chunks');
    console.log('[renderer] Recording MIME type:', state.recordingMimeType);
    updateStatus('transcribing', 'Combining audio...');
    const audioBlob = new Blob(state.audioChunks, { type: state.recordingMimeType || 'audio/webm' });
    console.log('[renderer] Audio blob size:', audioBlob.size, 'bytes, type:', audioBlob.type);

    // Convert to WAV
    console.log('[renderer] Converting to WAV...');
    updateStatus('transcribing', 'Converting to WAV...');
    const wavBuffer = await convertToWav(audioBlob);
    console.log('[renderer] WAV buffer size:', wavBuffer.byteLength, 'bytes');

    // Send to main process for transcription
    console.log('[renderer] Sending to main process for transcription...');
    updateStatus('transcribing', 'Transcribing...');
    const result: TranscriptionResult = await window.electronAPI.whisper.transcribe(wavBuffer, state.language);
    console.log('[renderer] Transcription result:', result);

    clearTimeout(overallTimeout);

    if (result.success) {
      const newText = result.text?.trim() || '';
      if (newText) {
        // Append to existing transcription with space
        const currentText = elements.transcription.value;
        elements.transcription.value = currentText
          ? `${currentText} ${newText}`
          : newText;
        elements.copyBtn.disabled = false;
        // Update Send to AI button state after programmatic transcription update
        updateSendToAIButtonState();
      }
      updateStatus('ready');
    } else {
      showError(result.error || 'Transcription failed');
    }
  } catch (error) {
    clearTimeout(overallTimeout);
    console.error('[renderer] Error in processRecording:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    showError(`Processing failed: ${errorMessage}`);
  } finally {
    elements.recordBtn.disabled = false;
    updateRecordHint();
  }
}

// Event Handlers
function handleRecordClick(): void {
  if (!state.modelReady) return;

  if (state.mode === 'click') {
    if (state.isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  }
}

function handleRecordMouseDown(): void {
  if (!state.modelReady || state.mode !== 'push') return;
  startRecording();
}

function handleRecordMouseUp(): void {
  if (state.mode !== 'push' || !state.isRecording) return;
  stopRecording();
}

function handleModeChange(mode: RecordingMode): void {
  state.mode = mode;

  elements.modeClickBtn.classList.toggle('active', mode === 'click');
  elements.modePushBtn.classList.toggle('active', mode === 'push');

  updateRecordHint();
}

async function handleCopy(): Promise<void> {
  const text = elements.transcription.value;
  if (!text) return;

  try {
    await navigator.clipboard.writeText(text);

    // Show copied feedback with icon swap
    elements.copyBtn.classList.add('copied');
    elements.copyIcon.classList.add('hidden');
    elements.checkIcon.classList.remove('hidden');

    setTimeout(() => {
      elements.copyBtn.classList.remove('copied');
      elements.copyIcon.classList.remove('hidden');
      elements.checkIcon.classList.add('hidden');
    }, 1500);
  } catch (error) {
    showError('Failed to copy to clipboard');
  }
}

function handleClear(): void {
  elements.transcription.value = '';
  elements.copyBtn.disabled = true;
  hideError();
}

// Preset Management Functions
function loadPresets(): Preset[] {
  try {
    const stored = localStorage.getItem(PRESETS_STORAGE_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch (e) {
    console.error('[renderer] Failed to load presets:', e);
  }
  // Return default presets on first load
  savePresets(DEFAULT_PRESETS);
  return DEFAULT_PRESETS;
}

function savePresets(presets: Preset[]): void {
  try {
    localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(presets));
  } catch (e) {
    console.error('[renderer] Failed to save presets:', e);
  }
}

function generatePresetId(): string {
  return 'preset-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9);
}

function renderPresetDropdown(): void {
  const presets = loadPresets();

  // Clear existing preset items
  elements.presetListDropdown.innerHTML = '';

  if (presets.length === 0) {
    const emptyItem = document.createElement('div');
    emptyItem.className = 'dropdown-item';
    emptyItem.style.color = 'var(--text-muted)';
    emptyItem.textContent = 'No presets yet';
    elements.presetListDropdown.appendChild(emptyItem);
    return;
  }

  presets.forEach(preset => {
    const item = document.createElement('button');
    item.className = 'dropdown-item preset-item';
    item.textContent = preset.name;
    item.dataset.presetId = preset.id;
    item.addEventListener('click', () => {
      applyPreset(preset.id);
      closeAIDropdown();
    });
    elements.presetListDropdown.appendChild(item);
  });
}

function toggleAIDropdown(): void {
  const isHidden = elements.aiDropdownMenu.classList.contains('hidden');
  if (isHidden) {
    elements.aiDropdownMenu.classList.remove('hidden');
    // Close on outside click
    setTimeout(() => {
      document.addEventListener('click', closeAIDropdownOnOutsideClick);
    }, 0);
  } else {
    closeAIDropdown();
  }
}

function closeAIDropdown(): void {
  elements.aiDropdownMenu.classList.add('hidden');
  document.removeEventListener('click', closeAIDropdownOnOutsideClick);
}

function closeAIDropdownOnOutsideClick(e: MouseEvent): void {
  if (!elements.aiControls.contains(e.target as Node)) {
    closeAIDropdown();
  }
}

function renderPresetsList(): void {
  const presets = loadPresets();
  elements.presetsList.innerHTML = '';

  if (presets.length === 0) {
    elements.presetsList.innerHTML = '<div class="presets-empty">No presets yet. Add one below!</div>';
    return;
  }

  presets.forEach(preset => {
    const item = document.createElement('div');
    item.className = 'preset-item';
    item.innerHTML = `
      <div class="preset-item-info">
        <div class="preset-item-name">${escapeHtml(preset.name)}</div>
        <div class="preset-item-prompt">${escapeHtml(preset.prompt)}</div>
      </div>
      <div class="preset-item-actions">
        <button class="preset-item-edit" data-id="${preset.id}" title="Edit preset">&#9998;</button>
        <button class="preset-item-delete" data-id="${preset.id}" title="Delete preset">&times;</button>
      </div>
    `;
    elements.presetsList.appendChild(item);
  });

  // Add edit event listeners
  elements.presetsList.querySelectorAll('.preset-item-edit').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const id = (e.target as HTMLElement).dataset.id;
      if (id) {
        openEditPresetModal(id);
      }
    });
  });

  // Add delete event listeners
  elements.presetsList.querySelectorAll('.preset-item-delete').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const id = (e.target as HTMLElement).dataset.id;
      if (id) {
        deletePreset(id);
      }
    });
  });
}

function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function addPreset(name: string, prompt: string): void {
  if (!name.trim() || !prompt.trim()) {
    showError('Please enter both a name and prompt for the preset.');
    return;
  }

  const presets = loadPresets();
  const newPreset: Preset = {
    id: generatePresetId(),
    name: name.trim(),
    prompt: prompt.trim()
  };

  presets.push(newPreset);
  savePresets(presets);

  // Update UI
  renderPresetsList();
  renderPresetDropdown();

  // Clear form
  elements.newPresetName.value = '';
  elements.newPresetPrompt.value = '';
}

function deletePreset(id: string): void {
  const presets = loadPresets();
  const filtered = presets.filter(p => p.id !== id);
  savePresets(filtered);

  // Update UI
  renderPresetsList();
  renderPresetDropdown();
}

function openPresetsModal(): void {
  renderPresetsList();
  elements.presetsModal.classList.remove('hidden');
}

function closePresetsModal(): void {
  elements.presetsModal.classList.add('hidden');
}

function openEditPresetModal(id: string): void {
  const presets = loadPresets();
  const preset = presets.find(p => p.id === id);

  if (!preset) {
    showError('Preset not found.');
    return;
  }

  // Populate the edit form
  elements.editPresetId.value = preset.id;
  elements.editPresetName.value = preset.name;
  elements.editPresetPrompt.value = preset.prompt;

  // Show the edit modal
  elements.editPresetModal.classList.remove('hidden');
}

function closeEditPresetModal(): void {
  elements.editPresetModal.classList.add('hidden');
  // Clear form
  elements.editPresetId.value = '';
  elements.editPresetName.value = '';
  elements.editPresetPrompt.value = '';
}

function updatePreset(): void {
  const id = elements.editPresetId.value;
  const name = elements.editPresetName.value.trim();
  const prompt = elements.editPresetPrompt.value.trim();

  if (!name || !prompt) {
    showError('Please enter both a name and prompt for the preset.');
    return;
  }

  const presets = loadPresets();
  const presetIndex = presets.findIndex(p => p.id === id);

  if (presetIndex === -1) {
    showError('Preset not found.');
    return;
  }

  // Update the preset
  presets[presetIndex].name = name;
  presets[presetIndex].prompt = prompt;
  savePresets(presets);

  // Update UI
  renderPresetsList();
  renderPresetDropdown();

  // Close the edit modal
  closeEditPresetModal();
}

async function applyPreset(presetId: string): Promise<void> {
  const text = elements.transcription.value.trim();

  if (!text) {
    showError('No text to reformat.');
    return;
  }

  const presets = loadPresets();
  const preset = presets.find(p => p.id === presetId);

  if (!preset) {
    showError('Preset not found.');
    return;
  }

  // Show processing overlay
  elements.aiProcessing.classList.remove('hidden');

  try {
    // Call the AI reformat API
    const result = await window.electronAPI.ai.reformat(text, preset.prompt);

    if (result.success && result.text) {
      elements.transcription.value = result.text;
      elements.copyBtn.disabled = false;
    } else {
      showError(result.error || 'AI reformatting failed.');
    }
  } catch (error) {
    console.error('[renderer] AI reformat error:', error);
    showError(`AI reformatting failed: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    elements.aiProcessing.classList.add('hidden');
  }
}

// AI Settings Functions
function openAISettingsModal(): void {
  // Hide test status
  hideTestKeyStatus();

  // Load current config into form
  window.electronAPI.ai.getConfig().then(config => {
    if (config && config.apiKeys) {
      currentAIConfig = {
        provider: config.provider,
        apiKeys: { ...config.apiKeys },
        models: config.models ? { ...config.models } : {}
      };
      elements.aiProvider.value = config.provider;
      // Load the key and model for the current provider
      elements.apiKey.value = config.apiKeys[config.provider] || '';
      elements.aiModel.value = config.models?.[config.provider] || '';
    } else {
      // Reset to defaults
      currentAIConfig = { provider: 'openai', apiKeys: {}, models: {} };
      elements.aiProvider.value = 'openai';
      elements.apiKey.value = '';
      elements.aiModel.value = '';
    }
  });
  elements.aiSettingsModal.classList.remove('hidden');
}

function handleProviderChange(): void {
  const newProvider = elements.aiProvider.value as AIProvider;
  const oldProvider = currentAIConfig.provider;

  // Save current values to the old provider before switching
  currentAIConfig.apiKeys[oldProvider] = elements.apiKey.value.trim();
  const modelValue = elements.aiModel.value.trim();
  if (modelValue) {
    if (!currentAIConfig.models) currentAIConfig.models = {};
    currentAIConfig.models[oldProvider] = modelValue;
  }

  // Switch to new provider
  currentAIConfig.provider = newProvider;

  // Load the new provider's key and model
  elements.apiKey.value = currentAIConfig.apiKeys[newProvider] || '';
  elements.aiModel.value = currentAIConfig.models?.[newProvider] || '';

  // Hide test status when switching
  hideTestKeyStatus();
}

function hideTestKeyStatus(): void {
  elements.testKeyStatus.classList.add('hidden');
  elements.testKeyStatus.classList.remove('success', 'error');
  elements.testKeyStatus.textContent = '';
}

function showTestKeyStatus(success: boolean, message: string): void {
  elements.testKeyStatus.textContent = message;
  elements.testKeyStatus.classList.remove('hidden', 'success', 'error');
  elements.testKeyStatus.classList.add(success ? 'success' : 'error');
}

async function testApiKey(): Promise<void> {
  const provider = elements.aiProvider.value as AIProvider;
  const apiKey = elements.apiKey.value.trim();

  if (!apiKey) {
    showTestKeyStatus(false, 'Please enter an API key first.');
    return;
  }

  // Show testing state
  elements.testKeyBtn.disabled = true;
  elements.testKeyBtn.textContent = 'Testing...';
  elements.testKeyBtn.classList.add('testing');
  hideTestKeyStatus();

  try {
    const result = await window.electronAPI.ai.testKey(provider, apiKey);

    if (result.success) {
      showTestKeyStatus(true, 'API key is valid!');
    } else {
      showTestKeyStatus(false, result.error || 'Invalid API key.');
    }
  } catch (error) {
    showTestKeyStatus(false, 'Failed to test API key.');
  } finally {
    elements.testKeyBtn.disabled = false;
    elements.testKeyBtn.textContent = 'Test Key';
    elements.testKeyBtn.classList.remove('testing');
  }
}

function closeAISettingsModal(): void {
  elements.aiSettingsModal.classList.add('hidden');
}

async function saveAISettings(): Promise<void> {
  const provider = elements.aiProvider.value as AIProvider;
  const apiKey = elements.apiKey.value.trim();
  const model = elements.aiModel.value.trim();

  // Save current input to the config
  currentAIConfig.provider = provider;
  currentAIConfig.apiKeys[provider] = apiKey;
  if (model) {
    if (!currentAIConfig.models) currentAIConfig.models = {};
    currentAIConfig.models[provider] = model;
  } else if (currentAIConfig.models) {
    delete currentAIConfig.models[provider];
  }

  // Check if the current provider has a key
  if (!apiKey) {
    showError('Please enter an API key for the selected provider.');
    return;
  }

  try {
    await window.electronAPI.ai.saveConfig({
      provider: currentAIConfig.provider,
      apiKeys: currentAIConfig.apiKeys,
      models: currentAIConfig.models
    });

    closeAISettingsModal();
    await checkAIConfig();
  } catch (error) {
    showError('Failed to save AI settings.');
  }
}

async function checkAIConfig(): Promise<void> {
  try {
    const hasConfig = await window.electronAPI.ai.hasConfig();
    if (hasConfig) {
      elements.aiNotConfigured.classList.add('hidden');
      elements.aiControls.classList.remove('hidden');
    } else {
      elements.aiNotConfigured.classList.remove('hidden');
      elements.aiControls.classList.add('hidden');
    }
    // Also check if we should show/hide the Send to AI button
    await updateSendToAIVisibility();
  } catch (error) {
    console.error('[renderer] Failed to check AI config:', error);
  }
}

// Send to AI Functions
const PROVIDER_NAMES: Record<AIProvider, string> = {
  openai: 'OpenAI (GPT)',
  anthropic: 'Anthropic (Claude)',
  gemini: 'Google (Gemini)',
  deepseek: 'DeepSeek'
};

async function getProvidersWithKeys(): Promise<{provider: AIProvider, hasKey: boolean}[]> {
  const config = await window.electronAPI.ai.getConfig();
  const providers: AIProvider[] = ['openai', 'anthropic', 'gemini', 'deepseek'];
  return providers.map(p => ({
    provider: p,
    hasKey: !!(config?.apiKeys[p])
  }));
}

async function updateSendToAIVisibility(): Promise<void> {
  const providersWithKeys = await getProvidersWithKeys();
  const hasAnyKey = providersWithKeys.some(p => p.hasKey);

  if (hasAnyKey) {
    elements.sendToAISection.classList.remove('hidden');
  } else {
    elements.sendToAISection.classList.add('hidden');
  }

  // Update button disabled state based on transcript content
  updateSendToAIButtonState();
}

function updateSendToAIButtonState(): void {
  const hasText = elements.transcription.value.trim().length > 0;
  elements.sendToAITrigger.disabled = !hasText;
}

async function openSendToAIModal(): Promise<void> {
  // Populate provider checkboxes
  await renderProviderCheckboxes();

  // Populate preset dropdown
  renderSendPresetDropdown();

  // Clear prompt
  elements.sendPrompt.value = '';
  elements.sendPromptPreset.value = '';

  // Update send button state
  updateSendButtonState();

  // Show modal
  elements.sendToAIModal.classList.remove('hidden');
}

function closeSendToAIModal(): void {
  elements.sendToAIModal.classList.add('hidden');
}

async function renderProviderCheckboxes(): Promise<void> {
  const providersWithKeys = await getProvidersWithKeys();
  const providersWithValidKeys = providersWithKeys.filter(p => p.hasKey);

  elements.providerCheckboxes.innerHTML = '';

  if (providersWithValidKeys.length === 0) {
    elements.providerCheckboxes.classList.add('hidden');
    elements.noProvidersMessage.classList.remove('hidden');
    return;
  }

  elements.providerCheckboxes.classList.remove('hidden');
  elements.noProvidersMessage.classList.add('hidden');

  providersWithValidKeys.forEach(({ provider }) => {
    const item = document.createElement('div');
    item.className = 'provider-checkbox-item';
    item.innerHTML = `
      <input type="checkbox" id="provider-${provider}" value="${provider}">
      <label for="provider-${provider}">${PROVIDER_NAMES[provider]}</label>
    `;

    const checkbox = item.querySelector('input') as HTMLInputElement;
    checkbox.addEventListener('change', () => {
      item.classList.toggle('checked', checkbox.checked);
      updateSendButtonState();
    });

    // Also toggle when clicking the container
    item.addEventListener('click', (e) => {
      if (e.target !== checkbox) {
        checkbox.checked = !checkbox.checked;
        item.classList.toggle('checked', checkbox.checked);
        updateSendButtonState();
      }
    });

    elements.providerCheckboxes.appendChild(item);
  });
}

function renderSendPresetDropdown(): void {
  const presets = loadPresets();

  // Clear existing options except the first one
  elements.sendPromptPreset.innerHTML = '<option value="">-- Select a preset --</option>';

  presets.forEach(preset => {
    const option = document.createElement('option');
    option.value = preset.prompt;
    option.textContent = preset.name;
    elements.sendPromptPreset.appendChild(option);
  });
}

function updateSendButtonState(): void {
  const checkboxes = elements.providerCheckboxes.querySelectorAll('input[type="checkbox"]:checked');
  elements.sendToProvidersBtn.disabled = checkboxes.length === 0;
}

function getSelectedProviders(): AIProvider[] {
  const checkboxes = elements.providerCheckboxes.querySelectorAll('input[type="checkbox"]:checked') as NodeListOf<HTMLInputElement>;
  return Array.from(checkboxes).map(cb => cb.value as AIProvider);
}

async function sendToSelectedProviders(): Promise<void> {
  console.log('[renderer] sendToSelectedProviders called');
  const selectedProviders = getSelectedProviders();
  console.log('[renderer] Selected providers:', selectedProviders);
  const text = elements.transcription.value.trim();
  const prompt = elements.sendPrompt.value.trim();
  console.log('[renderer] Text length:', text.length, 'Prompt:', prompt);

  if (selectedProviders.length === 0 || !text) {
    console.log('[renderer] No providers selected or no text, returning');
    return;
  }

  // Close the send modal
  closeSendToAIModal();

  // Open a new window for each selected provider
  for (const provider of selectedProviders) {
    console.log('[renderer] Opening response window for provider:', provider);
    try {
      const result = await window.electronAPI.ai.openResponseWindow(provider, text, prompt);
      console.log('[renderer] Window opened:', result);
    } catch (error) {
      console.error('[renderer] Failed to open window for', provider, error);
      showError(`Failed to open window for ${PROVIDER_NAMES[provider]}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}

function createResponseModal(provider: AIProvider, index: number): void {
  console.log('[renderer] createResponseModal called for:', provider);
  const template = elements.aiResponseTemplate;
  console.log('[renderer] Template element:', template);
  if (!template) {
    console.error('[renderer] Template not found!');
    return;
  }

  // Ensure template.content exists (for HTMLTemplateElement compatibility)
  if (!template.content) {
    console.error('[renderer] Template content not available. Template may not be an HTMLTemplateElement.');
    return;
  }

  let clone: DocumentFragment;
  try {
    clone = template.content.cloneNode(true) as DocumentFragment;
  } catch (err) {
    console.error('[renderer] Failed to clone template:', err);
    return;
  }
  console.log('[renderer] Clone:', clone);
  const modal = clone.querySelector('.ai-response-modal') as HTMLDivElement;
  console.log('[renderer] Modal from clone:', modal);

  if (!modal) {
    console.error('[renderer] Modal element not found in template clone!');
    return;
  }

  // Set unique ID
  modal.id = `response-modal-${provider}`;

  // Set provider name
  const providerNameEl = modal.querySelector('.response-provider-name') as HTMLHeadingElement;
  providerNameEl.textContent = PROVIDER_NAMES[provider];
  providerNameEl.dataset.provider = provider;

  // Calculate offset for stacking
  const offset = index * 30;
  const modalContent = modal.querySelector('.modal-content') as HTMLDivElement;
  modalContent.style.transform = `translate(${offset}px, ${offset}px)`;

  // Set up close button
  const closeBtn = modal.querySelector('.close-response-btn') as HTMLButtonElement;
  closeBtn.addEventListener('click', () => closeResponseModal(provider));

  // Set up overlay close
  const overlay = modal.querySelector('.modal-overlay') as HTMLDivElement;
  overlay.addEventListener('click', () => closeResponseModal(provider));

  // Set up copy button
  const copyBtn = modal.querySelector('.copy-response-btn') as HTMLButtonElement;
  copyBtn.addEventListener('click', () => copyResponseText(provider));

  // Ensure modal is visible (remove hidden class if present)
  modal.classList.remove('hidden');

  // Add to container
  console.log('[renderer] Appending modal to container:', elements.aiResponseContainer);
  if (!elements.aiResponseContainer) {
    console.error('[renderer] Response container not found!');
    // Fallback: append to body
    document.body.appendChild(modal);
  } else {
    elements.aiResponseContainer.appendChild(modal);
  }
  console.log('[renderer] Modal appended, modal id:', modal.id);
  console.log('[renderer] Modal computed display:', window.getComputedStyle(modal).display);
}

async function sendToProviderAndUpdateModal(provider: AIProvider, text: string, prompt: string): Promise<void> {
  console.log('[renderer] sendToProviderAndUpdateModal called for:', provider);
  const modal = document.getElementById(`response-modal-${provider}`);
  console.log('[renderer] Found modal:', modal);
  if (!modal) return;

  const statusEl = modal.querySelector('.response-status') as HTMLDivElement;
  const textContainerEl = modal.querySelector('.response-text-container') as HTMLDivElement;
  const textEl = modal.querySelector('.response-text') as HTMLDivElement;
  const errorEl = modal.querySelector('.response-error') as HTMLDivElement;

  try {
    const result = await window.electronAPI.ai.sendToProvider(provider, text, prompt);

    // Hide status spinner
    statusEl.classList.add('hidden');

    if (result.success && result.text) {
      // Show response text
      textEl.textContent = result.text;
      textContainerEl.classList.remove('hidden');
    } else {
      // Show error
      errorEl.textContent = result.error || 'Unknown error occurred';
      errorEl.classList.remove('hidden');
    }
  } catch (error) {
    // Hide status spinner and show error
    statusEl.classList.add('hidden');
    errorEl.textContent = `Request failed: ${error instanceof Error ? error.message : String(error)}`;
    errorEl.classList.remove('hidden');
  }
}

function closeResponseModal(provider: AIProvider): void {
  const modal = document.getElementById(`response-modal-${provider}`);
  if (modal) {
    modal.remove();
  }
}

async function copyResponseText(provider: AIProvider): Promise<void> {
  const modal = document.getElementById(`response-modal-${provider}`);
  if (!modal) return;

  const textEl = modal.querySelector('.response-text') as HTMLDivElement;
  const text = textEl.textContent || '';

  try {
    await navigator.clipboard.writeText(text);

    // Show copied feedback
    const copyBtn = modal.querySelector('.copy-response-btn') as HTMLButtonElement;
    const originalText = copyBtn.innerHTML;
    copyBtn.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <polyline points="20 6 9 17 4 12"></polyline>
      </svg>
      Copied!
    `;
    copyBtn.classList.add('copied');

    setTimeout(() => {
      copyBtn.innerHTML = originalText;
      copyBtn.classList.remove('copied');
    }, 1500);
  } catch (error) {
    console.error('[renderer] Failed to copy response:', error);
  }
}

// Model Management
async function checkModel(): Promise<void> {
  try {
    const modelInfo: ModelInfo = await window.electronAPI.whisper.checkModel();

    if (modelInfo.exists) {
      elements.downloadSection.classList.add('hidden');
      state.modelReady = true;
      elements.recordBtn.disabled = false;
      updateStatus('ready');
    } else {
      elements.downloadSection.classList.remove('hidden');
      updateStatus('initializing', 'Download model to begin');
    }
  } catch (error) {
    showError('Failed to check model status');
  }

  updateRecordHint();
}

async function downloadModel(): Promise<void> {
  elements.downloadBtn.disabled = true;
  elements.progressContainer.classList.remove('hidden');
  elements.progressFill.style.width = '0%';
  elements.progressText.textContent = 'Starting download...';

  // Set up progress listener
  const removeListener = window.electronAPI.whisper.onDownloadProgress((progress) => {
    elements.progressFill.style.width = `${progress.percent}%`;
    elements.progressText.textContent = `${progress.percent}% (${formatBytes(progress.downloaded)} / ${formatBytes(progress.total)})`;
  });

  try {
    const result = await window.electronAPI.whisper.downloadModel();

    removeListener();

    if (result.success) {
      elements.progressText.textContent = 'Download complete!';
      await checkModel();
    } else {
      showError(result.error || 'Download failed');
      elements.downloadBtn.disabled = false;
    }
  } catch (error) {
    removeListener();
    const errorMessage = error instanceof Error ? error.message : String(error);
    showError(`Download failed: ${errorMessage}`);
    elements.downloadBtn.disabled = false;
  }
}

// Initialize
function setupEventListeners(): void {
  // Record button
  elements.recordBtn.addEventListener('click', handleRecordClick);
  elements.recordBtn.addEventListener('mousedown', handleRecordMouseDown);
  elements.recordBtn.addEventListener('mouseup', handleRecordMouseUp);
  elements.recordBtn.addEventListener('mouseleave', () => {
    if (state.mode === 'push' && state.isRecording) {
      stopRecording();
    }
  });

  // Mode toggle
  elements.modeClickBtn.addEventListener('click', () => handleModeChange('click'));
  elements.modePushBtn.addEventListener('click', () => handleModeChange('push'));

  // Language selection
  elements.languageSelect.addEventListener('change', () => {
    state.language = elements.languageSelect.value as TranscriptionLanguage;
  });

  // Action buttons
  elements.copyBtn.addEventListener('click', handleCopy);
  elements.clearBtn.addEventListener('click', handleClear);

  // Download button
  elements.downloadBtn.addEventListener('click', downloadModel);

  // Transcription textarea - enable copy button when user types
  elements.transcription.addEventListener('input', () => {
    const hasContent = elements.transcription.value.trim().length > 0;
    elements.copyBtn.disabled = !hasContent;
    // Also update Send to AI button state
    updateSendToAIButtonState();
  });

  // AI Dropdown
  elements.aiDropdownBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleAIDropdown();
  });

  // AI Setup button (when not configured)
  elements.aiSetupBtn?.addEventListener('click', openAISettingsModal);

  // Preset management
  elements.managePresetsBtn.addEventListener('click', () => {
    closeAIDropdown();
    openPresetsModal();
  });
  elements.closeModalBtn.addEventListener('click', closePresetsModal);
  elements.presetsModal.querySelector('.modal-overlay')?.addEventListener('click', closePresetsModal);

  elements.savePresetBtn.addEventListener('click', () => {
    addPreset(elements.newPresetName.value, elements.newPresetPrompt.value);
  });

  // Allow Enter key in preset name to move to prompt
  elements.newPresetName.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      elements.newPresetPrompt.focus();
    }
  });

  // Edit preset modal
  elements.closeEditModalBtn.addEventListener('click', closeEditPresetModal);
  elements.editPresetModal.querySelector('.modal-overlay')?.addEventListener('click', closeEditPresetModal);
  elements.updatePresetBtn.addEventListener('click', updatePreset);

  // Allow Enter key in edit preset name to move to prompt
  elements.editPresetName.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      elements.editPresetPrompt.focus();
    }
  });

  // AI Settings
  elements.aiSettingsBtn.addEventListener('click', () => {
    closeAIDropdown();
    openAISettingsModal();
  });
  elements.closeSettingsBtn.addEventListener('click', closeAISettingsModal);
  elements.aiSettingsModal.querySelector('.modal-overlay')?.addEventListener('click', closeAISettingsModal);
  elements.saveAiSettingsBtn.addEventListener('click', saveAISettings);
  elements.aiProvider.addEventListener('change', handleProviderChange);
  elements.testKeyBtn.addEventListener('click', testApiKey);

  // Send to AI
  elements.sendToAITrigger?.addEventListener('click', openSendToAIModal);
  elements.closeSendModalBtn?.addEventListener('click', closeSendToAIModal);
  elements.sendToAIModal?.querySelector('.modal-overlay')?.addEventListener('click', closeSendToAIModal);
  elements.sendToProvidersBtn?.addEventListener('click', sendToSelectedProviders);

  // Preset dropdown in Send to AI modal - populate prompt when selected
  elements.sendPromptPreset?.addEventListener('change', () => {
    const selectedValue = elements.sendPromptPreset.value;
    if (selectedValue) {
      elements.sendPrompt.value = selectedValue;
    }
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    // Escape to close modals and dropdowns
    if (e.key === 'Escape') {
      // First, check for response modals
      const responseModals = elements.aiResponseContainer.querySelectorAll('.ai-response-modal');
      if (responseModals.length > 0) {
        // Close the last (topmost) response modal
        const lastModal = responseModals[responseModals.length - 1] as HTMLDivElement;
        const providerId = lastModal.id.replace('response-modal-', '') as AIProvider;
        closeResponseModal(providerId);
        return;
      }
      if (!elements.sendToAIModal.classList.contains('hidden')) {
        closeSendToAIModal();
        return;
      }
      if (!elements.aiDropdownMenu.classList.contains('hidden')) {
        closeAIDropdown();
        return;
      }
      if (!elements.editPresetModal.classList.contains('hidden')) {
        closeEditPresetModal();
        return;
      }
      if (!elements.presetsModal.classList.contains('hidden')) {
        closePresetsModal();
        return;
      }
      if (!elements.aiSettingsModal.classList.contains('hidden')) {
        closeAISettingsModal();
        return;
      }
    }

    // Space to toggle recording (when not focused on textarea or input)
    const activeElement = document.activeElement;
    const isInputFocused = activeElement === elements.transcription ||
                           activeElement === elements.newPresetName ||
                           activeElement === elements.newPresetPrompt ||
                           activeElement === elements.editPresetName ||
                           activeElement === elements.editPresetPrompt ||
                           activeElement === elements.apiKey ||
                           activeElement === elements.aiModel ||
                           activeElement === elements.sendPrompt;

    if (e.code === 'Space' && !isInputFocused) {
      e.preventDefault();
      if (state.mode === 'click') {
        handleRecordClick();
      } else if (!state.isRecording) {
        startRecording();
      }
    }

    // Ctrl+C to copy when textarea focused
    if (e.ctrlKey && e.code === 'KeyC' && document.activeElement === elements.transcription) {
      // Let default behavior handle it
    }
  });

  document.addEventListener('keyup', (e) => {
    // Release space in push mode
    if (e.code === 'Space' && state.mode === 'push' && state.isRecording) {
      stopRecording();
    }
  });
}

async function init(): Promise<void> {
  setupEventListeners();
  renderPresetDropdown();  // Load presets into dropdown
  await checkAIConfig();   // Check if AI is configured
  await checkModel();
}

// Global error handlers to catch any uncaught errors
window.onerror = (message, source, lineno, colno, error) => {
  console.error('[renderer] Uncaught error:', message, source, lineno, colno, error);
  showError(`Unexpected error: ${message}`);
  return true;
};

window.onunhandledrejection = (event) => {
  console.error('[renderer] Unhandled promise rejection:', event.reason);
  showError(`Unexpected error: ${event.reason}`);
};

// Start the app
document.addEventListener('DOMContentLoaded', init);
