import { contextBridge, ipcRenderer } from 'electron';

// This preload script is for the AI response windows
// Uses a simpler API than the main preload

interface ResponseResult {
  success: boolean;
  text?: string;
  error?: string;
}

interface InitialData {
  provider: string;
  providerName: string;
  inputText: string;
  prompt: string;
}

// Expose API to renderer
contextBridge.exposeInMainWorld('electronAPI', {
  ai: {
    // Listen for initial data from main process
    onInitialData: (callback: (data: InitialData) => void): void => {
      ipcRenderer.on('ai:initial-data', (_event, data: InitialData) => {
        callback(data);
      });
    },
    // Listen for AI response
    onResponse: (callback: (result: ResponseResult) => void): void => {
      ipcRenderer.on('ai:response', (_event, result: ResponseResult) => {
        callback(result);
      });
    },
    // Signal that renderer is ready to receive data
    ready: (): void => {
      ipcRenderer.send('ai:renderer-ready');
    }
  }
});
