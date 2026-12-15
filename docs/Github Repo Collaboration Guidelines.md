To mimic real-world engineering teamwork, use a **single GitHub repository (Monorepo)**. For a two-person team moving fast on a contract-first architecture, a monorepo prevents cross-repo synchronization friction, allows single-PR reviews for end-to-end features, and provides a single home for issues, contracts, and documentation.

### **1\. Repository Directory Structure**

Organize the root so the backend (AWS CDK) and frontend (Vue 3\) stay clean, isolated, and share common contracts and assets.

Plaintext  
job-portal/  
├── .github/  
│   ├── workflows/  
│   │   ├── backend-ci.yml        \# Runs pytest / cdk synth / lint (ruff/flake8)  
│   │   └── frontend-ci.yml       \# Runs vue-tsc / vite build / lint  
│   └── pull\_request\_template.md  \# Standardized PR checklist  
├── backend/                      \# Henry's workspace (AWS CDK - Python)  
│   ├── backend/                  \# CDK stack modules  
│   │   ├── \_\_init\_\_.py  
│   │   ├── auth\_stack.py         \# Cognito User Pools, Groups, Triggers  
│   │   ├── api\_stack.py          \# API Gateway, Lambdas, DynamoDB  
│   │   └── storage\_stack.py      \# S3 Bucket, SQS, SNS  
│   ├── lambdas/                  \# Lambda handler code (auth\_trigger, jobs, upload, notify)  
│   │   └── shared/               \# Shared utilities, schemas, DynamoDB helpers  
│   ├── tests/  
│   │   └── unit/                 \# pytest + aws\_cdk.assertions unit tests  
│   ├── app.py                    \# CDK app entrypoint  
│   ├── cdk.json  
│   ├── requirements.txt          \# CDK & runtime dependencies  
│   └── requirements-dev.txt      \# pytest, ruff/flake8, boto3-stubs, etc.  
├── frontend/                     \# Collins' workspace (Vue 3 \+ Vite)  
│   ├── src/  
│   │   ├── assets/  
│   │   ├── components/           \# UI elements (JobCard, FileUpload, etc.)  
│   │   ├── views/                \# Route views (JobBoard, RecruiterDashboard)  
│   │   ├── stores/               \# Pinia state (auth, jobs, applications)  
│   │   ├── services/             \# API client, Amplify Auth helpers  
│   │   ├── router/  
│   │   ├── App.vue  
│   │   └── main.ts  
│   ├── .env.example              \# Template showing VITE\_API\_URL, etc.  
│   ├── package.json  
│   └── vite.config.ts  
├── docs/                         \# Shared project artifacts  
│   ├── openapi.yaml              \# Single source of truth API contract  
│   ├── architecture-diagram.png  \# Export from Miro  
│   └── prd.md                    \# Product Requirements Document  
├── .gitignore  
└── README.md                     \# Quickstart guide for both workspaces

### **2\. Git Branching Strategy: GitHub Flow**

Avoid heavy enterprise models like GitFlow. Use lightweight **GitHub Flow**, which matches modern CI/CD:

* **main**: Production-ready, always working. Direct pushes are disabled.  
* **Feature Branches**: Branch out from main, do work, push, and open a PR back to main.  
* **Branch Naming Conventions:**  
  * backend/feat-\<feature-name\> (e.g., backend/feat-cognito-auth)  
  * frontend/feat-\<feature-name\> (e.g., frontend/feat-job-list-ui)  
  * docs/\<topic\> (e.g., docs/update-openapi-spec)  
  * fix/\<bug-description\> (e.g., backend/fix-s3-cors)

### **3\. Setting Up GitHub Issues & Kanban Alignment**

Map the cards on your Kanban board 1-to-1 with **GitHub Issues**:

* **Issue Templates:** Create basic Issue titles like:  
  * \[Backend\] Sprint 1: Setup Cognito User Pool with Post-Confirmation Trigger  
  * \[Frontend\] Sprint 1: Configure AWS Amplify Auth and Sign-In View  
* **Assignees & Labels:**  
  * Labels: area/backend, area/frontend, area/contract, blocked, ready-for-review.  
  * Assign yourself to backend tickets and Collins to frontend tickets.

### **4\. Pull Requests (PRs) & Code Review Protocol**

To build professional engineering habits:

#### **1\. Branch Protection Rules on main**

In GitHub Settings $\rightarrow$ Branches:

* Check **"Require a pull request before merging"**.  
* Check **"Require approvals"** (Set to **1 approval**). You cannot merge your backend PR until Collins reviews it, and Collins cannot merge frontend code until you review it.

#### **2\. Pull Request Template (.github/pull\_request\_template.md)**

Add this file to the repo so it auto-populates on every new PR:

Markdown  
\#\# Description  
\<\!-- What does this PR do? Reference the Kanban/Issue number. \--\>  
Fixes / Relates to \#

\#\# Changes Made  
\- \[ \] 

\#\# Type of Change  
\- \[ \] Backend (AWS CDK / Lambda / Config)  
\- \[ \] Frontend (Vue 3 / UI / Pinia)  
\- \[ \] Documentation / API Contract

\#\# How Was This Tested?  
\<\!-- Describe tests, postman payloads, or local dev testing \--\>

\#\# Checklist  
\- \[ \] Code follows project style guidelines  
\- \[ \] Verified locally without breaking changes  
\- \[ \] Updated API contract/docs if payloads changed

### **5\. Managing Environment Variables (.env)**

Never commit AWS account credentials or real resource IDs to public version control.

> 1. In .gitignore, include:  
>    Code snippet  
>    node\_modules/  
>    dist/  
>    cdk.out/  
>    .cdk.staging/  
>    .venv/  
>    \_\_pycache\_\_/  
>    \*.pyc  
>    .pytest\_cache/  
>    .env  
>    .env.local  
>    \*.pem

> 2. Commit a clean frontend/.env.example:  
>    Code snippet  
>    VITE\_AWS\_REGION=us-east-1  
>    VITE\_COGNITO\_USER\_POOL\_ID=us-east-1\_example  
>    VITE\_COGNITO\_CLIENT\_ID=exampleclientid123  
>    VITE\_API\_BASE\_URL=https\://example.execute-api.us-east-1.amazonaws.com/prod

> 3. Whenever your CDK deployment outputs new resource IDs, export them and send Collins the updated values out-of-band (e.g., in a team direct message or secure note) to paste into the local frontend/.env.

### **Step-by-Step Initial Setup Commands**

Run these steps locally to scaffold the initial repo:

Bash  
\# 1\. Create root directory  
mkdir job-portal && cd job-portal  
git init

\# 2\. Create workspaces and docs  
mkdir \-p backend frontend docs .github/workflows

\# 3\. Initialize Vue inside /frontend  
npm create vite@latest frontend \-- \--template vue-ts

\# 4\. Initialize CDK (Python) inside /backend  
cd backend  
cdk init app \--language python  
\# Activate virtual env (Windows PowerShell: .\.venv\Scripts\Activate.ps1 | macOS/Linux: source .venv/bin/activate)  
pip install \-r requirements.txt \-r requirements-dev.txt  
cd ..

\# 5\. Add .gitignore, PR template, README, and commit  
git add .  
git commit \-m "chore: initial monorepo scaffold with cdk backend and vue frontend"  
git branch \-M main  
git remote add origin \<your-github-repo-url\>  
git push \-u origin main

Once this is pushed, configure the branch protection rule on main, open your first feature branch (backend/feat-cdk-init), and invite Collins as a collaborator.