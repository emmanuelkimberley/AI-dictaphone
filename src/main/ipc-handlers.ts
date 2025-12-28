import { ipcMain, app, BrowserWindow } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import {
  checkModelExists,
  getModelInfo,
  downloadModel,
  transcribeBuffer,
  DownloadProgress
} from './whisper';
import {
  reformatText,
  loadAIConfig,
  saveAIConfig,
  hasAIConfig,
  testApiKey,
  sendToProvider,
  AIConfig,
  AIProvider
} from './ai-service';

// Provider display names
const PROVIDER_NAMES: Record<AIProvider, string> = {
  openai: 'OpenAI (GPT)',
  anthropic: 'Anthropic (Claude)',
  gemini: 'Google (Gemini)',
  deepseek: 'DeepSeek'
};

// Track response windows
const responseWindows: Map<string, BrowserWindow> = new Map();

export function registerIpcHandlers(): void {
  // Check if model exists
  ipcMain.handle('whisper:check-model', async () => {
    return getModelInfo();
  });

  // Download model with progress
  ipcMain.handle('whisper:download-model', async (event) => {
    const window = BrowserWindow.fromWebContents(event.sender);

    const result = await downloadModel((progress: DownloadProgress) => {
      // Send progress to renderer
      if (window && !window.isDestroyed()) {
        window.webContents.send('whisper:download-progress', progress);
      }
    });

    return result;
  });

  // Transcribe audio buffer
  ipcMain.handle('whisper:transcribe', async (_event, audioBuffer: Buffer, language: string = 'auto') => {
    console.log('[ipc] whisper:transcribe received');
    console.log('[ipc]   audioBuffer type:', typeof audioBuffer);
    console.log('[ipc]   audioBuffer is Buffer:', Buffer.isBuffer(audioBuffer));
    console.log('[ipc]   audioBuffer length:', audioBuffer?.length);
    console.log('[ipc]   language:', language);

    // Get temp directory
    const tempDir = app.getPath('temp');
    console.log('[ipc]   temp directory:', tempDir);

    // Ensure we have a Buffer
    let buffer: Buffer;
    if (Buffer.isBuffer(audioBuffer)) {
      buffer = audioBuffer;
    } else if (audioBuffer && typeof audioBuffer === 'object') {
      // Handle Uint8Array or array-like objects from IPC
      console.log('[ipc]   Converting object to Buffer');
      buffer = Buffer.from(audioBuffer);
    } else {
      console.error('[ipc]   Invalid audio data received');
      return {
        success: false,
        error: 'Invalid audio data received'
      };
    }

    console.log('[ipc]   Final buffer size:', buffer.length);
    const result = await transcribeBuffer(buffer, tempDir, language);
    console.log('[ipc]   transcribeBuffer returned:', result);
    return result;
  });

  // Get app paths for debugging
  ipcMain.handle('app:get-paths', async () => {
    return {
      userData: app.getPath('userData'),
      temp: app.getPath('temp'),
      appPath: app.getAppPath(),
      resourcesPath: process.resourcesPath,
      isPackaged: app.isPackaged
    };
  });

  // AI reformatting
  ipcMain.handle('ai:reformat', async (_event, text: string, prompt: string) => {
    console.log('[ipc] ai:reformat called');
    return reformatText(text, prompt);
  });

  ipcMain.handle('ai:get-config', async () => {
    return loadAIConfig();
  });

  ipcMain.handle('ai:save-config', async (_event, config: AIConfig) => {
    saveAIConfig(config);
  });

  ipcMain.handle('ai:has-config', async () => {
    return hasAIConfig();
  });

  ipcMain.handle('ai:test-key', async (_event, provider: AIProvider, apiKey: string) => {
    console.log('[ipc] ai:test-key called for', provider);
    return testApiKey(provider, apiKey);
  });

  ipcMain.handle('ai:send-to-provider', async (_event, provider: AIProvider, text: string, prompt: string) => {
    console.log('[ipc] ai:send-to-provider called for', provider);
    return sendToProvider(provider, text, prompt);
  });

  // Open AI response window for a provider
  ipcMain.handle('ai:open-response-window', async (_event, provider: AIProvider, inputText: string, prompt: string) => {
    console.log('[ipc] ai:open-response-window called for', provider);

    const windowId = `response-${provider}-${Date.now()}`;
    const providerName = PROVIDER_NAMES[provider];

    // Calculate position offset based on existing windows
    const existingCount = responseWindows.size;
    const offset = existingCount * 30;

    // Create the response window
    const responseWindow = new BrowserWindow({
      width: 500,
      height: 600,
      minWidth: 400,
      minHeight: 400,
      x: undefined, // Let the system position it, then offset
      y: undefined,
      backgroundColor: '#0f0f1a',
      webPreferences: {
        preload: path.join(__dirname, '..', 'preload', 'preload-response.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true
      },
      title: `${providerName} Response`,
      autoHideMenuBar: true,
      show: false
    });

    // Apply offset after creation
    if (offset > 0) {
      const bounds = responseWindow.getBounds();
      responseWindow.setBounds({
        x: bounds.x + offset,
        y: bounds.y + offset,
        width: bounds.width,
        height: bounds.height
      });
    }

    // Store window reference
    responseWindows.set(windowId, responseWindow);

    // Clean up when window closes
    responseWindow.on('closed', () => {
      responseWindows.delete(windowId);
    });

    // Prepare initial data
    const initialData = {
      provider,
      providerName,
      inputText,
      prompt
    };

    // Set up listener for when renderer is ready
    const readyHandler = async () => {
      console.log('[ipc] Renderer ready, sending initial data for', provider);

      if (!responseWindow.isDestroyed()) {
        // Send initial data to the window
        responseWindow.webContents.send('ai:initial-data', initialData);

        // Now make the AI request and send the response
        try {
          const result = await sendToProvider(provider, inputText, prompt);

          if (!responseWindow.isDestroyed()) {
            responseWindow.webContents.send('ai:response', result);
          }
        } catch (error) {
          if (!responseWindow.isDestroyed()) {
            responseWindow.webContents.send('ai:response', {
              success: false,
              error: error instanceof Error ? error.message : String(error)
            });
          }
        }
      }
    };

    // Listen for the renderer ready signal from this specific window
    const readyListener = (event: Electron.IpcMainEvent) => {
      if (event.sender === responseWindow.webContents) {
        ipcMain.removeListener('ai:renderer-ready', readyListener);
        readyHandler();
      }
    };
    ipcMain.on('ai:renderer-ready', readyListener);

    // Load the response HTML
    const htmlPath = path.join(__dirname, '..', 'renderer', 'ai-response.html');
    await responseWindow.loadFile(htmlPath);

    // Show the window
    responseWindow.show();

    return { success: true, windowId };
  });
}
