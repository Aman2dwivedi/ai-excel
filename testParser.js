/**
 * testParser.js
 * Automated test suite to verify voice command parsing and error reply diagnostics.
 */

const VoiceParser = require('./voiceParser.js');
const Spreadsheet = require('./sheet.js');

const parser = new VoiceParser();
const sheet = new Spreadsheet();
sheet.loadTemplate('expense');

console.log('Testing VoiceParser & Error Reply Engine...\n');

const testCases = [
  // 1. Valid Add Row
  {
    input: "Add row Groceries, Supermarket, 85, Paid",
    expectedSuccess: true,
    expectedAction: "ADD_ROW"
  },
  // 2. Natural Row Format
  {
    input: "New row Apples, 10, 50",
    expectedSuccess: true,
    expectedAction: "ADD_ROW"
  },
  // 3. Set Cell
  {
    input: "Set B2 to Rent",
    expectedSuccess: true,
    expectedAction: "SET_CELL"
  },
  // 4. Sum Column
  {
    input: "Sum column Amount",
    expectedSuccess: true,
    expectedAction: "ADD_FORMULA_ROW"
  },
  // 5. Delete Row Valid
  {
    input: "Delete row 2",
    expectedSuccess: true,
    expectedAction: "DELETE_ROW"
  },
  // 6. Delete Row Out of Bounds (Error Reply Test)
  {
    input: "Delete row 99",
    expectedSuccess: false,
    expectedErrorType: "INVALID_ROW_DELETE"
  },
  // 7. Column Not Found (Error Reply Test)
  {
    input: "Sum column NonExistentHeader",
    expectedSuccess: false,
    expectedErrorType: "FORMULA_COLUMN_INVALID"
  },
  // 8. Unrecognized / Ambiguous command (Error Reply Test)
  {
    input: "Play some music in the background",
    expectedSuccess: false,
    expectedErrorType: "UNRECOGNIZED_COMMAND"
  },
  // 9. Export Excel
  {
    input: "Download Excel",
    expectedSuccess: true,
    expectedAction: "EXPORT_EXCEL"
  },
  // 10. Undo
  {
    input: "Undo",
    expectedSuccess: true,
    expectedAction: "UNDO"
  }
];

let passed = 0;
let failed = 0;

testCases.forEach((tc, idx) => {
  const context = {
    headers: sheet.headers,
    rowCount: sheet.rows.length,
    colCount: sheet.headers.length,
    rows: sheet.rows
  };

  const result = parser.parse(tc.input, context);

  let isOk = false;
  if (tc.expectedSuccess) {
    isOk = result.success === true && result.action === tc.expectedAction;
  } else {
    isOk = result.success === false && result.errorType === tc.expectedErrorType;
  }

  if (isOk) {
    passed++;
    console.log(`✅ [PASS] Test #${idx + 1}: "${tc.input}"`);
    if (!result.success) {
      console.log(`   🗣️ Spoken Error Reply: "${result.replyVoice}"`);
      console.log(`   💡 Suggestions: ${JSON.stringify(result.suggestions)}`);
    }
  } else {
    failed++;
    console.error(`❌ [FAIL] Test #${idx + 1}: "${tc.input}"`);
    console.error(`   Got result:`, result);
  }
});

console.log(`\nResults: ${passed} passed, ${failed} failed out of ${testCases.length} tests.`);
if (failed > 0) {
  process.exit(1);
} else {
  console.log('🎉 All parser and error reply tests passed successfully!');
}
