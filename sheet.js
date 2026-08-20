/**
 * Sheet.js
 * Spreadsheet Data Model, Formula Calculation Engine, Undo/Redo,
 * and Mobile-Friendly Reactive Grid Renderer.
 */

class Spreadsheet {
  constructor(options = {}) {
    this.title = options.title || 'Untitled Sheet';
    this.headers = options.headers || ['Item', 'Quantity', 'Price', 'Total'];
    this.rows = options.rows || [];
    this.cellMeta = options.cellMeta || {}; // { "0,0": { bold: true, align: 'left', format: 'currency' } }
    this.selectedCell = { row: 0, col: 0 };
    this.isEditing = false;
    this.undoStack = [];
    this.redoStack = [];
    this.maxHistory = 40;
    this.onStateChange = options.onStateChange || (() => {});

    // Save initial state
    this.saveHistory(false);
  }

  /**
   * Pushes current state into undo stack.
   */
  saveHistory(triggerChange = true) {
    const snapshot = {
      title: this.title,
      headers: [...this.headers],
      rows: this.rows.map(r => [...r]),
      cellMeta: JSON.parse(JSON.stringify(this.cellMeta))
    };

    this.undoStack.push(snapshot);
    if (this.undoStack.length > this.maxHistory) {
      this.undoStack.shift();
    }
    this.redoStack = []; // Clear redo on new action

    if (triggerChange) {
      this.notify();
    }
  }

  undo() {
    if (this.undoStack.length <= 1) return false;
    const current = this.undoStack.pop();
    this.redoStack.push(current);
    const previous = this.undoStack[this.undoStack.length - 1];
    
    this.title = previous.title;
    this.headers = [...previous.headers];
    this.rows = previous.rows.map(r => [...r]);
    this.cellMeta = JSON.parse(JSON.stringify(previous.cellMeta));
    this.notify();
    return true;
  }

  redo() {
    if (this.redoStack.length === 0) return false;
    const next = this.redoStack.pop();
    this.undoStack.push(next);

    this.title = next.title;
    this.headers = [...next.headers];
    this.rows = next.rows.map(r => [...r]);
    this.cellMeta = JSON.parse(JSON.stringify(next.cellMeta));
    this.notify();
    return true;
  }

  notify() {
    this.saveToLocalStorage();
    this.onStateChange(this);
  }

  /**
   * Sets value of a specific cell (0-indexed).
   */
  setCellValue(row, col, value) {
    this._ensureBounds(row, col);
    this.rows[row][col] = value;
    this.saveHistory();
  }

  /**
   * Gets raw cell value.
   */
  getCellValue(row, col) {
    if (row < 0 || row >= this.rows.length || col < 0 || col >= this.headers.length) {
      return '';
    }
    return this.rows[row][col] !== undefined && this.rows[row][col] !== null ? this.rows[row][col] : '';
  }

  /**
   * Gets computed / evaluated cell display value.
   */
  getComputedValue(row, col, visited = new Set()) {
    const raw = this.getCellValue(row, col);
    if (typeof raw !== 'string' || !raw.startsWith('=')) {
      return raw;
    }

    const cellKey = `${row},${col}`;
    if (visited.has(cellKey)) {
      return '#CIRCULAR!';
    }
    visited.add(cellKey);

    return this.evaluateFormula(raw, visited);
  }

  /**
   * Adds a new row of data.
   */
  addRow(values = []) {
    const newRow = new Array(this.headers.length).fill('');
    for (let i = 0; i < this.headers.length; i++) {
      if (values[i] !== undefined) {
        newRow[i] = values[i];
      }
    }
    this.rows.push(newRow);
    this.saveHistory();
    return this.rows.length - 1;
  }

  /**
   * Inserts a row at specific index.
   */
  insertRow(index, values = []) {
    const newRow = new Array(this.headers.length).fill('');
    for (let i = 0; i < this.headers.length; i++) {
      if (values[i] !== undefined) newRow[i] = values[i];
    }
    const safeIdx = Math.max(0, Math.min(index, this.rows.length));
    this.rows.splice(safeIdx, 0, newRow);
    this.saveHistory();
  }

  /**
   * Deletes a row by index.
   */
  deleteRow(index) {
    if (index < 0 || index >= this.rows.length) return false;
    this.rows.splice(index, 1);
    this.saveHistory();
    return true;
  }

  /**
   * Adds a new column.
   */
  addColumn(name = null) {
    const colName = name || `Col ${this.headers.length + 1}`;
    this.headers.push(colName);
    this.rows.forEach(r => r.push(''));
    this.saveHistory();
  }

  /**
   * Deletes a column by index.
   */
  deleteColumn(colIndex) {
    if (colIndex < 0 || colIndex >= this.headers.length || this.headers.length <= 1) {
      return false;
    }
    this.headers.splice(colIndex, 1);
    this.rows.forEach(r => r.splice(colIndex, 1));
    this.saveHistory();
    return true;
  }

