# **Product Requirements Document (PRD)**

Team : Henry Maingi \- Product Owner & Backend Developer  
	Collins \- Frontend Developer & Designer

## **1\. Project Overview & Objective**

The Serverless Job Portal is a cloud-native platform designed to connect Recruiters with Job Seekers. The objective of this project is to build an enterprise-grade, event-driven web application demonstrating clear separation of concerns, secure file handling, asynchronous background processing, and role-based access control.

* **Target Users:**  
  * **Job Seekers (Applicants):** Search/filter jobs, view details, upload resumes, and apply.  
  * **Recruiters (Hiring Managers):** Create, update, and manage job listings; view submitted applications and access applicant resumes.  
* **Core Tech Stack:**  
  * **Backend & Cloud Architecture (Henry):** AWS CDK (Python), API Gateway, AWS Lambda, Amazon DynamoDB, Amazon S3, Amazon Cognito, Amazon SQS, Amazon SNS.  
  * **Frontend (Collins):** Vue 3 (Vite, Pinia for state management, Vue Router, Tailwind CSS or similar component library), AWS Amplify JS library (`@aws-amplify/auth`).

## **2\. User Personas & Roles**

* **Role 1: Anonymous / Unauthenticated User**  
  * Can browse published job postings.  
  * Can view public details of a specific job posting.  
* **Role 2: Applicant (Authenticated via Cognito Group: `Applicants`)**  
  * Can register, log in, manage profile details.  
  * Can upload a resume (PDF/DOCX) directly to private cloud storage.  
  * Can apply to open jobs and receive confirmation notifications.  
  * Can track the status of submitted applications.  
* **Role 3: Recruiter (Authenticated via Cognito Group: `Recruiters`)**  
  * Can register, log in, manage recruiter profiles.  
  * Can create, edit, close, or delete job postings.  
  * Can review applicants for posted jobs and securely view/download applicant resumes via temporary pre-signed links.  
  * Can trigger status updates (e.g., Reviewed, Shortlisted, Rejected).

## **User Journeys**

### **1\. New Recruiter Journey**

#### **Intent & Context**

A hiring manager visits the platform for the first time to post an open position and find talent.

#### **Step-by-Step Flow**

1. **Discovery & Registration:**  
   * Land on the homepage and click **"Post a Job"** or **"Recruiter Sign Up"**.  
   * Fill out the registration form (Email, Password, Name, Company Name).  
   * Frontend triggers Cognito sign-up with attribute `custom:role = "recruiter"`.  
2. **Account Verification & Group Assignment:**  
   * Recruiter receives a confirmation code via email and inputs it into Vue.  
   * Cognito marks the user confirmed. A post-confirmation Lambda trigger automatically assigns the user to the Cognito `Recruiters` group.  
3. **First Job Creation:**  
   * Automatically redirected to the **Recruiter Onboarding / Dashboard**.  
   * Fill out job details (Role Title, Salary, Job Description, Tags).  
   * Hit **"Publish Job"**: Vue sends `POST /jobs` with the Cognito ID token in the `Authorization` header.  
   * API Gateway verifies the recruiter claim; Lambda persists the listing in DynamoDB with status `OPEN`.  
4. **Outcome:** The job appears immediately in the public catalog, and the recruiter sees it in their "Active Listings" dashboard.

#### **Capabilities & Architectural Factoring**

* **Self-Serve Onboarding:** Handled via Cognito User Pools and auto-group assignment triggers without needing manual admin intervention.  
* **Write Access to Catalog:** API Gateway Cognito Authorizer inspects the JWT claims; only accounts belonging to `Recruiters` are granted permission to call `POST /jobs`.

### **2\. Existing Recruiter Journey**

#### **Intent & Context**

A returning recruiter logs in to evaluate candidates for an active job, review resumes, and manage listing statuses.

#### **Step-by-Step Flow**

1. **Authentication & Session:**  
   * Recruiter logs in via Vue. Amplify Auth retrieves the stored session and handles token refresh silently in the background.  
   * Vue Router detects the `Recruiter` role and lands them directly on the **Recruiter Dashboard**.  
2. **Reviewing Applications:**  
   * The recruiter selects an active job listing and clicks **"View Applicants"**.  
   * Vue calls `GET /jobs/{id}/applications`.  
   * Lambda queries DynamoDB (using a GSI keyed by `jobId`) and returns applicant records (name, email, applied date, `resumeKey`, status).  
