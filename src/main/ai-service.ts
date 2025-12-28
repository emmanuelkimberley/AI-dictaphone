import { app } from 'electron';
import * as fs from 'fs';
import * as path from 'path';
import * as https from 'https';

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

const CONFIG_FILE = 'ai-config.json';

function getConfigPath(): string {
  return path.join(app.getPath('userData'), CONFIG_FILE);
}

export function loadAIConfig(): AIConfig | null {
  try {
    const configPath = getConfigPath();
    if (fs.existsSync(configPath)) {
      const data = fs.readFileSync(configPath, 'utf-8');
      const parsed = JSON.parse(data);

      // Migrate old config format (single apiKey) to new format (apiKeys object)
      if (parsed.apiKey && !parsed.apiKeys) {
        const migratedConfig: AIConfig = {
          provider: parsed.provider || 'openai',
          apiKeys: {
            [parsed.provider || 'openai']: parsed.apiKey
          },
          models: parsed.model ? { [parsed.provider || 'openai']: parsed.model } : undefined
        };
        // Save the migrated config
        saveAIConfig(migratedConfig);
        return migratedConfig;
      }

      // Ensure apiKeys exists
      if (!parsed.apiKeys) {
        parsed.apiKeys = {};
      }

      return parsed;
    }
  } catch (e) {
    console.error('[ai-service] Failed to load config:', e);
  }
  return null;
}

export function saveAIConfig(config: AIConfig): void {
  try {
    const configPath = getConfigPath();
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
  } catch (e) {
    console.error('[ai-service] Failed to save config:', e);
  }
}

async function callOpenAI(apiKey: string, text: string, prompt: string, model: string = 'gpt-3.5-turbo'): Promise<ReformatResult> {
  return new Promise((resolve) => {
    // If no prompt provided, use a default that asks for a helpful response
    const userContent = prompt && prompt.trim()
      ? `${prompt}\n\nText:\n${text}`
      : text;

    const systemContent = prompt && prompt.trim()
      ? 'You are a helpful assistant. Follow the user\'s instructions for the provided text. Only output the result, nothing else.'
      : 'You are a helpful AI assistant. Respond to the user\'s message helpfully and concisely.';

    const requestBody = JSON.stringify({
      model,
      messages: [
        {
          role: 'system',
          content: systemContent
        },
        {
          role: 'user',
          content: userContent
        }
      ],
      max_tokens: 4096
    });

    const options = {
      hostname: 'api.openai.com',
      port: 443,
      path: '/v1/chat/completions',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'Content-Length': Buffer.byteLength(requestBody)
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          const response = JSON.parse(data);
          if (response.error) {
            resolve({ success: false, error: response.error.message || 'OpenAI API error' });
          } else if (response.choices && response.choices[0]?.message?.content) {
            resolve({ success: true, text: response.choices[0].message.content.trim() });
          } else {
            resolve({ success: false, error: 'Invalid response from OpenAI' });
          }
        } catch (e) {
          resolve({ success: false, error: 'Failed to parse OpenAI response' });
        }
      });
    });

    req.on('error', (e) => {
      resolve({ success: false, error: `Request failed: ${e.message}` });
    });

    req.setTimeout(60000, () => {
      req.destroy();
      resolve({ success: false, error: 'Request timed out' });
    });

    req.write(requestBody);
    req.end();
  });
}

