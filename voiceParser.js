/**
 * VoiceParser.js
 * Intelligent NLP parser for Voice-to-Excel spreadsheet commands.
 * Handles row insertion, cell editing, column renaming, formulas, table management,
 * and comprehensive error diagnostics with suggested corrections.
 */

class VoiceParser {
  constructor() {
    this.columnLetterMap = {
      'a': 0, 'b': 1, 'c': 2, 'd': 3, 'e': 4, 'f': 5, 'g': 6, 'h': 7, 'i': 8, 'j': 9,
      'k': 10, 'l': 11, 'm': 12, 'n': 13, 'o': 14, 'p': 15, 'q': 16, 'r': 17, 's': 18, 't': 19
    };
    this.numberWords = {
      'zero': 0, 'one': 1, 'two': 2, 'to': 2, 'too': 2, 'three': 3, 'four': 4, 'for': 4,
      'five': 5, 'six': 6, 'seven': 7, 'eight': 8, 'ate': 8, 'nine': 9, 'ten': 10,
      'eleven': 11, 'twelve': 12, 'thirteen': 13, 'fourteen': 14, 'fifteen': 15,
      'sixteen': 16, 'seventeen': 17, 'eighteen': 18, 'nineteen': 19, 'twenty': 20,
      'thirty': 30, 'forty': 40, 'fifty': 50, 'sixty': 60, 'seventy': 70, 'eighty': 80, 'ninety': 90,
      'hundred': 100, 'thousand': 1000
    };
  }

  /**
   * Main entry point to parse a voice transcript into an executable action or an error diagnostic.
   * @param {string} transcript - The raw speech transcript from Web Speech API.
   * @param {Object} sheetContext - The current spreadsheet state (headers, rows count, cols count, data).
   * @returns {Object} Result object with { success, action, data, message, replyVoice, suggestions }
   */
  parse(transcript, sheetContext = { headers: ['A', 'B', 'C', 'D'], rowCount: 0, colCount: 4, rows: [] }) {
    if (!transcript || typeof transcript !== 'string' || transcript.trim() === '') {
      return {
        success: false,
        errorType: 'EMPTY_SPEECH',
        message: 'No speech detected.',
        replyVoice: "I couldn't hear any speech. Please tap the microphone and speak your command.",
        suggestions: ["Add row Apples, 10, $5", "Set A1 to Budget", "Help"]
      };
    }

    const raw = transcript.trim();
    const clean = raw.toLowerCase().replace(/[.,?!]+$/, '').trim();

    // 1. HELP COMMANDS
    if (clean === 'help' || clean.includes('what can i say') || clean.includes('show commands') || clean.includes('voice help')) {
      return {
        success: true,
        action: 'SHOW_HELP',
        message: 'Opened voice commands guide.',
        replyVoice: "Here are all the voice commands you can use. You can add rows, edit cells, calculate sums, and export to Excel."
      };
    }

    // 2. UNDO & REDO
    if (clean === 'undo' || clean === 'undo that' || clean === 'go back') {
      return {
        success: true,
        action: 'UNDO',
        message: 'Undid last change.',
        replyVoice: "Undone."
      };
    }
    if (clean === 'redo' || clean === 'redo that') {
      return {
        success: true,
        action: 'REDO',
        message: 'Redid last change.',
        replyVoice: "Redone."
      };
    }

    // 3. EXPORT & DOWNLOAD COMMANDS
    if (clean.includes('download excel') || clean.includes('export excel') || clean.includes('save excel') || clean.includes('download sheet') || clean.includes('export to excel')) {
      return {
        success: true,
        action: 'EXPORT_EXCEL',
        message: 'Downloading Excel (.xlsx) file...',
        replyVoice: "Downloading your Excel spreadsheet now."
      };
    }
    if (clean.includes('download csv') || clean.includes('export csv') || clean.includes('save csv')) {
      return {
        success: true,
        action: 'EXPORT_CSV',
        message: 'Downloading CSV file...',
        replyVoice: "Downloading your CSV file now."
      };
    }

    // 4. CLEAR SHEET / RESET
    if (clean === 'clear sheet' || clean === 'clear table' || clean === 'reset table' || clean === 'reset sheet' || clean === 'delete all rows' || clean === 'empty sheet') {
      return {
        success: true,
        action: 'CLEAR_SHEET',
        message: 'Cleared all rows.',
        replyVoice: "All sheet rows have been cleared."
      };
    }

    // 5. READ SHEET / READ ROW (Speech Feedback)
    if (clean === 'read sheet' || clean === 'read all rows' || clean === 'read table' || clean === 'speak sheet') {
      return {
        success: true,
        action: 'READ_SHEET',
        message: 'Reading sheet aloud...',
        replyVoice: this._generateSheetSummary(sheetContext)
      };
    }
    const readRowMatch = clean.match(/^(?:read|speak|say)\s+row\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)/i);
    if (readRowMatch) {
      const rowNum = this._parseNumber(readRowMatch[1]);
      if (rowNum < 1 || rowNum > sheetContext.rowCount) {
        return {
          success: false,
          errorType: 'ROW_OUT_OF_BOUNDS',
          message: `Cannot read row ${rowNum}. Total rows: ${sheetContext.rowCount}.`,
          replyVoice: `Row ${rowNum} does not exist. Your sheet currently has ${sheetContext.rowCount} rows.`,
          suggestions: sheetContext.rowCount > 0 ? [`Read row 1`, `Read row ${sheetContext.rowCount}`] : [`Add row Milk, 2, 50`]
        };
      }
      return {
        success: true,
        action: 'READ_ROW',
        data: { rowIndex: rowNum - 1 },
        message: `Reading row ${rowNum}...`,
        replyVoice: this._generateRowSummary(sheetContext, rowNum - 1)
      };
    }

