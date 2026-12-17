import { fetchAuthSession } from 'aws-amplify/auth'
import type {
  ApiErrorBody,
  Application,
  ApplyJobRequest,
  CreateJobRequest,
  Job,
  JobApplicationsResponse,
  PaginatedApplicationsResponse,
  PaginatedJobsResponse,
  ResumeDownloadUrlResponse,
  ResumeUploadUrlRequest,
  ResumeUploadUrlResponse,
  UpdateApplicationStatusRequest,
  UpdateJobRequest
} from './api-types'

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')

export class ApiError extends Error {
  public readonly status: number
  public readonly code?: string

  constructor(
    message: string,
    status: number,
    code?: string
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

async function request<T>(path: string, options: RequestInit = {}, authenticated = false): Promise<T> {
  const headers = new Headers(options.headers)
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')

  if (authenticated) {
    const session = await fetchAuthSession()
    const token = session.tokens?.idToken?.toString()
    if (token) headers.set('Authorization', `Bearer ${token}`)
  }

  const response = await fetch(`${apiBaseUrl}${path}`, { ...options, headers })
  if (!response.ok) {
    let body: ApiErrorBody | undefined
    try { body = (await response.json()) as ApiErrorBody } catch { /* Keep the HTTP status message. */ }
    throw new ApiError(body?.message || `Request failed (${response.status})`, response.status, body?.code)
  }
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

function queryString(values: Record<string, string | number | undefined>) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(values)) if (value !== undefined && value !== '') query.set(key, String(value))
  const result = query.toString()
  return result ? `?${result}` : ''
}

export const api = {
  listJobs: (params: { limit?: number; nextToken?: string; search?: string; location?: string } = {}) =>
    request<PaginatedJobsResponse>(`/jobs${queryString(params)}`),
  getJobById: (id: string) => request<Job>(`/jobs/${encodeURIComponent(id)}`),
  createJob: (body: CreateJobRequest) => request<Job>('/jobs', { method: 'POST', body: JSON.stringify(body) }, true),
  updateJob: (id: string, body: UpdateJobRequest) => request<Job>(`/jobs/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(body) }, true),
  createResumeUploadUrl: (body: ResumeUploadUrlRequest) => request<ResumeUploadUrlResponse>('/resumes/presigned-url', { method: 'POST', body: JSON.stringify(body) }, true),
  getResumeDownloadUrl: (fileKey: string) => request<ResumeDownloadUrlResponse>(`/resumes/download-url${queryString({ fileKey })}`, {}, true),
  applyToJob: (id: string, body: ApplyJobRequest) => request<Application>(`/jobs/${encodeURIComponent(id)}/apply`, { method: 'POST', body: JSON.stringify(body) }, true),
  listMyApplications: (params: { limit?: number; nextToken?: string } = {}) => request<PaginatedApplicationsResponse>(`/my-applications${queryString(params)}`, {}, true),
  listJobApplications: (id: string, params: { limit?: number; nextToken?: string } = {}) => request<JobApplicationsResponse>(`/jobs/${encodeURIComponent(id)}/applications${queryString(params)}`, {}, true),
  updateApplicationStatus: (jobId: string, applicationId: string, body: UpdateApplicationStatusRequest) =>
    request<Application>(`/jobs/${encodeURIComponent(jobId)}/applications/${encodeURIComponent(applicationId)}`, { method: 'PATCH', body: JSON.stringify(body) }, true)
}
