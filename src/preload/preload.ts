import { contextBridge, ipcRenderer } from 'electron';

// Define types for the exposed API
export interface ModelInfo {
  exists: boolean;
  path: string;
  size?: number;
}

export interface DownloadProgress {
  percent: number;
  downloaded: number;
  total: number;
}

export interface DownloadResult {
  success: boolean;
  error?: string;
}

export interface TranscriptionResult {
  success: boolean;
  text?: string;
  error?: string;
}

export interface AppPaths {
  userData: string;
  temp: string;
  appPath: string;
  resourcesPath: string;
  isPackaged: boolean;
}

export type TranscriptionLanguage = 'auto' | 'en' | 'fr' | 'de' | 'es' | 'it' | 'pt' | 'nl' | 'pl' | 'ru' | 'zh' | 'ja' | 'ko';

export interface WhisperAPI {
  checkModel: () => Promise<ModelInfo>;
  downloadModel: () => Promise<DownloadResult>;
  transcribe: (audioBuffer: ArrayBuffer, language?: TranscriptionLanguage) => Promise<TranscriptionResult>;
  onDownloadProgress: (callback: (progress: DownloadProgress) => void) => () => void;
}

export interface AppAPI {
  getPaths: () => Promise<AppPaths>;
}

export type AIProvider = 'openai' | 'anthropic' | 'gemini' | 'deepseek';

export interface AIConfig {
  provider: AIProvider;
  apiKeys: {
    openai?: string;
    anthropic?: string;
    gemini?: string;
    deepseek?: string;
  };
  models?: {
    openai?: string;
    anthropic?: string;
    gemini?: string;
    deepseek?: string;
  };
}

export interface TestKeyResult {
  success: boolean;
  error?: string;
}

export interface ReformatResult {
  success: boolean;
  text?: string;
  error?: string;
}

export interface OpenWindowResult {
  success: boolean;
  windowId?: string;
  error?: string;
}

export interface AIAPI {
  reformat: (text: string, prompt: string) => Promise<ReformatResult>;
  getConfig: () => Promise<AIConfig | null>;
  saveConfig: (config: AIConfig) => Promise<void>;
  hasConfig: () => Promise<boolean>;
  testKey: (provider: AIProvider, apiKey: string) => Promise<TestKeyResult>;
  sendToProvider: (provider: AIProvider, text: string, prompt: string) => Promise<ReformatResult>;
  openResponseWindow: (provider: AIProvider, inputText: string, prompt: string) => Promise<OpenWindowResult>;
}

export interface ElectronAPI {
  whisper: WhisperAPI;
  app: AppAPI;
  ai: AIAPI;
}

// Expose protected methods to the renderer process
contextBridge.exposeInMainWorld('electronAPI', {
  whisper: {
    checkModel: (): Promise<ModelInfo> => {
      return ipcRenderer.invoke('whisper:check-model');
    },

    downloadModel: (): Promise<DownloadResult> => {
      return ipcRenderer.invoke('whisper:download-model');
    },

    transcribe: (audioBuffer: ArrayBuffer, language: TranscriptionLanguage = 'auto'): Promise<TranscriptionResult> => {
      // Convert ArrayBuffer to Buffer for IPC
      const buffer = Buffer.from(audioBuffer);
      return ipcRenderer.invoke('whisper:transcribe', buffer, language);
    },

    onDownloadProgress: (callback: (progress: DownloadProgress) => void): (() => void) => {
      const handler = (_event: Electron.IpcRendererEvent, progress: DownloadProgress) => {
        callback(progress);
      };

      ipcRenderer.on('whisper:download-progress', handler);

      // Return cleanup function
      return () => {
        ipcRenderer.removeListener('whisper:download-progress', handler);
      };
    }
  },

  app: {
    getPaths: (): Promise<AppPaths> => {
      return ipcRenderer.invoke('app:get-paths');
    }
  },

  ai: {
    reformat: (text: string, prompt: string): Promise<ReformatResult> => {
      return ipcRenderer.invoke('ai:reformat', text, prompt);
    },
    getConfig: (): Promise<AIConfig | null> => {
      return ipcRenderer.invoke('ai:get-config');
    },
    saveConfig: (config: AIConfig): Promise<void> => {
      return ipcRenderer.invoke('ai:save-config', config);
    },
    hasConfig: (): Promise<boolean> => {
      return ipcRenderer.invoke('ai:has-config');
    },
    testKey: (provider: AIProvider, apiKey: string): Promise<TestKeyResult> => {
      return ipcRenderer.invoke('ai:test-key', provider, apiKey);
    },
    sendToProvider: (provider: AIProvider, text: string, prompt: string): Promise<ReformatResult> => {
      return ipcRenderer.invoke('ai:send-to-provider', provider, text, prompt);
    },
    openResponseWindow: (provider: AIProvider, inputText: string, prompt: string): Promise<OpenWindowResult> => {
      return ipcRenderer.invoke('ai:open-response-window', provider, inputText, prompt);
    }
  }
} as ElectronAPI);

// Type declaration for renderer process
declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}