    // 6. DELETE ROW COMMANDS
    const deleteRowMatch = clean.match(/^(?:delete|remove)\s+(?:the\s+)?(?:row\s+(\d+|[a-z]+)|last\s+row)/i);
    if (deleteRowMatch) {
      if (clean.includes('last row')) {
        if (sheetContext.rowCount === 0) {
          return {
            success: false,
            errorType: 'EMPTY_SHEET',
            message: 'Sheet is already empty. No rows to delete.',
            replyVoice: "The sheet is already empty. There are no rows to delete.",
            suggestions: ["Add row Apples, 10, $5", "Add row Coffee, 2, $4"]
          };
        }
        return {
          success: true,
          action: 'DELETE_ROW',
          data: { rowIndex: sheetContext.rowCount - 1 },
          message: `Deleted last row (${sheetContext.rowCount}).`,
          replyVoice: `Deleted last row.`
        };
      }

      const rowTarget = deleteRowMatch[1];
      const rowNum = this._parseNumber(rowTarget);
      if (isNaN(rowNum) || rowNum < 1 || rowNum > sheetContext.rowCount) {
        return {
          success: false,
          errorType: 'INVALID_ROW_DELETE',
          message: `Row ${rowTarget} does not exist. Total rows: ${sheetContext.rowCount}.`,
          replyVoice: `Row ${rowTarget} does not exist. Your sheet has ${sheetContext.rowCount} rows. Try saying "Delete row 1" or "Delete last row".`,
          suggestions: sheetContext.rowCount > 0 ? [`Delete row 1`, `Delete row ${sheetContext.rowCount}`, `Delete last row`] : [`Add row Item, 10`]
        };
      }
      return {
        success: true,
        action: 'DELETE_ROW',
        data: { rowIndex: rowNum - 1 },
        message: `Deleted row ${rowNum}.`,
        replyVoice: `Deleted row ${rowNum}.`
      };
    }

    // 7. ADD / INSERT COLUMN COMMANDS
    const addColMatch = clean.match(/^(?:add|insert|create)\s+column\s+(?:named\s+|called\s+)?(.+)/i);
    if (addColMatch) {
      const colName = this._capitalizeWords(addColMatch[1].trim());
      return {
        success: true,
        action: 'ADD_COLUMN',
        data: { name: colName },
        message: `Added new column "${colName}".`,
        replyVoice: `Added new column named ${colName}.`
      };
    }

