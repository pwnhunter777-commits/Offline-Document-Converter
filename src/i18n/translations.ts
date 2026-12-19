import type {LanguageCode, ToolId} from '../types';

export interface TranslationDictionary {
  appName: string;
  appShortName: string;
  slogan: string;
  navTools: string;
  navDocuments: string;
  navHistory: string;
  navSecurity: string;
  navSettings: string;
  searchPlaceholder: string;
  noSearchResults: string;
  clearSearch: string;
  heroTitle: string;
  heroDescription: string;
  exploreTools: string;
  selectFiles: string;
  openDocuments: string;
  privacyInd1: string;
  privacyInd2: string;
  privacyInd3: string;
  privacyInd4: string;
  allToolsHeading: string;
  allToolsSubheading: string;
  filterAll: string;
  filterConvert: string;
  filterOrganize: string;
  filterOptimize: string;
  filterSecurity: string;
  filterUtilities: string;
  openTool: string;
  backToTools: string;
  localPrivacyBanner: string;
  dropzoneTitle: string;
  dropzoneTitleMulti: string;
  dropzoneHint: string;
  browseFiles: string;
  pickFromVault: string;
  supportedFormatsLabel: string;
  largeFileWarning: string;
  invalidFileError: string;
  corruptedFileError: string;
  noFilesSelected: string;
  removeFile: string;
  moveUp: string;
  moveDown: string;
  clearAll: string;
  processing: string;
  readyToDownload: string;
  downloadResult: string;
  downloadZip: string;
  resetWorkspace: string;
  totalPages: string;
  pageNumber: string;
  selectAll: string;
  deselectAll: string;
  selectedCount: string;
  previewLabel: string;
  loadingPreviews: string;
  offlineBanner: string;
  onlineReadyLabel: string;
  offlineReadyLabel: string;
  installApp: string;
  installOnIOS: string;
  iosInstallTitle: string;
  iosInstallStep1: string;
  iosInstallStep2: string;
  desktopInstallTitle: string;
  desktopInstallStep1: string;
  desktopInstallStep2: string;
  close: string;
  confirmTitle: string;
  confirmCancel: string;
  confirmProceed: string;
  themeLabel: string;
  themeLight: string;
  themeDark: string;
  themeSystem: string;
  languageLabel: string;
  languageEnglish: string;
  languageTamil: string;
  // Tool names & short descriptions
  tools: Record<
    ToolId,
    {
      name: string;
      shortDesc: string;
      actionLabel: string;
    }
  >;
  // Image to PDF
  imgPageSize: string;
  imgPageFit: string;
  imgOrientation: string;
  imgPortrait: string;
  imgLandscape: string;
  imgAuto: string;
  imgMargins: string;
  imgMarginNone: string;
  imgMarginSmall: string;
  imgMarginNormal: string;
  imgMarginLarge: string;
  imgFitMode: string;
  imgFitContain: string;
  imgFitCover: string;
  imgFitOriginal: string;
  imgReorderHint: string;
  // PDF to Word
  pdfToWordNoticeTitle: string;
  pdfToWordNoticeBody: string;
  pdfToWordScannedWarning: string;
  pdfToWordExtractedPreview: string;
  pdfToWordCharsExtracted: string;
  // Word to PDF
  wordToPdfPreviewTitle: string;
  wordToPdfNotice: string;
  wordToPdfConverting: string;
  // Merge PDF
  mergeOrderHint: string;
  mergeTotalFiles: string;
  mergeNeedTwo: string;
  // Split PDF
  splitModeLabel: string;
  splitModeIndividual: string;
  splitModeRanges: string;
  splitModeSelected: string;
  splitRangesInputLabel: string;
  splitRangesPlaceholder: string;
  splitRangesHelp: string;
  splitOutputCount: string;
  splitInvalidRanges: string;
  // Compress PDF
  compressModeLabel: string;
  compressModeLossless: string;
  compressModeLow: string;
  compressModeMedium: string;
  compressModeHigh: string;
  compressModeDescLossless: string;
  compressModeDescRaster: string;
  compressOriginalSize: string;
  compressNewSize: string;
  compressSavings: string;
  compressNoReductionTitle: string;
  compressNoReductionBody: string;
  // PDF to Image
  imgFormatLabel: string;
  imgQualityLabel: string;
  imgQualityLow: string;
  imgQualityMed: string;
  imgQualityHigh: string;
  imgScaleLabel: string;
  imgSelectPagesHint: string;
  imgDownloadSingle: string;
  // Rotate PDF
  rotateTargetLabel: string;
  rotateAllPages: string;
  rotateSelectedPages: string;
  rotateAngleLabel: string;
  rotateAngle90: string;
  rotateAngle180: string;
  rotateAngle270: string;
  rotateNoSelection: string;
  // Remove Pages
  removePagesHint: string;
  removeAllError: string;
  removeRemainingLabel: string;
  // Extract Pages
  extractPagesHint: string;
  extractRangeLabel: string;
  extractRangePlaceholder: string;
  // History
  historyTitle: string;
  historySubtitle: string;
  historySearchPlaceholder: string;
  historyFilterAll: string;
  historyClearAll: string;
  historyClearConfirm: string;
  historyEmptyTitle: string;
  historyEmptyDesc: string;
  historyColFile: string;
  historyColTool: string;
  historyColSize: string;
  historyColDate: string;
  historyColStatus: string;
  historyDeleteRecord: string;
  historyMetadataNote: string;
  statusSuccess: string;
  statusWarning: string;
  statusError: string;
  // Settings
  settingsTitle: string;
  settingsSubtitle: string;
  settingsAppearance: string;
  settingsDataTitle: string;
  settingsClearHistoryBtn: string;
  settingsClearHistoryDesc: string;
  settingsClearCacheBtn: string;
  settingsClearCacheDesc: string;
  settingsClearCacheConfirm: string;
  settingsCacheCleared: string;
  settingsFullResetBtn: string;
  settingsFullResetDesc: string;
  settingsFullResetConfirm: string;
  settingsPrivacyTitle: string;
  settingsPrivacyBody: string;
  settingsAboutTitle: string;
  settingsAboutBody: string;
  settingsVersionLabel: string;
  settingsInstalledStatus: string;
  settingsNotInstalledStatus: string;
  // Quick File Router modal
  quickSelectTitle: string;
  quickSelectSubtitle: string;
  quickSelectChooseTool: string;
  quickSelectMixedError: string;
  // Pagination, compress warning, password PDFs
  showingPagesPrefix: string;
  showingPagesOf: string;
  showingPagesSuffix: string;
  loadMorePages: string;
  pageRangeInputLabel: string;
  pageRangePlaceholder: string;
  compressRasterWarningTitle: string;
  compressRasterWarningBody: string;
  compressDownloadAnyway: string;
  passwordProtectedTitle: string;
  passwordProtectedLibBody: string;
  passwordProtectedJsBody: string;
  passwordInputPlaceholder: string;
  passwordUnlockBtn: string;
  passwordIncorrectError: string;
  duplicateFileSkipped: string;
  downloadFailedError: string;
  signVisualOnlyNotice: string;
  signMissingSignatureError: string;
  signUploadPngJpgError: string;
  clipboardUnavailableError: string;
  watermarkEmptyError: string;
  pdfCompareEncryptedBody: string;
  // UX, accessibility, navigation, cancellation, history export
  singleFileOnlyUsed: string;
  confirmLargeFileMessage: string;
  imgExportingAllPages: string;
  historyExportJson: string;
  historyActionFailed: string;
  cancelProcessing: string;
  processingCancelled: string;
  // Studio Dashboard & Document Vault
  sidebarMenuTitle: string;
  studioStatsTools: string;
  studioStatsDocs: string;
  studioStatsHistory: string;
  studioStatsEncryption: string;
  vaultSaveToVault: string;
  vaultSavedSuccess: string;
  vaultSaveFailed: string;
  vaultEncryptionError: string;
  vaultSortLabel: string;
  vaultTitle: string;
  vaultSubtitle: string;
  vaultAllFiles: string;
  vaultFavorites: string;
  vaultRecent: string;
  vaultTrash: string;
  vaultFolders: string;
  vaultNewFolder: string;
  vaultFolderPlaceholder: string;
  vaultUploadFiles: string;
  vaultEmptyTitle: string;
  vaultEmptyDesc: string;
  vaultStorageTitle: string;
  vaultActiveStorage: string;
  vaultTrashStorage: string;
  vaultBrowserQuota: string;
  vaultEmptyBin: string;
  vaultEmptyBinConfirm: string;
  vaultRestore: string;
  vaultDeleteForever: string;
  vaultMoveToTrash: string;
  vaultRename: string;
  vaultOpenInTool: string;
  vaultBulkSelected: string;
  vaultMoveToFolder: string;
  vaultRootFolder: string;
  vaultDownloadSelected: string;
  vaultFavoriteAction: string;
  vaultEncryptedBadge: string;
  vaultPickModalTitle: string;
  // Security Center
  secTitle: string;
  secSubtitle: string;
  secSafeguardsTitle: string;
  secPolicyTitle: string;
  secMaxFileSizeLabel: string;
  secMaxBatchFilesLabel: string;
  secMaxZipExpandedLabel: string;
  secStripMetadataLabel: string;
  secAutoCleanLabel: string;
  secEncryptStorageLabel: string;
  secSavePolicyBtn: string;
  secPolicySaved: string;
  secCleanNowBtn: string;
  secCleanedToast: string;
  secShredKeyBtn: string;
  secShredKeyConfirm: string;
  secKeyShreddedToast: string;
  secEventsTitle: string;
  secEventsEmpty: string;
  secClearEventsBtn: string;
  secExportEventsBtn: string;
  secBlockedFileMsg: string;
  secFileTooLargeMsg: string;
  secZipBombMsg: string;
  secBatchLimitMsg: string;
  // New Tools Copy
  excelOrientationLabel: string;
  excelPreviewTitle: string;
  pptxPreviewTitle: string;
  pdfToExcelDownloadXlsx: string;
  pdfToExcelDownloadCsv: string;
  ocrLangLabel: string;
  ocrLangEng: string;
  ocrLangTam: string;
  ocrLangBoth: string;
  ocrConfidenceLabel: string;
  ocrCopyText: string;
  ocrDownloadTxt: string;
  ocrDownloadDocx: string;
  ocrDownloadPdf: string;
  signDrawTab: string;
  signTypeTab: string;
  signUploadTab: string;
  signClearPad: string;
  signTypedPlaceholder: string;
  signTargetPageLabel: string;
  signSizeLabel: string;
  signPlacementHint: string;
  watermarkTextLabel: string;
  watermarkOpacityLabel: string;
  watermarkRotationLabel: string;
  watermarkFontSizeLabel: string;
  watermarkLayoutLabel: string;
  watermarkLayoutDiagonal: string;
  watermarkLayoutTiled: string;
  watermarkColorLabel: string;
  metaTitleLabel: string;
  metaAuthorLabel: string;
  metaSubjectLabel: string;
  metaKeywordsLabel: string;
  metaCreatorLabel: string;
  metaProducerLabel: string;
  metaScrubBtn: string;
  compareFileALabel: string;
  compareFileBLabel: string;
  compareSimilarityLabel: string;
  compareAddedLabel: string;
  compareRemovedLabel: string;
  compareUnchangedLabel: string;
  imgCompressFormatLabel: string;
  imgCompressQualityLabel: string;
  imgCompressMaxDimLabel: string;
  imgCompressOriginalDim: string;
  scanStartCamera: string;
  scanStopCamera: string;
  scanCapturePhoto: string;
  scanCameraUnavailable: string;
  scanFilterLabel: string;
  scanFilterOriginal: string;
  scanFilterColorBoost: string;
  scanFilterGrayscale: string;
  scanFilterBw: string;
  scanPagesLabel: string;
  qrTabLabel: string;
  barcodeTabLabel: string;
  qrContentLabel: string;
  qrContentPlaceholder: string;
  qrEccLabel: string;
  barcodeValueLabel: string;
  barcodeFormatLabel: string;
  qrDownloadPng: string;
  qrDownloadSvg: string;
  qrDownloadPdf: string;
  // Dashboard Upgrade
  dashDropTitle: string;
  dashDropSubtitle: string;
  dashQuickActions: string;
  dashStorageUsed: string;
  dashRecentDocs: string;
  dashFavoriteDocs: string;
  dashFrequentTools: string;
  dashRecentActivity: string;
  dashNoDocsYet: string;
  dashNoActivityYet: string;
  dashViewAll: string;
  // Shared New Tool Keys
  printDocument: string;
  saveToVault: string;
  resetFiles: string;
  downloadFile: string;
  downloadFailed: string;
  conversionSuccess: string;
  conversionFailed: string;
  operationCancelled: string;
  encryptedPdfError: string;
  convertAction: string;
  copiedToClipboard: string;
  copyText: string;
  portrait: string;
  landscape: string;
  pageSize: string;
  fontSizeLabel: string;
  marginLabel: string;
  outputFormat: string;
  sanitizedPreviewLabel: string;
  htmlEditorLabel: string;
  txtEditorLabel: string;
  txtEditorPlaceholder: string;
  includePageSeparators: string;
  extractedTextLabel: string;
  batchModeLabel: string;
  batchRunAction: string;
  // PDF Editor
  edSelect: string;
  edText: string;
  edHighlight: string;
  edUnderline: string;
  edStrike: string;
  edRect: string;
  edEllipse: string;
  edLine: string;
  edArrow: string;
  edDraw: string;
  edInsertImage: string;
  edUndo: string;
  edDeleteSelected: string;
  edEditMode: string;
  edPreviewChanges: string;
  edTextPlaceholder: string;
  edStrokeWidth: string;
  edPages: string;
  edRotatePage: string;
  edDuplicatePage: string;
  edDeletePage: string;
  edDragReorderHint: string;
  edBookmarks: string;
  edBookmarkPlaceholder: string;
  edAddBookmark: string;
  edNoBookmarks: string;
  edPageNumbers: string;
  edExportPdf: string;
  // Background Remover
  bgColorPicked: string;
  bgMode: string;
  bgFloodFill: string;
  bgGlobal: string;
  bgTolerance: string;
  bgFeather: string;
  bgTargetColor: string;
  bgReplaceSolid: string;
  bgClickToPick: string;
  bgResultPreview: string;
  bgRemoveAction: string;
  // Compress PDF Upgrade
  compressModeCustom: string;
  compressModeDescCustom: string;
  compressQualityLabel: string;
  compressScaleLabel: string;
  compressTargetSizeLabel: string;
  compressBeforeLabel: string;
  compressAfterLabel: string;
  // Scanner Upgrade
  scanAutoCrop: string;
  scanNoEdgesDetected: string;
  // Compare PDF Upgrade
  compareAllPages: string;
  compareChangedOnly: string;
  compareSideBySide: string;
  compareDiffOnly: string;
  compareNoChangedPages: string;
  compareChangedLabel: string;
  compareIdenticalLabel: string;
  // Vault Password Lock & Upgrade
  vaultLockedTitle: string;
  vaultLockedDesc: string;
  vaultPasswordPlaceholder: string;
  vaultUnlockBtn: string;
  vaultLockNowBtn: string;
  vaultFilterAllTypes: string;
  vaultCopySuccess: string;
  vaultDuplicate: string;
  vaultPasswordTooShort: string;
  vaultLockEnabledToast: string;
  vaultLockDisabledToast: string;
  // Security Center Lock & Backup
  secBackupExportedToast: string;
  secBackupRestoredToast: string;
  secVaultLockTitle: string;
  secVaultLockDesc: string;
  secCurrentPasswordPlaceholder: string;
  secEnableLockBtn: string;
  secDisableLockBtn: string;
  secBackupTitle: string;
  secBackupDesc: string;
  secBackupPassphrasePlaceholder: string;
  secExportBackupBtn: string;
  secRestoreBackupBtn: string;
  secAutoLockLabel: string;
}

