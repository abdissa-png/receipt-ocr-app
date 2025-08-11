export interface ReceiptData {
  storeName: string;
  storeAddress?: string;
  date: Date;
  total: number;
  subtotal?: number;
  tax?: number;
  currency: string;
  items: LineItemData[];
}

export interface LineItemData {
  name: string;
  quantity: number;
  unitPrice: number;
  category?: string;
}