async function callAnthropic(apiKey: string, text: string, prompt: string, model: string = 'claude-3-haiku-20240307'): Promise<ReformatResult> {
  return new Promise((resolve) => {
    // If no prompt provided, just send the text as a message
    const userContent = prompt && prompt.trim()
      ? `${prompt}\n\nText:\n${text}\n\nOnly output the result, nothing else.`
      : text;

    const requestBody = JSON.stringify({
      model,
      max_tokens: 4096,
      messages: [
        {
          role: 'user',
          content: userContent
        }
      ]
    });

    const options = {
      hostname: 'api.anthropic.com',
      port: 443,
      path: '/v1/messages',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'Content-Length': Buffer.byteLength(requestBody)
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          const response = JSON.parse(data);
          if (response.error) {
            resolve({ success: false, error: response.error.message || 'Anthropic API error' });
          } else if (response.content && response.content[0]?.text) {
            resolve({ success: true, text: response.content[0].text.trim() });
          } else {
            resolve({ success: false, error: 'Invalid response from Anthropic' });
          }
        } catch (e) {
          resolve({ success: false, error: 'Failed to parse Anthropic response' });
        }
      });
    });

    req.on('error', (e) => {
      resolve({ success: false, error: `Request failed: ${e.message}` });
    });

    req.setTimeout(60000, () => {
      req.destroy();
      resolve({ success: false, error: 'Request timed out' });
    });

    req.write(requestBody);
    req.end();
  });
}

async function callGemini(apiKey: string, text: string, prompt: string, model: string = 'gemini-1.5-flash'): Promise<ReformatResult> {
  return new Promise((resolve) => {
    // If no prompt provided, just send the text
    const messageContent = prompt && prompt.trim()
      ? `${prompt}\n\nText:\n${text}\n\nOnly output the result, nothing else.`
      : text;

    const requestBody = JSON.stringify({
      contents: [{
        parts: [{
          text: messageContent
        }]
      }]
    });

    const options = {
      hostname: 'generativelanguage.googleapis.com',
      port: 443,
      path: `/v1beta/models/${model}:generateContent?key=${apiKey}`,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(requestBody)
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          const response = JSON.parse(data);
          if (response.error) {
            resolve({ success: false, error: response.error.message || 'Gemini API error' });
          } else if (response.candidates && response.candidates[0]?.content?.parts?.[0]?.text) {
            resolve({ success: true, text: response.candidates[0].content.parts[0].text.trim() });
          } else {
            resolve({ success: false, error: 'Invalid response from Gemini' });
          }
        } catch (e) {
          resolve({ success: false, error: 'Failed to parse Gemini response' });
        }
      });
    });

    req.on('error', (e) => {
      resolve({ success: false, error: `Request failed: ${e.message}` });
    });

    req.setTimeout(60000, () => {
      req.destroy();
      resolve({ success: false, error: 'Request timed out' });
    });

    req.write(requestBody);
    req.end();
  });
}

async function callDeepSeek(apiKey: string, text: string, prompt: string, model: string = 'deepseek-chat'): Promise<ReformatResult> {
  return new Promise((resolve) => {
    // If no prompt provided, use a default that asks for a helpful response
    const userContent = prompt && prompt.trim()
      ? `${prompt}\n\nText:\n${text}`
      : text;

    const systemContent = prompt && prompt.trim()
      ? 'You are a helpful assistant. Follow the user\'s instructions for the provided text. Only output the result, nothing else.'
      : 'You are a helpful AI assistant. Respond to the user\'s message helpfully and concisely.';

    const requestBody = JSON.stringify({
      model,
      messages: [
        {
          role: 'system',
          content: systemContent
        },
        {
          role: 'user',
          content: userContent
        }
      ],
      max_tokens: 4096
    });

    console.log('[ai-service] DeepSeek request to api.deepseek.com/v1/chat/completions');

    const options = {
      hostname: 'api.deepseek.com',
      port: 443,
      path: '/v1/chat/completions',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'Content-Length': Buffer.byteLength(requestBody)
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      console.log('[ai-service] DeepSeek response status:', res.statusCode);
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        console.log('[ai-service] DeepSeek response received, length:', data.length);
        try {
          const response = JSON.parse(data);
          if (response.error) {
            console.error('[ai-service] DeepSeek API error:', response.error);
            resolve({ success: false, error: response.error.message || 'DeepSeek API error' });
          } else if (response.choices && response.choices[0]?.message?.content) {
            resolve({ success: true, text: response.choices[0].message.content.trim() });
          } else {
            console.error('[ai-service] DeepSeek invalid response:', data.substring(0, 500));
            resolve({ success: false, error: 'Invalid response from DeepSeek' });
          }
        } catch (e) {
          console.error('[ai-service] DeepSeek parse error:', e, 'Data:', data.substring(0, 500));
          resolve({ success: false, error: 'Failed to parse DeepSeek response' });
        }
      });
    });

    req.on('error', (e) => {
      console.error('[ai-service] DeepSeek request error:', e);
      resolve({ success: false, error: `Request failed: ${e.message}` });
    });

    // Increased timeout to 120 seconds for DeepSeek
    req.setTimeout(120000, () => {
      console.error('[ai-service] DeepSeek request timed out after 120s');
      req.destroy();
      resolve({ success: false, error: 'Request timed out (120s)' });
    });

    req.write(requestBody);
    req.end();
  });
}