3. **Secure Resume Access:**  
   * Recruiter clicks **"Download Resume"** next to an applicant.  
   * Vue calls `GET /resumes/download-url?fileKey=...`.  
   * Lambda verifies that the requesting recruiter owns the job posting, then generates a temporary **S3 Pre-signed GET URL** (valid for 5–10 minutes).  
   * Vue opens the link or triggers the browser download directly from S3.  
4. **Updating Candidate / Job Status:**  
   * Recruiter updates candidate status (e.g., `Shortlisted`) or closes the job when filled (`PATCH /jobs/{id}`).  
   * DynamoDB item is updated; if closed, the job is excluded from public search queries.

#### **Capabilities & Architectural Factoring**

* **Secure Document Access:** The S3 bucket remains completely private. Recruiters cannot crawl files directly; resumes are only accessible via time-bounded, cryptographically signed URLs generated on-demand by Lambda.  
* **Ownership Isolation:** Lambdas ensure that a recruiter can only view applications and generate resume URLs for listings created by their own `userId`.

### **3\. New Job Applicant Journey**

#### **Intent & Context**

A candidate discovers the platform via search or a direct link to explore open roles and apply to their first job.

#### **Step-by-Step Flow**

1. **Public Browsing (Zero Friction):**  
   * Visits the site, browses public job listings, filters by role/salary, and clicks on a job description.  
   * *Architecture note:* No authentication required. Handled by public `GET /jobs` and `GET /jobs/{id}` routes.  
2. **Action Trigger & Onboarding:**  
   * Clicks **"Apply Now"**.  
   * Vue detects no active session and opens an inline modal: **"Sign up as an Applicant to continue"**.  
   * User registers; Cognito assigns the `custom:role = "applicant"` and places them in the `Applicants` group upon email verification.  
3. **Resume Upload (Two-Step Async Upload):**  
   * Applicant attaches their resume (`.pdf` or `.docx`).  
   * **Step A:** Vue sends `POST /resumes/presigned-url` with `{ filename: "resume.pdf", fileType: "application/pdf" }`.  
   * Lambda responds with a secure S3 Pre-signed `PUT` URL and a unique S3 object key (e.g., `resumes/applicant-id/uuid.pdf`).  
   * **Step B:** Vue executes an HTTP `PUT` directly to S3. A progress bar tracks the upload.  
4. **Application Submission & Feedback:**  
   * Vue calls `POST /jobs/{id}/apply` passing the `resumeKey`.  
   * Lambda records the application in DynamoDB and publishes an event to Amazon SQS.  
   * API immediately responds with `201 Created` (`"Application submitted"`), and the worker Lambda handles confirmation emails asynchronously via SNS.

#### **Capabilities & Architectural Factoring**

* **Bypass API Payload Limits:** By uploading directly to S3 via pre-signed URLs, large files never hit API Gateway or consume Lambda memory, preventing timeouts and keeping infrastructure costs low.  
* **Fast Perceived Latency:** SQS decouples email dispatch, ensuring the applicant receives an instant submission confirmation on screen.

### **4\. Existing Job Applicant Journey**

#### **Intent & Context**

A returning candidate logs in to track the status of past submissions and apply to additional listings with minimal effort.

#### **Step-by-Step Flow**

1. **Authentication:**  
   * Logs in. Vue Router routes them to the public feed or their **"My Applications"** dashboard.  
2. **Tracking Progress:**  
   * Clicks on **"My Applications"**.  
   * Vue calls `GET /my-applications`.  
   * Lambda queries DynamoDB for all records where `applicantId = current_user_sub` and displays application timelines (e.g., `Submitted`, `Reviewed`, `Shortlisted`).  
3. **One-Click Re-Applying:**  
   * Finds another opening and clicks **"Apply"**.  
   * The UI detects an existing resume key saved to their profile and asks: *"Use existing resume or upload a new one?"*  
   * If existing: directly calls `POST /jobs/{id}/apply` without repeating the S3 upload step.  
4. **Real-Time Notification:**  
   * When a recruiter updates their status, SNS triggers an email alert: *"Update regarding your application at Company X."*

#### **Capabilities & Architectural Factoring**

* **Reusable Assets:** Resumes stored under persistent user prefixes in S3 allow applicants to apply to multiple roles without re-uploading files.  
* **Separation of Read Access:** Applicants cannot call recruiter routes (e.g., listing all applicants, closing jobs) because the API Gateway Cognito Authorizer blocks access at the perimeter.

Summary of Architectural Factoring Matrix

