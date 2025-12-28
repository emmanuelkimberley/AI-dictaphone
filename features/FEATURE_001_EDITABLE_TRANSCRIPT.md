# Feature 001: Editable Transcript

## Overview
Allow users to edit the transcription text before copying it to the clipboard.

## Current Behavior
- The transcription textarea (`#transcription`) has the `readonly` attribute
- Users cannot modify the transcribed text
- They can only copy the raw Whisper output as-is

## Desired Behavior
- Remove the `readonly` attribute from the transcription textarea
- Allow users to edit/correct the transcription before copying
- Maintain all existing functionality (copy, clear)

## Implementation Details

### Files to Modify

#### 1. `src/renderer/index.html`
**Change:** Remove the `readonly` attribute from the textarea

```html
<!-- Current (line 64-69) -->
<textarea
  id="transcription"
  class="transcription-area"
  placeholder="Your transcription will appear here..."
  readonly
></textarea>

<!-- New -->
<textarea
  id="transcription"
  class="transcription-area"
  placeholder="Your transcription will appear here..."
></textarea>
```

#### 2. `src/renderer/styles.css`
**Change:** Update cursor style for editable textarea (optional enhancement)

```css
/* Ensure textarea looks editable */
.transcription-area {
  cursor: text;  /* Should already be default, but ensure it */
}
```

#### 3. `src/renderer/renderer.ts`
**Changes:**
- Update the Copy button state logic to enable when textarea has content (user-typed or transcribed)
- Add input event listener to track manual edits

```typescript
// Add input listener to enable copy button when user types
transcriptionArea.addEventListener('input', () => {
  const hasContent = transcriptionArea.value.trim().length > 0;
  copyBtn.disabled = !hasContent;
});
```

## Testing Checklist
- [ ] User can click into the transcription textarea
- [ ] User can type, delete, and modify text
- [ ] User can select and replace portions of text
- [ ] Copy button works with edited text
- [ ] Clear button still works
- [ ] New transcriptions still appear (appending or replacing as configured)
- [ ] Keyboard shortcuts work in textarea (Ctrl+A, Ctrl+C, etc.)

## Edge Cases
- If user is editing and a new transcription completes, should it:
  - Append to existing text? (recommended)
  - Replace all text? (destructive)
  - Prompt user? (disruptive)

**Recommendation:** Append new transcriptions to existing text, so user edits are preserved.

## Complexity
**Low** - This is a simple change requiring removal of one HTML attribute and minor JS updates.

## Priority
**High** - Core usability improvement

## Dependencies
None

---

*Created: 2024-12-27*