    // 8. DELETE COLUMN COMMANDS
    const deleteColMatch = clean.match(/^(?:delete|remove)\s+column\s+(.+)/i);
    if (deleteColMatch) {
      const target = deleteColMatch[1].trim();
      const colIdx = this._resolveColumnIndex(target, sheetContext);
      if (colIdx === -1) {
        return {
          success: false,
          errorType: 'COLUMN_NOT_FOUND',
          message: `Column "${target}" not found. Available columns: ${sheetContext.headers.join(', ')}`,
          replyVoice: `I couldn't find column ${target}. Available columns are: ${sheetContext.headers.join(', ')}.`,
          suggestions: sheetContext.headers.map(h => `Delete column ${h}`)
        };
      }
      if (sheetContext.colCount <= 1) {
        return {
          success: false,
          errorType: 'CANNOT_DELETE_LAST_COLUMN',
          message: 'Cannot delete the only remaining column.',
          replyVoice: "You cannot delete the only column in the sheet.",
          suggestions: [`Add column NewHeader`, `Clear sheet`]
        };
      }
      const colName = sheetContext.headers[colIdx];
      return {
        success: true,
        action: 'DELETE_COLUMN',
        data: { colIndex: colIdx },
        message: `Deleted column "${colName}".`,
        replyVoice: `Deleted column ${colName}.`
      };
    }

    // 9. SET HEADERS / RENAME COLUMN COMMANDS
    const setHeadersMatch = clean.match(/^(?:set|change|create)\s+(?:the\s+)?(?:headers?|column names?)\s+(?:to\s+)?(.+)/i);
    if (setHeadersMatch) {
      const headersList = this._splitValues(setHeadersMatch[1]);
      if (headersList.length === 0) {
        return {
          success: false,
          errorType: 'INVALID_HEADERS',
          message: 'Please specify the column header names separated by commas or spaces.',
          replyVoice: "Please tell me the column names, for example: 'Set headers Item, Quantity, Price, Total'.",
          suggestions: ["Set headers Item, Qty, Price, Total", "Set headers Date, Description, Amount"]
        };
      }
      return {
        success: true,
        action: 'SET_HEADERS',
        data: { headers: headersList.map(h => this._capitalizeWords(h)) },
        message: `Updated column headers to: ${headersList.join(', ')}`,
        replyVoice: `Updated table headers to ${headersList.join(', ')}.`
      };
    }

    const renameColMatch = clean.match(/^rename\s+column\s+(.+?)\s+to\s+(.+)/i);
    if (renameColMatch) {
      const target = renameColMatch[1].trim();
      const newName = this._capitalizeWords(renameColMatch[2].trim());
      const colIdx = this._resolveColumnIndex(target, sheetContext);
      if (colIdx === -1) {
        return {
          success: false,
          errorType: 'COLUMN_NOT_FOUND',
          message: `Column "${target}" not found.`,
          replyVoice: `Column ${target} does not exist. Available columns are ${sheetContext.headers.join(', ')}.`,
          suggestions: sheetContext.headers.map(h => `Rename column ${h} to ${newName}`)
        };
      }
      return {
        success: true,
        action: 'RENAME_COLUMN',
        data: { colIndex: colIdx, newName },
        message: `Renamed column ${colIdx + 1} to "${newName}".`,
        replyVoice: `Renamed column to ${newName}.`
      };
    }