export async function reformatText(text: string, prompt: string): Promise<ReformatResult> {
  const config = loadAIConfig();

  if (!config) {
    return {
      success: false,
      error: 'AI not configured. Please set your API key in settings.'
    };
  }

  const apiKey = config.apiKeys[config.provider];
  const model = config.models?.[config.provider];

  if (!apiKey) {
    return {
      success: false,
      error: `No API key configured for ${config.provider}. Please set your API key in settings.`
    };
  }

  console.log('[ai-service] Reformatting text with', config.provider);

  if (config.provider === 'openai') {
    return callOpenAI(apiKey, text, prompt, model);
  } else if (config.provider === 'anthropic') {
    return callAnthropic(apiKey, text, prompt, model);
  } else if (config.provider === 'gemini') {
    return callGemini(apiKey, text, prompt, model);
  } else if (config.provider === 'deepseek') {
    return callDeepSeek(apiKey, text, prompt, model);
  } else {
    return { success: false, error: 'Unknown AI provider' };
  }
}

export function hasAIConfig(): boolean {
  const config = loadAIConfig();
  if (!config) return false;
  const apiKey = config.apiKeys[config.provider];
  return !!apiKey;
}

export async function testApiKey(provider: AIProvider, apiKey: string): Promise<TestKeyResult> {
  console.log('[ai-service] Testing API key for', provider);

  const testText = 'Hello';
  const testPrompt = 'Repeat the following text exactly:';

  let result: ReformatResult;

  if (provider === 'openai') {
    result = await callOpenAI(apiKey, testText, testPrompt);
  } else if (provider === 'anthropic') {
    result = await callAnthropic(apiKey, testText, testPrompt);
  } else if (provider === 'gemini') {
    result = await callGemini(apiKey, testText, testPrompt);
  } else if (provider === 'deepseek') {
    result = await callDeepSeek(apiKey, testText, testPrompt);
  } else {
    return { success: false, error: 'Unknown AI provider' };
  }

  if (result.success) {
    return { success: true };
  } else {
    return { success: false, error: result.error };
  }
}

export async function sendToProvider(provider: AIProvider, text: string, prompt: string): Promise<ReformatResult> {
  const config = loadAIConfig();

  if (!config) {
    return {
      success: false,
      error: 'AI not configured. Please set your API key in settings.'
    };
  }

  const apiKey = config.apiKeys[provider];
  const model = config.models?.[provider];

  if (!apiKey) {
    return {
      success: false,
      error: `No API key configured for ${provider}. Please set your API key in settings.`
    };
  }

  console.log('[ai-service] Sending text to', provider);

  if (provider === 'openai') {
    return callOpenAI(apiKey, text, prompt, model);
  } else if (provider === 'anthropic') {
    return callAnthropic(apiKey, text, prompt, model);
  } else if (provider === 'gemini') {
    return callGemini(apiKey, text, prompt, model);
  } else if (provider === 'deepseek') {
    return callDeepSeek(apiKey, text, prompt, model);
  } else {
    return { success: false, error: 'Unknown AI provider' };
  }
}
