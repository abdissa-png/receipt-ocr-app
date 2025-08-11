// GraphQL Types based on the schema
export enum ReceiptStatus {
  CANCELLED = 'CANCELLED',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  PROCESSING = 'PROCESSING',
  QUEUED = 'QUEUED',
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  email: string;
  password: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken?: string;
}

export interface UserType {
  id: string;
  email: string;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
}

export interface AuthResponse {
  user: UserType;
  tokens: AuthTokens;
}

export interface LineItemType {
  id: string;
  name: string;
  quantity: number;
  unitPrice: number;
  category?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReceiptType {
  id: string;
  userId: string;
  jobId: string;
  status: ReceiptStatus;
  storeName?: string;
  storeAddress?: string;
  date?: string;
  total?: number;
  subtotal?: number;
  tax?: number;
  currency: string;
  rawText?: string;
  confidence?: number;
  imageUrl?: string;
  imagePath?: string;
  imageSize?: number;
  mimeType?: string;
  items: LineItemType[];
  processingStartedAt?: string;
  processingCompletedAt?: string;
  errorMessage?: string;
  retryCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ReceiptUploadResponse {
  jobId: string;
  status: ReceiptStatus;
  message: string;
}

export interface ReceiptFilterInput {
  status?: ReceiptStatus;
  storeName?: string;
  dateFrom?: string;
  dateTo?: string;
  minTotal?: number;
  maxTotal?: number;
}

export interface ReceiptSortInput {
  field?: string;
  direction?: string;
}

export interface ReceiptConnection {
  receipts: ReceiptType[];
  totalCount: number;
  pageSize: number;
  currentPage: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface ReceiptStatusUpdate {
  receiptId: string;
  status: ReceiptStatus;
  message?: string;
  timestamp: string;
}

export interface UserStatsType {
  totalReceipts: number;
  completedReceipts: number;
  failedReceipts: number;
  totalSpent: number;
}
