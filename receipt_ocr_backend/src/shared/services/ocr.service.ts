import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as tesseract from 'node-tesseract-ocr';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { OcrResult } from '../interfaces/ocr.interface';

const execFileAsync = promisify(execFile);

@Injectable()
export class OcrService {
  private readonly logger = new Logger(OcrService.name);
  private readonly ocrProvider: string;
  private readonly lang: string;
  private readonly psm: string;
  private readonly detectOrientation: boolean;

  constructor(private readonly configService: ConfigService) {
    this.ocrProvider = (this.configService.get<string>('OCR_PROVIDER') || 'mock').toLowerCase();
    this.lang = this.configService.get<string>('OCR_LANG') || 'eng';
    this.psm = this.configService.get<string>('OCR_PSM') || '3';
    this.detectOrientation = (this.configService.get<string>('OCR_DETECT_ORIENTATION') || 'true') === 'true';
    this.logger.debug(`OCR provider: ${this.ocrProvider}`);
  }

  async extractText(imageBuffer: Buffer): Promise<OcrResult> {
    switch (this.ocrProvider) {
      case 'tesseract':
        return this.extractWithTesseract(imageBuffer);
      default:
        return this.mockOcrExtraction(imageBuffer);
    }
  }

  private async extractWithTesseract(imageBuffer: Buffer): Promise<OcrResult> {
    try {
      this.logger.debug('Extracting text with Tesseract');
      const config: any = {
        lang: 'eng',
        oem: 1, 
        psm: 6, 
      };
  
      // Trying multiple PSM modes and choose best result
      const psmModes = [6, 4, 3, 8]; // Different page segmentation modes
      let bestResult: { text: string; confidence: number } = { text: '', confidence: 0 };
      
      for (const psm of psmModes) {
        try {
          const configWithPsm = { ...config, psm };
          const text = await tesseract.recognize(imageBuffer, configWithPsm);
          const confidence = this.calculateTextConfidence(text);
          
          if (confidence > bestResult.confidence) {
            bestResult = { text, confidence };
          }
        } catch (e) {
          this.logger.warn(`PSM ${psm} failed:`, e.message);
        }
      }
      
      // If no good result found, try with basic PSM 3
      if (bestResult.confidence < 0.1) {
        try {
          this.logger.debug('Falling back to basic PSM 3'); 
          const fallbackConfig = { lang: 'eng', oem: 1, psm: 3 };
          const text = await tesseract.recognize(imageBuffer, fallbackConfig);
          const confidence = this.calculateTextConfidence(text);
          bestResult = { text, confidence };
        } catch (e: any) {
          this.logger.error('Fallback PSM 3 also failed:', e.message);
        }
      }
      console.log('bestResult', bestResult);

      return {
        text: bestResult.text,
        confidence: bestResult.confidence,
        metadata: { provider: 'tesseract' },
      };
    } catch (error: any) {
      this.logger.error('Tesseract OCR failed', error);
      throw new Error(`Tesseract OCR failed: ${error.message}`);
    }
  }
  private calculateTextConfidence(text: string): number {
    // Heuristic confidence calculation based on receipt characteristics
    let score = 0;
    
    // Check for typical receipt patterns
    const patterns = [
      /\$?\d+\.\d{2}/g, // Price patterns
      /total/i,
      /subtotal/i,
      /tax/i,
      /\d{1,2}\/\d{1,2}\/\d{2,4}/g, // Date patterns
    ];
    
    patterns.forEach(pattern => {
      const matches = text.match(pattern);
      if (matches) score += matches.length * 0.1;
    });
    
    // Penalize excessive special characters (OCR errors)
    const specialChars = text.match(/[^a-zA-Z0-9\s.,$/:-]/g);
    if (specialChars) score -= specialChars.length * 0.05;
    
    return Math.min(1, Math.max(0, score));
  }
  private async mockOcrExtraction(imageBuffer: Buffer): Promise<OcrResult> {
    this.logger.debug('Using mock OCR extraction for development');
    await new Promise(resolve => setTimeout(resolve, 500));
    return {
      text: this.getMockReceiptText(),
      confidence: 0.9,
      metadata: { provider: 'mock' },
    };
  }

  private getMockReceiptText(): string {
    return `WALMART SUPERCENTER
ALWAYS LOW PRICES. ALWAYS.
4315 WALTON BLVD
BENTONVILLE, AR 72712
(479) 273-0001

ST# 0001 OP# 00000001 TE# 93 TR# 4544
MILK WHOLE GALLON          3.68
BREAD WHITE LOAF           2.48
BANANAS                    1.92
CHICKEN BREAST             8.47
CHEESE SLICES              4.99
EGGS DOZEN                 2.78
ORANGE JUICE               3.99

SUBTOTAL                  28.31
TAX                        1.70
TOTAL                     30.01

VISA                      30.01
CARD#: ************1234
AUTH CODE: 123456
REF #: 0001234567890123

THANK YOU FOR SHOPPING!
01/15/2024 14:32:15`;
  }

  async validateOcrResult(result: OcrResult): Promise<boolean> {
    if (!result.text || result.text.length < 10) return false;
    const lower = result.text.toLowerCase();
    const keywords = ['total', 'tax', 'subtotal', 'time', 'bill', 'receipt'];
    return keywords.filter(k => lower.includes(k)).length >= 1;
  }
}

