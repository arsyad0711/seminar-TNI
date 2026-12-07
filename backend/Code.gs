const CFG = {
  SHEET: 'Registrations',
  DASH: 'Dashboard',
  TZ: 'Asia/Jakarta',
  PREFIX: 'CYBER-2026-',
  NOTIFICATION_EMAIL: 'arsyad07112007@gmail.com',
  PROOF_FOLDER_NAME: 'CYBERSECURITY AI ERA - Bukti Transfer', // private folder, never shared publicly
  MAX_PROOF_BYTES: 10 * 1024 * 1024,
  PROOF_TYPES: ['image/jpeg', 'image/png', 'application/pdf'],
  HEADERS: ['Registration ID','Timestamp','Nama Lengkap','Jenis Kelamin','Program Studi','Semester','Email','Nomor WhatsApp','Asal Instansi','Status Peserta','Metode Pembayaran','Status Pembayaran','Bukti Transfer','Status Kehadiran']
};

function doGet() { return json_({ success: true, message: 'Registration API is running' }); }

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    if (!e || !e.postData || e.postData.contents.length > 14 * 1024 * 1024) return fail_('Data tidak valid');
    const d = JSON.parse(e.postData.contents);
    if (d.verificationField) {
      console.warn('Registration rejected because the honeypot field was filled');
      return fail_('Pendaftaran gagal diproses');
    }
    const v = validate_(d);
    if (v) return fail_(v);

    if (!lock.tryLock(20000)) return fail_('Server sedang sibuk, coba lagi sebentar lagi');
    const sh = sheet_();
    const email = clean_(d.email).toLowerCase();
    const emails = sh.getLastRow() > 1 ? sh.getRange(2, 7, sh.getLastRow() - 1, 1).getValues().flat() : [];
    if (emails.some(x => String(x).toLowerCase() === email)) return fail_('Email ini sudah terdaftar');

    const id = CFG.PREFIX + Utilities.formatString('%04d', nextNumber_(sh));
    let proofUrl = '';
    if (d.payment === 'Transfer') proofUrl = saveProof_(d.proof, id);

    const row = [id, Utilities.formatDate(new Date(), CFG.TZ, 'yyyy-MM-dd HH:mm:ss'),
      d.nama, d.gender, d.prodi, d.semester, email, d.wa, d.instansi, d.status,
      d.payment, 'Pending', proofUrl, 'Belum Hadir'].map(clean_);
    const r = sh.getLastRow() + 1;
    sh.getRange(r, 8).setNumberFormat('@'); // keep leading zero
    sh.getRange(r, 1, 1, row.length).setValues([row]);
    SpreadsheetApp.flush();
    const notifications = sendNotifications_(d, id, email);
    return json_({ success: true, message: 'Pendaftaran berhasil', registration_id: id, notifications });
  } catch (err) {
    console.error(err);
    return fail_('Pendaftaran gagal diproses');
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

function sendNotifications_(d, id, email) {
  const result = { participant: false, organizer: false };
  const participantBody = [
    'Halo ' + clean_(d.nama) + ',',
    '',
    'Pendaftaran Anda untuk Cybersecurity in the AI Era berhasil diterima.',
    'ID pendaftaran: ' + id,
    'Metode pembayaran: ' + clean_(d.payment),
    'Status pembayaran: Pending',
    '',
    'Simpan ID pendaftaran ini untuk keperluan konfirmasi.',
    'HIMTI UMBK'
  ].join('\n');

  try {
    MailApp.sendEmail(email, 'Konfirmasi pendaftaran - ' + id, participantBody);
    result.participant = true;
  } catch (err) {
    console.error('Email konfirmasi peserta gagal untuk ' + id + ': ' + err);
  }

  try {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(CFG.NOTIFICATION_EMAIL)) {
      throw new Error('CFG.NOTIFICATION_EMAIL belum diatur dengan alamat email panitia yang valid');
    }
    const organizerBody = [
      'Pendaftaran baru diterima.',
      'ID pendaftaran: ' + id,
      'Nama: ' + clean_(d.nama),
      'Email: ' + email,
      'Nomor WhatsApp: ' + clean_(d.wa),
      'Program studi: ' + clean_(d.prodi),
      'Semester: ' + clean_(d.semester),
      'Instansi: ' + clean_(d.instansi),
      'Status peserta: ' + clean_(d.status),
      'Metode pembayaran: ' + clean_(d.payment),
      'Status pembayaran: Pending'
    ].join('\n');
    MailApp.sendEmail(CFG.NOTIFICATION_EMAIL, 'Pendaftaran baru - ' + id, organizerBody);
    result.organizer = true;
  } catch (err) {
    console.error('Notifikasi email panitia gagal untuk ' + id + ': ' + err);
  }
  return result;
}

function authorizeEmail() {
  MailApp.getRemainingDailyQuota();
}

