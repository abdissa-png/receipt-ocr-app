import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {LineItemData,ReceiptData} from "../interfaces/receipt.interface"

@Injectable()
export class LlmService {
  private readonly logger = new Logger(LlmService.name);
  private readonly llmProvider: string;
  private readonly baseUrl: string;
  private readonly apiKey?: string;
  private readonly model: string;

  constructor(private readonly configService: ConfigService) {
    this.llmProvider = (this.configService.get<string>("LLM_PROVIDER") || "mock").toLowerCase();
    this.baseUrl = this.configService.get<string>('LLM_BASE_URL') || 'https://api.openai.com';
    this.apiKey = this.configService.get<string>('LLM_API_KEY');
    this.model = this.configService.get<string>('LLM_MODEL') || 'gpt-4o-mini';
    this.logger.debug(`LLM provider: ${this.llmProvider} model: ${this.model} base: ${this.baseUrl}`);
  }

  async parseReceipt(rawText: string): Promise<ReceiptData> {
    switch (this.llmProvider) {
      case "openai":
        return this.parseWithOpenAICompatible(rawText);
      default:
        return this.mockReceiptParsing(rawText);
    }
  }

  private async parseWithOpenAICompatible(rawText: string): Promise<ReceiptData> {
    if (!this.apiKey) {
      this.logger.warn('LLM_API_KEY missing; falling back to mock');
      return this.getMockReceiptData();
    }
    try {
      const body = {
        model: this.model,
        messages: [
          { role: 'system', content: this.getSystemPrompt() },
          { role: 'user', content: rawText },
        ],
        temperature: 0.1,
      };

      const endpoint = `${this.baseUrl.replace(/\/$/, '')}/v1/chat/completions`;

      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(body),
      });
      if (!resp.ok) {
        const errTxt = await resp.text();
        throw new Error(`LLM HTTP ${resp.status}: ${errTxt}`);
      }

      const json: any = await resp.json();
      let content = json.choices?.[0]?.message?.content as string;
    if (content && content.includes('```')) {
      const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
      if (jsonMatch && jsonMatch[1]) {
        content = jsonMatch[1].trim();
      }
    }
      console.log('LLM response content:', content);
      if (!content) throw new Error('No content returned from LLM');

      let parsed: any;
      try {
        parsed = JSON.parse(content);
      } catch (e) {
        this.logger.warn('Failed to parse JSON content, using mock.');
        return this.getMockReceiptData();
      }

      // Map to ReceiptData shape (with defaults)
      const receipt: ReceiptData = {
        storeName: parsed.storeName || 'Unknown Store',
        storeAddress: parsed.storeAddress,
        date: parsed.date ? new Date(parsed.date) : new Date(),
        total: Number(parsed.total) || 0,
        subtotal: parsed.subtotal != null ? Number(parsed.subtotal) : undefined,
        tax: parsed.tax != null ? Number(parsed.tax) : undefined,
        currency: parsed.currency || 'USD',
        items: Array.isArray(parsed.items)
          ? parsed.items.map((it: any) => ({
              name: it.name || 'Item',
              quantity: Number(it.quantity) || 1,
              unitPrice: Number(it.unitPrice) || 0,
              category: it.category,
            }))
          : [],
      };
      return receipt;
    } catch (error: any) {
      this.logger.error('OpenAI-compatible parsing failed', error, error.message);
      return this.getMockReceiptData();
    }
  }

  private async mockReceiptParsing(rawText: string): Promise<ReceiptData> {
    this.logger.debug("Using mock LLM parsing for development");
    await new Promise((resolve) => setTimeout(resolve, 500));
    return this.getMockReceiptData();
  }

  private getMockReceiptData(): ReceiptData {
    return {
      storeName: "WALMART SUPERCENTER",
      storeAddress: "4315 WALTON BLVD, BENTONVILLE, AR 72712",
      date: new Date("2024-01-15T14:32:15"),
      total: 30.01,
      subtotal: 28.31,
      tax: 1.7,
      currency: "USD",
      items: [
        { name: "MILK WHOLE GALLON", quantity: 1, unitPrice: 3.68, category: "Dairy" },
        { name: "BREAD WHITE LOAF", quantity: 1, unitPrice: 2.48, category: "Bakery" },
        { name: "BANANAS", quantity: 1, unitPrice: 1.92, category: "Produce" },
        { name: "CHICKEN BREAST", quantity: 1, unitPrice: 8.47, category: "Meat" },
        { name: "CHEESE SLICES", quantity: 1, unitPrice: 4.99, category: "Dairy" },
        { name: "EGGS DOZEN", quantity: 1, unitPrice: 2.78, category: "Dairy" },
        { name: "ORANGE JUICE", quantity: 1, unitPrice: 3.99, category: "Beverages" },
      ],
    };
  }

  private getSystemPrompt(): string {
    return `You are an expert at parsing receipt text into structured JSON data. You specialize in handling OCR errors and ambiguous text from receipt images.

      IMPORTANT: The input text may contain OCR errors. Use context clues to correct obvious mistakes:
      - "1otal" likely means "Total"
      - "5ubtotal" likely means "Subtotal" 
      - "0" and "O" are often confused
      - "5" and "S" are often confused
      - Numbers may have extra spaces or be split

      Given raw text from a receipt, extract the following information in valid JSON format:

      {
        "storeName": "string",
        "storeAddress": "string (optional)",
        "date": "ISO 8601 date string", 
        "total": "number",
        "subtotal": "number (optional)",
        "tax": "number (optional)",
        "currency": "string (default USD)",
        "items": [
          {
            "name": "string",
            "quantity": "number", 
            "unitPrice": "number",
            "category": "string (optional, infer from name)"
          }
        ]
      }

      RECEIPT PARSING RULES:
      1. Look for price patterns: $XX.XX, XX.XX, or just numbers followed by items
      2. Total is usually at the bottom, often in a larger font or bold
      3. Tax may be labeled as "Tax", "Sales Tax", "GST", "VAT", etc.
      4. Items are typically listed with name first, then price
      5. Quantities may be implicit (assume 1 if not stated)
      6. Handle common OCR errors in numbers and currency symbols
      7. If subtotal is missing, calculate it as total - tax
      8. Parse dates flexibly (MM/DD/YY, DD/MM/YY, Month DD, YYYY, etc.)
      9. Clean up item names (remove extra spaces, fix obvious OCR errors)
      10. For ambiguous text, use context from surrounding lines

      VALIDATION:
      - Ensure items total approximately matches subtotal (within 10% for OCR errors)
      - All prices should be positive numbers
      - Dates should be reasonable (not future dates for purchases)
      - Store names should not contain obvious OCR artifacts

      Return ONLY valid JSON, no additional text.`;
      }

  async validateReceiptData(data: ReceiptData): Promise<boolean> {
    try {
      if (!data.storeName || !data.date || !data.total) return false;
      if (data.total <= 0) return false;
      if (!data.items || data.items.length === 0) return false;
      for (const item of data.items) {
        if (!item.name || item.quantity <= 0 || item.unitPrice <= 0) return false;
      }
      const itemsTotal = data.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
      const expectedSubtotal = data.subtotal || data.total - (data.tax || 0);
      const difference = Math.abs(itemsTotal - expectedSubtotal);

      if (difference > expectedSubtotal * 0.1) {
        // Allow 10% variance
        this.logger.warn(
          `Items total (${itemsTotal}) doesn't match expected subtotal (${expectedSubtotal})`
        );
        return false;
      }

      return true;
    } catch (error) {
      this.logger.error("Receipt data validation failed", error);
      return false;
    }
  }
}
