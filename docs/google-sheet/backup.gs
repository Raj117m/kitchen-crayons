/*
 * Kitchen Crayons: Google Sheet copy.
 * Paste this into the Apps Script of the owner's Google Sheet (Extensions > Apps Script), then
 * Deploy > New deployment > Web app: Execute as "Me", Who has access "Anyone". Steps: SETUP.md.
 *
 * The shared database stays the main copy. This script only keeps a readable copy in the Sheet:
 *   Sales, Raw materials, Invoices, Commission, Menu  (one tab each, one row per record, the first column is the record ID).
 * A record that is saved again replaces its row; a removed record loses its row.
 * The Web app address is the key: only the app (which keeps it private on its server) knows it. Do not share it.
 */
var TABS = { 'Sales': 1, 'Raw materials': 1, 'Invoices': 1, 'Commission': 1, 'Menu': 1 };
var MAX_ROWS = 600;

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function doGet() { return out_({ ok: true, hello: 'Kitchen Crayons Sheet copy is running' }); }

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(25000);
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var tabs = Array.isArray(body.tabs) ? body.tabs.slice(0, 6) : [];
    var ss = SpreadsheetApp.getActiveSpreadsheet(), n = 0;
    tabs.forEach(function (t) {
      if (!t || !TABS[t.tab]) return;
      var head = (t.head || []).map(String).slice(0, 15), w = head.length;
      if (!w) return;
      var sh = ss.getSheetByName(t.tab) || ss.insertSheet(t.tab);
      if (sh.getLastRow() === 0) {
        sh.getRange(1, 1, 1, w).setValues([head]).setFontWeight('bold').setBackground('#E7EEF9');
        sh.setFrozenRows(1);
        sh.getRange(1, 1, sh.getMaxRows(), 1).setNumberFormat('@');   // the ID column stays plain text
      }
      var last = sh.getLastRow();
      var ids = last > 1 ? sh.getRange(2, 1, last - 1, 1).getValues().map(function (r) { return String(r[0]); }) : [];
      var at = {}; ids.forEach(function (id, i) { at[id] = i + 2; });
      var add = [];
      (t.rows || []).slice(0, MAX_ROWS).forEach(function (r) {
        if (!Array.isArray(r) || !r.length) return;
        var row = r.slice(0, w); while (row.length < w) row.push('');
        var id = String(row[0]);
        if (at[id]) sh.getRange(at[id], 1, 1, w).setValues([row]); else add.push(row);
        n++;
      });
      if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, w).setValues(add);
      var gone = (t.del || []).slice(0, MAX_ROWS).map(String).filter(function (id) { return at[id]; }).map(function (id) { return at[id]; }).sort(function (a, b) { return b - a; });
      gone.forEach(function (r) { sh.deleteRow(r); });
    });
    return out_({ ok: true, rows: n });
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (x) { /* not held */ }
  }
}