function validate_(d) {
  const req = ['nama','gender','prodi','semester','email','wa','instansi','status','payment'];
  for (const k of req) if (!d[k] || !String(d[k]).trim() || String(d[k]).length > 150) return 'Semua field wajib diisi dengan benar';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(d.email).trim())) return 'Format email tidak valid';
  if (!/^(\+62|62|0)8\d{7,12}$/.test(String(d.wa).replace(/[\s-]/g, ''))) return 'Nomor WhatsApp tidak valid';
  if (['Cash','Transfer'].indexOf(d.payment) < 0) return 'Metode pembayaran tidak valid';
  if (d.agree !== true) return 'Persetujuan wajib dicentang';
  if (d.payment === 'Transfer') {
    const p = d.proof;
    if (!p || !p.data) return 'Bukti transfer wajib diunggah';
    if (CFG.PROOF_TYPES.indexOf(p.type) < 0) return 'Format bukti transfer harus JPG, PNG, atau PDF';
    const padding = p.data.endsWith('==') ? 2 : p.data.endsWith('=') ? 1 : 0;
    if (p.data.length * 3 / 4 - padding > CFG.MAX_PROOF_BYTES) return 'Ukuran bukti transfer maksimal 10 MB';
  }
  return null;
}

// Neutralise spreadsheet formulas and control characters
function clean_(v) {
  let s = String(v == null ? '' : v).replace(/[\u0000-\u001F\u007F]/g, ' ').trim();
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function nextNumber_(sh) {
  const n = sh.getLastRow() - 1;
  if (n < 1) return 1;
  const ids = sh.getRange(2, 1, n, 1).getValues().flat();
  return ids.reduce((m, x) => Math.max(m, parseInt(String(x).split('-').pop(), 10) || 0), 0) + 1;
}

function saveProof_(p, id) {
  const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'application/pdf': 'pdf' }[p.type];
  const blob = Utilities.newBlob(Utilities.base64Decode(p.data), p.type, id + '.' + ext);
  return folder_().createFile(blob).getUrl(); // private to file owner and explicit editors
}

function folder_() {
  const it = DriveApp.getFoldersByName(CFG.PROOF_FOLDER_NAME);
  return it.hasNext() ? it.next() : DriveApp.createFolder(CFG.PROOF_FOLDER_NAME);
}

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName(CFG.SHEET);
  if (!sh) throw new Error('Run setup() first');
  return sh;
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function fail_(m) { return json_({ success: false, message: m }); }

/** Run ONCE from the editor: creates the Registrations and Dashboard sheets. */
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.rename('CYBERSECURITY AI ERA - REGISTRATION DATABASE');
  let sh = ss.getSheetByName(CFG.SHEET) || ss.insertSheet(CFG.SHEET);
  sh.getRange(1, 1, 1, CFG.HEADERS.length).setValues([CFG.HEADERS])
    .setBackground('#0B1F35').setFontColor('#F8FAFC').setFontWeight('bold');
  sh.setFrozenRows(1);
  if (!sh.getFilter()) sh.getRange(1, 1, sh.getMaxRows(), CFG.HEADERS.length).createFilter();
  sh.getRange(2, 8, sh.getMaxRows() - 1, 1).setNumberFormat('@');
  sh.getRange(2, 12, 1000, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Pending','Paid','Unpaid'], true).build());
  sh.getRange(2, 14, 1000, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Belum Hadir','Hadir'], true).build());
  const rule = (rng, text, bg, fg) => SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(text).setBackground(bg).setFontColor(fg).setRanges([rng]).build();
  const pay = sh.getRange('L2:L1000'), att = sh.getRange('N2:N1000');
  sh.setConditionalFormatRules([
    rule(pay,'Paid','#D9F5E5','#0B6B3A'), rule(pay,'Pending','#FFF1CC','#8A6100'), rule(pay,'Unpaid','#FFD9D9','#A11A1A'),
    rule(att,'Hadir','#D9F5E5','#0B6B3A'), rule(att,'Belum Hadir','#E6EBF2','#44556B')]);
  sh.setColumnWidths(1, CFG.HEADERS.length, 150);

  let d = ss.getSheetByName(CFG.DASH) || ss.insertSheet(CFG.DASH);
  d.clear();
  d.getRange('A1:B1').merge().setValue('CYBERSECURITY IN THE AI ERA - Dashboard Panitia')
    .setBackground('#07111F').setFontColor('#D4AF37').setFontWeight('bold').setFontSize(14);
  const R = CFG.SHEET + '!';
  const rows = [
    ['Total Pendaftar', `=COUNTA(${R}A2:A)`],
    ['Total Peserta Cash', `=COUNTIF(${R}K2:K,"Cash")`],
    ['Total Peserta Transfer', `=COUNTIF(${R}K2:K,"Transfer")`],
    ['Total Pembayaran Paid', `=COUNTIF(${R}L2:L,"Paid")`],
    ['Total Pembayaran Pending', `=COUNTIF(${R}L2:L,"Pending")`],
    ['Total Pembayaran Unpaid', `=COUNTIF(${R}L2:L,"Unpaid")`],
    ['Total Peserta Hadir', `=COUNTIF(${R}N2:N,"Hadir")`],
    ['Total Peserta Belum Hadir', `=COUNTIF(${R}N2:N,"Belum Hadir")`]];
  d.getRange(3, 1, rows.length, 2).setFormulas(rows);
  d.getRange(3, 1, rows.length, 1).setBackground('#0B1F35').setFontColor('#F8FAFC');
  d.getRange(3, 2, rows.length, 1).setFontWeight('bold').setFontSize(12).setHorizontalAlignment('center');
  d.setColumnWidths(1, 1, 260); d.setColumnWidths(2, 1, 120);
  d.getRange('B5').setBackground('#D9F5E5'); d.getRange('B6').setBackground('#FFF1CC'); d.getRange('B7').setBackground('#FFD9D9');
}
