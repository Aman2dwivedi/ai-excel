/**
 * Export.js
 * Excel (.xlsx), CSV, JSON Exporters and File Importers using SheetJS (XLSX).
 */

class SheetExporter {
  /**
   * Exports spreadsheet as a real Microsoft Excel (.xlsx) file.
   * @param {Spreadsheet} sheet - Spreadsheet instance
   * @param {string} filename - Custom filename
   */
  static exportToExcel(sheet, filename = null) {
    if (typeof XLSX === 'undefined') {
      alert('Excel export library is loading. Please try again in a moment.');
      return false;
    }

    const safeTitle = (filename || sheet.title || 'VoiceSheet').replace(/[^a-z0-9_\-\s]/gi, '').trim() || 'Spreadsheet';
    
    // Prepare 2D matrix with computed formula values or raw data
    const dataMatrix = [sheet.headers];
    for (let r = 0; r < sheet.rows.length; r++) {
      const rowData = [];
      for (let c = 0; c < sheet.headers.length; c++) {
        const val = sheet.getComputedValue(r, c);
        // If it's a valid numeric string, parse it so Excel treats it as a number
        if (typeof val === 'string' && /^-?\d+(\.\d+)?$/.test(val.trim())) {
          rowData.push(parseFloat(val));
        } else {
          rowData.push(val);
        }
      }
      dataMatrix.push(rowData);
    }

    // Create SheetJS Worksheet & Workbook
    const ws = XLSX.utils.aoa_to_sheet(dataMatrix);

    // Calculate dynamic column widths
    const colWidths = sheet.headers.map((h, colIdx) => {
      let maxLen = String(h).length;
      sheet.rows.forEach(r => {
        const cellVal = String(r[colIdx] || '');
        if (cellVal.length > maxLen) maxLen = cellVal.length;
      });
      return { wch: Math.max(maxLen + 4, 12) };
    });
    ws['!cols'] = colWidths;

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');

    // Trigger file download
    XLSX.writeFile(wb, `${safeTitle}.xlsx`);
    return true;
  }

  /**
   * Exports spreadsheet as CSV.
   */
  static exportToCSV(sheet, filename = null) {
    const safeTitle = (filename || sheet.title || 'VoiceSheet').replace(/[^a-z0-9_\-\s]/gi, '').trim() || 'Spreadsheet';
    const rows = [sheet.headers];

    for (let r = 0; r < sheet.rows.length; r++) {
      const rowData = [];
      for (let c = 0; c < sheet.headers.length; c++) {
        rowData.push(sheet.getComputedValue(r, c));
      }
      rows.push(rowData);
    }

    const csvContent = rows.map(row => 
      row.map(val => {
        const str = String(val === null || val === undefined ? '' : val);
        if (str.includes(',') || str.includes('"') || str.includes('\n')) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      }).join(',')
    ).join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `${safeTitle}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return true;
  }

  /**
   * Copies spreadsheet data to clipboard as tab-separated values (TSV).
   */
  static async copyToClipboard(sheet) {
    const lines = [];
    lines.push(sheet.headers.join('\t'));
    for (let r = 0; r < sheet.rows.length; r++) {
      const rowVals = [];
      for (let c = 0; c < sheet.headers.length; c++) {
        rowVals.push(sheet.getComputedValue(r, c));
      }
      lines.push(rowVals.join('\t'));
    }
    const text = lines.join('\n');

    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    return false;
  }

  /**
   * Imports an Excel (.xlsx, .xls) or .csv file into the spreadsheet.
   * @param {File} file - Uploaded File object
   * @param {Spreadsheet} sheet - Target spreadsheet instance
   * @returns {Promise<boolean>}
   */
  static importFile(file, sheet) {
    return new Promise((resolve, reject) => {
      if (!file) {
        reject(new Error('No file selected'));
        return;
      }

      const reader = new FileReader();
      const isCsv = file.name.endsWith('.csv');

      reader.onload = (e) => {
        try {
          const data = e.target.result;
          let workbook;

          if (isCsv) {
            workbook = XLSX.read(data, { type: 'string' });
          } else {
            const arr = new Uint8Array(data);
            workbook = XLSX.read(arr, { type: 'array' });
          }

          const firstSheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[firstSheetName];
          const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });

          if (!jsonData || jsonData.length === 0) {
            reject(new Error('Uploaded file is empty'));
            return;
          }

          // First row is headers
          const headers = jsonData[0].map((h, i) => String(h || `Column ${i + 1}`).trim());
          const rows = jsonData.slice(1);

          sheet.title = file.name.replace(/\.[^/.]+$/, '');
          sheet.setHeaders(headers);
          sheet.rows = rows;
          sheet.saveHistory();

          resolve(true);
        } catch (err) {
          reject(err);
        }
      };

      reader.onerror = (err) => reject(err);

      if (isCsv) {
        reader.readAsText(file);
      } else {
        reader.readAsArrayBuffer(file);
      }
    });
  }
}

if (typeof window !== 'undefined') {
  window.SheetExporter = SheetExporter;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = SheetExporter;
}
