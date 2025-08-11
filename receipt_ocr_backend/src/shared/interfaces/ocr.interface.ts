export interface OcrResult {
  text: string;
  confidence: number; // Placeholder; node-tesseract-ocr doesn't return confidence directly
  metadata?: {
    provider?: string;
    orientationDegrees?: number;
    script?: string;
  };
}