  /**
   * Sets all column headers.
   */
  setHeaders(newHeaders) {
    if (!newHeaders || newHeaders.length === 0) return;
    this.headers = [...newHeaders];
    // Adjust rows width
    this.rows.forEach(r => {
      while (r.length < this.headers.length) r.push('');
    });
    this.saveHistory();
  }

  /**
   * Renames a specific column.
   */
  renameColumn(colIndex, newName) {
    if (colIndex < 0 || colIndex >= this.headers.length || !newName) return false;
    this.headers[colIndex] = newName;
    this.saveHistory();
    return true;
  }

  /**
   * Clears all rows from the table.
   */
  clearRows() {
    this.rows = [];
    this.saveHistory();
  }

  /**
   * Resets entire sheet.
   */
  reset(headers = ['Item', 'Quantity', 'Price', 'Total']) {
    this.title = 'Untitled Sheet';
    this.headers = [...headers];
    this.rows = [];
    this.cellMeta = {};
    this.selectedCell = { row: 0, col: 0 };
    this.undoStack = [];
    this.redoStack = [];
    this.saveHistory();
  }

  /**
   * Loads a pre-built template.
   */
  loadTemplate(templateKey) {
    const templates = {
      blank: {
        title: 'Blank Sheet',
        headers: ['A', 'B', 'C', 'D'],
        rows: [
          ['', '', '', ''],
          ['', '', '', ''],
          ['', '', '', '']
        ]
      },
      expense: {
        title: 'Monthly Expenses',
        headers: ['Date', 'Category', 'Description', 'Amount ($)'],
        rows: [
          ['2026-08-01', 'Housing', 'Apartment Rent', '1200'],
          ['2026-08-03', 'Groceries', 'Supermarket', '145'],
          ['2026-08-05', 'Utilities', 'Electric & Internet', '90'],
          ['2026-08-10', 'Dining', 'Dinner with friends', '65'],
          ['Total', '', '', '=SUM(D1:D4)']
        ]
      },
      grocery: {
        title: 'Grocery List',
        headers: ['Item', 'Quantity', 'Est. Price ($)', 'Total ($)'],
        rows: [
          ['Apples (Honeycrisp)', '6', '1.50', '=B1*C1'],
          ['Organic Milk (1L)', '2', '3.80', '=B2*C2'],
          ['Whole Wheat Bread', '1', '2.50', '=B3*C3'],
          ['Eggs (12 Pack)', '1', '4.20', '=B4*C4'],
          ['Total', '', '', '=SUM(D1:D4)']
        ]
      },
      inventory: {
        title: 'Store Inventory',
        headers: ['SKU / Item', 'Stock Qty', 'Unit Cost ($)', 'Total Value ($)'],
        rows: [
          ['Wireless Mouse M1', '45', '18.50', '=B1*C1'],
          ['Mechanical Keyboard K2', '20', '55.00', '=B2*C2'],
          ['USB-C Hub 7-in-1', '35', '24.00', '=B3*C3'],
          ['HD Webcam 1080p', '15', '42.00', '=B4*C4'],
          ['Total Inventory Value', '', '', '=SUM(D1:D4)']
        ]
      },
      attendance: {
        title: 'Daily Attendance',
        headers: ['Name', 'Role', 'Status', 'Notes'],
        rows: [
          ['Alex Rivera', 'Designer', 'Present', 'On-time'],
          ['Sarah Chen', 'Developer', 'Present', 'Remote'],
          ['David Kim', 'Manager', 'Present', 'In-office'],
          ['Maria Garcia', 'QA Lead', 'Leave', 'Sick leave']
        ]
      }
    };

    const t = templates[templateKey] || templates.blank;
    this.title = t.title;
    this.headers = [...t.headers];
    this.rows = t.rows.map(r => [...r]);
    this.cellMeta = {};
    this.selectedCell = { row: 0, col: 0 };
    this.saveHistory();
  }

