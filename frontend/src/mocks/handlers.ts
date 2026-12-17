import { http, HttpResponse } from 'msw'
import type { Application, Job } from '../lib/api-types'

const base = `${window.location.origin}/api`
const now = new Date().toISOString()

let jobs: Job[] = [
  {
    id: 'job_demo_001', recruiterId: 'recruiter_demo', title: 'Frontend Developer',
    description: 'Build accessible, responsive features for our growing product team.',
    company: 'MyCV', location: 'Remote (EAT)', salary: 'KES 120,000 - 180,000',
    tags: ['Vue', 'TypeScript', 'Tailwind'], status: 'OPEN', createdAt: now, updatedAt: now
  },
  {
    id: 'job_demo_002', recruiterId: 'recruiter_demo', title: 'Backend Engineer',
    description: 'Design reliable APIs and services for our job seeker platform.',
    company: 'Acme Careers', location: 'Nairobi, Kenya', salary: 'KES 150,000 - 220,000',
    tags: ['Node.js', 'AWS', 'DynamoDB'], status: 'OPEN', createdAt: now, updatedAt: now
  }
]
let applications: Application[] = []

function groupsFromToken(request: Request): string[] | null {
  const token = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) return null
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const claims = JSON.parse(atob(payload)) as { 'cognito:groups'?: string[]; groups?: string[] }
    return claims['cognito:groups'] ?? claims.groups ?? []
  } catch {
    // A supplied development token is treated as authenticated; API Gateway validates real tokens.
    return []
  }
}

function requireGroup(request: Request, group?: 'Recruiters' | 'Applicants') {
  const groups = groupsFromToken(request)
  if (!groups) return HttpResponse.json({ message: 'A sign-in token is required', code: 'UNAUTHORIZED' }, { status: 401 })
  if (group && !groups.includes(group)) {
    return HttpResponse.json({ message: `${group} group required`, code: 'FORBIDDEN' }, { status: 403 })
  }
  return null
}

const makeApplication = (job: Job, resumeKey: string, coverLetter?: string): Application => ({
  applicationId: `app_${crypto.randomUUID()}`, jobId: job.id, jobTitle: job.title, company: job.company,
  applicantId: 'applicant_demo', applicantName: 'Demo Applicant', applicantEmail: 'maya@example.com',
  resumeKey, coverLetter: coverLetter ?? null, status: 'SUBMITTED', createdAt: now, updatedAt: now
})

export const handlers = [
  http.get(`${base}/jobs`, ({ request }) => {
    const url = new URL(request.url)
    const search = url.searchParams.get('search')?.toLowerCase()
    const location = url.searchParams.get('location')?.toLowerCase()
    const items = jobs.filter(job => job.status === 'OPEN')
      .filter(job => !search || `${job.title} ${job.company} ${job.tags.join(' ')}`.toLowerCase().includes(search))
      .filter(job => !location || job.location.toLowerCase().includes(location))
    return HttpResponse.json({ items, nextToken: null })
  }),
  http.post(`${base}/jobs`, async ({ request }) => {
    const denied = requireGroup(request, 'Recruiters'); if (denied) return denied
    const body = await request.json() as Partial<Job>
    const job: Job = { ...body, id: `job_${crypto.randomUUID()}`, recruiterId: 'recruiter_demo', tags: body.tags ?? [], status: 'OPEN', createdAt: now, updatedAt: now } as Job
    jobs = [job, ...jobs]
    return HttpResponse.json(job, { status: 201 })
  }),
  http.get(`${base}/jobs/:id`, ({ params }) => {
    const job = jobs.find(item => item.id === params.id)
    return job ? HttpResponse.json(job) : HttpResponse.json({ message: 'Job not found', code: 'NOT_FOUND' }, { status: 404 })
  }),
  http.patch(`${base}/jobs/:id`, async ({ request, params }) => {
    const denied = requireGroup(request, 'Recruiters'); if (denied) return denied
    const index = jobs.findIndex(item => item.id === params.id)
    if (index < 0) return HttpResponse.json({ message: 'Job not found', code: 'NOT_FOUND' }, { status: 404 })
    jobs[index] = { ...jobs[index], ...(await request.json() as Partial<Job>), updatedAt: new Date().toISOString() }
    return HttpResponse.json(jobs[index])
  }),
  http.post(`${base}/resumes/presigned-url`, async ({ request }) => {
    const denied = requireGroup(request, 'Applicants'); if (denied) return denied
    const body = await request.json() as { filename?: string }
    const fileKey = `resumes/applicant_demo/${crypto.randomUUID()}-${body.filename ?? 'resume.pdf'}`
    return HttpResponse.json({ uploadUrl: `https://example.test/upload/${encodeURIComponent(fileKey)}`, fileKey, expiresIn: 300 })
  }),
  http.get(`${base}/resumes/download-url`, ({ request }) => {
    const denied = requireGroup(request, 'Recruiters'); if (denied) return denied
    const fileKey = new URL(request.url).searchParams.get('fileKey')
    return fileKey ? HttpResponse.json({ downloadUrl: `https://example.test/download/${encodeURIComponent(fileKey)}`, expiresIn: 300 }) : HttpResponse.json({ message: 'fileKey is required', code: 'BAD_REQUEST' }, { status: 400 })
  }),
  http.post(`${base}/jobs/:id/apply`, async ({ request, params }) => {
    const denied = requireGroup(request, 'Applicants'); if (denied) return denied
    const job = jobs.find(item => item.id === params.id)
    if (!job) return HttpResponse.json({ message: 'Job not found', code: 'NOT_FOUND' }, { status: 404 })
    const body = await request.json() as { resumeKey: string; coverLetter?: string }
    const application = makeApplication(job, body.resumeKey, body.coverLetter)
    applications = [application, ...applications]
    return HttpResponse.json(application, { status: 201 })
  }),
  http.get(`${base}/my-applications`, ({ request }) => {
    const denied = requireGroup(request, 'Applicants'); if (denied) return denied
    return HttpResponse.json({ items: applications, nextToken: null })
  }),
  http.get(`${base}/jobs/:id/applications`, ({ request, params }) => {
    const denied = requireGroup(request, 'Recruiters'); if (denied) return denied
    return HttpResponse.json({ applications: applications.filter(item => item.jobId === params.id), nextToken: null })
  }),
  http.patch(`${base}/jobs/:id/applications/:applicationId`, async ({ request, params }) => {
    const denied = requireGroup(request, 'Recruiters'); if (denied) return denied
    const application = applications.find(item => item.jobId === params.id && item.applicationId === params.applicationId)
    if (!application) return HttpResponse.json({ message: 'Application not found', code: 'NOT_FOUND' }, { status: 404 })
    const body = await request.json() as { status: Application['status'] }
    application.status = body.status; application.updatedAt = new Date().toISOString()
    return HttpResponse.json(application)
  })
]