| Persona | Primary Capabilities | Guardrails & Security Factoring | Cloud Engine Under the Hood |
| :---- | :---- | :---- | :---- |
| **New Recruiter** | Register, verify email, publish first job listing | Auto-assigned to Recruiters Cognito group; role-checked before job creation | Cognito User Pool \+ Post-Confirmation Trigger \+ DynamoDB |
| **Existing Recruiter** | Manage listings, view applicants, download candidate resumes | Scoped IAM permissions; pre-signed S3 download URLs; ownership checks | API Gateway \+ Lambda \+ S3 Pre-signed GET \+ DynamoDB GSI |
| **New Applicant** | Browse public jobs, register, upload resume, apply | Read-only public endpoints; direct-to-S3 pre-signed PUT uploads | API Gateway \+ S3 Pre-signed PUT \+ DynamoDB |
| **Existing Applicant** | Track application status, re-use resume for quick apply, receive notifications | Token-based identity mapping (sub), asynchronous notification pipeline | SQS \+ SNS \+ DynamoDB Query |

## 3\. System Architecture & Information Flow 

![][image1]

### **Data Flow Specifications**

1. **Authentication:** Vue client authenticates against Amazon Cognito. Cognito issues a JWT (ID and Access token) containing user group claims.  
2. **Synchronous Requests:** Client sends HTTP requests to Amazon API Gateway with `Authorization: Bearer <token>`. API Gateway validates the JWT via a Cognito Authorizer before invoking CRUD Lambdas.  
3. **Resume Upload (Two-Step Process):**  
   * Client requests an upload token: `POST /resumes/presigned-url`.  
   * Lambda generates an Amazon S3 pre-signed `PUT` URL (5-minute expiry).  
   * Client uploads the file directly to S3 via HTTP `PUT`.  
4. **Asynchronous Processing:**  
   * When an application is finalized, the Lambda writes the record to DynamoDB and pushes an event message to **Amazon SQS**.  
   * A Worker Lambda polls SQS, formats notification payloads, publishes to **Amazon SNS**, and sends an email notification to the recruiter and applicant.

## **4\. Functional Specifications & API Contract**

### **Authentication & Authorization**

* **Cognito User Pool:** Attributes: `email` (Username), `name`, `custom:role` (`applicant` \| `recruiter`).  
* **Cognito Groups:** `Recruiters`, `Applicants`.


| Method | Endpoint | Access Role | Description | Request Body | Response Body |
| :---- | :---- | :---- | :---- | :---- | :---- |
| GET | /jobs | Public | Paginated list of open jobs | Query params: limit, nextToken | { items: \[Job\], nextToken: string } |
| GET | /jobs/{id} | Public | Detailed view of single job | None | { id, title, description, company, location, salary, tags, status, createdAt, updatedAt } |
| POST | /jobs | Recruiters | Create a new job posting | { title, description, company, location, salary, tags? } | { id, title, status: "OPEN", createdAt } |
| PATCH | /jobs/{id} | Recruiters | Update or close job | { title?, description?, company?, location?, salary?, tags?, status? } | { id, status, updatedAt } |
| POST | /resumes/presigned-url | Applicants | Generate direct S3 upload URL | { filename: string, fileType: string } | { uploadUrl: string, fileKey: string } |
| POST | /jobs/{id}/apply | Applicants | Submit application | { resumeKey: string, coverLetter?: string } | { applicationId: string, status: "SUBMITTED" } |
| GET | /my-applications | Applicants | View current applicant's submitted applications | Query params: limit, nextToken | { items: \[Application\], nextToken: string } |
| GET | /jobs/{id}/applications | Recruiters | View applicants for a job | None | { applications: \[Application\] } |
| PATCH | /jobs/{id}/applications/{applicationId} | Recruiters | Update candidate application status | { status: "REVIEWED" \| "SHORTLISTED" \| "REJECTED" } | { applicationId: string, status: string, updatedAt: string } |
| GET | /resumes/download-url | Recruiters | Get temporary view link for resume | Query: fileKey | { downloadUrl: string } |

## **5\. Non-Functional Requirements**

* **Security & Least Privilege:** No credentials hardcoded in frontend; IAM policies scoped to individual DynamoDB tables and S3 prefixes; public cannot access private S3 bucket objects directly.  
* **CORS:** API Gateway configured to allow requests from `http://localhost:5173` (Vite dev server) and production Amplify domain.  
* **Payload Constraints:** API Gateway payload capped at default (10MB), but resume files bypass this limit via direct S3 pre-signed URLs (max file size enforced via S3 policy: 5MB).  
* **Cost Efficiency:** Entire stack stays strictly inside the AWS Free Tier during development.

[image1]: <data:image/png;base64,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>