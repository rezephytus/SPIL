import * as XLSX from 'xlsx';
import {
  ReportTemplateSettings,
  UploadedFormulaRole,
  UploadedReportTemplate,
  UploadedTableColumnKey,
  UploadedTemplateFormulaItem,
  UploadedTemplateMarginInfo,
  UploadedTemplatePreviewCell,
  UploadedTemplateSource,
  UploadedTemplateSummaryBindings,
  UploadedTemplateTableColumn,
  UploadedTemplateTableMapping,
} from '../types/spil';
import { extractPdfStructure } from './pdfParser';

export const DEFAULT_EXCEL_MARGINS: UploadedTemplateMarginInfo = {
  left: 0.7,
  right: 0.7,
  top: 0.75,
  bottom: 0.75,
  header: 0.3,
  footer: 0.3,
};

export const MAX_UPLOADED_TEMPLATE_BYTES = Math.round(1.5 * 1024 * 1024); // 1.5 MB per slot for localStorage safety

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function getCellText(cell: XLSX.CellObject | undefined): string {
  if (!cell) return '';
  if (typeof cell.w === 'string' && cell.w.trim() !== '') return cell.w.trim();
  if (cell.v === undefined || cell.v === null) return '';
  return String(cell.v).trim();
}

function normalizeMargins(sheet: XLSX.WorkSheet | undefined): UploadedTemplateMarginInfo {
  const m = sheet?.['!margins'];
  const pick = (val: unknown, fallback: number): number =>
    typeof val === 'number' && Number.isFinite(val) && val >= 0
      ? Math.round(val * 1000) / 1000
      : fallback;

  return {
    left: pick(m?.left, DEFAULT_EXCEL_MARGINS.left),
    right: pick(m?.right, DEFAULT_EXCEL_MARGINS.right),
    top: pick(m?.top, DEFAULT_EXCEL_MARGINS.top),
    bottom: pick(m?.bottom, DEFAULT_EXCEL_MARGINS.bottom),
    header: pick(m?.header, DEFAULT_EXCEL_MARGINS.header),
    footer: pick(m?.footer, DEFAULT_EXCEL_MARGINS.footer),
  };
}

function detectPageSetup(sheet: XLSX.WorkSheet | undefined): {
  paperSize?: 'a4' | 'a5' | 'letter' | 'f4';
  orientation?: 'portrait' | 'landscape';
} {
  const raw = (
    sheet as (XLSX.WorkSheet & {
      '!pageSetup'?: { orientation?: string; paperSize?: number };
    }) | undefined
  )?.['!pageSetup'];
  if (!raw) return {};

  const orientation =
    raw.orientation === 'landscape'
      ? 'landscape'
      : raw.orientation === 'portrait'
        ? 'portrait'
        : undefined;

  let paperSize: 'a4' | 'a5' | 'letter' | 'f4' | undefined;
  if (raw.paperSize === 1) paperSize = 'letter';
  else if (raw.paperSize === 9) paperSize = 'a4';
  else if (raw.paperSize === 11) paperSize = 'a5';
  else if (raw.paperSize === 14) paperSize = 'f4';

  return { paperSize, orientation };
}

function inferFormulaRole(label: string, formula: string): UploadedFormulaRole {
  const l = label.toLowerCase();
  const f = formula.toLowerCase();

  if (
    l.includes('saldo') ||
    l.includes('bersih') ||
    l.includes('net') ||
    l.includes('laba') ||
    l.includes('profit') ||
    l.includes('selisih')
  ) {
    return 'net_balance';
  }
  if (
    l.includes('pemasukan') ||
    l.includes('pendapatan') ||
    l.includes('masuk') ||
    l.includes('income') ||
    l.includes('kredit') ||
    l.includes('omzet')
  ) {
    return 'total_income';
  }
  if (
    l.includes('pengeluaran') ||
    l.includes('biaya') ||
    l.includes('beban') ||
    l.includes('keluar') ||
    l.includes('expense') ||
    l.includes('debit')
  ) {
    return 'total_expense';
  }
  if (l.includes('jumlah transaksi') || l.includes('total transaksi')) {
    return 'tx_count';
  }
  if (l.includes('jumlah jadwal') || l.includes('total jadwal') || l.includes('booking')) {
    return 'schedule_count';
  }

  // Subtraction between two cells/sums often implies net balance
  if ((f.includes('-') && !f.includes('sumif')) || f.includes('net')) {
    return 'net_balance';
  }

  return 'formula_only';
}

