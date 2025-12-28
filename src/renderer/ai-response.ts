// AI Response Window Script
// This script receives data from the main process via IPC
// Wrapped in IIFE to avoid conflicts with other renderer scripts

(function() {
  interface ResponseWindowData {
    provider: string;
    providerName: string;
    inputText: string;
    prompt: string;
  }

  interface ResponseResult {
    success: boolean;
    text?: string;
    error?: string;
  }

  // DOM Elements
  const elems = {
    providerName: document.getElementById('provider-name') as HTMLHeadingElement,
    inputText: document.getElementById('input-text') as HTMLDivElement,
    promptSection: document.getElementById('prompt-section') as HTMLDivElement,
    promptText: document.getElementById('prompt-text') as HTMLDivElement,
    loading: document.getElementById('loading') as HTMLDivElement,
    responseText: document.getElementById('response-text') as HTMLDivElement,
    errorText: document.getElementById('error-text') as HTMLDivElement,
    copyBtn: document.getElementById('copy-btn') as HTMLButtonElement
  };

  // Get the electronAPI from window
  const api = (window as any).electronAPI;

  // Initialize the window
  function initializeWindow(): void {
    console.log('[ai-response] Initializing window');

    // Set up copy button
    elems.copyBtn.addEventListener('click', copyResponse);

    // Listen for initial data from main process
    api.ai.onInitialData((data: ResponseWindowData) => {
      console.log('[ai-response] Received initial data:', data);
      displayInitialData(data);
    });

    // Listen for AI response
    api.ai.onResponse((result: ResponseResult) => {
      console.log('[ai-response] Received AI response:', result);
      elems.loading.classList.add('hidden');

      if (result.success && result.text) {
        elems.responseText.textContent = result.text;
        elems.responseText.classList.remove('hidden');
        elems.copyBtn.classList.remove('hidden');
      } else {
        displayError(result.error || 'Unknown error occurred');
      }
    });

    // Signal to main process that we're ready to receive data
    console.log('[ai-response] Signaling ready');
    api.ai.ready();
  }

  function displayInitialData(data: ResponseWindowData): void {
    // Set provider name and styling
    elems.providerName.textContent = data.providerName;
    elems.providerName.dataset.provider = data.provider;
    document.title = `${data.providerName} Response`;

    // Set input text
    elems.inputText.textContent = data.inputText;

    // Set prompt if provided
    if (data.prompt && data.prompt.trim()) {
      elems.promptText.textContent = data.prompt;
      elems.promptSection.classList.remove('hidden');
    }
  }

  function displayError(message: string): void {
    elems.loading.classList.add('hidden');
    elems.errorText.textContent = message;
    elems.errorText.classList.remove('hidden');
  }

  async function copyResponse(): Promise<void> {
    const text = elems.responseText.textContent || '';
    if (!text) return;

    try {
      await navigator.clipboard.writeText(text);

      const btn = elems.copyBtn;
      const originalHTML = btn.innerHTML;
      btn.innerHTML = `
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
        <span>Copied!</span>
      `;
      btn.classList.add('copied');

      setTimeout(() => {
        btn.innerHTML = originalHTML;
        btn.classList.remove('copied');
      }, 1500);
    } catch (error) {
      console.error('Failed to copy:', error);
    }
  }

  // Initialize when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeWindow);
  } else {
    initializeWindow();
  }
})();
