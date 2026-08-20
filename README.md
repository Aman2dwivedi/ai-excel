# 🎙️ VoiceSheet - Voice-Controlled Mobile Excel Web App

A modern, responsive, mobile-first web application that allows you to create, dictate, edit, calculate, and export Excel spreadsheets (`.xlsx` & `.csv`) using voice commands on smartphones and computers, featuring an **Intelligent Voice & Audio Error Reply Assistant**.

---

## 📱 How to Run & Use on Your Phone / PC

### Option 1: Run Local Server (Recommended for Mobile on Local Wi-Fi)
1. Open terminal in the project folder `d:\task` and run:
   ```bash
   node server.js
   ```
2. The terminal will show your local Wi-Fi IP address (e.g. `http://192.168.1.5:3000`).
3. Open that link in your phone's browser (Safari on iOS or Chrome on Android).
4. Tap the **Microphone** button and start speaking!

### Option 2: Direct Browser Opening
Simply double-click or open [`index.html`](file:///d:/task/index.html) in your web browser (Google Chrome, Edge, or Safari).

---

## 🗣️ Supported Voice Commands

### 1. Adding Data & Rows
- `"Add row Apples, 10, $5"`
- `"New row Organic Milk, 2 liters, 4.50, Paid"`
- `"Insert Bread 1 2.50"`
- Or naturally speak data separated by commas: `"Eggs, 12, 3.80"`

### 2. Direct Cell Editing
- `"Set B2 to 150"`
- `"Put Monthly Rent in A1"`
- `"In cell C3 write 50"`

### 3. Formulas & Calculations
- `"Sum column Amount"` or `"Sum column C"` (automatically inserts `=SUM(...)`)
- `"Average column Price"`
- `"Count column Item"`
- `"Min column Cost"` / `"Max column Total"`

### 4. Columns & Headers
- `"Set headers Item, Quantity, Price, Total"`
- `"Add column Notes"`
- `"Rename column 2 to Quantity"`
- `"Delete column 3"`

### 5. Managing & Reading Sheet
- `"Delete row 2"` / `"Delete last row"`
- `"Read sheet"` / `"Read row 1"` (speaks out rows aloud using Text-to-Speech)
- `"Clear sheet"`
- `"Undo"` / `"Redo"`

### 6. Exporting to Excel
- `"Download Excel"` (exports genuine `.xlsx` file with SheetJS)
- `"Download CSV"`

---

## 💬 Intelligent Error Replies & Correction Guidance

Whenever you say an invalid command or make an error:
1. **Voice Reply**: The assistant speaks back explaining exactly what went wrong and how to fix it (e.g., *"Row 99 does not exist. Your sheet currently has 5 rows. Try saying 'Delete row 1'."*).
2. **Audio Alert**: Plays a gentle warning chime.
3. **Visual Correction Bubble**: Displays a floating assistant card with "Did you mean:" clickable suggestion chips so you can tap to execute or retry with one tap.
4. **Formula Validation**: Invalid references or calculations gracefully evaluate without crashing.

---

## 🛠️ Built With
- **Web Speech API**: Browser speech recognition with multi-language support.
- **SpeechSynthesis & Web Audio API**: Spoken voice feedback and synthesized sound effects.
- **SheetJS (`xlsx`)**: Full `.xlsx` Excel workbook generation and file importer.
- **Tailwind CSS & Lucide Icons**: Modern mobile touch-first responsive user interface.
