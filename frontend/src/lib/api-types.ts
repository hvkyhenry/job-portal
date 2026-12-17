export type JobStatus = 'OPEN' | 'CLOSED'
export type ApplicationStatus = 'SUBMITTED' | 'REVIEWED' | 'SHORTLISTED' | 'REJECTED'

export interface Job {
  id: string
  recruiterId: string
  title: string
  description: string
  company: string
  location: string
  salary: string
  tags: string[]
  status: JobStatus
  createdAt: string
  updatedAt: string
}

export type CreateJobRequest = Pick<
  Job,
  'title' | 'description' | 'company' | 'location' | 'salary'
> & { tags?: string[] }

export type UpdateJobRequest = Partial<CreateJobRequest> & { status?: JobStatus }
export interface PaginatedJobsResponse { items: Job[]; nextToken: string | null }

export type ResumeFileType =
  | 'application/pdf'
  | 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

export interface ResumeUploadUrlRequest {
  filename: string
  fileType: ResumeFileType
  fileSize?: number
}
export interface ResumeUploadUrlResponse { uploadUrl: string; fileKey: string; expiresIn: number }
export interface ResumeDownloadUrlResponse { downloadUrl: string; expiresIn: number }
export interface ApplyJobRequest { resumeKey: string; coverLetter?: string }

export interface Application {
  applicationId: string
  jobId: string
  jobTitle?: string
  company?: string
  applicantId: string
  applicantName: string
  applicantEmail: string
  resumeKey: string
  coverLetter?: string | null
  status: ApplicationStatus
  createdAt: string
  updatedAt: string
}

export type UpdateApplicationStatusRequest = { status: Exclude<ApplicationStatus, 'SUBMITTED'> }
export interface PaginatedApplicationsResponse { items: Application[]; nextToken: string | null }
export interface JobApplicationsResponse { applications: Application[]; nextToken?: string | null }
export interface ApiErrorBody { message: string; code?: string; details?: Record<string, unknown> }