function findFormulaLabel(
  sheet: XLSX.WorkSheet,
  r: number,
  c: number
): string {
  // Check up to 3 cells to the left on the same row
  for (let dc = 1; dc <= 3; dc++) {
    if (c - dc < 0) break;
    const ref = XLSX.utils.encode_cell({ r, c: c - dc });
    const txt = getCellText(sheet[ref] as XLSX.CellObject | undefined);
    if (txt && !(sheet[ref] as XLSX.CellObject | undefined)?.f) {
      return txt.replace(/[:=]+$/g, '').trim();
    }
  }
  // Check up to 2 rows above in the same column
  for (let dr = 1; dr <= 2; dr++) {
    if (r - dr < 0) break;
    const ref = XLSX.utils.encode_cell({ r: r - dr, c });
    const txt = getCellText(sheet[ref] as XLSX.CellObject | undefined);
    if (txt && !(sheet[ref] as XLSX.CellObject | undefined)?.f) {
      return txt.replace(/[:=]+$/g, '').trim();
    }
  }
  return '';
}

function matchHeaderColumn(headerText: string): {
  field: UploadedTableColumnKey;
  sectionHint: 'transactions' | 'schedules' | 'either';
} | null {
  const h = headerText
    .toLowerCase()
    .replace(/[_*#()[\]{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!h || h.length > 42) return null;

  // Schedule-specific headers first (more specific)
  if (
    h.includes('tanggal main') ||
    h.includes('tgl main') ||
    h === 'play date'
  ) {
    return { field: 'sch_playDate', sectionHint: 'schedules' };
  }
  if (
    h.includes('nama pemesan') ||
    h.includes('pemesan') ||
    h.includes('penyewa') ||
    h === 'booker' ||
    h.includes('atas nama')
  ) {
    return { field: 'sch_bookerName', sectionHint: 'schedules' };
  }
  if (
    h.includes('nama klub') ||
    h.includes('klub') ||
    h.includes('club') ||
    h.includes('tim') ||
    h.includes('komunitas')
  ) {
    return { field: 'sch_clubName', sectionHint: 'schedules' };
  }
  if (h.includes('lapangan') || h.includes('court') || h === 'lap') {
    return { field: 'sch_courts', sectionHint: 'schedules' };
  }
  if (
    h.includes('jam pemakaian') ||
    h.includes('jam main') ||
    h.includes('waktu main') ||
    h === 'jam' ||
    h.includes('slot')
  ) {
    return { field: 'sch_timeSlots', sectionHint: 'schedules' };
  }
  if (
    h.includes('tgl bayar') ||
    h.includes('tgl. bayar') ||
    h.includes('tanggal bayar') ||
    h.includes('payment date')
  ) {
    return { field: 'sch_paymentDate', sectionHint: 'schedules' };
  }
  if (
    h.includes('ket diskon') ||
    h.includes('keterangan diskon') ||
    h.includes('note diskon')
  ) {
    return { field: 'sch_discountNote', sectionHint: 'schedules' };
  }
  if (h.includes('diskon') || h.includes('discount') || h.includes('potongan')) {
    return { field: 'sch_discount', sectionHint: 'schedules' };
  }
  if (
    h.includes('metode pembayaran') ||
    h.includes('metode bayar') ||
    h.includes('cara bayar')
  ) {
    return { field: 'sch_paymentMethod', sectionHint: 'schedules' };
  }

  // Transaction headers
  if (
    h === 'tanggal' ||
    h === 'tgl' ||
    h === 'date' ||
    h.includes('tanggal transaksi')
  ) {
    return { field: 'tx_date', sectionHint: 'either' };
  }
  if (h === 'tipe' || h === 'jenis' || h === 'type' || h.includes('jenis transaksi')) {
    return { field: 'tx_type', sectionHint: 'transactions' };
  }
  if (
    h === 'keterangan' ||
    h === 'uraian' ||
    h === 'deskripsi' ||
    h === 'item' ||
    h === 'transaksi' ||
    h.includes('nama transaksi')
  ) {
    return { field: 'tx_title', sectionHint: 'either' };
  }
  if (h === 'kategori' || h === 'category') {
    return { field: 'tx_category', sectionHint: 'either' };
  }
  if (h === 'lokasi' || h === 'area' || h === 'pos' || h === 'location') {
    return { field: 'tx_location', sectionHint: 'transactions' };
  }
  if (h === 'petugas' || h === 'pic' || h === 'kasir' || h === 'admin' || h === 'operator') {
    return { field: 'tx_pic', sectionHint: 'transactions' };
  }
  if (h === 'metode' || h.includes('pembayaran') || h === 'method') {
    return { field: 'tx_method', sectionHint: 'either' };
  }
  if (h === 'pemasukan' || h === 'masuk' || h === 'kredit' || h === 'income') {
    return { field: 'tx_income', sectionHint: 'either' };
  }
  if (h === 'pengeluaran' || h === 'keluar' || h === 'debit' || h === 'expense' || h === 'biaya') {
    return { field: 'tx_expense', sectionHint: 'transactions' };
  }
  if (
    h === 'total bayar' ||
    h === 'nominal' ||
    h.includes('nominal') ||
    h === 'jumlah' ||
    h === 'total' ||
    h === 'nilai' ||
    h === 'amount' ||
    h === 'harga'
  ) {
    return { field: 'tx_amount', sectionHint: 'either' };
  }
  if (h === 'catatan' || h === 'notes' || h === 'ket' || h === 'remarks') {
    return { field: 'tx_notes', sectionHint: 'transactions' };
  }

  return null;
}

function detectTablesInSheet(
  sheet: XLSX.WorkSheet,
  sheetName: string,
  range: XLSX.Range
): UploadedTemplateTableMapping[] {
  const mappings: UploadedTemplateTableMapping[] = [];
  const maxHeaderScanRow = Math.min(range.e.r, 45);
  const maxCol = Math.min(range.e.c, 26);
  const usedRows = new Set<number>();

  for (let r = range.s.r; r <= maxHeaderScanRow; r++) {
    if (usedRows.has(r)) continue;

    const matched: {
      colIndex: number;
      colLetter: string;
      headerText: string;
      field: UploadedTableColumnKey;
      sectionHint: 'transactions' | 'schedules' | 'either';
    }[] = [];

    for (let c = range.s.c; c <= maxCol; c++) {
      const ref = XLSX.utils.encode_cell({ r, c });
      const cell = sheet[ref] as XLSX.CellObject | undefined;
      if (!cell || cell.f) continue;
      const text = getCellText(cell);
      if (!text) continue;
      const hit = matchHeaderColumn(text);
      if (hit) {
        matched.push({
          colIndex: c,
          colLetter: XLSX.utils.encode_col(c),
          headerText: text,
          field: hit.field,
          sectionHint: hit.sectionHint,
        });
      }
    }

    if (matched.length < 3) continue;

    let schScore = 0;
    let txScore = 0;
    for (const m of matched) {
      if (m.sectionHint === 'schedules') schScore += 2;
      else if (m.sectionHint === 'transactions') txScore += 2;
    }

    const section: 'transactions' | 'schedules' =
      schScore > txScore ? 'schedules' : 'transactions';

    // Remap ambiguous fields when section is schedules
    const normalizedCols: UploadedTemplateTableColumn[] = matched.map((m) => {
      let field = m.field;
      if (section === 'schedules') {
        if (field === 'tx_date') field = 'sch_playDate';
        else if (field === 'tx_category' || field === 'tx_title')
          field = 'sch_category';
        else if (field === 'tx_method') field = 'sch_paymentMethod';
      }
      return {
        colIndex: m.colIndex,
        colLetter: m.colLetter,
        headerText: m.headerText,
        field,
      };
    });

    // Determine dataEndRow by scanning below headerRow until a formula/total row or another table header
    const dataStartRow = r + 2; // 1-indexed
    let dataEndRow: number | null = null;
    const scanLimit = Math.min(range.e.r, r + 250);

    for (let rr = r + 1; rr <= scanLimit; rr++) {
      let rowHasFormula = false;
      let rowHasTotalLabel = false;
      for (let c = range.s.c; c <= maxCol; c++) {
        const cellRef = XLSX.utils.encode_cell({ r: rr, c });
        const cObj = sheet[cellRef] as XLSX.CellObject | undefined;
        if (!cObj) continue;
        if (cObj.f) {
          rowHasFormula = true;
        }
        const txt = getCellText(cObj).toLowerCase();
        if (
          txt === 'total' ||
          txt.startsWith('total ') ||
          txt.startsWith('jumlah ') ||
          txt.includes('saldo akhir') ||
          txt.includes('grand total')
        ) {
          rowHasTotalLabel = true;
        }
      }
      if (rowHasFormula || rowHasTotalLabel) {
        if (rr > r + 1) {
          dataEndRow = rr; // 1-indexed row index BEFORE the formula row (since rr is 0-indexed, rr = 1-indexed row before rr+1)
        }
        break;
      }
    }

    // Avoid duplicating the same section twice in the same sheet unless distinct
    const alreadyHasSection = mappings.some(
      (existing) => existing.sheetName === sheetName && existing.section === section
    );
    if (!alreadyHasSection) {
      mappings.push({
        sheetName,
        section,
        headerRow: r + 1,
        dataStartRow,
        dataEndRow,
        columns: normalizedCols,
      });
      usedRows.add(r);
    }
  }

  return mappings;
}

function detectSummaryBindings(
  sheet: XLSX.WorkSheet | undefined,
  range: XLSX.Range,
  formulas: UploadedTemplateFormulaItem[],
  sheetName: string
): UploadedTemplateSummaryBindings {
  const bindings: UploadedTemplateSummaryBindings = {
    venueNameCell: '',
    periodRangeCell: '',
    totalIncomeCell: '',
    totalExpenseCell: '',
    netBalanceCell: '',
  };

  if (!sheet) return bindings;

  const maxRow = Math.min(range.e.r, 50);
  const maxCol = Math.min(range.e.c, 16);

  for (let r = range.s.r; r <= maxRow; r++) {
    for (let c = range.s.c; c <= maxCol; c++) {
      const ref = XLSX.utils.encode_cell({ r, c });
      const cell = sheet[ref] as XLSX.CellObject | undefined;
      const rawText = getCellText(cell);
      if (!rawText) continue;
      const lower = rawText.toLowerCase();

      // Explicit placeholder tokens
      if (lower.includes('{{venue}}') || lower.includes('{{nama_venue}}')) {
        bindings.venueNameCell = ref;
      }
      if (lower.includes('{{periode}}') || lower.includes('{{rentang}}')) {
        bindings.periodRangeCell = ref;
      }
      if (lower.includes('{{total_pemasukan}}') || lower.includes('{{pemasukan}}')) {
        bindings.totalIncomeCell = ref;
      }
      if (lower.includes('{{total_pengeluaran}}') || lower.includes('{{pengeluaran}}')) {
        bindings.totalExpenseCell = ref;
      }
      if (lower.includes('{{saldo_bersih}}') || lower.includes('{{saldo}}')) {
        bindings.netBalanceCell = ref;
      }

      // Label-adjacent heuristic (look right 1..2 cols)
      if (!cell?.f && !rawText.includes('{{')) {
        const clean = lower.replace(/[:=]+$/g, '').trim();
        const right1 = XLSX.utils.encode_cell({ r, c: c + 1 });
        const right2 = XLSX.utils.encode_cell({ r, c: c + 2 });
        const r1Obj = sheet[right1] as XLSX.CellObject | undefined;
        const r2Obj = sheet[right2] as XLSX.CellObject | undefined;
        const targetRef =
          !getCellText(r1Obj) || r1Obj?.f || clean.length > 0 ? right1 : right2;
        const targetObj = targetRef === right1 ? r1Obj : r2Obj;

        if (!bindings.venueNameCell && (clean === 'nama venue' || clean === 'venue')) {
          if (!targetObj?.f) bindings.venueNameCell = targetRef;
        } else if (
          !bindings.periodRangeCell &&
          (clean === 'periode' || clean === 'rentang tanggal' || clean === 'bulan')
        ) {
          if (!targetObj?.f) bindings.periodRangeCell = targetRef;
        } else if (
          !bindings.totalIncomeCell &&
          (clean === 'total pemasukan' || clean === 'total pendapatan')
        ) {
          if (!targetObj?.f) bindings.totalIncomeCell = targetRef;
        } else if (
          !bindings.totalExpenseCell &&
          (clean === 'total pengeluaran' || clean === 'total biaya')
        ) {
          if (!targetObj?.f) bindings.totalExpenseCell = targetRef;
        } else if (
          !bindings.netBalanceCell &&
          (clean === 'saldo bersih' || clean === 'saldo akhir')
        ) {
          if (!targetObj?.f) bindings.netBalanceCell = targetRef;
        }
      }
    }
  }

  // If summary formula already exists on target sheet and binding is empty, note it as reference
  for (const item of formulas) {
    if (item.sheetName !== sheetName) continue;
    if (item.inferredRole === 'total_income' && !bindings.totalIncomeCell) {
      bindings.totalIncomeCell = item.cellRef;
    } else if (item.inferredRole === 'total_expense' && !bindings.totalExpenseCell) {
      bindings.totalExpenseCell = item.cellRef;
    } else if (item.inferredRole === 'net_balance' && !bindings.netBalanceCell) {
      bindings.netBalanceCell = item.cellRef;
    }
  }

  return bindings;
}

export function extractSheetPreviewAndMetrics(
  wb: XLSX.WorkBook,
  sheetName: string
): {
  rowCount: number;
  colCount: number;
  mergeCount: number;
  colWidthsCount: number;
  rowHeightsCount: number;
  margins: UploadedTemplateMarginInfo;
  detectedPaperSize?: 'a4' | 'a5' | 'letter' | 'f4';
  detectedOrientation?: 'portrait' | 'landscape';
  previewRows: UploadedTemplatePreviewCell[][];
} {
  const sheet = wb.Sheets[sheetName];
  const ref = sheet?.['!ref'];
  const range = ref
    ? XLSX.utils.decode_range(ref)
    : { s: { r: 0, c: 0 }, e: { r: 0, c: 0 } };

  const rowCount = ref ? Math.max(1, range.e.r - range.s.r + 1) : 0;
  const colCount = ref ? Math.max(1, range.e.c - range.s.c + 1) : 0;
  const mergeCount = sheet?.['!merges']?.length ?? 0;
  const colWidthsCount =
    sheet?.['!cols']?.filter((c) => Boolean(c)).length ?? 0;
  const rowHeightsCount =
    sheet?.['!rows']?.filter((r) => Boolean(r)).length ?? 0;
  const margins = normalizeMargins(sheet);
  const setup = detectPageSetup(sheet);

  const previewRows: UploadedTemplatePreviewCell[][] = [];
  if (sheet && ref) {
    const maxPreviewRows = Math.min(range.e.r, range.s.r + 13);
    const maxPreviewCols = Math.min(range.e.c, range.s.c + 9);

    for (let r = range.s.r; r <= maxPreviewRows; r++) {
      const rowCells: UploadedTemplatePreviewCell[] = [];
      let rowHasContent = false;
      for (let c = range.s.c; c <= maxPreviewCols; c++) {
        const cellRef = XLSX.utils.encode_cell({ r, c });
        const cell = sheet[cellRef] as XLSX.CellObject | undefined;
        const text = getCellText(cell);
        const formula = cell?.f ? String(cell.f) : undefined;
        if (text || formula) rowHasContent = true;
        rowCells.push({
          row: r + 1,
          col: c + 1,
          ref: cellRef,
          text,
          formula,
        });
      }
      if (rowHasContent || previewRows.length < 6) {
        previewRows.push(rowCells);
      }
    }
  }

  return {
    rowCount,
    colCount,
    mergeCount,
    colWidthsCount,
    rowHeightsCount,
    margins,
    detectedPaperSize: setup.paperSize,
    detectedOrientation: setup.orientation,
    previewRows,
  };
}

export function refreshTemplateSheetSelection(
  current: UploadedReportTemplate,
  nextSheetName: string
): UploadedReportTemplate {
  if (!current.workbookBase64 || !current.sheetNames.includes(nextSheetName)) {
    return current;
  }
  const wb = XLSX.read(current.workbookBase64, {
    type: 'base64',
    cellFormula: true,
    cellNF: true,
    cellStyles: true,
    bookVBA: true,
  });
  const metrics = extractSheetPreviewAndMetrics(wb, nextSheetName);
  return {
    ...current,
    targetSheetName: nextSheetName,
    rowCount: metrics.rowCount,
    colCount: metrics.colCount,
    mergeCount: metrics.mergeCount,
    colWidthsCount: metrics.colWidthsCount,
    rowHeightsCount: metrics.rowHeightsCount,
    margins: metrics.margins,
    detectedPaperSize: metrics.detectedPaperSize ?? current.detectedPaperSize,
    detectedOrientation:
      metrics.detectedOrientation ?? current.detectedOrientation,
    previewRows: metrics.previewRows,
  };
}

export interface AnalyzeTemplateOptions {
  source?: UploadedTemplateSource;
  importedRecordCount?: number;
}

export async function analyzeUploadedReportTemplate(
  file: File,
  options?: AnalyzeTemplateOptions
): Promise<UploadedReportTemplate> {
  if (file.size > MAX_UPLOADED_TEMPLATE_BYTES * 2) {
    throw new Error(
      'Ukuran file melebihi batas 3 MB. Gunakan file template/laporan yang lebih ringkas.'
    );
  }

  const ext = (file.name.split('.').pop() || '').toLowerCase();
  if (!['xlsx', 'xlsm', 'xls', 'csv', 'ods', 'pdf'].includes(ext)) {
    throw new Error(
      'Format file tidak didukung. Unggah file .xlsx, .xlsm, .xls, .ods, .csv, atau .pdf.'
    );
  }

  const buffer = await file.arrayBuffer();

  let wb: XLSX.WorkBook;
  let pdfMargins: UploadedTemplateMarginInfo | undefined;
  let pdfPaperSize: 'a4' | 'a5' | 'letter' | 'f4' | undefined;
  let pdfOrientation: 'portrait' | 'landscape' | undefined;

  if (ext === 'pdf') {
    const pdfStruct = await extractPdfStructure(buffer);
    if (pdfStruct.rows.length === 0) {
      throw new Error(
        'PDF tidak memiliki teks/tabel yang dapat dipindai (pastikan bukan hasil scan gambar).'
      );
    }
    wb = XLSX.utils.book_new();
    const sheet = XLSX.utils.aoa_to_sheet(pdfStruct.rows.slice(0, 600));
    sheet['!margins'] = { ...pdfStruct.margins };
    XLSX.utils.book_append_sheet(wb, sheet, 'Laporan PDF');
    pdfMargins = pdfStruct.margins;
    pdfPaperSize = pdfStruct.paperSize;
    pdfOrientation = pdfStruct.orientation;
  } else {
    wb = XLSX.read(buffer, {
      type: 'array',
      cellFormula: true,
      cellNF: true,
      cellStyles: true,
      bookVBA: true,
    });
  }

  if (!wb.SheetNames || wb.SheetNames.length === 0) {
    throw new Error('File tidak memiliki sheet atau halaman yang dapat dibaca.');
  }

  // Keep raw OOXML base64 for .xlsx/.xlsm so 100% margins, widths, heights, styles & formulas survive untouched
  const workbookBase64 =
    ext === 'xlsx' || ext === 'xlsm'
      ? arrayBufferToBase64(buffer)
      : XLSX.write(wb, {
          bookType: 'xlsx',
          type: 'base64',
          cellStyles: true,
        });

  const formulas: UploadedTemplateFormulaItem[] = [];
  const tableMappings: UploadedTemplateTableMapping[] = [];

  for (const sheetName of wb.SheetNames) {
    const sheet = wb.Sheets[sheetName];
    if (!sheet || !sheet['!ref']) continue;
    const range = XLSX.utils.decode_range(sheet['!ref']);

    // Extract all formulas across workbook
    for (let r = range.s.r; r <= range.e.r; r++) {
      for (let c = range.s.c; c <= range.e.c; c++) {
        const ref = XLSX.utils.encode_cell({ r, c });
        const cell = sheet[ref] as XLSX.CellObject | undefined;
        if (cell?.f) {
          const formulaStr = String(cell.f);
          const rawLabel = findFormulaLabel(sheet, r, c);
          const label = rawLabel || `Rumus ${sheetName}!${ref}`;
          formulas.push({
            sheetName,
            cellRef: ref,
            formula: formulaStr.startsWith('=')
              ? formulaStr
              : `=${formulaStr}`,
            label,
            inferredRole: inferFormulaRole(label, formulaStr),
          });
        }
      }
    }

    // Detect data tables in this sheet
    const detected = detectTablesInSheet(sheet, sheetName, range);
    tableMappings.push(...detected);
  }

  const targetSheetName =
    tableMappings[0]?.sheetName ?? wb.SheetNames[0];
  const targetSheet = wb.Sheets[targetSheetName];
  const targetRange = targetSheet?.['!ref']
    ? XLSX.utils.decode_range(targetSheet['!ref'])
    : { s: { r: 0, c: 0 }, e: { r: 0, c: 0 } };

  const metrics = extractSheetPreviewAndMetrics(wb, targetSheetName);
  const summaryBindings = detectSummaryBindings(
    targetSheet,
    targetRange,
    formulas,
    targetSheetName
  );

  // Extract header title / subheader / footer hints from top/bottom text cells of targetSheet
  let detectedHeaderTitle: string | undefined;
  let detectedSubHeader: string | undefined;
  let detectedFooterNote: string | undefined;

  if (targetSheet && targetSheet['!ref']) {
    const topRows: string[] = [];
    const maxTop = Math.min(targetRange.e.r, 5);
    const maxCol = Math.min(targetRange.e.c, 12);
    for (let r = targetRange.s.r; r <= maxTop; r++) {
      for (let c = targetRange.s.c; c <= maxCol; c++) {
        const cell = targetSheet[
          XLSX.utils.encode_cell({ r, c })
        ] as XLSX.CellObject | undefined;
        if (!cell || cell.f) continue;
        const txt = getCellText(cell);
        if (txt && txt.length >= 4 && !txt.includes('{{')) {
          topRows.push(txt);
          break;
        }
      }
    }
    if (topRows[0]) detectedHeaderTitle = topRows[0];
    if (topRows[1] && !matchHeaderColumn(topRows[1])) {
      detectedSubHeader = topRows[1];
    }

    const startFooterScan = Math.max(targetRange.s.r, targetRange.e.r - 4);
    for (let r = targetRange.e.r; r >= startFooterScan; r--) {
      for (let c = targetRange.s.c; c <= maxCol; c++) {
        const cell = targetSheet[
          XLSX.utils.encode_cell({ r, c })
        ] as XLSX.CellObject | undefined;
        if (!cell || cell.f) continue;
        const txt = getCellText(cell);
        if (
          txt &&
          (txt.toLowerCase().includes('catatan') ||
            txt.toLowerCase().includes('dicetak') ||
            txt.toLowerCase().includes('note'))
        ) {
          detectedFooterNote = txt.replace(/^catatan\s*:\s*/i, '').trim();
          break;
        }
      }
      if (detectedFooterNote) break;
    }
  }

  return {
    id: `tpl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    fileName: file.name,
    fileSize: file.size,
    fileExt: ext,
    uploadedAt: Date.now(),
    source: options?.source ?? 'template_upload',
    importedRecordCount: options?.importedRecordCount,
    enabled: true,
    lockOriginalLayout: true,
    workbookBase64,
    sheetNames: [...wb.SheetNames],
    targetSheetName,
    rowCount: metrics.rowCount,
    colCount: metrics.colCount,
    mergeCount: metrics.mergeCount,
    colWidthsCount: metrics.colWidthsCount,
    rowHeightsCount: metrics.rowHeightsCount,
    margins: pdfMargins ?? metrics.margins,
    detectedPaperSize: pdfPaperSize ?? metrics.detectedPaperSize,
    detectedOrientation: pdfOrientation ?? metrics.detectedOrientation,
    detectedHeaderTitle,
    detectedSubHeader,
    detectedFooterNote,
    formulas: formulas.slice(0, 60),
    tableMappings,
    summaryBindings,
    previewRows: metrics.previewRows,
  };
}

export function getTemplateLibraryForSlot(
  settings: ReportTemplateSettings,
  slot: 'weekly' | 'monthly'
): UploadedReportTemplate[] {
  const rawList =
    slot === 'weekly'
      ? settings.weeklyTemplateLibrary
      : settings.monthlyTemplateLibrary;
  const fallback =
    slot === 'weekly'
      ? settings.weeklyUploadedTemplate
      : settings.monthlyUploadedTemplate;

  if (rawList && rawList.length > 0) return rawList;
  return fallback ? [fallback] : [];
}

export function getSelectedTemplateIdForSlot(
  settings: ReportTemplateSettings,
  slot: 'weekly' | 'monthly'
): string | null {
  const lib = getTemplateLibraryForSlot(settings, slot);
  const selectedId =
    slot === 'weekly'
      ? settings.selectedWeeklyTemplateId
      : settings.selectedMonthlyTemplateId;

  if (selectedId === null) return null;
  if (typeof selectedId === 'string' && lib.some((t) => t.id === selectedId)) {
    return selectedId;
  }
  const fallback =
    slot === 'weekly'
      ? settings.weeklyUploadedTemplate
      : settings.monthlyUploadedTemplate;
  return fallback?.enabled && lib.some((t) => t.id === fallback.id)
    ? fallback.id
    : null;
}

export function selectTemplateInLibrary(
  settings: ReportTemplateSettings,
  slot: 'weekly' | 'monthly',
  templateId: string | null
): ReportTemplateSettings {
  const lib = getTemplateLibraryForSlot(settings, slot);
  const nextSelected =
    templateId && lib.some((t) => t.id === templateId) ? templateId : null;
  const nextActive = nextSelected
    ? { ...lib.find((t) => t.id === nextSelected)!, enabled: true }
    : null;

  return {
    ...settings,
    ...(slot === 'weekly'
      ? {
          weeklyTemplateLibrary: lib,
          selectedWeeklyTemplateId: nextSelected,
          weeklyUploadedTemplate: nextActive,
        }
      : {
          monthlyTemplateLibrary: lib,
          selectedMonthlyTemplateId: nextSelected,
          monthlyUploadedTemplate: nextActive,
        }),
    uploadedTemplate: null,
  };
}

export function addTemplateToLibrary(
  settings: ReportTemplateSettings,
  slot: 'weekly' | 'monthly',
  tpl: UploadedReportTemplate,
  selectImmediately = true
): ReportTemplateSettings {
  const prevLib = getTemplateLibraryForSlot(settings, slot);
  const nextLib = [tpl, ...prevLib.filter((t) => t.id !== tpl.id)].slice(0, 12);
  const base: ReportTemplateSettings = {
    ...settings,
    ...(slot === 'weekly'
      ? { weeklyTemplateLibrary: nextLib }
      : { monthlyTemplateLibrary: nextLib }),
    uploadedTemplate: null,
  };
  if (selectImmediately) {
    return selectTemplateInLibrary(base, slot, tpl.id);
  }
  return base;
}

export function updateTemplateInLibrary(
  settings: ReportTemplateSettings,
  slot: 'weekly' | 'monthly',
  updated: UploadedReportTemplate
): ReportTemplateSettings {
  const prevLib = getTemplateLibraryForSlot(settings, slot);
  const nextLib = prevLib.map((t) => (t.id === updated.id ? updated : t));
  const selectedId = getSelectedTemplateIdForSlot(settings, slot);
  const nextActive =
    selectedId === updated.id
      ? updated.enabled
        ? updated
        : null
      : slot === 'weekly'
        ? settings.weeklyUploadedTemplate ?? null
        : settings.monthlyUploadedTemplate ?? null;

  return {
    ...settings,
    ...(slot === 'weekly'
      ? {
          weeklyTemplateLibrary: nextLib,
          selectedWeeklyTemplateId:
            selectedId === updated.id && !updated.enabled ? null : selectedId,
          weeklyUploadedTemplate: nextActive,
        }
      : {
          monthlyTemplateLibrary: nextLib,
          selectedMonthlyTemplateId:
            selectedId === updated.id && !updated.enabled ? null : selectedId,
          monthlyUploadedTemplate: nextActive,
        }),
    uploadedTemplate: null,
  };
}

export function removeTemplateFromLibrary(
  settings: ReportTemplateSettings,
  slot: 'weekly' | 'monthly',
  templateId: string
): ReportTemplateSettings {
  const prevLib = getTemplateLibraryForSlot(settings, slot);
  const nextLib = prevLib.filter((t) => t.id !== templateId);
  const prevSelected = getSelectedTemplateIdForSlot(settings, slot);
  const nextSelected = prevSelected === templateId ? null : prevSelected;
  const nextActive = nextSelected
    ? nextLib.find((t) => t.id === nextSelected) ?? null
    : null;

  return {
    ...settings,
    ...(slot === 'weekly'
      ? {
          weeklyTemplateLibrary: nextLib,
          selectedWeeklyTemplateId: nextSelected,
          weeklyUploadedTemplate: nextActive,
        }
      : {
          monthlyTemplateLibrary: nextLib,
          selectedMonthlyTemplateId: nextSelected,
          monthlyUploadedTemplate: nextActive,
        }),
    uploadedTemplate: null,
  };
}

