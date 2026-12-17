import {PDFDocument} from 'pdf-lib';
import {PdfEncryptedUnsupportedError, isPdfEncryptedError} from '../pdfEngine';

export interface PdfMetadataFields {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  pageCount: number;
}

export async function readPdfMetadata(
  file: File,
  _password?: string
): Promise<PdfMetadataFields> {
  const bytes = await file.arrayBuffer();
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(bytes, {
      ignoreEncryption: false,
    });
  } catch (err) {
    if (isPdfEncryptedError(err)) throw new PdfEncryptedUnsupportedError();
    throw err;
  }

  return {
    title: doc.getTitle() ?? '',
    author: doc.getAuthor() ?? '',
    subject: doc.getSubject() ?? '',
    keywords: doc.getKeywords() ?? '',
    creator: doc.getCreator() ?? '',
    producer: doc.getProducer() ?? '',
    pageCount: doc.getPageCount(),
  };
}

export async function writePdfMetadata(
  file: File,
  fields: Omit<PdfMetadataFields, 'pageCount'>,
  _password?: string
): Promise<Blob> {
  const bytes = await file.arrayBuffer();
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(bytes, {
      ignoreEncryption: false,
    });
  } catch (err) {
    if (isPdfEncryptedError(err)) throw new PdfEncryptedUnsupportedError();
    throw err;
  }

  doc.setTitle(fields.title);
  doc.setAuthor(fields.author);
  doc.setSubject(fields.subject);
  doc.setKeywords(
    fields.keywords
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean)
  );
  doc.setCreator(fields.creator);
  doc.setProducer(fields.producer);
  doc.setModificationDate(new Date());

  const saved = await doc.save();
  return new Blob([saved as unknown as BlobPart], {type: 'application/pdf'});
}

export async function scrubAllPdfMetadata(file: File, password?: string): Promise<Blob> {
  return writePdfMetadata(
    file,
    {
      title: '',
      author: '',
      subject: '',
      keywords: '',
      creator: '',
      producer: '',
    },
    password
  );
}
