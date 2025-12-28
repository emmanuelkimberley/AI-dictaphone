# Feature 002: AI Reformatting with Presets

## Overview
Add the ability to reformat transcription text using AI, with user-defined presets for different reformatting styles.

## User Stories
1. As a user, I want to reformat my transcription using AI before copying
2. As a user, I want to create and save preset prompts for common reformatting tasks
3. As a user, I want to quickly apply a preset without retyping instructions

## Example Presets (User-Defined)
- "Restructure this text to be clearly understood by an AI"
- "Extract the main points as bullet points"
- "Fix grammar and punctuation"
- "Make this more formal/professional"
- "Summarize in one paragraph"

## Implementation Details

### Architecture Decision: AI Provider

**Option A: OpenAI API (Recommended for simplicity)**
- Requires API key configuration
- Pros: Well-documented, reliable
- Cons: Requires internet, costs money per request

**Option B: Claude API**
- Requires API key configuration
- Pros: High quality reformatting
- Cons: Requires internet, costs money per request

**Option C: Local LLM (e.g., llama.cpp)**
- Runs completely offline like Whisper
- Pros: No API costs, fully offline
- Cons: Large model downloads, slower, complex setup

**Recommendation:** Start with Option A (OpenAI) or B (Claude) for MVP, add Option C as future enhancement.

---

### Files to Create

#### 1. `src/main/ai-service.ts`
New service for AI API integration.

```typescript
interface AIConfig {
  provider: 'openai' | 'claude';
  apiKey: string;
  model?: string;  // e.g., 'gpt-4', 'claude-3-sonnet'
}

interface ReformatRequest {
  text: string;
  prompt: string;  // The preset prompt
}

interface ReformatResult {
  success: boolean;
  text?: string;
  error?: string;
}

export async function reformatText(config: AIConfig, request: ReformatRequest): Promise<ReformatResult>;
```

#### 2. `src/main/presets-store.ts`
Manages preset storage using Electron's `electron-store` or simple JSON file.

```typescript
interface Preset {
  id: string;
  name: string;
  prompt: string;
  createdAt: number;
  updatedAt: number;
}

export function getPresets(): Preset[];
export function savePreset(preset: Omit<Preset, 'id' | 'createdAt' | 'updatedAt'>): Preset;
export function updatePreset(id: string, updates: Partial<Preset>): Preset;
export function deletePreset(id: string): boolean;
```

#### 3. `src/renderer/presets-modal.ts` (or integrate in renderer.ts)
UI component for managing presets.

---

### Files to Modify

#### 1. `src/renderer/index.html`
Add new UI elements:

```html
<!-- AI Reformat Section (after action-section) -->
<div class="ai-section">
  <div class="ai-header">
    <label>AI Reformat:</label>
    <button id="manage-presets-btn" class="small-btn">Manage Presets</button>
  </div>

  <div class="preset-selector">
    <select id="preset-select">
      <option value="">Select a preset...</option>
      <!-- Populated dynamically -->
    </select>
    <button id="apply-preset-btn" class="apply-btn" disabled>Apply</button>
  </div>

  <!-- Or custom prompt -->
  <div class="custom-prompt">
    <input type="text" id="custom-prompt" placeholder="Or enter custom instruction...">
    <button id="apply-custom-btn" class="apply-btn">Reformat</button>
  </div>
</div>

<!-- Preset Management Modal -->
<div id="presets-modal" class="modal hidden">
  <div class="modal-content">
    <div class="modal-header">
      <h2>Manage Presets</h2>
      <button id="close-modal-btn" class="close-btn">&times;</button>
    </div>
    <div class="modal-body">
      <div id="presets-list" class="presets-list">
        <!-- Populated dynamically -->
      </div>
      <div class="new-preset">
        <input type="text" id="new-preset-name" placeholder="Preset name">
        <textarea id="new-preset-prompt" placeholder="Enter prompt..."></textarea>
        <button id="save-preset-btn" class="save-btn">Save Preset</button>
      </div>
    </div>
  </div>
</div>

<!-- Settings Section for API Key -->
<div id="settings-modal" class="modal hidden">
  <div class="modal-content">
    <div class="modal-header">
      <h2>AI Settings</h2>
      <button id="close-settings-btn" class="close-btn">&times;</button>
    </div>
    <div class="modal-body">
      <div class="setting-row">
        <label for="ai-provider">Provider:</label>
        <select id="ai-provider">
          <option value="openai">OpenAI</option>
          <option value="claude">Claude (Anthropic)</option>
        </select>
      </div>
      <div class="setting-row">
        <label for="api-key">API Key:</label>
        <input type="password" id="api-key" placeholder="Enter your API key">
      </div>
      <button id="save-settings-btn" class="save-btn">Save Settings</button>
    </div>
  </div>
</div>
```