    // 10. FORMULA CALCULATIONS (SUM, AVERAGE, MIN, MAX, COUNT)
    const formulaMatch = clean.match(/^(?:calculate|sum|add|average|avg|count|min|max|total)\s+(?:up\s+)?(?:the\s+)?(?:of\s+)?(?:column\s+)?(.+)/i);
    if (formulaMatch && (clean.startsWith('sum') || clean.startsWith('calculate') || clean.startsWith('total') || clean.startsWith('average') || clean.startsWith('avg') || clean.startsWith('count') || clean.startsWith('min') || clean.startsWith('max'))) {
      let func = 'SUM';
      if (clean.includes('average') || clean.includes('avg')) func = 'AVERAGE';
      else if (clean.includes('count')) func = 'COUNT';
      else if (clean.includes('min')) func = 'MIN';
      else if (clean.includes('max')) func = 'MAX';

      let targetColStr = formulaMatch[1].replace(/^(?:the\s+)?(?:sum\s+)?(?:total\s+)?(?:of\s+)?(?:column\s+)?/i, '').trim();
      const colIdx = this._resolveColumnIndex(targetColStr, sheetContext);

      if (colIdx === -1) {
        return {
          success: false,
          errorType: 'FORMULA_COLUMN_INVALID',
          message: `Cannot calculate formula: Column "${targetColStr}" was not found.`,
          replyVoice: `I couldn't find column ${targetColStr} to calculate. Please specify one of: ${sheetContext.headers.join(', ')}.`,
          suggestions: sheetContext.headers.map(h => `Sum column ${h}`)
        };
      }

      if (sheetContext.rowCount === 0) {
        return {
          success: false,
          errorType: 'NO_DATA_FOR_FORMULA',
          message: 'No data rows to calculate on. Add some rows first.',
          replyVoice: `There are no data rows to calculate ${func}. Add some rows with numbers first.`,
          suggestions: ["Add row Apples, 10, 50", "Add row Oranges, 5, 25"]
        };
      }

      const colLetter = this._getColLetter(colIdx);
      const colName = sheetContext.headers[colIdx];
      const formula = `=${func}(${colLetter}2:${colLetter}${sheetContext.rowCount + 1})`;

      return {
        success: true,
        action: 'ADD_FORMULA_ROW',
        data: {
          colIndex: colIdx,
          func: func,
          formula: formula,
          label: `Total ${colName}`
        },
        message: `Calculated ${func} for ${colName} (${formula})`,
        replyVoice: `Calculated ${func.toLowerCase()} for ${colName}. Added total row.`
      };
    }

    // 11. SET CELL VALUE COMMANDS (e.g., "Set A1 to 100", "Put Banana in B3", "Write 50 in C2")
    const setCellRegex = /^(?:set|put|write|change|enter|update)\s+(?:cell\s+)?([a-z]\d+|[a-z]\s+\d+)\s+(?:to|as|value|is|=|in|with)\s+(.+)/i;
    const putInCellRegex = /^(?:put|write|enter|set)\s+(.+?)\s+(?:in|into|to|at)\s+(?:cell\s+)?([a-z]\d+|[a-z]\s+\d+)/i;

    let cellRef = null;
    let cellValue = null;

    let m = clean.match(setCellRegex);
    if (m) {
      cellRef = m[1].replace(/\s+/g, '').toUpperCase();
      cellValue = m[2].trim();
    } else {
      m = clean.match(putInCellRegex);
      if (m) {
        cellValue = m[1].trim();
        cellRef = m[2].replace(/\s+/g, '').toUpperCase();
      }
    }

    if (cellRef && cellValue !== null) {
      const parsedPos = this._parseCellRef(cellRef);
      if (!parsedPos) {
        return {
          success: false,
          errorType: 'INVALID_CELL_REFERENCE',
          message: `Invalid cell coordinate "${cellRef}". Example format: A1, B2, C3.`,
          replyVoice: `Cell ${cellRef} is not a valid coordinate. Try saying "Set A1 to 500" or "Set B2 to Milk".`,
          suggestions: ["Set A1 to Product", "Set B2 to 100", "Set C3 to 50"]
        };
      }

      cellValue = this._cleanCellValue(cellValue);

      return {
        success: true,
        action: 'SET_CELL',
        data: {
          col: parsedPos.col,
          row: parsedPos.row,
          cellRef: cellRef,
          value: cellValue
        },
        message: `Set cell ${cellRef} to "${cellValue}".`,
        replyVoice: `Updated cell ${cellRef} to ${cellValue}.`
      };
    }

    // 12. ADD ROW COMMANDS (e.g. "Add row Apple, 10, 50" or "New row Milk 2 30" or "Row Banana 5")
    const addRowRegex = /^(?:add\s+row|new\s+row|insert\s+row|add\s+entry|enter\s+row|row)\s*(.*)/i;
    const addRowMatch = clean.match(addRowRegex);

