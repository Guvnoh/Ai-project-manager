import { Injectable } from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import * as mammoth from 'mammoth';
import pdfParse from 'pdf-parse';

@Injectable()
export class TextExtractorService {
  async extract(
    mimeType: string,
    filename: string,
    buffer: Buffer,
  ): Promise<string> {
    switch (mimeType) {
      case 'application/pdf': {
        const result = await pdfParse(buffer);
        return result.text;
      }
      case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': {
        const result = await mammoth.extractRawText({ buffer });
        return result.value;
      }
      case 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': {
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
        return this.excelToText(workbook);
      }
      case 'text/plain':
        return buffer.toString('utf8');
      case 'application/msword':
      case 'application/vnd.ms-excel':
        throw new Error(
          `Legacy format not supported yet (${filename}): convert to .docx/.xlsx`,
        );
      default:
        if (mimeType.startsWith('image/')) {
          throw new Error('Image OCR is not enabled yet');
        }
        throw new Error(`Unsupported mime type: ${mimeType}`);
    }
  }

  private excelToText(workbook: ExcelJS.Workbook): string {
    const lines: string[] = [];
    workbook.eachSheet((sheet) => {
      lines.push(`# Sheet: ${sheet.name}`);
      sheet.eachRow((row) => {
        const values = (row.values as unknown[]).slice(1);
        const cells = values.map((value) =>
          value === null || value === undefined ? '' : String(value),
        );
        lines.push(cells.join(' | '));
      });
    });
    return lines.join('\n');
  }
}
