# Multi-Week Project Plan

### **Sprint 1: Foundation, Auth & API Contract (Weeks 1–2)**

* **Goal:** Establish developer environments, repository structure, authentication flow, and interface contracts.  
* **Henry's Deliverables:**  
  1. Initialize AWS CDK repository with base stack structure.  
  2. Deploy Cognito User Pool, Client ID, and User Groups (`Recruiters`, `Applicants`).  
  3. Attach a Lambda trigger on the User Pool to automatically assign a user to the `Recruiters` or `Applicants` group  
  4. Author the complete OpenAPI 3.0 specification (`openapi.yaml`) covering all routes and payloads.  
  5. Generate and deliver the initial `.env` file containing Cognito IDs and AWS Region to Collins.  
* **Collins Deliverables:**  
  1. Initialize Vue 3 project using Vite, Pinia, and Vue Router.  
  2. Configure AWS Amplify Auth library (`@aws-amplify/auth`) using Henry's `.env` parameters.  
  3. Build basic authentication pages: Sign Up, Sign In, Role Selection (`Recruiter` vs. `Applicant`), and route guards.  
  4. Set up an API client wrapper with a mock service worker (MSW) using the `openapi.yaml` contract.  
* **Milestone 1:** Both team members can log into the Vue application, retrieve a valid Cognito JWT, and print the user's role in the UI.

### **Sprint 2: Job Catalog & CRUD Services (Weeks 3–4)**

* **Goal:** Enable recruiters to create jobs and applicants/guests to view them.  
* **Henry's Deliverables:**  
  1. Deploy DynamoDB `Jobs` table via CDK with appropriate partition/sort keys and GSI for status filtering.  
  2. Implement Lambda handlers for `createJob`, `listJobs`, and `getJobById`.  
  3. Deploy API Gateway routes connected to Lambdas with CORS configured for `localhost:5173`.  
  4. Attach Cognito authorizer to `POST /jobs`, verifying the `Recruiters` group claim.  
* **Collins Deliverables:**  
  1. Build Public Job Listings page with dynamic search, filter, and pagination.  
  2. Build Job Details page (`/jobs/:id`).  
  3. Build Recruiter Dashboard: "Create Job" form with validation.  
  4. Switch API calls from local mocks to Henry's deployed API Gateway URL.  
* **Milestone 2:** A recruiter can create a job in the Vue frontend, and it immediately appears in the public job catalog loaded from DynamoDB.

### **Sprint 3: Secure Resume Uploads & Applications (Weeks 5–6)**

* **Goal:** Allow applicants to upload PDF resumes safely without routing large binary files through the core API.  
* **Henry's Deliverables:**  
  1. Provision private Amazon S3 bucket with strict block-public-access settings.  
  2. Implement `POST /resumes/presigned-url` Lambda to issue short-lived S3 `PUT` URLs.  
  3. Implement `POST /resumes/download-url` Lambda to issue short-lived S3 `GET` URLs for recruiters.  
  4. Implement `POST /jobs/{id}/apply` Lambda to save application records in DynamoDB.  
  5. Build `GET /resumes/download-url` Lambda with recruiter authorization check and short-lived S3 `GetObject` pre-signed URL generation.   
  6. Store and update `lastResumeKey` on the applicant's DynamoDB record; support reusing stored keys on `POST /jobs/{id}/apply`.   
* **CollinsDeliverables:**  
  1. Build file upload component restricting files to `.pdf` and `.docx` under 5MB.  
  2. Implement two-step upload handler: fetch pre-signed URL from Henry's API, then trigger direct `fetch(uploadUrl, { method: 'PUT', body: file })` to S3.  
  3. Build Recruiter Applicant Review page showing candidates and clickable download buttons linked to download URLs.  
  4. Add "View / Download Resume" button in candidate review view, call endpoint, and open signed URL in a new tab.   
  5. Build modal UI showing "Use saved resume" vs "Upload new", bypassing file upload when the existing key is chosen.   
* **Milestone 3:** An applicant successfully uploads a resume directly to S3 and applies for a job; the recruiter accesses the uploaded resume from their private dashboard.

### **Sprint 4: Asynchronous Events, Polish & Launch (Weeks 7–8)**

* **Goal:** Decouple email notifications via message queues, perform end-to-end integration testing, and deploy.  
* **Henry's Deliverables:**  
  1. Provision AWS SQS queue, Dead Letter Queue (DLQ), and AWS SNS Topic.  
  2. Update application submission Lambda to publish an application event to SQS.  
  3. Build and deploy Worker Lambda listening to SQS to dispatch transactional emails via SNS.  
  4. Perform load test on API endpoints and refine IAM least-privilege policies.  
* **CollinsDeliverables:**  
  1. Implement user notifications, loading spinners, error alerts, and empty states across Vue views.  
  2. Build Applicant "My Applications" dashboard displaying submitted roles and status.  
  3. Deploy Vue frontend to AWS Amplify Hosting or S3 \+ CloudFront.  
* **Milestone 4:** Full end-to-end demo: Recruiter posts a job → Applicant applies and uploads resume → Background worker dispatches confirmation email via SQS/SNS → Recruiter views the application in real time.