    if (addRowMatch) {
      const valuesStr = addRowMatch[1].trim();
      if (!valuesStr) {
        return {
          success: false,
          errorType: 'EMPTY_ROW_VALUES',
          message: 'No values provided for the new row.',
          replyVoice: "Please specify values for the row. For example, say 'Add row Apples, 10, $50'.",
          suggestions: ["Add row Apples, 10, 50", "Add row Milk, 2, 40", "Add row Coffee, 1, 15"]
        };
      }

      const values = this._splitValues(valuesStr);
      return {
        success: true,
        action: 'ADD_ROW',
        data: { values },
        message: `Added row with ${values.length} item(s): [${values.join(', ')}]`,
        replyVoice: `Added row: ${values.join(', ')}.`
      };
    }

    // 13. NATURAL DICTATION FALLBACK (e.g. user said "Milk, 2, 40" or "Bread 5 20")
    if (raw.includes(',') || raw.includes(';') || (clean.split(' ').length >= 2 && !clean.includes(' '))) {
      const values = this._splitValues(raw);
      if (values.length >= 2) {
        return {
          success: true,
          action: 'ADD_ROW',
          data: { values },
          message: `Detected row data: [${values.join(', ')}]`,
          replyVoice: `Added row: ${values.join(', ')}.`
        };
      }
    }

