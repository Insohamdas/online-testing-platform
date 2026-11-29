export interface ApiResponse<T = unknown> {
  success: boolean;
  data: T;
  message: string;
}

export interface PaginationParams {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface ExportJobResult {
  jobId: string;
  status: 'queued' | 'processing' | 'done' | 'failed';
  downloadUrl?: string;
  expiresAt?: string;
}

export interface CertificateData {
  id: string;
  candidateName: string;
  testTitle: string;
  score: number;
  passingScore: number;
  issuedAt: string;
  verificationUrl: string;
  organizationName: string;
  logoUrl?: string;
}