export const TRANSLATIONS: Record<LanguageCode, TranslationDictionary> = {
  en: {
    appName: 'Offline Document Studio',
    appShortName: 'DocStudio',
    slogan: 'Convert, Edit, Sign & Organize Documents. 100% Offline.',
    navTools: 'Tools',
    navDocuments: 'My Documents',
    navHistory: 'History',
    navSecurity: 'Security',
    navSettings: 'Settings',
    searchPlaceholder: 'Search tools or documents (Ctrl+K)...',
    noSearchResults: 'No tools match your search.',
    clearSearch: 'Clear search',
    heroTitle: 'Your Documents. Your Device. Your Privacy.',
    heroDescription:
      'Convert, sign, OCR, compare, compress, and organize PDF, Office, and image files completely inside your browser with zero uploads.',
    exploreTools: 'Explore Tools',
    selectFiles: 'Select Files',
    openDocuments: 'My Documents',
    privacyInd1: '100% Local Processing',
    privacyInd2: 'Offline Ready PWA',
    privacyInd3: 'No File Uploads',
    privacyInd4: 'Encrypted Vault',
    allToolsHeading: 'Document Studio Tools',
    allToolsSubheading: 'Choose a secure local workspace to convert, protect, OCR, or organize files.',
    filterAll: 'All Tools',
    filterConvert: 'Convert',
    filterOrganize: 'Organize',
    filterOptimize: 'Optimize',
    filterSecurity: 'Sign & Protect',
    filterUtilities: 'Scan & Utilities',
    openTool: 'Open Tool',
    backToTools: 'Back to All Tools',
    localPrivacyBanner: 'Your files stay strictly on this device. Zero network uploads.',
    dropzoneTitle: 'Drop your file here, or click to browse',
    dropzoneTitleMulti: 'Drop your files here, or click to browse',
    dropzoneHint: 'Processing runs locally with magic-byte validation and memory cleanup.',
    browseFiles: 'Browse Files',
    pickFromVault: 'From My Documents',
    supportedFormatsLabel: 'Supported formats',
    largeFileWarning: 'Large file detected (> 50 MB). Local processing may take longer depending on device memory.',
    invalidFileError: 'Blocked by security validation: unsupported extension, MIME type, or file signature.',
    corruptedFileError: 'Could not read this file. It may be corrupted, malformed, or password-protected.',
    noFilesSelected: 'Please select at least one file to continue.',
    removeFile: 'Remove',
    moveUp: 'Move up',
    moveDown: 'Move down',
    clearAll: 'Clear all',
    processing: 'Processing locally...',
    readyToDownload: 'Processing complete and ready.',
    downloadResult: 'Download File',
    downloadZip: 'Download All (ZIP)',
    resetWorkspace: 'Start New File',
    totalPages: 'Total pages',
    pageNumber: 'Page',
    selectAll: 'Select All',
    deselectAll: 'Deselect All',
    selectedCount: 'Selected',
    previewLabel: 'Preview',
    loadingPreviews: 'Rendering previews locally...',
    offlineBanner: 'Offline Mode — Running 100% from local device cache.',
    onlineReadyLabel: 'Offline Cache Ready',
    offlineReadyLabel: 'Offline Mode Active',
    installApp: 'Install App',
    installOnIOS: 'Install on iOS',
    iosInstallTitle: 'Install on iPhone or iPad',
    iosInstallStep1: 'Tap the Share icon in your Safari toolbar.',
    iosInstallStep2: 'Scroll down and tap "Add to Home Screen".',
    desktopInstallTitle: 'Install Offline Document Studio',
    desktopInstallStep1: 'Open the browser menu or click the Install icon in the address bar.',
    desktopInstallStep2: 'Select "Install" or "Add to Home Screen" for full offline use.',
    close: 'Close',
    confirmTitle: 'Confirm Action',
    confirmCancel: 'Cancel',
    confirmProceed: 'Confirm',
    themeLabel: 'Appearance',
    themeLight: 'Light',
    themeDark: 'Dark',
    themeSystem: 'System',
    languageLabel: 'Language',
    languageEnglish: 'English',
    languageTamil: 'தமிழ் (Tamil)',
    tools: {
      'image-to-pdf': {
        name: 'Image to PDF',
        shortDesc: 'Combine JPG, PNG, and WEBP images into a customizable PDF.',
        actionLabel: 'Create PDF',
      },
      'pdf-to-word': {
        name: 'PDF to Word',
        shortDesc: 'Extract structured text, headings, and images from PDFs into DOCX.',
        actionLabel: 'Convert to DOCX',
      },
      'word-to-pdf': {
        name: 'Word to PDF',
        shortDesc: 'Convert DOCX documents into paginated, selectable A4 PDFs.',
        actionLabel: 'Convert to PDF',
      },
      'pdf-to-excel': {
        name: 'PDF to Excel',
        shortDesc: 'Extract table rows and columns from PDFs into XLSX or CSV.',
        actionLabel: 'Extract Spreadsheet',
      },
      'excel-to-pdf': {
        name: 'Excel to PDF',
        shortDesc: 'Convert XLSX spreadsheets and CSV files into clean PDF tables.',
        actionLabel: 'Convert to PDF',
      },
      'pptx-to-pdf': {
        name: 'PowerPoint to PDF',
        shortDesc: 'Convert PPTX slide decks and slide images into widescreen PDF.',
        actionLabel: 'Convert Slides',
      },
      'pdf-to-image': {
        name: 'PDF to Image',
        shortDesc: 'Export PDF pages as crisp PNG or JPG images or a ZIP bundle.',
        actionLabel: 'Export Images',
      },
      'ocr-tool': {
        name: 'Offline OCR',
        shortDesc: 'Recognize English & Tamil text from scanned images or PDFs locally.',
        actionLabel: 'Run OCR',
      },
      'merge-pdf': {
        name: 'Merge PDF',
        shortDesc: 'Combine multiple PDF documents in custom order into one PDF.',
        actionLabel: 'Merge PDFs',
      },
      'split-pdf': {
        name: 'Split PDF',
        shortDesc: 'Divide a PDF by custom page ranges, individual pages, or selection.',
        actionLabel: 'Split PDF',
      },
      'rotate-pdf': {
        name: 'Rotate PDF',
        shortDesc: 'Rotate specific pages or an entire PDF by 90°, 180°, or 270°.',
        actionLabel: 'Apply Rotation',
      },
      'remove-pages': {
        name: 'Remove PDF Pages',
        shortDesc: 'Pick unwanted pages from thumbnails and export a clean PDF.',
        actionLabel: 'Remove Selected Pages',
      },
      'extract-pages': {
        name: 'Extract PDF Pages',
        shortDesc: 'Select specific pages or ranges to save as a new PDF.',
        actionLabel: 'Extract Pages',
      },
      'compress-pdf': {
        name: 'Compress PDF',
        shortDesc: 'Reduce PDF size via lossless cleanup or calibrated rasterization.',
        actionLabel: 'Compress PDF',
      },
      'image-compress': {
        name: 'Image Compressor',
        shortDesc: 'Shrink JPG, PNG, and WEBP sizes locally while stripping EXIF data.',
        actionLabel: 'Compress Images',
      },
      'pdf-sign': {
        name: 'Sign PDF',
        shortDesc: 'Draw, type, or upload a signature and stamp it onto PDF pages.',
        actionLabel: 'Apply Signature',
      },
      'pdf-watermark': {
        name: 'Watermark PDF',
        shortDesc: 'Add custom diagonal or tiled text watermarks across PDF pages.',
        actionLabel: 'Add Watermark',
      },
      'pdf-metadata': {
        name: 'PDF Metadata Editor',
        shortDesc: 'Inspect, update, or scrub identifying PDF document properties.',
        actionLabel: 'Save Metadata',
      },
      'pdf-compare': {
        name: 'Compare PDFs',
        shortDesc: 'Compare two PDFs side-by-side with text and visual pixel diffs.',
        actionLabel: 'Compare Documents',
      },
      'doc-scanner': {
        name: 'Document Scanner',
        shortDesc: 'Scan pages via camera or photos with contrast cleanup to PDF.',
        actionLabel: 'Export Scan PDF',
      },
      'qr-barcode': {
        name: 'QR & Barcode Studio',
        shortDesc: 'Generate offline QR codes and standard barcodes as PNG, SVG, or PDF.',
        actionLabel: 'Generate Code',
      },
      'pdf-editor': {
        name: 'Advanced PDF Editor',
        shortDesc: 'Annotate text, highlight, draw shapes, insert images, reorder pages, and add bookmarks.',
        actionLabel: 'Edit PDF',
      },
      'pdf-to-html': {
        name: 'PDF to HTML',
        shortDesc: 'Convert PDF documents into clean, sanitized, offline-ready HTML files.',
        actionLabel: 'Convert to HTML',
      },
      'html-to-pdf': {
        name: 'HTML to PDF',
        shortDesc: 'Turn sanitized HTML markup or files into crisp, paginated PDF documents.',
        actionLabel: 'Convert to PDF',
      },
      'pdf-to-txt': {
        name: 'PDF to Text',
        shortDesc: 'Extract plain UTF-8 text from PDFs with optional page separators.',
        actionLabel: 'Extract Text',
      },
      'txt-to-pdf': {
        name: 'Text to PDF',
        shortDesc: 'Format plain English or Tamil text files into clean, printable PDFs.',
        actionLabel: 'Create PDF',
      },
      'batch-convert': {
        name: 'Batch Converter',
        shortDesc: 'Convert multiple PDF, Office, HTML, TXT, or image files at once into a ZIP.',
        actionLabel: 'Run Batch',
      },
      'bg-remove': {
        name: 'Background Remover',
        shortDesc: 'Remove solid backgrounds from images locally with tolerance and feathering.',
        actionLabel: 'Remove Background',
      },
      'doc-templates': {
        name: 'Document Templates',
        shortDesc: 'Build invoices, resumes, letters, and certificates to print or export as PDF.',
        actionLabel: 'Export Template',
      },
    },
    imgPageSize: 'Page Size',
    imgPageFit: 'Fit to Image',
    imgOrientation: 'Orientation',
    imgPortrait: 'Portrait',
    imgLandscape: 'Landscape',
    imgAuto: 'Auto per Image',
    imgMargins: 'Margins',
    imgMarginNone: 'None (0 mm)',
    imgMarginSmall: 'Small (10 mm)',
    imgMarginNormal: 'Normal (20 mm)',
    imgMarginLarge: 'Large (30 mm)',
    imgFitMode: 'Image Fit',
    imgFitContain: 'Fit Inside Page',
    imgFitCover: 'Fill Page (Crop)',
    imgFitOriginal: 'Center Original',
    imgReorderHint: 'Use the arrows to arrange page order before creating your PDF.',
    pdfToWordNoticeTitle: 'Local Text Reconstruction',
    pdfToWordNoticeBody:
      'Preserves extracted text, headings, paragraphs, bullet lists, embedded images, and font styles when present in PDF metadata. For scanned image PDFs without text layers, use Offline OCR.',
    pdfToWordScannedWarning:
      'Very little selectable text detected. Try Offline OCR for scanned pages.',
    pdfToWordExtractedPreview: 'Extracted Document Preview',
    pdfToWordCharsExtracted: 'characters extracted',
    wordToPdfPreviewTitle: 'Sanitized Document Preview',
    wordToPdfNotice: 'Headings, lists, tables, and images render locally into A4 PDF pages.',
    wordToPdfConverting: 'Rendering formatted pages...',
    mergeOrderHint: 'Use arrows to reorder PDFs from top to bottom.',
    mergeTotalFiles: 'files ready',
    mergeNeedTwo: 'Upload at least 2 PDF files to merge them.',
    splitModeLabel: 'Split Method',
    splitModeIndividual: 'Every page as separate PDF',
    splitModeRanges: 'Custom page ranges',
    splitModeSelected: 'Select specific pages',
    splitRangesInputLabel: 'Page ranges (comma-separated)',
    splitRangesPlaceholder: 'e.g. 1-5, 6-10, 2, 4, 6',
    splitRangesHelp: 'Each range creates a separate PDF file.',
    splitOutputCount: 'Output documents',
    splitInvalidRanges: 'Enter valid page numbers or ranges within page count.',
    compressModeLabel: 'Compression Level',
    compressModeLossless: 'Lossless Structure Cleanup',
    compressModeLow: 'Low Compression (High Quality)',
    compressModeMedium: 'Medium Compression (Balanced)',
    compressModeHigh: 'High Compression (Smallest Size)',
    compressModeDescLossless: 'Strips metadata without altering pixels. Best for text PDFs.',
    compressModeDescRaster: 'Re-encodes pages as calibrated JPEG images.',
    compressOriginalSize: 'Original Size',
    compressNewSize: 'Compressed Size',
    compressSavings: 'Size Reduction',
    compressNoReductionTitle: 'File Already Optimized',
    compressNoReductionBody: 'Output would not be smaller at this level. Try High mode or keep the original.',
    imgFormatLabel: 'Image Format',
    imgQualityLabel: 'Quality',
    imgQualityLow: 'Standard (65%)',
    imgQualityMed: 'Balanced (82%)',
    imgQualityHigh: 'High (95%)',
    imgScaleLabel: 'Resolution Scale',
    imgSelectPagesHint: 'Click pages below to pick specific pages, or export all.',
    imgDownloadSingle: 'Save Image',
    rotateTargetLabel: 'Apply Rotation To',
    rotateAllPages: 'All Pages',
    rotateSelectedPages: 'Selected Pages Only',
    rotateAngleLabel: 'Clockwise Rotation',
    rotateAngle90: '90° Right',
    rotateAngle180: '180° Flip',
    rotateAngle270: '270° (90° Left)',
    rotateNoSelection: 'Select at least one page to rotate, or choose "All Pages".',
    removePagesHint: 'Click pages below to mark them for removal.',
    removeAllError: 'Cannot remove all pages. Keep at least 1 page.',
    removeRemainingLabel: 'Pages remaining',
    extractPagesHint: 'Select thumbnails or enter page numbers/ranges to extract.',
    extractRangeLabel: 'Or enter pages / ranges',
    extractRangePlaceholder: 'e.g. 1, 3-5, 8',
    historyTitle: 'Local Conversion History',
    historySubtitle: 'Metadata stored locally in encrypted IndexedDB. Never uploaded.',
    historySearchPlaceholder: 'Search by file name or tool...',
    historyFilterAll: 'All Operations',
    historyClearAll: 'Clear History',
    historyClearConfirm: 'Remove all conversion history records from this device?',
    historyEmptyTitle: 'No conversions recorded yet',
    historyEmptyDesc: 'Completed local operations appear here automatically.',
    historyColFile: 'File',
    historyColTool: 'Operation',
    historyColSize: 'Size',
    historyColDate: 'Date & Time',
    historyColStatus: 'Status',
    historyDeleteRecord: 'Delete record',
    historyMetadataNote: 'Metadata only · Encrypted when Web Crypto is enabled',
    statusSuccess: 'Completed',
    statusWarning: 'Completed with note',
    statusError: 'Failed',
    settingsTitle: 'Settings & Offline Cache',
    settingsSubtitle: 'Configure theme, language, and PWA offline storage.',
    settingsAppearance: 'Preferences',
    settingsDataTitle: 'Local Storage & Cache',
    settingsClearHistoryBtn: 'Clear Conversion History',
    settingsClearHistoryDesc: 'Deletes saved metadata entries from IndexedDB.',
    settingsClearCacheBtn: 'Reset App Preferences',
    settingsClearCacheDesc: 'Resets theme and language while keeping offline cache intact.',
    settingsClearCacheConfirm: 'Reset saved theme and language preferences to defaults?',
    settingsCacheCleared: 'App preferences reset.',
    settingsFullResetBtn: 'Full Offline Cache Reset & Reload',
    settingsFullResetDesc: 'Unregisters service worker, clears cache, and reloads.',
    settingsFullResetConfirm:
      'Warning: Deletes all cached offline files. Internet is needed to reload.',
    settingsPrivacyTitle: 'Privacy & Security Guarantee',
    settingsPrivacyBody:
      'Every conversion runs in local browser memory using WebAssembly, Canvas, and Web Workers. PDF passwords are never stored, HTML previews are strictly sanitized, and local IndexedDB records use AES-GCM encryption when supported.',
    settingsAboutTitle: 'About Offline Document Studio',
    settingsAboutBody:
      'An all-in-one installable PWA document studio with 29 local tools and an encrypted document vault.',
    settingsVersionLabel: 'Studio Version',
    settingsInstalledStatus: 'Installed as Standalone App',
    settingsNotInstalledStatus: 'Running in Browser',
    quickSelectTitle: 'Choose a Tool for Your File',
    quickSelectSubtitle: 'Select an operation to open directly with your chosen file.',
    quickSelectChooseTool: 'Open in',
    quickSelectMixedError: 'Select compatible files of the same type.',
    showingPagesPrefix: 'Showing',
    showingPagesOf: 'of',
    showingPagesSuffix: 'pages',
    loadMorePages: 'Load more',
    pageRangeInputLabel: 'Or enter pages / ranges',
    pageRangePlaceholder: 'e.g. 1, 3-5, 65',
    compressRasterWarningTitle: 'Raster compression converts pages into images',
    compressRasterWarningBody:
      'Low, Medium, and High modes render pages as JPEG images. Text will not be selectable. Use Lossless mode to keep vector text intact.',
    compressDownloadAnyway: 'Download anyway',
    passwordProtectedTitle: 'This PDF is password-protected',
    passwordProtectedLibBody:
      'Password-protected PDFs cannot be modified directly in this offline editing tool. Unlock or export an unencrypted copy first.',
    passwordProtectedJsBody:
      'Enter password locally in memory to unlock this PDF. Passwords are never saved.',
    passwordInputPlaceholder: 'Enter PDF password',
    passwordUnlockBtn: 'Unlock PDF',
    passwordIncorrectError: 'Incorrect password. Please try again.',
    duplicateFileSkipped: 'Skipped duplicate file(s) already in the list.',
    downloadFailedError: 'Could not start file download. Try again or save to My Documents.',
    signVisualOnlyNotice:
      'Visual signature only: embeds your drawn, typed, or uploaded image onto PDF pages (not a cryptographic PKI certificate).',
    signMissingSignatureError: 'Create, type, or upload a signature first.',
    signUploadPngJpgError: 'Please upload a valid PNG or JPEG signature image.',
    clipboardUnavailableError: 'Clipboard write is unavailable in this browser context.',
    watermarkEmptyError: 'Enter watermark text before applying.',
    pdfCompareEncryptedBody: 'Unlock or export unencrypted copies of both PDFs before comparing.',
    singleFileOnlyUsed: 'Only the first file was used for this single-file tool.',
    confirmLargeFileMessage:
      'This file is larger than the warning threshold. Local processing may use significant memory. Continue?',
    imgExportingAllPages: 'Exporting: all pages',
    historyExportJson: 'Export history (JSON)',
    historyActionFailed: 'Could not update local conversion history.',
    cancelProcessing: 'Cancel',
    processingCancelled: 'Processing cancelled.',
    // Studio Dashboard & Document Vault
    sidebarMenuTitle: 'Workspace',
    studioStatsTools: 'Offline Tools',
    studioStatsDocs: 'Vault Files',
    studioStatsHistory: 'Logged Jobs',
    studioStatsEncryption: 'Vault Encryption',
    vaultSaveToVault: 'Save to My Documents',
    vaultSavedSuccess: 'Saved securely to My Documents.',
    vaultSaveFailed: 'Could not save to My Documents.',
    vaultEncryptionError: 'Local encryption is unavailable, so this file was not saved unencrypted. Enable Web Crypto or disable encryption in Security settings.',
    vaultSortLabel: 'Sort documents',
    vaultTitle: 'My Documents Vault',
    vaultSubtitle: 'Organize, search, favorite, and reuse documents locally inside IndexedDB.',
    vaultAllFiles: 'All Files',
    vaultFavorites: 'Favorites',
    vaultRecent: 'Recently Opened',
    vaultTrash: 'Recycle Bin',
    vaultFolders: 'Folders',
    vaultNewFolder: 'New Folder',
    vaultFolderPlaceholder: 'Folder name...',
    vaultUploadFiles: 'Upload to Vault',
    vaultEmptyTitle: 'No documents in this view',
    vaultEmptyDesc: 'Upload files or save converted outputs directly from any Studio tool.',
    vaultStorageTitle: 'Storage Manager',
    vaultActiveStorage: 'Active Vault',
    vaultTrashStorage: 'Recycle Bin',
    vaultBrowserQuota: 'Browser Quota',
    vaultEmptyBin: 'Empty Recycle Bin',
    vaultEmptyBinConfirm: 'Permanently delete every document in the Recycle Bin?',
    vaultRestore: 'Restore',
    vaultDeleteForever: 'Delete Permanently',
    vaultMoveToTrash: 'Move to Bin',
    vaultRename: 'Rename',
    vaultOpenInTool: 'Open in Tool',
    vaultBulkSelected: 'selected',
    vaultMoveToFolder: 'Move to folder...',
    vaultRootFolder: 'Root (No folder)',
    vaultDownloadSelected: 'Download ZIP',
    vaultFavoriteAction: 'Favorite',
    vaultEncryptedBadge: 'AES-GCM Protected',
    vaultPickModalTitle: 'Select File from My Documents',
    // Security Center
    secTitle: 'Security & Privacy Center',
    secSubtitle: 'Verify active protections, configure resource limits, and inspect security events.',
    secSafeguardsTitle: 'Verified Runtime Safeguards',
    secPolicyTitle: 'Resource Limits & Privacy Policy',
    secMaxFileSizeLabel: 'Max single file size (MB)',
    secMaxBatchFilesLabel: 'Max files per batch',
    secMaxZipExpandedLabel: 'Max ZIP/OOXML unpacked size (MB)',
    secStripMetadataLabel: 'Strip identifying metadata on export where supported',
    secAutoCleanLabel: 'Auto-cleanup temporary memory URLs (minutes)',
    secEncryptStorageLabel: 'Encrypt IndexedDB history, vault, and security logs (AES-GCM-256)',
    secSavePolicyBtn: 'Save Security Policy',
    secPolicySaved: 'Security policy saved.',
    secCleanNowBtn: 'Clean Temp Memory Now',
    secCleanedToast: 'Temporary Object URLs and memory buffers cleared.',
    secShredKeyBtn: 'Shred Encryption Key & Wipe Vault',
    secShredKeyConfirm:
      'Warning: This destroys your local Web Crypto key and wipes all vault documents and security logs permanently.',
    secKeyShreddedToast: 'Local encryption key shredded and vault wiped.',
    secEventsTitle: 'Security Event Log (Non-Content)',
    secEventsEmpty: 'No security events recorded yet.',
    secClearEventsBtn: 'Clear Log',
    secExportEventsBtn: 'Export Log (JSON)',
    secBlockedFileMsg: 'Blocked invalid or mismatched file signature.',
    secFileTooLargeMsg: 'File exceeds configured maximum file-size limit.',
    secZipBombMsg: 'Blocked unsafe or oversized ZIP/OOXML archive.',
    secBatchLimitMsg: 'Selection exceeds configured batch file limit.',
    // New tools UI
    excelOrientationLabel: 'Page Orientation',
    excelPreviewTitle: 'Sanitized Spreadsheet Preview',
    pptxPreviewTitle: 'Sanitized Slide Deck Preview',
    pdfToExcelDownloadXlsx: 'Download Excel (.xlsx)',
    pdfToExcelDownloadCsv: 'Download CSV (.csv)',
    ocrLangLabel: 'Recognition Language',
    ocrLangEng: 'English (eng)',
    ocrLangTam: 'Tamil (tam)',
    ocrLangBoth: 'English + Tamil',
    ocrConfidenceLabel: 'Confidence',
    ocrCopyText: 'Copy Text',
    ocrDownloadTxt: 'Download TXT',
    ocrDownloadDocx: 'Download DOCX',
    ocrDownloadPdf: 'Download PDF',
    signDrawTab: 'Draw',
    signTypeTab: 'Type',
    signUploadTab: 'Upload Image',
    signClearPad: 'Clear Pad',
    signTypedPlaceholder: 'Type your signature...',
    signTargetPageLabel: 'Apply to pages',
    signSizeLabel: 'Signature Width (%)',
    signPlacementHint: 'Click anywhere on the page preview below to position your signature.',
    watermarkTextLabel: 'Watermark Text',
    watermarkOpacityLabel: 'Opacity',
    watermarkRotationLabel: 'Rotation (°)',
    watermarkFontSizeLabel: 'Font Size',
    watermarkLayoutLabel: 'Layout',
    watermarkLayoutDiagonal: 'Centered Diagonal',
    watermarkLayoutTiled: 'Tiled Grid',
    watermarkColorLabel: 'Color',
    metaTitleLabel: 'Title',
    metaAuthorLabel: 'Author',
    metaSubjectLabel: 'Subject',
    metaKeywordsLabel: 'Keywords (comma-separated)',
    metaCreatorLabel: 'Creator Application',
    metaProducerLabel: 'PDF Producer',
    metaScrubBtn: 'Scrub All Metadata',
    compareFileALabel: 'Original PDF (Document A)',
    compareFileBLabel: 'Revised PDF (Document B)',
    compareSimilarityLabel: 'Visual Similarity',
    compareAddedLabel: 'Added Lines',
    compareRemovedLabel: 'Removed Lines',
    compareUnchangedLabel: 'Unchanged Lines',
    imgCompressFormatLabel: 'Output Format',
    imgCompressQualityLabel: 'Quality (%)',
    imgCompressMaxDimLabel: 'Max Width / Height (px)',
    imgCompressOriginalDim: 'Original Dimensions',
    scanStartCamera: 'Start Camera',
    scanStopCamera: 'Stop Camera',
    scanCapturePhoto: 'Capture Page',
    scanCameraUnavailable: 'Camera unavailable or permission denied. Upload scan photos below instead.',
    scanFilterLabel: 'Enhancement Filter',
    scanFilterOriginal: 'Original',
    scanFilterColorBoost: 'Document Color Boost',
    scanFilterGrayscale: 'Crisp Grayscale',
    scanFilterBw: 'B&W High Contrast',
    scanPagesLabel: 'Scanned Pages',
    qrTabLabel: 'QR Code',
    barcodeTabLabel: 'Barcode',
    qrContentLabel: 'Content (URL, Text, Wi-Fi, Contact)',
    qrContentPlaceholder: 'https://example.org or text...',
    qrEccLabel: 'Error Correction',
    barcodeValueLabel: 'Barcode Value',
    barcodeFormatLabel: 'Barcode Standard',
    qrDownloadPng: 'Download PNG',
    qrDownloadSvg: 'Download SVG',
    qrDownloadPdf: 'Download PDF Sheet',
    // Dashboard Upgrade
    dashDropTitle: 'Drop files here to get started',
    dashDropSubtitle: 'PDF, DOCX, XLSX, PPTX, HTML, TXT, CSV, JPG, PNG, or WEBP — processed locally.',
    dashQuickActions: 'Quick Actions',
    dashStorageUsed: 'Vault Storage',
    dashRecentDocs: 'Recent Documents',
    dashFavoriteDocs: 'Favorites',
    dashFrequentTools: 'Frequently Used Tools',
    dashRecentActivity: 'Recent Activity',
    dashNoDocsYet: 'No saved documents yet.',
    dashNoActivityYet: 'No recent activity yet.',
    dashViewAll: 'View all',
    // Shared New Tool Keys
    printDocument: 'Print',
    saveToVault: 'Save to My Documents',
    resetFiles: 'Reset Files',
    downloadFile: 'Download File',
    downloadFailed: 'Could not start file download. Try again or save to My Documents.',
    conversionSuccess: 'Conversion completed successfully.',
    conversionFailed: 'Conversion failed. Please verify the file and try again.',
    operationCancelled: 'Operation cancelled.',
    encryptedPdfError: 'This PDF is password-protected. Unlock or export an unencrypted copy first.',
    convertAction: 'Convert',
    copiedToClipboard: 'Copied to clipboard.',
    copyText: 'Copy Text',
    portrait: 'Portrait',
    landscape: 'Landscape',
    pageSize: 'Page Size',
    fontSizeLabel: 'Font Size',
    marginLabel: 'Margins',
    outputFormat: 'Output Format',
    sanitizedPreviewLabel: 'Sanitized Preview',
    htmlEditorLabel: 'HTML Source',
    txtEditorLabel: 'Plain Text',
    txtEditorPlaceholder: 'Paste or type text here...',
    includePageSeparators: 'Include page separators',
    extractedTextLabel: 'Extracted Text',
    batchModeLabel: 'Batch Output Mode',
    batchRunAction: 'Convert All Files',
    // PDF Editor
    edSelect: 'Select',
    edText: 'Text',
    edHighlight: 'Highlight',
    edUnderline: 'Underline',
    edStrike: 'Strikethrough',
    edRect: 'Rectangle',
    edEllipse: 'Ellipse',
    edLine: 'Line',
    edArrow: 'Arrow',
    edDraw: 'Draw',
    edInsertImage: 'Insert Image',
    edUndo: 'Undo',
    edDeleteSelected: 'Delete Selected',
    edEditMode: 'Edit Mode',
    edPreviewChanges: 'Preview Changes',
    edTextPlaceholder: 'Enter annotation text...',
    edStrokeWidth: 'Stroke Width',
    edPages: 'Pages',
    edRotatePage: 'Rotate 90°',
    edDuplicatePage: 'Duplicate Page',
    edDeletePage: 'Delete Page',
    edDragReorderHint: 'Drag thumbnails to reorder pages.',
    edBookmarks: 'Bookmarks',
    edBookmarkPlaceholder: 'Bookmark label...',
    edAddBookmark: 'Add Bookmark',
    edNoBookmarks: 'No bookmarks added yet.',
    edPageNumbers: 'Add page numbers',
    edExportPdf: 'Export Edited PDF',
    // Background Remover
    bgColorPicked: 'Target color updated.',
    bgMode: 'Removal Mode',
    bgFloodFill: 'Connected Edges (Flood Fill)',
    bgGlobal: 'All Matching Pixels (Global)',
    bgTolerance: 'Color Tolerance',
    bgFeather: 'Edge Feathering',
    bgTargetColor: 'Target Color',
    bgReplaceSolid: 'Replace with solid color',
    bgClickToPick: 'Click anywhere on the original image to pick the background color.',
    bgResultPreview: 'Result Preview',
    bgRemoveAction: 'Remove Background',
    // Compress PDF Upgrade
    compressModeCustom: 'Custom Settings',
    compressModeDescCustom: 'Tune JPEG quality, resolution scale, or target a maximum file size.',
    compressQualityLabel: 'JPEG Quality (%)',
    compressScaleLabel: 'Resolution Scale',
    compressTargetSizeLabel: 'Target Max Size (KB, optional)',
    compressBeforeLabel: 'Before',
    compressAfterLabel: 'After',
    // Scanner Upgrade
    scanAutoCrop: 'Auto-detect & crop document edges',
    scanNoEdgesDetected: 'No clear page edges detected. Try a darker, higher-contrast background.',
    // Compare PDF Upgrade
    compareAllPages: 'All Pages',
    compareChangedOnly: 'Changed Only',
    compareSideBySide: 'Side-by-Side',
    compareDiffOnly: 'Visual Diff',
    compareNoChangedPages: 'No visual or text changes detected across pages.',
    compareChangedLabel: 'Changed',
    compareIdenticalLabel: 'Identical',
    // Vault Password Lock & Upgrade
    vaultLockedTitle: 'Vault is Locked',
    vaultLockedDesc: 'Enter your vault password to unlock and access your saved documents.',
    vaultPasswordPlaceholder: 'Enter vault password',
    vaultUnlockBtn: 'Unlock Vault',
    vaultLockNowBtn: 'Lock Now',
    vaultFilterAllTypes: 'All Types',
    vaultCopySuccess: 'Document duplicated.',
    vaultDuplicate: 'Duplicate',
    vaultPasswordTooShort: 'Password must be at least 8 characters long.',
    vaultLockEnabledToast: 'Vault password lock enabled.',
    vaultLockDisabledToast: 'Vault password lock disabled.',
    // Security Center Lock & Backup
    secBackupExportedToast: 'Encrypted backup (.odcvault) downloaded.',
    secBackupRestoredToast: 'Encrypted backup restored to vault.',
    secVaultLockTitle: 'Vault Password Lock',
    secVaultLockDesc: 'Protect saved documents with an in-memory key derived from your password. Passwords are never stored.',
    secCurrentPasswordPlaceholder: 'Current vault password',
    secEnableLockBtn: 'Enable Password Lock',
    secDisableLockBtn: 'Disable Password Lock',
    secBackupTitle: 'Encrypted Vault Backup & Restore',
    secBackupDesc: 'Export or restore all vault documents in a single password-encrypted .odcvault file.',
    secBackupPassphrasePlaceholder: 'Backup passphrase (min 8 chars)',
    secExportBackupBtn: 'Export Encrypted Backup',
    secRestoreBackupBtn: 'Restore Backup',
    secAutoLockLabel: 'Auto-lock vault after inactivity (minutes)',
  },
  ta: {
    appName: 'ஆஃப்லைன் ஆவண ஸ்டுடியோ',
    appShortName: 'ஆவண ஸ்டுடியோ',
    slogan: 'ஆவணங்களை மாற்றுங்கள், கையொப்பமிடுங்கள், பாதுகாப்பாக நிர்வகியுங்கள். 100% ஆஃப்லைன்.',
    navTools: 'கருவிகள்',
    navDocuments: 'என் ஆவணங்கள்',
    navHistory: 'வரலாறு',
    navSecurity: 'பாதுகாப்பு',
    navSettings: 'அமைப்புகள்',
    searchPlaceholder: 'கருவிகள் அல்லது ஆவணங்களைத் தேடு (Ctrl+K)...',
    noSearchResults: 'உங்கள் தேடலுக்குப் பொருந்தும் கருவிகள் இல்லை.',
    clearSearch: 'தேடலை அழி',
    heroTitle: 'உங்கள் ஆவணங்கள். உங்கள் சாதனம். உங்கள் தனியுரிமை.',
    heroDescription:
      'கோப்புகளைப் பதிவேற்றாமல் உங்கள் உலாவியிலேயே PDF, Office மற்றும் படங்களை மாற்றவும், கையொப்பமிடவும், OCR செய்யவும் மற்றும் ஒழுங்கமைக்கவும்.',
    exploreTools: 'கருவிகளைப் பார்க்க',
    selectFiles: 'கோப்புகளைத் தேர்ந்தெடு',
    openDocuments: 'என் ஆவணங்கள்',
    privacyInd1: '100% உள்ளூர் செயலாக்கம்',
    privacyInd2: 'ஆஃப்லைன் PWA தயார்',
    privacyInd3: 'பதிவேற்றம் இல்லை',
    privacyInd4: 'மறைகுறியாக்கப்பட்ட பெட்டகம்',
    allToolsHeading: 'ஆவண ஸ்டுடியோ கருவிகள்',
    allToolsSubheading: 'உங்கள் உலாவியில் கோப்புகளை மாற்ற, பாதுகாக்க, OCR செய்ய ஒரு கருவியைத் தேர்ந்தெடுக்கவும்.',
    filterAll: 'அனைத்து கருவிகள்',
    filterConvert: 'மாற்றுதல்',
    filterOrganize: 'ஒழுங்கமைத்தல்',
    filterOptimize: 'சீரமைத்தல்',
    filterSecurity: 'கையொப்பம் & பாதுகாப்பு',
    filterUtilities: 'ஸ்கேன் & பயன்பாடுகள்',
    openTool: 'கருவியைத் திற',
    backToTools: 'அனைத்து கருவிகளுக்குத் திரும்பு',
    localPrivacyBanner: 'உங்கள் கோப்புகள் இந்தச் சாதனத்தில் மட்டுமே செயலாக்கப்படும். இணையப் பதிவேற்றம் இல்லை.',
    dropzoneTitle: 'உங்கள் கோப்பை இங்கே இடவும் அல்லது கிளிக் செய்யவும்',
    dropzoneTitleMulti: 'உங்கள் கோப்புகளை இங்கே இடவும் அல்லது கிளிக் செய்யவும்',
    dropzoneHint: 'கோப்பு கையொப்ப சரிபார்ப்பு மற்றும் நினைவக சுத்திகரிப்புடன் உள்ளூரில் இயங்குகிறது.',
    browseFiles: 'கோப்புகளைத் தேர்ந்தெடு',
    pickFromVault: 'என் ஆவணங்களிலிருந்து',
    supportedFormatsLabel: 'ஆதரிக்கப்படும் வடிவங்கள்',
    largeFileWarning: 'பெரிய கோப்பு (> 50 MB). சாதன நினைவகத்தைப் பொறுத்து சிறிது நேரம் ஆகலாம்.',
    invalidFileError: 'பாதுகாப்புச் சரிபார்ப்பால் தடுக்கப்பட்டது: ஆதரிக்கப்படாத வடிவம் அல்லது தவறான கோப்பு கையொப்பம்.',
    corruptedFileError: 'இந்தக் கோப்பைப் படிக்க முடியவில்லை. சேதமடைந்திருக்கலாம் அல்லது கடவுச்சொல் பூட்டப்பட்டிருக்கலாம்.',
    noFilesSelected: 'தொடர குறைந்தபட்சம் ஒரு கோப்பைத் தேர்ந்தெடுக்கவும்.',
    removeFile: 'நீக்கு',
    moveUp: 'மேலே நகர்த்து',
    moveDown: 'கீழே நகர்த்து',
    clearAll: 'அனைத்தையும் அழி',
    processing: 'உள்ளூரில் செயலாக்கப்படுகிறது...',
    readyToDownload: 'செயலாக்கம் முடிந்தது, தயார் நிலையில் உள்ளது.',
    downloadResult: 'கோப்பைப் பதிவிறக்கு',
    downloadZip: 'அனைத்தையும் பதிவிறக்கு (ZIP)',
    resetWorkspace: 'புதிய கோப்பைத் தொடங்கு',
    totalPages: 'மொத்த பக்கங்கள்',
    pageNumber: 'பக்கம்',
    selectAll: 'அனைத்தையும் தேர்ந்தெடு',
    deselectAll: 'தேர்வை நீக்கு',
    selectedCount: 'தேர்ந்தெடுக்கப்பட்டவை',
    previewLabel: 'முன்னோட்டம்',
    loadingPreviews: 'முன்னோட்டங்கள் தயாராகின்றன...',
    offlineBanner: 'ஆஃப்லைன் பயன்முறை — உள்ளூர் சேமிப்பிலிருந்து 100% இயங்குகிறது.',
    onlineReadyLabel: 'ஆஃப்லைன் சேமிப்பு தயார்',
    offlineReadyLabel: 'ஆஃப்லைன் பயன்முறை செயலில்',
    installApp: 'செயலியை நிறுவு',
    installOnIOS: 'iOS-ல் நிறுவு',
    iosInstallTitle: 'iPhone அல்லது iPad-ல் நிறுவவும்',
    iosInstallStep1: 'Safari கருவிப்பட்டியில் Share பொத்தானைத் தட்டவும்.',
    iosInstallStep2: 'கீழே உருட்டி "Add to Home Screen" என்பதைத் தட்டவும்.',
    desktopInstallTitle: 'ஆஃப்லைன் ஆவண ஸ்டுடியோவை நிறுவவும்',
    desktopInstallStep1: 'உலாவி மெனு அல்லது முகவரிப் பட்டியில் Install ஐகானைக் கிளிக் செய்யவும்.',
    desktopInstallStep2: 'ஆஃப்லைன் பயன்பாட்டிற்கு "Install" என்பதைத் தேர்ந்தெடுக்கவும்.',
    close: 'மூடு',
    confirmTitle: 'செயலை உறுதிப்படுத்து',
    confirmCancel: 'ரத்து செய்',
    confirmProceed: 'உறுதிப்படுத்து',
    themeLabel: 'தோற்றம்',
    themeLight: 'ஒளி (Light)',
    themeDark: 'இருள் (Dark)',
    themeSystem: 'கணினி (System)',
    languageLabel: 'மொழி',
    languageEnglish: 'English',
    languageTamil: 'தமிழ் (Tamil)',
    tools: {
      'image-to-pdf': {
        name: 'படம் → PDF',
        shortDesc: 'JPG, PNG, WEBP படங்களை விருப்பமான PDF ஆவணமாக மாற்றவும்.',
        actionLabel: 'PDF உருவாக்கு',
      },
      'pdf-to-word': {
        name: 'PDF → Word',
        shortDesc: 'PDF-லிருந்து உரை, தலைப்புகள் மற்றும் படங்களை DOCX கோப்பாக மாற்றவும்.',
        actionLabel: 'DOCX ஆக மாற்று',
      },
      'word-to-pdf': {
        name: 'Word → PDF',
        shortDesc: 'DOCX ஆவணங்களைத் தேர்ந்தெடுக்கக்கூடிய A4 PDF பக்கங்களாக மாற்றவும்.',
        actionLabel: 'PDF ஆக மாற்று',
      },
      'pdf-to-excel': {
        name: 'PDF → Excel',
        shortDesc: 'PDF அட்டவணை வரிசைகளை XLSX அல்லது CSV விரிதாளாகப் பிரித்தெடுக்கவும்.',
        actionLabel: 'விரிதாளாக மாற்று',
      },
      'excel-to-pdf': {
        name: 'Excel → PDF',
        shortDesc: 'XLSX விரிதாள்கள் மற்றும் CSV கோப்புகளைச் சுத்தமான PDF அட்டவணையாக மாற்றவும்.',
        actionLabel: 'PDF ஆக மாற்று',
      },
      'pptx-to-pdf': {
        name: 'PowerPoint → PDF',
        shortDesc: 'PPTX விளக்கக்காட்சிகள் மற்றும் படங்களை அகலத்திரை PDF ஆக மாற்றவும்.',
        actionLabel: 'ஸ்லைடுகளை மாற்று',
      },
      'pdf-to-image': {
        name: 'PDF → படம்',
        shortDesc: 'PDF பக்கங்களைத் தெளிவான PNG அல்லது JPG படங்களாக சேமிக்கவும்.',
        actionLabel: 'படங்களாக மாற்று',
      },
      'ocr-tool': {
        name: 'ஆஃப்லைன் OCR',
        shortDesc: 'ஸ்கேன் செய்யப்பட்ட படங்கள் மற்றும் PDF-களில் தமிழ் & ஆங்கில உரையைப் படிக்கவும்.',
        actionLabel: 'OCR இயக்கு',
      },
      'merge-pdf': {
        name: 'PDF இணைப்பு',
        shortDesc: 'பல PDF கோப்புகளை விரும்பும் வரிசையில் ஒன்றாக இணைக்கவும்.',
        actionLabel: 'PDF-களை இணை',
      },
      'split-pdf': {
        name: 'PDF பிரிப்பு',
        shortDesc: 'பக்க வரம்புகள் அல்லது தனிப் பக்கங்களாக PDF-ஐப் பிரிக்கவும்.',
        actionLabel: 'PDF-ஐப் பிரி',
      },
      'rotate-pdf': {
        name: 'PDF சுழற்று',
        shortDesc: 'தேர்ந்தெடுத்த பக்கங்கள் அல்லது முழு PDF-ஐ 90°, 180°, 270° சுழற்றவும்.',
        actionLabel: 'சுழற்றலைப் பயன்படுத்து',
      },
      'remove-pages': {
        name: 'பக்கங்களை நீக்கு',
        shortDesc: 'தேவையற்ற பக்கங்களை நீக்கி சுத்தமான PDF பெறவும்.',
        actionLabel: 'தேர்ந்தெடுத்த பக்கங்களை நீக்கு',
      },
      'extract-pages': {
        name: 'பக்கங்களைப் பிரித்தெடு',
        shortDesc: 'குறிப்பிட்ட பக்கங்களைத் தேர்ந்தெடுத்து புதிய PDF கோப்பாகச் சேமிக்கவும்.',
        actionLabel: 'பக்கங்களைப் பிரித்தெடு',
      },
      'compress-pdf': {
        name: 'PDF சுருக்கம்',
        shortDesc: 'PDF கோப்பு அளவை உள்ளூரில் குறைக்கவும்.',
        actionLabel: 'PDF-ஐச் சுருக்கு',
      },
      'image-compress': {
        name: 'பட சுருக்கம்',
        shortDesc: 'EXIF தகவலை நீக்கி JPG, PNG, WEBP பட அளவைக் குறைக்கவும்.',
        actionLabel: 'படங்களைச் சுருக்கு',
      },
      'pdf-sign': {
        name: 'PDF கையொப்பம்',
        shortDesc: 'கையொப்பம் வரைந்து அல்லது தட்டச்சு செய்து PDF பக்கங்களில் சேர்க்கவும்.',
        actionLabel: 'கையொப்பத்தைச் சேர்',
      },
      'pdf-watermark': {
        name: 'PDF வாட்டர்மார்க்',
        shortDesc: 'PDF பக்கங்களில் மூலைவிட்ட அல்லது அடுக்கு உரை வாட்டர்மார்க் சேர்க்கவும்.',
        actionLabel: 'வாட்டர்மார்க் சேர்',
      },
      'pdf-metadata': {
        name: 'PDF மெட்டாடேட்டா',
        shortDesc: 'PDF தலைப்பு, ஆசிரியர் தகவல்களைத் திருத்தவும் அல்லது முழுமையாக நீக்கவும்.',
        actionLabel: 'மெட்டாடேட்டாவைச் சேமி',
      },
      'pdf-compare': {
        name: 'PDF ஒப்பீடு',
        shortDesc: 'இரண்டு PDF கோப்புகளை உரை மற்றும் பட வேறுபாடுகளுடன் ஒப்பிடவும்.',
        actionLabel: 'ஆவணங்களை ஒப்பிடு',
      },
      'doc-scanner': {
        name: 'ஆவண ஸ்கேனர்',
        shortDesc: 'கேமரா அல்லது படங்கள் மூலம் ஆவணங்களைத் தெளிவாக்கி PDF ஆகச் சேமிக்கவும்.',
        actionLabel: 'ஸ்கேன் PDF உருவாக்கு',
      },
      'qr-barcode': {
        name: 'QR & பார்கோடு',
        shortDesc: 'ஆஃப்லைனில் QR குறியீடு மற்றும் பார்கோடுகளை PNG, SVG, PDF ஆக உருவாக்கவும்.',
        actionLabel: 'குறியீட்டை உருவாக்கு',
      },
      'pdf-editor': {
        name: 'மேம்பட்ட PDF திருத்தி',
        shortDesc: 'உரை, ஹைலைட், வடிவங்கள், படங்கள், பக்க வரிசை மற்றும் புக்மார்க்குகளைச் சேர்க்கவும்.',
        actionLabel: 'PDF திருத்து',
      },
      'pdf-to-html': {
        name: 'PDF → HTML',
        shortDesc: 'PDF ஆவணங்களைப் பாதுகாப்பான, ஆஃப்லைன் HTML கோப்புகளாக மாற்றவும்.',
        actionLabel: 'HTML ஆக மாற்று',
      },
      'html-to-pdf': {
        name: 'HTML → PDF',
        shortDesc: 'HTML உள்ளடக்கத்தைத் தெளிவான PDF பக்கங்களாக மாற்றவும்.',
        actionLabel: 'PDF ஆக மாற்று',
      },
      'pdf-to-txt': {
        name: 'PDF → உரை (TXT)',
        shortDesc: 'பக்கப் பிரிப்பான்களுடன் PDF-லிருந்து எளிய UTF-8 உரையைப் பிரித்தெடுக்கவும்.',
        actionLabel: 'உரையைப் பிரித்தெடு',
      },
      'txt-to-pdf': {
        name: 'உரை (TXT) → PDF',
        shortDesc: 'தமிழ் மற்றும் ஆங்கில எளிய உரையை அழகிய PDF ஆக மாற்றவும்.',
        actionLabel: 'PDF உருவாக்கு',
      },
      'batch-convert': {
        name: 'தொகுப்பு மாற்றி',
        shortDesc: 'பல PDF, Office, HTML, TXT அல்லது படங்களை ஒரே நேரத்தில் ZIP-ஆக மாற்றவும்.',
        actionLabel: 'தொகுப்பை இயக்கு',
      },
      'bg-remove': {
        name: 'பின்னணி நீக்கி',
        shortDesc: 'படங்களின் ஒற்றை நிறப் பின்னணியை உள்ளூரிலேயே துல்லியமாக நீக்கவும்.',
        actionLabel: 'பின்னணியை நீக்கு',
      },
      'doc-templates': {
        name: 'ஆவண வார்ப்புருக்கள்',
        shortDesc: 'விலைப்பட்டியல், சுயவிவரம், கடிதம் மற்றும் சான்றிதழ்களை உருவாக்கி அச்சிடவும்.',
        actionLabel: 'வார்ப்புருவை ஏற்றுமதி செய்',
      },
    },
    imgPageSize: 'பக்க அளவு',
    imgPageFit: 'படத்தின் அளவு',
    imgOrientation: 'திசை',
    imgPortrait: 'செங்குத்து',
    imgLandscape: 'கிடைமட்டம்',
    imgAuto: 'படத்திற்கு ஏற்ப',
    imgMargins: 'விளிம்புகள்',
    imgMarginNone: 'இல்லை (0 mm)',
    imgMarginSmall: 'சிறியது (10 mm)',
    imgMarginNormal: 'சாதாரணம் (20 mm)',
    imgMarginLarge: 'பெரியது (30 mm)',
    imgFitMode: 'பட பொருத்தம்',
    imgFitContain: 'பக்கத்திற்குள் பொருத்து',
    imgFitCover: 'பக்கத்தை நிரப்பு',
    imgFitOriginal: 'மையத்தில் அசல் அளவு',
    imgReorderHint: 'பக்க வரிசையை அமைக்க அம்புக்குறிகளைப் பயன்படுத்தவும்.',
    pdfToWordNoticeTitle: 'உள்ளூர் உரை மறுகட்டமைப்பு',
    pdfToWordNoticeBody:
      'PDF-ல் உள்ள உரை, தலைப்புகள், பத்திகள், புல்லட் பட்டியல்கள் மற்றும் படங்களைப் பாதுகாக்கிறது. ஸ்கேன் செய்யப்பட்ட PDF-களுக்கு ஆஃப்லைன் OCR கருவியைப் பயன்படுத்தவும்.',
    pdfToWordScannedWarning: 'மிகக் குறைந்த உரையே கண்டறியப்பட்டது. ஸ்கேன் பக்கங்களுக்கு ஆஃப்லைன் OCR பயன்படுத்தவும்.',
    pdfToWordExtractedPreview: 'பிரித்தெடுக்கப்பட்ட உரை முன்னோட்டம்',
    pdfToWordCharsExtracted: 'எழுத்துக்கள் பிரித்தெடுக்கப்பட்டன',
    wordToPdfPreviewTitle: 'பாதுகாக்கப்பட்ட ஆவண முன்னோட்டம்',
    wordToPdfNotice: 'தலைப்புகள், பட்டியல்கள், அட்டவணைகள் மற்றும் படங்கள் உள்ளூரில் A4 PDF-ஆக மாற்றப்படும்.',
    wordToPdfConverting: 'பக்கங்கள் உருவாக்கப்படுகின்றன...',
    mergeOrderHint: 'மேலிருந்து கீழாக இணைக்க வரிசையை மாற்றவும்.',
    mergeTotalFiles: 'கோப்புகள் தயார்',
    mergeNeedTwo: 'இணைக்க குறைந்தபட்சம் 2 PDF கோப்புகளைத் தேர்ந்தெடுக்கவும்.',
    splitModeLabel: 'பிரிக்கும் முறை',
    splitModeIndividual: 'ஒவ்வொரு பக்கமும் தனி PDF',
    splitModeRanges: 'தனிப்பயன் பக்க வரம்புகள்',
    splitModeSelected: 'குறிப்பிட்ட பக்கங்கள்',
    splitRangesInputLabel: 'பக்க வரம்புகள் (காற்புள்ளியால் பிரிக்கவும்)',
    splitRangesPlaceholder: 'எ.கா. 1-5, 6-10, 2, 4, 6',
    splitRangesHelp: 'ஒவ்வொரு வரம்பும் தனி PDF கோப்பை உருவாக்கும்.',
    splitOutputCount: 'வெளியீட்டு ஆவணங்கள்',
    splitInvalidRanges: 'சரியான பக்க எண்கள் அல்லது வரம்புகளை உள்ளிடவும்.',
    compressModeLabel: 'சுருக்க நிலை',
    compressModeLossless: 'இழப்பற்ற கட்டமைப்பு சுத்தம்',
    compressModeLow: 'குறைந்த சுருக்கம் (உயர் தரம்)',
    compressModeMedium: 'நடுத்தர சுருக்கம் (சமநிலை)',
    compressModeHigh: 'அதிக சுருக்கம் (மிகச் சிறிய அளவு)',
    compressModeDescLossless: 'படத் தரத்தை மாற்றாமல் மெட்டாடேட்டாவை நீக்குகிறது.',
    compressModeDescRaster: 'பக்கங்களை JPEG படங்களாக மறு-குறியாக்கம் செய்கிறது.',
    compressOriginalSize: 'அசல் அளவு',
    compressNewSize: 'சுருக்கப்பட்ட அளவு',
    compressSavings: 'அளவு குறைப்பு',
    compressNoReductionTitle: 'கோப்பு ஏற்கனவே சீரமைக்கப்பட்டுள்ளது',
    compressNoReductionBody: 'இந்த அமைப்பில் அளவைக் குறைக்க முடியவில்லை. அதிக சுருக்க நிலையை முயற்சிக்கவும்.',
    imgFormatLabel: 'பட வடிவம்',
    imgQualityLabel: 'தரம்',
    imgQualityLow: 'சாதாரணம் (65%)',
    imgQualityMed: 'சமநிலை (82%)',
    imgQualityHigh: 'உயர் தரம் (95%)',
    imgScaleLabel: 'தெளிவுத்திறன் அளவு',
    imgSelectPagesHint: 'குறிப்பிட்ட பக்கங்களைத் தேர்ந்தெடுக்கவும் அல்லது அனைத்தையும் மாற்றவும்.',
    imgDownloadSingle: 'படத்தைச் சேமி',
    rotateTargetLabel: 'சுழற்றலைப் பயன்படுத்து',
    rotateAllPages: 'அனைத்து பக்கங்கள்',
    rotateSelectedPages: 'தேர்ந்தெடுத்த பக்கங்கள் மட்டும்',
    rotateAngleLabel: 'வலஞ்சுழி சுழற்றல்',
    rotateAngle90: '90° வலது',
    rotateAngle180: '180° தலைகீழ்',
    rotateAngle270: '270° (90° இடது)',
    rotateNoSelection: 'குறைந்தபட்சம் ஒரு பக்கத்தைத் தேர்ந்தெடுக்கவும்.',
    removePagesHint: 'நீக்க வேண்டிய பக்கங்களைக் கிளிக் செய்யவும்.',
    removeAllError: 'அனைத்து பக்கங்களையும் நீக்க முடியாது.',
    removeRemainingLabel: 'மீதமுள்ள பக்கங்கள்',
    extractPagesHint: 'பிரித்தெடுக்க பக்கங்களைத் தேர்ந்தெடுக்கவும் அல்லது எண்களை உள்ளிடவும்.',
    extractRangeLabel: 'அல்லது பக்கங்கள் / வரம்புகள்',
    extractRangePlaceholder: 'எ.கா. 1, 3-5, 8',
    historyTitle: 'உள்ளூர் மாற்ற வரலாறு',
    historySubtitle: 'மறைகுறியாக்கப்பட்ட IndexedDB-ல் மட்டுமே சேமிக்கப்படுகிறது.',
    historySearchPlaceholder: 'கோப்பு பெயர் அல்லது கருவியைத் தேடு...',
    historyFilterAll: 'அனைத்து செயல்கள்',
    historyClearAll: 'வரலாற்றை அழி',
    historyClearConfirm: 'அனைத்து வரலாற்றுப் பதிவுகளையும் நீக்கவா?',
    historyEmptyTitle: 'இதுவரை மாற்றங்கள் எதுவும் இல்லை',
    historyEmptyDesc: 'நீங்கள் ஆவணங்களை மாற்றும்போது அவற்றின் சுருக்கம் இங்கே தோன்றும்.',
    historyColFile: 'கோப்பு',
    historyColTool: 'செயல்',
    historyColSize: 'அளவு',
    historyColDate: 'தேதி & நேரம்',
    historyColStatus: 'நிலை',
    historyDeleteRecord: 'பதிவை நீக்கு',
    historyMetadataNote: 'விவரங்கள் மட்டும் · Web Crypto ஆதரவுடன் மறைகுறியாக்கப்பட்டது',
    statusSuccess: 'முடிந்தது',
    statusWarning: 'குறிப்புடன் முடிந்தது',
    statusError: 'தோல்வி',
    settingsTitle: 'அமைப்புகள் & ஆஃப்லைன் சேமிப்பு',
    settingsSubtitle: 'தோற்றம், மொழி மற்றும் உள்ளூர் சேமிப்பை நிர்வகிக்கவும்.',
    settingsAppearance: 'விருப்பத்தேர்வுகள்',
    settingsDataTitle: 'உள்ளூர் சேமிப்பு & தற்காலிக சேமிப்பு',
    settingsClearHistoryBtn: 'மாற்ற வரலாற்றை அழி',
    settingsClearHistoryDesc: 'IndexedDB-ல் உள்ள அனைத்து வரலாறுகளையும் நீக்குகிறது.',
    settingsClearCacheBtn: 'செயலி விருப்பங்களை மீட்டமை',
    settingsClearCacheDesc: 'ஆஃப்லைன் கோப்புகளைப் பாதுகாத்து தீம் மற்றும் மொழியை மட்டும் மீட்டமைக்கிறது.',
    settingsClearCacheConfirm: 'தீம் மற்றும் மொழி விருப்பங்களை இயல்புநிலைக்கு மீட்டமைக்கவா?',
    settingsCacheCleared: 'விருப்பங்கள் மீட்டமைக்கப்பட்டன.',
    settingsFullResetBtn: 'முழு ஆஃப்லைன் சேமிப்பு நீக்கம் & மறுஏற்றம்',
    settingsFullResetDesc: 'Service Worker-ஐ நீக்கி, ஆஃப்லைன் கோப்புகளை அழித்து பக்கத்தை மறுஏற்றும்.',
    settingsFullResetConfirm: 'எச்சரிக்கை: அனைத்து ஆஃப்லைன் கோப்புகளும் நீக்கப்படும். மறுஏற்ற இணையம் தேவைப்படும்.',
    settingsPrivacyTitle: 'தனியுரிமை & பாதுகாப்பு உறுதி',
    settingsPrivacyBody:
      'எல்லா செயலாக்கமும் WebAssembly, Canvas மற்றும் Web Workers மூலம் உள்ளூரிலேயே நடைபெறுகிறது. PDF கடவுச்சொற்கள் எங்கும் சேமிக்கப்படுவதில்லை.',
    settingsAboutTitle: 'ஆஃப்லைன் ஆவண ஸ்டுடியோ பற்றி',
    settingsAboutBody: '29 உள்ளூர் கருவிகள் மற்றும் மறைகுறியாக்கப்பட்ட ஆவணப் பெட்டகத்துடன் கூடிய PWA செயலி.',
    settingsVersionLabel: 'பதிப்பு',
    settingsInstalledStatus: 'செயலியாக நிறுவப்பட்டுள்ளது',
    settingsNotInstalledStatus: 'உலாவியில் இயங்குகிறது',
    quickSelectTitle: 'உங்கள் கோப்பிற்கான கருவியைத் தேர்ந்தெடுக்கவும்',
    quickSelectSubtitle: 'நேரடியாகத் திறக்க வேண்டிய கருவியைத் தேர்ந்தெடுக்கவும்.',
    quickSelectChooseTool: 'திற',
    quickSelectMixedError: 'ஒரே வகையான இணக்கமான கோப்புகளைத் தேர்ந்தெடுக்கவும்.',
    showingPagesPrefix: 'காட்டுவது',
    showingPagesOf: '/',
    showingPagesSuffix: 'பக்கங்கள்',
    loadMorePages: 'மேலும் ஏற்று',
    pageRangeInputLabel: 'அல்லது பக்கங்கள் / வரம்புகள்',
    pageRangePlaceholder: 'எ.கா. 1, 3-5, 65',
    compressRasterWarningTitle: 'ராஸ்டர் சுருக்கம் பக்கங்களைப் படங்களாக மாற்றுகிறது',
    compressRasterWarningBody: 'குறைந்த/நடுத்தர/அதிக நிலைகளில் உரை தேர்ந்தெடுக்க இயலாது. உரையைப் பாதுகாக்க இழப்பற்ற முறையைப் பயன்படுத்தவும்.',
    compressDownloadAnyway: 'எப்படியும் பதிவிறக்கு',
    passwordProtectedTitle: 'இந்த PDF கடவுச்சொல்லால் பூட்டப்பட்டுள்ளது',
    passwordProtectedLibBody:
      'கடவுச்சொல்லால் பூட்டப்பட்ட PDF-களை இந்த ஆஃப்லைன் திருத்தும் கருவியில் நேரடியாக மாற்ற முடியாது. முதலில் பூட்டற்ற நகலைப் பயன்படுத்தவும்.',
    passwordProtectedJsBody:
      'உள்ளூர் நினைவகத்தில் திறக்க கடவுச்சொல்லை உள்ளிடவும். கடவுச்சொல் ஒருபோதும் சேமிக்கப்படாது.',
    passwordInputPlaceholder: 'PDF கடவுச்சொல்லை உள்ளிடவும்',
    passwordUnlockBtn: 'PDF-ஐத் திற',
    passwordIncorrectError: 'தவறான கடவுச்சொல். மீண்டும் முயற்சிக்கவும்.',
    duplicateFileSkipped: 'ஏற்கனவே பட்டியலில் உள்ள நகல் கோப்பு(கள்) தவிர்க்கப்பட்டன.',
    downloadFailedError: 'கோப்புப் பதிவிறக்கத்தைத் தொடங்க முடியவில்லை. மீண்டும் முயற்சிக்கவும் அல்லது என் ஆவணங்களில் சேமிக்கவும்.',
    signVisualOnlyNotice:
      'காட்சி கையொப்பம் மட்டுமே: உங்கள் கையொப்பப் படம் PDF பக்கங்களில் சேர்க்கப்படும் (PKI டிஜிட்டல் சான்றிதழ் அல்ல).',
    signMissingSignatureError: 'முதலில் கையொப்பத்தை வரையவும், தட்டச்சு செய்யவும் அல்லது பதிவேற்றவும்.',
    signUploadPngJpgError: 'சரியான PNG அல்லது JPEG கையொப்பப் படத்தைப் பதிவேற்றவும்.',
    clipboardUnavailableError: 'இந்த உலாவிச் சூழலில் நகலெடுக்க முடியவில்லை.',
    watermarkEmptyError: 'வாட்டர்மார்க் உரையை உள்ளிடவும்.',
    pdfCompareEncryptedBody: 'ஒப்பிடும் முன் இரண்டு PDF-களின் பூட்டற்ற நகல்களைப் பயன்படுத்தவும்.',
    singleFileOnlyUsed: 'முதல் கோப்பு மட்டுமே பயன்படுத்தப்பட்டது.',
    confirmLargeFileMessage: 'இந்தக் கோப்பு பெரியது. உள்ளூர் செயலாக்கத்திற்கு அதிக நினைவகம் தேவைப்படலாம். தொடரவா?',
    imgExportingAllPages: 'ஏற்றுமதி: அனைத்து பக்கங்கள்',
    historyExportJson: 'வரலாற்றை ஏற்றுமதி செய் (JSON)',
    historyActionFailed: 'வரலாற்றைப் புதுப்பிக்க முடியவில்லை.',
    cancelProcessing: 'ரத்து செய்',
    processingCancelled: 'செயலாக்கம் ரத்து செய்யப்பட்டது.',
    // Studio & Vault
    sidebarMenuTitle: 'பணியிடம்',
    studioStatsTools: 'ஆஃப்லைன் கருவிகள்',
    studioStatsDocs: 'பெட்டகக் கோப்புகள்',
    studioStatsHistory: 'பதிவான செயல்கள்',
    studioStatsEncryption: 'பெட்டகப் பாதுகாப்பு',
    vaultSaveToVault: 'என் ஆவணங்களில் சேமி',
    vaultSavedSuccess: 'என் ஆவணங்களில் பாதுகாப்பாகச் சேமிக்கப்பட்டது.',
    vaultSaveFailed: 'என் ஆவணங்களில் சேமிக்க முடியவில்லை.',
    vaultEncryptionError: 'உள்ளூர் மறைகுறியாக்கம் கிடைக்காததால், கோப்பு பாதுகாப்பின்றி சேமிக்கப்படவில்லை. பாதுகாப்பு அமைப்புகளைச் சரிபார்க்கவும்.',
    vaultSortLabel: 'ஆவணங்களை வரிசைப்படுத்து',
    vaultTitle: 'என் ஆவணப் பெட்டகம்',
    vaultSubtitle: 'உள்ளூர் IndexedDB-ல் ஆவணங்களைக் கோப்புறைகள், பிடித்தவை மற்றும் மறுசுழற்சி தொட்டியுடன் நிர்வகிக்கவும்.',
    vaultAllFiles: 'அனைத்து கோப்புகள்',
    vaultFavorites: 'பிடித்தவை',
    vaultRecent: 'சமீபத்தில் திறந்தவை',
    vaultTrash: 'மறுசுழற்சி தொட்டி',
    vaultFolders: 'கோப்புறைகள்',
    vaultNewFolder: 'புதிய கோப்புறை',
    vaultFolderPlaceholder: 'கோப்புறை பெயர்...',
    vaultUploadFiles: 'பெட்டகத்தில் பதிவேற்று',
    vaultEmptyTitle: 'இங்கே ஆவணங்கள் இல்லை',
    vaultEmptyDesc: 'கோப்புகளைப் பதிவேற்றவும் அல்லது எந்தவொரு கருவியிலிருந்தும் சேமிக்கவும்.',
    vaultStorageTitle: 'சேமிப்பக மேலாளர்',
    vaultActiveStorage: 'செயலில் உள்ள பெட்டகம்',
    vaultTrashStorage: 'மறுசுழற்சி தொட்டி',
    vaultBrowserQuota: 'உலாவி ஒதுக்கீடு',
    vaultEmptyBin: 'தொட்டியைக் காலி செய்',
    vaultEmptyBinConfirm: 'மறுசுழற்சி தொட்டியில் உள்ள அனைத்து கோப்புகளையும் நிரந்தரமாக நீக்கவா?',
    vaultRestore: 'மீட்டெடு',
    vaultDeleteForever: 'நிரந்தரமாக நீக்கு',
    vaultMoveToTrash: 'தொட்டிக்கு நகர்த்து',
    vaultRename: 'பெயர் மாற்று',
    vaultOpenInTool: 'கருவியில் திற',
    vaultBulkSelected: 'தேர்ந்தெடுக்கப்பட்டவை',
    vaultMoveToFolder: 'கோப்புறைக்கு நகர்த்து...',
    vaultRootFolder: 'முதன்மை (கோப்புறை இல்லை)',
    vaultDownloadSelected: 'ZIP பதிவிறக்கு',
    vaultFavoriteAction: 'பிடித்தவை',
    vaultEncryptedBadge: 'AES-GCM பாதுகாப்பு',
    vaultPickModalTitle: 'என் ஆவணங்களிலிருந்து கோப்பைத் தேர்ந்தெடு',
    // Security
    secTitle: 'பாதுகாப்பு & தனியுரிமை மையம்',
    secSubtitle: 'செயலில் உள்ள பாதுகாப்புகள், கோப்பு வரம்புகள் மற்றும் பாதுகாப்புப் பதிவுகளைச் சரிபார்க்கவும்.',
    secSafeguardsTitle: 'சரிபார்க்கப்பட்ட பாதுகாப்பு அம்சங்கள்',
    secPolicyTitle: 'வள வரம்புகள் & தனியுரிமைக் கொள்கை',
    secMaxFileSizeLabel: 'அதிகபட்ச தனி கோப்பு அளவு (MB)',
    secMaxBatchFilesLabel: 'ஒரு தொகுப்பில் அதிகபட்ச கோப்புகள்',
    secMaxZipExpandedLabel: 'அதிகபட்ச ZIP விரிவாக்க அளவு (MB)',
    secStripMetadataLabel: 'ஏற்றுமதியில் அடையாள மெட்டாடேட்டாவை நீக்கு',
    secAutoCleanLabel: 'தற்காலிக நினைவக URL சுத்திகரிப்பு (நிமிடங்கள்)',
    secEncryptStorageLabel: 'IndexedDB வரலாறு மற்றும் பெட்டகத்தை AES-GCM-256 மூலம் மறைகுறியாக்கு',
    secSavePolicyBtn: 'கொள்கையைச் சேமி',
    secPolicySaved: 'பாதுகாப்புக் கொள்கை சேமிக்கப்பட்டது.',
    secCleanNowBtn: 'தற்காலிக நினைவகத்தைச் சுத்தம் செய்',
    secCleanedToast: 'தற்காலிக URL-கள் மற்றும் நினைவகம் சுத்தம் செய்யப்பட்டன.',
    secShredKeyBtn: 'மறைகுறியாக்க விசையை அழி & பெட்டகத்தைத் துடை',
    secShredKeyConfirm: 'எச்சரிக்கை: இது உங்கள் உள்ளூர் விசையை அழித்து பெட்டகக் கோப்புகளை நிரந்தரமாக நீக்கும்.',
    secKeyShreddedToast: 'உள்ளூர் விசை அழிக்கப்பட்டு பெட்டகம் துடைக்கப்பட்டது.',
    secEventsTitle: 'பாதுகாப்பு நிகழ்வுப் பதிவு (உள்ளடக்கமற்றது)',
    secEventsEmpty: 'பாதுகாப்பு நிகழ்வுகள் எதுவும் இல்லை.',
    secClearEventsBtn: 'பதிவை அழி',
    secExportEventsBtn: 'பதிவை ஏற்றுமதி செய் (JSON)',
    secBlockedFileMsg: 'தவறான அல்லது பொருந்தாத கோப்பு கையொப்பம் தடுக்கப்பட்டது.',
    secFileTooLargeMsg: 'கோப்பு அனுமதிக்கப்பட்ட அளவு வரம்பை மீறுகிறது.',
    secZipBombMsg: 'பாதுகாப்பற்ற அல்லது மிகப் பெரிய ZIP/OOXML கோப்பு தடுக்கப்பட்டது.',
    secBatchLimitMsg: 'தேர்ந்தெடுத்த கோப்புகள் தொகுப்பு வரம்பை மீறுகின்றன.',
    // New tools UI
    excelOrientationLabel: 'பக்க திசை',
    excelPreviewTitle: 'பாதுகாக்கப்பட்ட விரிதாள் முன்னோட்டம்',
    pptxPreviewTitle: 'பாதுகாக்கப்பட்ட ஸ்லைடு முன்னோட்டம்',
    pdfToExcelDownloadXlsx: 'Excel பதிவிறக்கு (.xlsx)',
    pdfToExcelDownloadCsv: 'CSV பதிவிறக்கு (.csv)',
    ocrLangLabel: 'OCR மொழி',
    ocrLangEng: 'ஆங்கிலம் (eng)',
    ocrLangTam: 'தமிழ் (tam)',
    ocrLangBoth: 'ஆங்கிலம் + தமிழ்',
    ocrConfidenceLabel: 'துல்லியம்',
    ocrCopyText: 'உரையை நகலெடு',
    ocrDownloadTxt: 'TXT பதிவிறக்கு',
    ocrDownloadDocx: 'DOCX பதிவிறக்கு',
    ocrDownloadPdf: 'PDF பதிவிறக்கு',
    signDrawTab: 'வரைக',
    signTypeTab: 'தட்டச்சு',
    signUploadTab: 'படம் பதிவேற்று',
    signClearPad: 'அழி',
    signTypedPlaceholder: 'கையொப்பத்தைத் தட்டச்சு செய்க...',
    signTargetPageLabel: 'பொருந்தும் பக்கங்கள்',
    signSizeLabel: 'கையொப்ப அகலம் (%)',
    signPlacementHint: 'கையொப்பத்தை வைக்க கீழே உள்ள பக்க முன்னோட்டத்தில் கிளிக் செய்யவும்.',
    watermarkTextLabel: 'வாட்டர்மார்க் உரை',
    watermarkOpacityLabel: 'ஒளிபுகாநிலை',
    watermarkRotationLabel: 'சுழற்சி (°)',
    watermarkFontSizeLabel: 'எழுத்து அளவு',
    watermarkLayoutLabel: 'அமைப்பு',
    watermarkLayoutDiagonal: 'மைய மூலைவிட்டம்',
    watermarkLayoutTiled: 'அடுக்கு வடிவம்',
    watermarkColorLabel: 'நிறம்',
    metaTitleLabel: 'தலைப்பு',
    metaAuthorLabel: 'ஆசிரியர்',
    metaSubjectLabel: 'பொருள்',
    metaKeywordsLabel: 'முக்கியச் சொற்கள்',
    metaCreatorLabel: 'உருவாக்கிய செயலி',
    metaProducerLabel: 'PDF தயாரிப்பாளர்',
    metaScrubBtn: 'அனைத்து மெட்டாடேட்டாவை நீக்கு',
    compareFileALabel: 'அசல் PDF (ஆவணம் A)',
    compareFileBLabel: 'திருத்திய PDF (ஆவணம் B)',
    compareSimilarityLabel: 'காட்சி ஒற்றுமை',
    compareAddedLabel: 'சேர்க்கப்பட்ட வரிகள்',
    compareRemovedLabel: 'நீக்கப்பட்ட வரிகள்',
    compareUnchangedLabel: 'மாறாத வரிகள்',
    imgCompressFormatLabel: 'வெளியீட்டு வடிவம்',
    imgCompressQualityLabel: 'தரம் (%)',
    imgCompressMaxDimLabel: 'அதிகபட்ச அகலம் / உயரம் (px)',
    imgCompressOriginalDim: 'அசல் அளவு',
    scanStartCamera: 'கேமராவைத் தொடங்கு',
    scanStopCamera: 'கேமராவை நிறுத்து',
    scanCapturePhoto: 'படம் எடு',
    scanCameraUnavailable: 'கேமரா கிடைக்கவில்லை. கீழே படங்களைப் பதிவேற்றவும்.',
    scanFilterLabel: 'மேம்படுத்தும் வடிகட்டி',
    scanFilterOriginal: 'அசல்',
    scanFilterColorBoost: 'வண்ண மேம்பாடு',
    scanFilterGrayscale: 'தெளிவான சாம்பல் நிறம்',
    scanFilterBw: 'கருப்பு வெள்ளை ஆவணம்',
    scanPagesLabel: 'ஸ்கேன் செய்யப்பட்ட பக்கங்கள்',
    qrTabLabel: 'QR குறியீடு',
    barcodeTabLabel: 'பார்கோடு',
    qrContentLabel: 'உள்ளடக்கம் (URL, உரை, Wi-Fi)',
    qrContentPlaceholder: 'https://example.org அல்லது உரை...',
    qrEccLabel: 'பிழை திருத்தம்',
    barcodeValueLabel: 'பார்கோடு மதிப்பு',
    barcodeFormatLabel: 'பார்கோடு வடிவம்',
    qrDownloadPng: 'PNG பதிவிறக்கு',
    qrDownloadSvg: 'SVG பதிவிறக்கு',
    qrDownloadPdf: 'PDF பதிவிறக்கு',
    // Dashboard Upgrade
    dashDropTitle: 'தொடங்க கோப்புகளை இங்கே இடவும்',
    dashDropSubtitle: 'PDF, DOCX, XLSX, PPTX, HTML, TXT, CSV, JPG, PNG, WEBP — அனைத்தும் உள்ளூரிலேயே செயலாக்கப்படும்.',
    dashQuickActions: 'விரைவு செயல்கள்',
    dashStorageUsed: 'பெட்டக சேமிப்பு',
    dashRecentDocs: 'சமீபத்திய ஆவணங்கள்',
    dashFavoriteDocs: 'பிடித்தவை',
    dashFrequentTools: 'அடிக்கடி பயன்படுத்தும் கருவிகள்',
    dashRecentActivity: 'சமீபத்திய செயல்பாடுகள்',
    dashNoDocsYet: 'இதுவரை ஆவணங்கள் சேமிக்கப்படவில்லை.',
    dashNoActivityYet: 'சமீபத்திய செயல்பாடுகள் எதுவும் இல்லை.',
    dashViewAll: 'அனைத்தையும் பார்',
    // Shared New Tool Keys
    printDocument: 'அச்சிடு',
    saveToVault: 'என் ஆவணங்களில் சேமி',
    resetFiles: 'கோப்புகளை மீட்டமை',
    downloadFile: 'கோப்பைப் பதிவிறக்கு',
    downloadFailed: 'கோப்பைப் பதிவிறக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்.',
    conversionSuccess: 'மாற்றம் வெற்றிகரமாக முடிந்தது.',
    conversionFailed: 'மாற்றம் தோல்வியடைந்தது. கோப்பைச் சரிபார்த்து மீண்டும் முயற்சிக்கவும்.',
    operationCancelled: 'செயல் ரத்து செய்யப்பட்டது.',
    encryptedPdfError: 'இந்த PDF கடவுச்சொல்லால் பூட்டப்பட்டுள்ளது. முதலில் பூட்டற்ற நகலைப் பயன்படுத்தவும்.',
    convertAction: 'மாற்று',
    copiedToClipboard: 'கிளிப்போர்டுக்கு நகலெடுக்கப்பட்டது.',
    copyText: 'உரையை நகலெடு',
    portrait: 'செங்குத்து',
    landscape: 'கிடைமட்டம்',
    pageSize: 'பக்க அளவு',
    fontSizeLabel: 'எழுத்து அளவு',
    marginLabel: 'விளிம்புகள்',
    outputFormat: 'வெளியீட்டு வடிவம்',
    sanitizedPreviewLabel: 'பாதுகாக்கப்பட்ட முன்னோட்டம்',
    htmlEditorLabel: 'HTML மூல உரை',
    txtEditorLabel: 'எளிய உரை',
    txtEditorPlaceholder: 'உரையை இங்கே ஒட்டவும் அல்லது தட்டச்சு செய்யவும்...',
    includePageSeparators: 'பக்கப் பிரிப்பான்களைச் சேர்',
    extractedTextLabel: 'பிரித்தெடுக்கப்பட்ட உரை',
    batchModeLabel: 'தொகுப்பு வெளியீட்டு முறை',
    batchRunAction: 'அனைத்தையும் மாற்று',
    // PDF Editor
    edSelect: 'தேர்ந்தெடு',
    edText: 'உரை',
    edHighlight: 'ஹைலைட்',
    edUnderline: 'அடிக்கோடு',
    edStrike: 'வெட்டுக்கோடு',
    edRect: 'செவ்வகம்',
    edEllipse: 'நீள்வட்டம்',
    edLine: 'கோடு',
    edArrow: 'அம்புக்குறி',
    edDraw: 'வரைக',
    edInsertImage: 'படம் சேர்',
    edUndo: 'செயல்தவிர்',
    edDeleteSelected: 'தேர்ந்தெடுத்ததை நீக்கு',
    edEditMode: 'திருத்தும் பயன்முறை',
    edPreviewChanges: 'மாற்றங்களை முன்னோட்டமிடு',
    edTextPlaceholder: 'குறிப்பு உரையை உள்ளிடவும்...',
    edStrokeWidth: 'கோட்டின் தடிமன்',
    edPages: 'பக்கங்கள்',
    edRotatePage: '90° சுழற்று',
    edDuplicatePage: 'பக்கத்தை நகலெடு',
    edDeletePage: 'பக்கத்தை நீக்கு',
    edDragReorderHint: 'பக்க வரிசையை மாற்ற இழுத்து விடுங்கள்.',
    edBookmarks: 'புக்மார்க்குகள்',
    edBookmarkPlaceholder: 'புக்மார்க் பெயர்...',
    edAddBookmark: 'புக்மார்க் சேர்',
    edNoBookmarks: 'இதுவரை புக்மார்க்குகள் இல்லை.',
    edPageNumbers: 'பக்க எண்களைச் சேர்',
    edExportPdf: 'திருத்திய PDF-ஐ ஏற்றுமதி செய்',
    // Background Remover
    bgColorPicked: 'இலக்கு நிறம் தேர்ந்தெடுக்கப்பட்டது.',
    bgMode: 'நீக்கும் முறை',
    bgFloodFill: 'இணைந்த விளிம்புகள் (Flood Fill)',
    bgGlobal: 'அனைத்து ஒத்த புள்ளிகளும் (Global)',
    bgTolerance: 'நிற சகிப்புத்தன்மை',
    bgFeather: 'விளிம்பு மென்மை',
    bgTargetColor: 'இலக்கு நிறம்',
    bgReplaceSolid: 'ஒற்றை நிறத்தால் மாற்று',
    bgClickToPick: 'பின்னணி நிறத்தைத் தேர்ந்தெடுக்க அசல் படத்தைக் கிளிக் செய்யவும்.',
    bgResultPreview: 'முடிவு முன்னோட்டம்',
    bgRemoveAction: 'பின்னணியை நீக்கு',
    // Compress PDF Upgrade
    compressModeCustom: 'தனிப்பயன் அமைப்பு',
    compressModeDescCustom: 'தரம், அளவு அல்லது அதிகபட்ச கோப்பு அளவை நீங்களே அமைக்கவும்.',
    compressQualityLabel: 'JPEG தரம் (%)',
    compressScaleLabel: 'தெளிவுத்திறன் அளவு',
    compressTargetSizeLabel: 'இலக்கு அதிகபட்ச அளவு (KB)',
    compressBeforeLabel: 'முன்பு',
    compressAfterLabel: 'பின்பு',
    // Scanner Upgrade
    scanAutoCrop: 'ஆவண விளிம்புகளைத் தானாகக் கண்டறிந்து வெட்டு',
    scanNoEdgesDetected: 'தெளிவான ஆவண விளிம்புகள் கிடைக்கவில்லை. வேறு பின்னணியில் முயற்சிக்கவும்.',
    // Compare PDF Upgrade
    compareAllPages: 'அனைத்து பக்கங்கள்',
    compareChangedOnly: 'மாறியவை மட்டும்',
    compareSideBySide: 'பக்கவாட்டு பார்வை',
    compareDiffOnly: 'வேறுபாட்டுப் படம்',
    compareNoChangedPages: 'பக்கங்களில் எந்த மாற்றமும் கண்டறியப்படவில்லை.',
    compareChangedLabel: 'மாறியது',
    compareIdenticalLabel: 'ஒரே மாதிரி',
    // Vault Password Lock & Upgrade
    vaultLockedTitle: 'பெட்டகம் பூட்டப்பட்டுள்ளது',
    vaultLockedDesc: 'சேமிக்கப்பட்ட ஆவணங்களைப் பார்க்க உங்கள் கடவுச்சொல்லை உள்ளிடவும்.',
    vaultPasswordPlaceholder: 'பெட்டகக் கடவுச்சொல்',
    vaultUnlockBtn: 'பெட்டகத்தைத் திற',
    vaultLockNowBtn: 'இப்போதே பூட்டு',
    vaultFilterAllTypes: 'அனைத்து வகைகள்',
    vaultCopySuccess: 'ஆவணம் நகலெடுக்கப்பட்டது.',
    vaultDuplicate: 'நகலெடு',
    vaultPasswordTooShort: 'கடவுச்சொல் குறைந்தது 8 எழுத்துக்கள் இருக்க வேண்டும்.',
    vaultLockEnabledToast: 'பெட்டகக் கடவுச்சொல் பூட்டு இயக்கப்பட்டது.',
    vaultLockDisabledToast: 'பெட்டகக் கடவுச்சொல் பூட்டு நிறுத்தப்பட்டது.',
    // Security Center Lock & Backup
    secBackupExportedToast: 'மறைகுறியாக்கப்பட்ட காப்பு (.odcvault) பதிவிறக்கப்பட்டது.',
    secBackupRestoredToast: 'காப்புக் கோப்பு பெட்டகத்தில் மீட்டெடுக்கப்பட்டது.',
    secVaultLockTitle: 'பெட்டகக் கடவுச்சொல் பூட்டு',
    secVaultLockDesc: 'உங்கள் கடவுச்சொல் மூலம் ஆவணங்களைப் பாதுகாக்கவும். கடவுச்சொல் எங்கும் சேமிக்கப்படாது.',
    secCurrentPasswordPlaceholder: 'தற்போதைய கடவுச்சொல்',
    secEnableLockBtn: 'பூட்டை இயக்கு',
    secDisableLockBtn: 'பூட்டை நிறுத்து',
    secBackupTitle: 'மறைகுறியாக்கப்பட்ட காப்பு & மீட்டெடுப்பு',
    secBackupDesc: 'அனைத்து ஆவணங்களையும் கடவுச்சொல் பூட்டிய .odcvault கோப்பாக ஏற்றுமதி அல்லது மீட்டெடுக்கவும்.',
    secBackupPassphrasePlaceholder: 'காப்பு கடவுச்சொல் (குறைந்தது 8 எழுத்து)',
    secExportBackupBtn: 'காப்பு ஏற்றுமதி செய்',
    secRestoreBackupBtn: 'காப்பை மீட்டெடு',
    secAutoLockLabel: 'செயலற்ற நேரத்திற்குப் பிறகு தானாகப் பூட்டு (நிமிடங்கள்)',
  },
};
