import type {
  ApiError,
  BloodPressureMonthlyAvg,
  BloodPressureReading,
  BloodPressureRequest,
  BloodType,
  BulkImportResponse,
  ChangePasswordRequest,
  ForgotPasswordRequest,
  GlucoseMonthlyAvg,
  GlucoseReading,
  GlucoseRequest,
  LoginRequest,
  MessageResponse,
  RegisterRequest,
  ResetPasswordRequest,
  TokenValidationResponse,
  UpdateProfileRequest,
  User,
} from '../types/api';

export class ApiClientError extends Error {
  status: number;
  error: string;
  fieldErrors?: Record<string, string>;

  constructor(payload: ApiError) {
    super(payload.message || payload.error || 'Request failed');
    this.name = 'ApiClientError';
    this.status = payload.status;
    this.error = payload.error;
    this.fieldErrors = payload.fieldErrors;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(path, {
    ...init,
    credentials: 'include',
    headers,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get('content-type') ?? '';
  const isJson = contentType.includes('application/json');

  if (!response.ok) {
    if (isJson) {
      try {
        const data = (await response.json()) as Partial<ApiError>;
        throw new ApiClientError({
          status: data.status ?? response.status,
          error: data.error ?? response.statusText,
          message: data.message ?? `Request failed with status ${response.status}`,
          fieldErrors: data.fieldErrors,
          timestamp: data.timestamp,
        });
      } catch (err) {
        if (err instanceof ApiClientError) {
          throw err;
        }
      }
    }
    throw new ApiClientError({
      status: response.status,
      error: response.statusText || 'Error',
      message: `Request failed with status ${response.status}`,
    });
  }

  if (!isJson) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export function getErrorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (err instanceof ApiClientError) {
    return err.message;
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

export function getFieldErrors(err: unknown): Record<string, string> {
  if (err instanceof ApiClientError && err.fieldErrors) {
    return err.fieldErrors;
  }
  return {};
}

export const api = {
  // Reference data
  getBloodTypes: () => request<BloodType[]>('/api/blood-types', { method: 'GET' }),

  // Auth
  register: (body: RegisterRequest) =>
    request<User>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  login: (body: LoginRequest) =>
    request<User>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  logout: () =>
    request<void>('/api/auth/logout', {
      method: 'POST',
    }),
  me: () => request<User>('/api/auth/me', { method: 'GET' }),
  forgotPassword: (body: ForgotPasswordRequest) =>
    request<MessageResponse>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  validateResetToken: (token: string) =>
    request<TokenValidationResponse>(
      `/api/auth/reset-password/validate?token=${encodeURIComponent(token)}`,
      { method: 'GET' },
    ),
  resetPassword: (body: ResetPasswordRequest) =>
    request<MessageResponse>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  // User profile
  getProfile: () => request<User>('/api/users/me', { method: 'GET' }),
  updateProfile: (body: UpdateProfileRequest) =>
    request<User>('/api/users/me', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  changePassword: (body: ChangePasswordRequest) =>
    request<void>('/api/users/me/password', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  // Blood pressure readings
  getBpReadings: (year?: number) => {
    const query = year !== undefined ? `?year=${encodeURIComponent(year)}` : '';
    return request<BloodPressureReading[]>(`/api/bp-readings${query}`, { method: 'GET' });
  },
  getBpYears: () => request<number[]>('/api/bp-readings/years', { method: 'GET' }),
  getBpAverages: (year: number) =>
    request<BloodPressureMonthlyAvg[]>(`/api/bp-readings/averages?year=${encodeURIComponent(year)}`, {
      method: 'GET',
    }),
  createBpReading: (body: BloodPressureRequest) =>
    request<BloodPressureReading>('/api/bp-readings', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateBpReading: (id: number, body: BloodPressureRequest) =>
    request<BloodPressureReading>(`/api/bp-readings/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  deleteBpReading: (id: number) =>
    request<void>(`/api/bp-readings/${id}`, {
      method: 'DELETE',
    }),
  importBpReadings: (readings: BloodPressureRequest[]) =>
    request<BulkImportResponse>('/api/bp-readings/import', {
      method: 'POST',
      body: JSON.stringify({ readings }),
    }),

  // Glucose readings
  getGlucoseReadings: (year?: number) => {
    const query = year !== undefined ? `?year=${encodeURIComponent(year)}` : '';
    return request<GlucoseReading[]>(`/api/glucose-readings${query}`, { method: 'GET' });
  },
  getGlucoseYears: () => request<number[]>('/api/glucose-readings/years', { method: 'GET' }),
  getGlucoseAverages: (year: number) =>
    request<GlucoseMonthlyAvg[]>(`/api/glucose-readings/averages?year=${encodeURIComponent(year)}`, {
      method: 'GET',
    }),
  createGlucoseReading: (body: GlucoseRequest) =>
    request<GlucoseReading>('/api/glucose-readings', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateGlucoseReading: (id: number, body: GlucoseRequest) =>
    request<GlucoseReading>(`/api/glucose-readings/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  deleteGlucoseReading: (id: number) =>
    request<void>(`/api/glucose-readings/${id}`, {
      method: 'DELETE',
    }),
  importGlucoseReadings: (readings: GlucoseRequest[]) =>
    request<BulkImportResponse>('/api/glucose-readings/import', {
      method: 'POST',
      body: JSON.stringify({ readings }),
    }),
};