#### 2. `src/renderer/styles.css`
Add styling for:
- AI section layout
- Preset selector dropdown
- Modal dialogs
- Loading state during AI processing

#### 3. `src/main/ipc-handlers.ts`
Add new IPC channels:

```typescript
// AI reformatting
ipcMain.handle('ai:reformat', async (_, text: string, prompt: string) => { ... });
ipcMain.handle('ai:get-config', async () => { ... });
ipcMain.handle('ai:save-config', async (_, config: AIConfig) => { ... });

// Presets management
ipcMain.handle('presets:get-all', async () => { ... });
ipcMain.handle('presets:save', async (_, preset) => { ... });
ipcMain.handle('presets:update', async (_, id, updates) => { ... });
ipcMain.handle('presets:delete', async (_, id) => { ... });
```

#### 4. `src/preload/preload.ts`
Expose new APIs:

```typescript
contextBridge.exposeInMainWorld('electronAPI', {
  // ... existing APIs ...

  ai: {
    reformat: (text: string, prompt: string) => ipcRenderer.invoke('ai:reformat', text, prompt),
    getConfig: () => ipcRenderer.invoke('ai:get-config'),
    saveConfig: (config: AIConfig) => ipcRenderer.invoke('ai:save-config', config),
  },

  presets: {
    getAll: () => ipcRenderer.invoke('presets:get-all'),
    save: (preset) => ipcRenderer.invoke('presets:save', preset),
    update: (id, updates) => ipcRenderer.invoke('presets:update', id, updates),
    delete: (id) => ipcRenderer.invoke('presets:delete', id),
  },
});
```

---

### New Dependencies

```json
{
  "dependencies": {
    "electron-store": "^8.1.0"  // For persistent storage of presets and settings
  }
}
```

Or use simple JSON file storage to avoid additional dependencies.

---

### UI Flow

1. **First Time Setup:**
   - User opens settings modal
   - Selects AI provider (OpenAI or Claude)
   - Enters API key
   - Saves settings

2. **Creating a Preset:**
   - User clicks "Manage Presets"
   - Modal opens showing existing presets
   - User enters preset name and prompt
   - Clicks "Save Preset"
   - Preset appears in list

3. **Using a Preset:**
   - User records and gets transcription
   - Selects a preset from dropdown
   - Clicks "Apply"
   - Status shows "Reformatting..."
   - Reformatted text replaces/appends to transcription

4. **Using Custom Prompt:**
   - User enters custom instruction in text field
   - Clicks "Reformat"
   - Same flow as preset

---

### Data Storage

**Location:** `userData` directory (e.g., `%APPDATA%/voice-dictation/`)

**Files:**
- `settings.json` - AI provider config, API key (consider encryption)
- `presets.json` - Array of user presets

---

### Security Considerations

1. **API Key Storage:**
   - Use `safeStorage` from Electron to encrypt API key
   - Or use system keychain (more complex)

2. **CSP Updates:**
   - Update Content-Security-Policy to allow API calls to OpenAI/Anthropic

3. **Input Validation:**
   - Sanitize preset prompts
   - Rate limit API calls to prevent abuse

---

### Testing Checklist

- [ ] Can configure OpenAI API key
- [ ] Can configure Claude API key
- [ ] Can create a new preset
- [ ] Can edit an existing preset
- [ ] Can delete a preset
- [ ] Presets persist across app restarts
- [ ] Can apply preset to transcription
- [ ] Can use custom prompt
- [ ] Error handling for invalid API key
- [ ] Error handling for API rate limits
- [ ] Error handling for network errors
- [ ] Loading state shown during AI processing
- [ ] Reformatted text appears correctly

---

### Complexity
**High** - Requires new services, UI components, storage, and external API integration.

### Priority
**Medium** - Valuable feature but requires significant implementation effort.

### Dependencies
- Feature 001 (Editable Transcript) should be completed first

### Estimated Components
- 2 new TypeScript files (ai-service.ts, presets-store.ts)
- ~200 lines new HTML
- ~150 lines new CSS
- ~300 lines new TypeScript in renderer
- ~100 lines IPC handlers
- ~50 lines preload additions

---

*Created: 2024-12-27*