  /**
   * Evaluates Excel formulas like =SUM(A1:A5), =AVERAGE(B2:B5), =A1*B1, etc.
   */
  evaluateFormula(formulaStr, visited = new Set()) {
    if (!formulaStr || !formulaStr.startsWith('=')) return formulaStr;
    const formula = formulaStr.substring(1).trim();

    try {
      // 1. Function patterns: SUM, AVERAGE, COUNT, MIN, MAX
      const funcRegex = /^(SUM|AVERAGE|AVG|COUNT|MIN|MAX)\(([A-Za-z0-9:,]+)\)$/i;
      const funcMatch = formula.match(funcRegex);

      if (funcMatch) {
        const funcName = funcMatch[1].toUpperCase();
        const argStr = funcMatch[2];
        const values = this._resolveFormulaRange(argStr, visited);

        if (values.length === 0) return 0;

        switch (funcName) {
          case 'SUM':
            return values.reduce((acc, v) => acc + v, 0);
          case 'AVERAGE':
          case 'AVG':
            return values.length > 0 ? (values.reduce((acc, v) => acc + v, 0) / values.length).toFixed(2) : 0;
          case 'COUNT':
            return values.length;
          case 'MIN':
            return Math.min(...values);
          case 'MAX':
            return Math.max(...values);
        }
      }

      // 2. Simple arithmetic expression with cell refs (e.g. A1*B1, B2+C2, A1+50)
      const replacedExpr = formula.replace(/([A-Za-z]+)(\d+)/g, (match, colLetters, rowNumStr) => {
        const colIdx = this._colLetterToIndex(colLetters);
        const rowIdx = parseInt(rowNumStr, 10) - 1; // 1-indexed to 0-indexed
        const val = this.getComputedValue(rowIdx, colIdx, visited);
        const num = parseFloat(String(val).replace(/[^0-9.-]+/g, ''));
        return isNaN(num) ? 0 : num;
      });

      // Safely evaluate math expression without eval
      if (/^[0-9+\-*/().\s]+$/.test(replacedExpr)) {
        // Simple safe math evaluator
        const result = Function(`"use strict"; return (${replacedExpr})`)();
        return typeof result === 'number' ? (Number.isInteger(result) ? result : parseFloat(result.toFixed(2))) : result;
      }

      return '#VALUE!';
    } catch (err) {
      console.warn('Formula eval error:', err);
      return '#ERROR!';
    }
  }

  /**
   * Resolves a range string like "A1:A5" or "A1,B2,C3" into an array of numeric values.
   */
  _resolveFormulaRange(rangeStr, visited) {
    const nums = [];
    const parts = rangeStr.split(',');

    for (const part of parts) {
      const trimmed = part.trim();
      if (trimmed.includes(':')) {
        // Range A1:A5
        const [startRef, endRef] = trimmed.split(':').map(s => s.trim().toUpperCase());
        const start = this._parseRef(startRef);
        const end = this._parseRef(endRef);

        if (start && end) {
          const minRow = Math.min(start.row, end.row);
          const maxRow = Math.max(start.row, end.row);
          const minCol = Math.min(start.col, end.col);
          const maxCol = Math.max(start.col, end.col);

          for (let r = minRow; r <= maxRow; r++) {
            for (let c = minCol; c <= maxCol; c++) {
              const val = this.getComputedValue(r, c, visited);
              const num = parseFloat(String(val).replace(/[^0-9.-]+/g, ''));
              if (!isNaN(num)) {
                nums.push(num);
              }
            }
          }
        }
      } else {
        // Single cell ref
        const ref = this._parseRef(trimmed.toUpperCase());
        if (ref) {
          const val = this.getComputedValue(ref.row, ref.col, visited);
          const num = parseFloat(String(val).replace(/[^0-9.-]+/g, ''));
          if (!isNaN(num)) {
            nums.push(num);
          }
        }
      }
    }

    return nums;
  }

  _parseRef(ref) {
    const match = ref.match(/^([A-Z]+)(\d+)$/);
    if (!match) return null;
    return {
      col: this._colLetterToIndex(match[1]),
      row: parseInt(match[2], 10) - 1 // 1-indexed to 0-indexed
    };
  }

  _colLetterToIndex(letters) {
    let col = 0;
    for (let i = 0; i < letters.length; i++) {
      col = col * 26 + (letters.charCodeAt(i) - 64);
    }
    return col - 1;
  }

  _indexToColLetter(idx) {
    let temp = idx + 1;
    let letter = '';
    while (temp > 0) {
      let mod = (temp - 1) % 26;
      letter = String.fromCharCode(65 + mod) + letter;
      temp = Math.floor((temp - mod) / 26);
    }
    return letter;
  }

  _ensureBounds(row, col) {
    while (this.headers.length <= col) {
      this.headers.push(`Col ${this.headers.length + 1}`);
    }
    while (this.rows.length <= row) {
      this.rows.push(new Array(this.headers.length).fill(''));
    }
    while (this.rows[row].length <= col) {
      this.rows[row].push('');
    }
  }

  /**
   * LocalStorage persistence.
   */
  saveToLocalStorage() {
    if (typeof localStorage === 'undefined') return;
    try {
      const data = {
        title: this.title,
        headers: this.headers,
        rows: this.rows,
        cellMeta: this.cellMeta
      };
      localStorage.setItem('voicesheet_data', JSON.stringify(data));
    } catch (e) {
      console.warn('LocalStorage save failed:', e);
    }
  }

  loadFromLocalStorage() {
    if (typeof localStorage === 'undefined') return false;
    try {
      const raw = localStorage.getItem('voicesheet_data');
      if (raw) {
        const data = JSON.parse(raw);
        if (data && data.headers && Array.isArray(data.rows)) {
          this.title = data.title || 'Untitled Sheet';
          this.headers = data.headers;
          this.rows = data.rows;
          this.cellMeta = data.cellMeta || {};
          this.saveHistory(false);
          return true;
        }
      }
    } catch (e) {
      console.warn('LocalStorage load failed:', e);
    }
    return false;
  }
}

if (typeof window !== 'undefined') {
  window.Spreadsheet = Spreadsheet;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = Spreadsheet;
}
