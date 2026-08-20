/**
 * App.js
 * Main Controller orchestrating Spreadsheet state, Voice recognition,
 * NLP command parsing, and Voice Error Replies.
 */

document.addEventListener('DOMContentLoaded', () => {
  // 1. Initialize Spreadsheet & Voice Engines
  const sheet = new Spreadsheet();
  const parser = new VoiceParser();
  
  // Try to load saved sheet or default to Monthly Expenses
  const hasSaved = sheet.loadFromLocalStorage();
  if (!hasSaved) {
    sheet.loadTemplate('expense');
  }

  // Voice Engine instance
  const voice = new VoiceEngine({
    language: 'en-US',
    continuous: false,
    onStatusChange: (status) => updateVoiceStatusUI(status),
    onInterimTranscript: (interim) => updateInterimUI(interim),
    onTranscript: (finalTranscript) => handleVoiceInput(finalTranscript),
    onError: (err) => handleVoiceError(err)
  });

  // DOM Elements
  const sheetTitleInput = document.getElementById('sheet-title-input');
  const sheetTable = document.getElementById('sheet-table');
  const emptyState = document.getElementById('empty-state');
  const activeCellBadge = document.getElementById('active-cell-badge');
  const formulaBarInput = document.getElementById('formula-bar-input');
  const btnMic = document.getElementById('btn-mic');
  const iconMic = document.getElementById('icon-mic');
  const liveTranscript = document.getElementById('live-transcript');
  const audioWaveBars = document.getElementById('audio-wave-bars');
  
  // Assistant Reply Elements
  const assistantBubble = document.getElementById('assistant-bubble');
  const assistantHeardText = document.getElementById('assistant-heard-text');
  const assistantReplyText = document.getElementById('assistant-reply-text');
  const assistantIcon = document.getElementById('assistant-icon');
  const assistantSuggestions = document.getElementById('assistant-suggestions');
  const assistantSuggestionsList = document.getElementById('assistant-suggestions-list');
  const btnCloseBubble = document.getElementById('btn-close-bubble');

  // Modals & Toolbar Buttons
  const btnUndo = document.getElementById('btn-undo');
  const btnRedo = document.getElementById('btn-redo');
  const btnTemplates = document.getElementById('btn-templates');
  const modalTemplates = document.getElementById('modal-templates');
  const btnCloseTemplates = document.getElementById('btn-close-templates');
  const btnExportExcel = document.getElementById('btn-export-excel');
  const modalExport = document.getElementById('modal-export');
  const btnCloseExport = document.getElementById('btn-close-export');
  const btnDlXlsx = document.getElementById('btn-dl-xlsx');
  const btnDlCsv = document.getElementById('btn-dl-csv');
  const btnCopyClipboard = document.getElementById('btn-copy-clipboard');
  const fileImportInput = document.getElementById('file-import-input');
  const btnHelp = document.getElementById('btn-help');
  const modalHelp = document.getElementById('modal-help');
  const btnCloseHelp = document.getElementById('btn-close-help');
  const btnGotItHelp = document.getElementById('btn-got-it-help');

  // Quick Action Buttons
  const btnAddRowQuick = document.getElementById('btn-add-row-quick');
  const btnAddColQuick = document.getElementById('btn-add-col-quick');
  const btnAutoSum = document.getElementById('btn-auto-sum');
  const btnClearSheet = document.getElementById('btn-clear-sheet');
  const btnToggleContinuous = document.getElementById('btn-toggle-continuous');
  const labelContinuous = document.getElementById('label-continuous');
  const selectLanguage = document.getElementById('select-language');
  const btnToggleTts = document.getElementById('btn-toggle-tts');
  const iconTts = document.getElementById('icon-tts');

  // 2. Render Spreadsheet Grid
  function renderGrid() {
    sheetTitleInput.value = sheet.title;
    updateUndoRedoUI();

    if (sheet.rows.length === 0) {
      emptyState.classList.remove('hidden');
    } else {
      emptyState.classList.add('hidden');
    }

    let html = '';

    // Header Row
    html += '<thead class="sticky-header">';
    html += '<tr class="bg-slate-100 text-slate-700 font-semibold border-b border-slate-300">';
    html += '<th class="w-10 sm:w-12 py-2 px-1 text-center text-[10px] sm:text-xs text-slate-400 font-mono sticky-col border-r border-slate-200">#</th>';

    sheet.headers.forEach((header, colIdx) => {
      const colLetter = String.fromCharCode(65 + colIdx);
      html += `
        <th class="py-2 px-2 sm:px-3 text-left font-medium border-r border-slate-200 min-w-[110px] sm:min-w-[130px] group relative select-none">
          <div class="flex items-center justify-between">
            <span class="text-[10px] text-emerald-600 font-mono font-bold mr-1.5">${colLetter}</span>
            <span class="truncate flex-1 font-semibold text-slate-800 cursor-pointer hover:text-emerald-700" data-col-idx="${colIdx}" title="Click to rename header">${escapeHtml(header)}</span>
            <button class="opacity-0 group-hover:opacity-100 p-0.5 text-slate-400 hover:text-red-500 rounded transition" data-action="delete-col" data-col-idx="${colIdx}" title="Delete column">
              <i data-lucide="x" class="w-3 h-3"></i>
            </button>
          </div>
        </th>
      `;
    });
    html += '<th class="w-10 py-2 px-1 text-center bg-slate-100"></th>';
    html += '</tr></thead>';

    // Body Rows
    html += '<tbody class="divide-y divide-slate-200 font-normal">';
    sheet.rows.forEach((row, rowIdx) => {
      const isFormulaRow = row.some(cell => typeof cell === 'string' && cell.startsWith('='));
      const rowBgClass = isFormulaRow ? 'bg-emerald-50/40 font-semibold' : 'hover:bg-slate-50/70';

      html += `<tr class="${rowBgClass} transition-colors group">`;
      // Row Number & Delete button
      html += `
        <td class="py-1.5 px-1 text-center font-mono text-[11px] text-slate-400 sticky-col bg-slate-50/90 border-r border-slate-200 select-none">
          <span class="group-hover:hidden">${rowIdx + 1}</span>
          <button class="hidden group-hover:inline-flex items-center justify-center p-0.5 text-red-500 hover:text-red-700 row-action-btn" data-action="delete-row" data-row-idx="${rowIdx}" title="Delete row">
            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
          </button>
        </td>
      `;

      // Row Cells
      sheet.headers.forEach((_, colIdx) => {
        const rawVal = sheet.getCellValue(rowIdx, colIdx);
        const computedVal = sheet.getComputedValue(rowIdx, colIdx);
        const isSelected = sheet.selectedCell.row === rowIdx && sheet.selectedCell.col === colIdx;
        const selectedClass = isSelected ? 'cell-selected' : '';
        const isError = typeof computedVal === 'string' && (computedVal.startsWith('#') || computedVal.includes('ERR'));
        const errorTextClass = isError ? 'text-red-600 font-bold' : '';

        html += `
          <td class="py-2 px-2 sm:px-3 text-slate-800 border-r border-slate-200 cursor-pointer ${selectedClass} ${errorTextClass} transition-all truncate"
              data-row="${rowIdx}" 
              data-col="${colIdx}"
              title="Raw: ${escapeHtml(String(rawVal))}">
            ${escapeHtml(String(computedVal))}
          </td>
        `;
      });

      // Quick row duplicate button
      html += `
        <td class="py-1 px-1 text-center">
          <button class="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-emerald-600 rounded transition" data-action="dup-row" data-row-idx="${rowIdx}" title="Duplicate row">
            <i data-lucide="copy" class="w-3 h-3"></i>
          </button>
        </td>
      `;

      html += '</tr>';
    });

    html += '</tbody>';
    sheetTable.innerHTML = html;

    // Refresh icons
    if (window.lucide) {
      window.lucide.createIcons();
    }

    updateActiveCellDisplay();
  }

  // 3. Handle Voice Input & NLP Parsing with Error Replies
  function handleVoiceInput(transcript) {
    console.log('Spoken Transcript:', transcript);

    const sheetContext = {
      headers: sheet.headers,
      rowCount: sheet.rows.length,
      colCount: sheet.headers.length,
      rows: sheet.rows
    };

    // Parse transcript
    const result = parser.parse(transcript, sheetContext);
    console.log('Parser Result:', result);

    if (result.success) {
      // Execute recognized action
      executeVoiceAction(result);

      // Play success chime & speak confirmation
      voice.playSuccessSound();
      if (result.replyVoice) {
        voice.speak(result.replyVoice);
      }

      // Show assistant success bubble
      showAssistantReply({
        heard: transcript,
        reply: result.message || 'Action executed successfully.',
        isError: false,
        suggestions: []
      });
    } else {
      // Handle Voice Error / Unrecognized Command
      console.warn('Voice command error:', result.errorType, result.message);

      // Play error chime
      voice.playErrorSound();

      // Speak helpful voice error reply
      if (result.replyVoice) {
        voice.speak(result.replyVoice);
      }

      // Show assistant error bubble with suggestions
      showAssistantReply({
        heard: transcript,
        reply: result.replyVoice || result.message,
        isError: true,
        suggestions: result.suggestions || []
      });
    }

    renderGrid();
  }

  /**
   * Executes spreadsheet operations from parsed voice command.
   */
  function executeVoiceAction(result) {
    switch (result.action) {
      case 'ADD_ROW':
        sheet.addRow(result.data.values);
        sheet.selectedCell = { row: sheet.rows.length - 1, col: 0 };
        break;

      case 'SET_CELL':
        const { row, col, value } = result.data;
        sheet.setCellValue(row, col, value);
        sheet.selectedCell = { row, col };
        break;

      case 'SET_HEADERS':
        sheet.setHeaders(result.data.headers);
        break;

      case 'RENAME_COLUMN':
        sheet.renameColumn(result.data.colIndex, result.data.newName);
        break;

      case 'ADD_COLUMN':
        sheet.addColumn(result.data.name);
        break;

      case 'DELETE_COLUMN':
        sheet.deleteColumn(result.data.colIndex);
        break;

      case 'DELETE_ROW':
        sheet.deleteRow(result.data.rowIndex);
        break;

      case 'ADD_FORMULA_ROW':
        const formulaRow = new Array(sheet.headers.length).fill('');
        formulaRow[0] = result.data.label;
        formulaRow[result.data.colIndex] = result.data.formula;
        sheet.addRow(formulaRow);
        sheet.selectedCell = { row: sheet.rows.length - 1, col: result.data.colIndex };
        break;

      case 'CLEAR_SHEET':
        sheet.clearRows();
        break;

      case 'UNDO':
        sheet.undo();
        break;

      case 'REDO':
        sheet.redo();
        break;

      case 'EXPORT_EXCEL':
        SheetExporter.exportToExcel(sheet);
        triggerConfetti();
        break;

      case 'EXPORT_CSV':
        SheetExporter.exportToCSV(sheet);
        break;

      case 'SHOW_HELP':
        modalHelp.classList.remove('hidden');
        break;

      case 'READ_SHEET':
      case 'READ_ROW':
        // Voice readout is handled by replyVoice in parser
        break;
    }
  }

  /**
   * Displays the Assistant Voice Reply & Error Bubble with actionable suggestions.
   */
  function showAssistantReply({ heard, reply, isError, suggestions }) {
    assistantBubble.classList.remove('hidden');
    assistantHeardText.textContent = `Heard: "${heard}"`;
    assistantReplyText.textContent = reply;

    if (isError) {
      assistantReplyText.className = 'text-xs sm:text-sm font-medium text-rose-400';
      assistantIcon.className = 'w-6 h-6 rounded-full bg-rose-500 text-white flex items-center justify-center flex-shrink-0';
      assistantIcon.innerHTML = '<i data-lucide="alert-circle" class="w-3.5 h-3.5"></i>';
    } else {
      assistantReplyText.className = 'text-xs sm:text-sm font-medium text-emerald-300';
      assistantIcon.className = 'w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center flex-shrink-0';
      assistantIcon.innerHTML = '<i data-lucide="check" class="w-3.5 h-3.5"></i>';
    }

    // Render suggestions
    if (suggestions && suggestions.length > 0) {
      assistantSuggestions.classList.remove('hidden');
      assistantSuggestionsList.innerHTML = suggestions.map(s => `
        <button class="suggestion-chip text-[11px] bg-slate-800 hover:bg-emerald-800 text-slate-200 px-2 py-0.5 rounded-lg border border-slate-700 transition" data-command="${escapeHtml(s)}">
          ${escapeHtml(s)}
        </button>
      `).join('');
    } else {
      assistantSuggestions.classList.add('hidden');
    }

    if (window.lucide) {
      window.lucide.createIcons();
    }
  }

  function handleVoiceError(err) {
    liveTranscript.textContent = err.message || 'Microphone error';
    updateVoiceStatusUI({ status: 'idle', message: 'Tap microphone to speak' });
  }

  function updateVoiceStatusUI(state) {
    if (state.status === 'listening') {
      btnMic.classList.add('mic-active', 'bg-red-600', 'hover:bg-red-700', 'ring-4', 'ring-red-200');
      btnMic.classList.remove('bg-emerald-600', 'hover:bg-emerald-700');
      audioWaveBars.classList.remove('hidden');
      audioWaveBars.classList.add('flex');
      liveTranscript.textContent = 'Listening... Speak your command';
      liveTranscript.classList.add('text-red-600', 'font-semibold');
    } else {
      btnMic.classList.remove('mic-active', 'bg-red-600', 'hover:bg-red-700', 'ring-4', 'ring-red-200');
      btnMic.classList.add('bg-emerald-600', 'hover:bg-emerald-700');
      audioWaveBars.classList.add('hidden');
      audioWaveBars.classList.remove('flex');
      liveTranscript.textContent = 'Tap microphone to speak';
      liveTranscript.classList.remove('text-red-600', 'font-semibold');
    }
  }

  function updateInterimUI(interim) {
    liveTranscript.textContent = `"${interim}..."`;
  }

  function updateActiveCellDisplay() {
    const { row, col } = sheet.selectedCell;
    const colLetter = String.fromCharCode(65 + col);
    const cellNotation = `${colLetter}${row + 1}`;
    activeCellBadge.textContent = cellNotation;

    const rawVal = sheet.getCellValue(row, col);
    formulaBarInput.value = rawVal;
  }

  function updateUndoRedoUI() {
    btnUndo.disabled = sheet.undoStack.length <= 1;
    btnRedo.disabled = sheet.redoStack.length === 0;
  }

  // 4. User Interaction & Event Listeners

  // Microphone toggle button
  btnMic.addEventListener('click', () => {
    voice.toggle();
  });

  // Table cell click selection & inline editing
  sheetTable.addEventListener('click', (e) => {
    const td = e.target.closest('td[data-row]');
    if (td) {
      const row = parseInt(td.getAttribute('data-row'), 10);
      const col = parseInt(td.getAttribute('data-col'), 10);
      sheet.selectedCell = { row, col };
      renderGrid();
    }

    // Row delete button
    const btnDeleteRow = e.target.closest('[data-action="delete-row"]');
    if (btnDeleteRow) {
      const rowIdx = parseInt(btnDeleteRow.getAttribute('data-row-idx'), 10);
      sheet.deleteRow(rowIdx);
      renderGrid();
    }

    // Duplicate row button
    const btnDupRow = e.target.closest('[data-action="dup-row"]');
    if (btnDupRow) {
      const rowIdx = parseInt(btnDupRow.getAttribute('data-row-idx'), 10);
      const rowData = [...sheet.rows[rowIdx]];
      sheet.insertRow(rowIdx + 1, rowData);
      renderGrid();
    }

    // Header rename on click
    const headerSpan = e.target.closest('span[data-col-idx]');
    if (headerSpan) {
      const colIdx = parseInt(headerSpan.getAttribute('data-col-idx'), 10);
      const current = sheet.headers[colIdx];
      const newName = prompt(`Rename column ${colIdx + 1}:`, current);
      if (newName && newName.trim() !== '') {
        sheet.renameColumn(colIdx, newName.trim());
        renderGrid();
      }
    }

    // Delete column button
    const btnDeleteCol = e.target.closest('[data-action="delete-col"]');
    if (btnDeleteCol) {
      const colIdx = parseInt(btnDeleteCol.getAttribute('data-col-idx'), 10);
      if (sheet.headers.length <= 1) {
        alert('Cannot delete the only column.');
        return;
      }
      if (confirm(`Delete column "${sheet.headers[colIdx]}"?`)) {
        sheet.deleteColumn(colIdx);
        renderGrid();
      }
    }
  });

  // Cell Double-Click / Touch inline editing
  sheetTable.addEventListener('dblclick', (e) => {
    const td = e.target.closest('td[data-row]');
    if (!td) return;

    const row = parseInt(td.getAttribute('data-row'), 10);
    const col = parseInt(td.getAttribute('data-col'), 10);
    const currentValue = sheet.getCellValue(row, col);

    td.innerHTML = `<input type="text" class="w-full h-full bg-white border border-emerald-500 rounded px-1.5 py-0.5 text-xs sm:text-sm focus:outline-none" value="${escapeHtml(String(currentValue))}" />`;
    const input = td.querySelector('input');
    input.focus();
    input.select();

    function finishEdit() {
      sheet.setCellValue(row, col, input.value);
      renderGrid();
    }

    input.addEventListener('blur', finishEdit);
    input.addEventListener('keydown', (ke) => {
      if (ke.key === 'Enter') {
        finishEdit();
      } else if (ke.key === 'Escape') {
        renderGrid();
      }
    });
  });

  // Formula bar input updates
  formulaBarInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const { row, col } = sheet.selectedCell;
      sheet.setCellValue(row, col, formulaBarInput.value);
      renderGrid();
      formulaBarInput.blur();
    }
  });

  // Title input change
  sheetTitleInput.addEventListener('change', () => {
    sheet.title = sheetTitleInput.value.trim() || 'Untitled Sheet';
    sheet.saveToLocalStorage();
  });

  // Quick Action Toolbar buttons
  btnAddRowQuick.addEventListener('click', () => {
    sheet.addRow(new Array(sheet.headers.length).fill(''));
    sheet.selectedCell = { row: sheet.rows.length - 1, col: 0 };
    renderGrid();
  });

  btnAddColQuick.addEventListener('click', () => {
    const name = prompt('New column name:', `Col ${sheet.headers.length + 1}`);
    if (name) {
      sheet.addColumn(name.trim());
      renderGrid();
    }
  });

  btnAutoSum.addEventListener('click', () => {
    const col = sheet.selectedCell.col;
    if (sheet.rows.length === 0) {
      alert('Add some data rows first to calculate sum.');
      return;
    }
    const colLetter = String.fromCharCode(65 + col);
    const formula = `=SUM(${colLetter}1:${colLetter}${sheet.rows.length})`;
    const rowValues = new Array(sheet.headers.length).fill('');
    rowValues[0] = `Total ${sheet.headers[col]}`;
    rowValues[col] = formula;
    sheet.addRow(rowValues);
    sheet.selectedCell = { row: sheet.rows.length - 1, col };
    renderGrid();
  });

  btnClearSheet.addEventListener('click', () => {
    if (sheet.rows.length === 0) return;
    if (confirm('Clear all rows from the spreadsheet?')) {
      sheet.clearRows();
      renderGrid();
    }
  });

  // Undo & Redo buttons
  btnUndo.addEventListener('click', () => {
    sheet.undo();
    renderGrid();
  });

  btnRedo.addEventListener('click', () => {
    sheet.redo();
    renderGrid();
  });

  // Voice Suggestion Chips & Assistant Bubble suggestions
  document.addEventListener('click', (e) => {
    const chip = e.target.closest('.voice-chip') || e.target.closest('.suggestion-chip');
    if (chip) {
      const command = chip.getAttribute('data-command');
      if (command) {
        handleVoiceInput(command);
      }
    }
  });

  btnCloseBubble.addEventListener('click', () => {
    assistantBubble.classList.add('hidden');
  });

  // Continuous listening toggle
  btnToggleContinuous.addEventListener('click', () => {
    const isCont = !voice.continuous;
    voice.setContinuous(isCont);
    if (isCont) {
      btnToggleContinuous.classList.add('bg-emerald-100', 'text-emerald-800');
      labelContinuous.textContent = 'Continuous';
    } else {
      btnToggleContinuous.classList.remove('bg-emerald-100', 'text-emerald-800');
      labelContinuous.textContent = 'Single';
    }
  });

  // Language change
  selectLanguage.addEventListener('change', () => {
    voice.setLanguage(selectLanguage.value);
  });

  // TTS Voice mute toggle
  btnToggleTts.addEventListener('click', () => {
    voice.voiceFeedbackEnabled = !voice.voiceFeedbackEnabled;
    if (voice.voiceFeedbackEnabled) {
      iconTts.setAttribute('data-lucide', 'volume-2');
      iconTts.className = 'w-5 h-5 text-emerald-600';
    } else {
      iconTts.setAttribute('data-lucide', 'volume-x');
      iconTts.className = 'w-5 h-5 text-slate-400';
      voice.stopSpeaking();
    }
    if (window.lucide) window.lucide.createIcons();
  });

  // Modals (Help, Templates, Export)
  btnHelp.addEventListener('click', () => modalHelp.classList.remove('hidden'));
  btnCloseHelp.addEventListener('click', () => modalHelp.classList.add('hidden'));
  btnGotItHelp.addEventListener('click', () => modalHelp.classList.add('hidden'));

  btnTemplates.addEventListener('click', () => modalTemplates.classList.remove('hidden'));
  btnCloseTemplates.addEventListener('click', () => modalTemplates.classList.add('hidden'));

  document.querySelectorAll('.template-card').forEach(card => {
    card.addEventListener('click', () => {
      const tKey = card.getAttribute('data-template');
      sheet.loadTemplate(tKey);
      modalTemplates.classList.add('hidden');
      renderGrid();
    });
  });

  btnExportExcel.addEventListener('click', () => modalExport.classList.remove('hidden'));
  btnCloseExport.addEventListener('click', () => modalExport.classList.add('hidden'));

  btnDlXlsx.addEventListener('click', () => {
    SheetExporter.exportToExcel(sheet);
    modalExport.classList.add('hidden');
    triggerConfetti();
  });

  btnDlCsv.addEventListener('click', () => {
    SheetExporter.exportToCSV(sheet);
    modalExport.classList.add('hidden');
  });

  btnCopyClipboard.addEventListener('click', async () => {
    const ok = await SheetExporter.copyToClipboard(sheet);
    modalExport.classList.add('hidden');
    if (ok) {
      alert('Table copied to clipboard! You can paste it into Excel or Google Sheets.');
    }
  });

  // File Import handler
  fileImportInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (file) {
      try {
        await SheetExporter.importFile(file, sheet);
        renderGrid();
        alert(`Successfully imported "${file.name}"!`);
      } catch (err) {
        alert(`Failed to import file: ${err.message}`);
      }
    }
    fileImportInput.value = '';
  });

  // Keyboard navigation (Arrow keys, Tab, Enter)
  document.addEventListener('keydown', (e) => {
    if (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'SELECT') {
      return;
    }

    const { row, col } = sheet.selectedCell;
    if (e.key === 'ArrowUp' && row > 0) {
      sheet.selectedCell.row = row - 1;
      renderGrid();
      e.preventDefault();
    } else if (e.key === 'ArrowDown' && row < sheet.rows.length - 1) {
      sheet.selectedCell.row = row + 1;
      renderGrid();
      e.preventDefault();
    } else if (e.key === 'ArrowLeft' && col > 0) {
      sheet.selectedCell.col = col - 1;
      renderGrid();
      e.preventDefault();
    } else if (e.key === 'ArrowRight' && col < sheet.headers.length - 1) {
      sheet.selectedCell.col = col + 1;
      renderGrid();
      e.preventDefault();
    } else if (e.key === 'Tab') {
      if (col < sheet.headers.length - 1) {
        sheet.selectedCell.col = col + 1;
      } else if (row < sheet.rows.length - 1) {
        sheet.selectedCell.row = row + 1;
        sheet.selectedCell.col = 0;
      }
      renderGrid();
      e.preventDefault();
    } else if (e.key === 'Enter') {
      if (row < sheet.rows.length - 1) {
        sheet.selectedCell.row = row + 1;
      } else {
        sheet.addRow(new Array(sheet.headers.length).fill(''));
        sheet.selectedCell.row = sheet.rows.length - 1;
      }
      renderGrid();
      e.preventDefault();
    }
  });

  // Helper utils
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function triggerConfetti() {
    if (typeof confetti === 'function') {
      confetti({
        particleCount: 70,
        spread: 60,
        origin: { y: 0.75 }
      });
    }
  }

  // Initial Grid Render
  renderGrid();
});