    // 14. COMPREHENSIVE UNRECOGNIZED ERROR DIAGNOSTICS & REPLIES
    return this._diagnoseUnrecognizedCommand(raw, clean, sheetContext);
  }

  /**
   * Generates helpful, intelligent error diagnosis when a command couldn't be parsed.
   */
  _diagnoseUnrecognizedCommand(raw, clean, sheetContext) {
    let suggestions = [
      "Add row Apples, 10, $5",
      "Set B2 to 100",
      "Sum column Price",
      "Delete row 2",
      "Download Excel"
    ];

    let replyVoice = "I didn't recognize that command.";
    let message = `Could not parse command: "${raw}"`;

    if (clean.includes('row') && !clean.includes('add') && !clean.includes('delete')) {
      replyVoice = `Did you mean to add or edit a row? You can say "Add row Apples, 5, 20" or "Delete row 1".`;
      suggestions = ["Add row Apples, 5, 20", "Delete row 1", "Read row 1"];
    } else if (clean.includes('sum') || clean.includes('total') || clean.includes('add up') || clean.includes('calc')) {
      const lastHeader = sheetContext.headers && sheetContext.headers.length > 0 ? sheetContext.headers[sheetContext.headers.length - 1] : 'Price';
      replyVoice = `To calculate a column, say "Sum column ${lastHeader}" or "Average column B".`;
      suggestions = sheetContext.headers ? sheetContext.headers.map(h => `Sum column ${h}`) : ["Sum column Price"];
    } else if (clean.includes('column') || clean.includes('header')) {
      replyVoice = `To change columns, say "Set headers Item, Price, Qty" or "Add column Status" or "Rename column 1 to Name".`;
      suggestions = ["Set headers Item, Qty, Price, Total", "Add column Notes", "Rename column 1 to Product"];
    } else if (clean.includes('save') || clean.includes('excel') || clean.includes('file')) {
      replyVoice = `To save your sheet, say "Download Excel" or "Download CSV".`;
      suggestions = ["Download Excel", "Download CSV"];
    } else {
      replyVoice = `I heard "${raw}", but couldn't understand that command. Try saying "Add row Apples, 10, 50" or tap Help.`;
    }

    return {
      success: false,
      errorType: 'UNRECOGNIZED_COMMAND',
      rawInput: raw,
      message: message,
      replyVoice: replyVoice,
      suggestions: suggestions
    };
  }

  /**
   * Resolves a column reference (by name, letter A/B/C, or index 1/2/3).
   */
  _resolveColumnIndex(target, sheetContext) {
    if (!target) return -1;
    const t = target.toLowerCase().trim();

    // Check letter (e.g. "column A", "col b", "C")
    const letterMatch = t.match(/^(?:column\s+|col\s+)?([a-z])$/i);
    if (letterMatch) {
      const letter = letterMatch[1].toLowerCase();
      if (this.columnLetterMap[letter] !== undefined && this.columnLetterMap[letter] < sheetContext.colCount) {
        return this.columnLetterMap[letter];
      }
    }

    // Check number (e.g. "column 1", "column 2", "first column", "col 3")
    const numMatch = t.match(/^(?:column\s+|col\s+)?(\d+|first|second|third|fourth|fifth|one|two|three|four|five)$/i);
    if (numMatch) {
      const ordinals = { 'first': 1, 'second': 2, 'third': 3, 'fourth': 4, 'fifth': 5, 'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5 };
      let n = parseInt(numMatch[1], 10);
      if (isNaN(n) && ordinals[numMatch[1]]) {
        n = ordinals[numMatch[1]];
      }
      if (!isNaN(n) && n >= 1 && n <= sheetContext.colCount) {
        return n - 1;
      }
    }

    // Check matching header name (fuzzy or exact)
    for (let i = 0; i < sheetContext.headers.length; i++) {
      const h = (sheetContext.headers[i] || '').toLowerCase().trim();
      if (h === t || h.includes(t) || t.includes(h)) {
        return i;
      }
    }

    return -1;
  }

  /**
   * Parses standard cell notation like A1, B2, C10, etc.
   */
  _parseCellRef(ref) {
    const match = ref.toUpperCase().match(/^([A-Z])(\d+)$/);
    if (!match) return null;
    const colLetter = match[1].toLowerCase();
    const rowNum = parseInt(match[2], 10);
    if (this.columnLetterMap[colLetter] === undefined || isNaN(rowNum) || rowNum < 1) {
      return null;
    }
    return {
      col: this.columnLetterMap[colLetter],
      row: rowNum - 1 // 0-indexed for table body or row 0 = header if 1
    };
  }

  /**
   * Splits spoken list into structured array of values.
   * Handles "comma", "and", spaces, and currency signs cleanly.
   */
  _splitValues(text) {
    if (!text) return [];
    let processed = text
      .replace(/\s+comma\s+/gi, ', ')
      .replace(/,\s*/g, ', ')
      .replace(/\s+then\s+/gi, ', ')
      .replace(/\s+and\s+/gi, ', ');

    if (processed.includes(',')) {
      return processed.split(',').map(s => this._cleanCellValue(s.trim())).filter(s => s.length > 0);
    }

    const tokens = processed.split(/\s+/).filter(t => t.length > 0);
    if (tokens.length <= 4) {
      return tokens.map(t => this._cleanCellValue(t));
    }

    return [this._cleanCellValue(text.trim())];
  }

  _cleanCellValue(val) {
    if (!val) return '';
    let s = val.trim();
    if (this.numberWords[s.toLowerCase()] !== undefined) {
      return String(this.numberWords[s.toLowerCase()]);
    }
    if (/^\$?\d+(?:\.\d+)?$/.test(s) || /^₹?\d+(?:\.\d+)?$/.test(s)) {
      return s;
    }
    if (/^[a-z]/i.test(s) && !s.startsWith('=')) {
      return s.charAt(0).toUpperCase() + s.slice(1);
    }
    return s;
  }

  _capitalizeWords(str) {
    if (!str) return '';
    return str.replace(/\b\w/g, l => l.toUpperCase());
  }

  _parseNumber(val) {
    if (!val) return NaN;
    const n = parseInt(val, 10);
    if (!isNaN(n)) return n;
    const lower = val.toLowerCase().trim();
    if (this.numberWords[lower] !== undefined) return this.numberWords[lower];
    return NaN;
  }

  _getColLetter(idx) {
    return String.fromCharCode(65 + idx);
  }

  _generateSheetSummary(context) {
    if (context.rowCount === 0) {
      return `The sheet currently has ${context.colCount} columns: ${context.headers.join(', ')}, but no data rows yet.`;
    }
    return `The sheet has ${context.rowCount} rows and ${context.colCount} columns: ${context.headers.join(', ')}.`;
  }

  _generateRowSummary(context, rowIndex) {
    if (!context.rows || !context.rows[rowIndex]) return "Row is empty.";
    const row = context.rows[rowIndex];
    const parts = [];
    context.headers.forEach((h, idx) => {
      const val = row[idx] !== undefined && row[idx] !== null && row[idx] !== '' ? row[idx] : 'empty';
      parts.push(`${h}: ${val}`);
    });
    return `Row ${rowIndex + 1} has ${parts.join(', ')}.`;
  }
}

if (typeof window !== 'undefined') {
  window.VoiceParser = VoiceParser;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = VoiceParser;
}
