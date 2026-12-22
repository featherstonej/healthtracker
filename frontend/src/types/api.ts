export interface BloodType {
  id: number;
  type: string;
}

export interface User {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  dateOfBirth: string | null;
  bloodType: BloodType | null;
}

export interface BloodPressureReading {
  id: number;
  readingAt: string;
  systolic: number;
  diastolic: number;
  heartRate: number;
  notes: string | null;
}

export interface BloodPressureMonthlyAvg {
  month: number;
  avgSystolic: number | null;
  avgDiastolic: number | null;
  avgHeartRate: number | null;
  count: number;
}

export interface GlucoseReading {
  id: number;
  readingAt: string;
  glucoseLevel: number;
  beforeMeal: boolean;
  tooMuchFood: boolean;
  notEnoughFood: boolean;
  notes: string | null;
}

export interface GlucoseMonthlyAvg {
  month: number;
  avgGlucose: number | null;
  count: number;
}

export interface ApiError {
  status: number;
  error: string;
  message: string;
  fieldErrors?: Record<string, string>;
  timestamp?: string;
}

export interface RegisterRequest {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  dateOfBirth?: string | null;
  bloodTypeId?: number | null;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  newPassword: string;
}

export interface MessageResponse {
  message: string;
}

export interface TokenValidationResponse {
  valid: boolean;
}

export interface UpdateProfileRequest {
  firstName: string;
  lastName: string;
  email: string;
  dateOfBirth?: string | null;
  bloodTypeId?: number | null;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface BloodPressureRequest {
  readingAt: string;
  systolic: number;
  diastolic: number;
  heartRate: number;
  notes?: string | null;
}

export interface GlucoseRequest {
  readingAt: string;
  glucoseLevel: number;
  beforeMeal: boolean;
  tooMuchFood: boolean;
  notEnoughFood: boolean;
  notes?: string | null;
}

export interface BulkImportError {
  rowIndex: number;
  message: string;
}

export interface BulkImportResponse {
  importedCount: number;
  duplicateCount: number;
  invalidCount: number;
  errors: BulkImportError[];
}
