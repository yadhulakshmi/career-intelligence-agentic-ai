# Career Growth Tracker AI

![React 19](https://img.shields.io/badge/React-19-102C28) ![TypeScript 5.9](https://img.shields.io/badge/TypeScript-5.9-087F68) ![Python 3.12](https://img.shields.io/badge/Python-3.12-102C28) ![FastAPI](https://img.shields.io/badge/FastAPI-API-087F68) ![MongoDB](https://img.shields.io/badge/MongoDB-local-102C28)

**Turn a résumé into a reviewable skill inventory, compare career paths and plan the next practice session.**

A résumé, a job description and a course completion record answer different questions. A keyword can indicate experience without demonstrating proficiency. A high assessment score can guide revision without predicting hiring. Career Growth Tracker AI brings those signals together and keeps their sources visible.

This local portfolio application combines an occupational classifier, document intelligence, hybrid search and optional LLM generation. Users confirm extracted skills, inspect the evidence behind recommendations and decide which documents to share. The same workspace connects learning, interviews, applications and progress reports.

![Career Growth Tracker AI landing page with an example role preview](docs/assets/home.webp)

[Explore the workflow](#workflow) · [Architecture](#architecture) · [AI capabilities](#ai-capabilities) · [Evaluation](#evaluation) · [Local setup](#local-setup) · [Verification](#verification) · [Screenshots](#screenshots) · [Security and limitations](#security-and-limitations) · [Repository structure](#repository-structure) · [Attribution](#attribution)

## Workflow

| Workspace                         | What a user can do                                                                                                                                                                               |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Résumé Intelligence               | Upload PDF, DOCX, PNG or JPEG. Inspect page evidence, correct findings and confirm skills before import. The original upload is discarded after processing.                                      |
| Career Intelligence               | Compare editorial role requirements with the inventory. Inspect missing skills, model inputs and the effect of removing each skill. Simulate a different career and save a study plan.           |
| AI Assistant and Personal Library | Search public notes, selected personal documents or both. Inspect citations, source excerpts and graph relationships. Choose persistent memory notes separately from conversation context.       |
| Learning Studio and Exam Center   | Build a plan around prerequisites, weekly availability and weak topics. Save notes, practice with flashcards and take timed assessments. The server protects answer keys and grades submissions. |
| Interview Studio                  | Practice one question at a time, review follow-ups and revisit weak topics. Text entry works without speech services. Written and coding feedback is advisory.                                   |
| Document Studio                   | Edit sections and templates, review writing proposals, compare revisions and export PDF or DOCX. Drafts autosave after a pause. Restoring an earlier version requires an explicit save.          |
| Job Discovery and Applications    | Filter remote listings, compare required and preferred skills and track applications. Review exact recipients, messages and saved document versions before opening a composer or listing.        |
| Agent Command Center and tasks    | Choose up to four tools manually or request a structured plan. Inspect tool outcomes and timings. Schedule recurring research, learning or reports with named timezones.                         |
| Digital twin and analytics        | Review confirmed and self-reported evidence alongside goals, attempts, interviews and application activity. Generate a weekly report from stored records.                                        |

## Architecture

```mermaid
flowchart LR
  Browser["React workspace"] --> API["FastAPI /api/v1"]
  API --> Mongo[(MongoDB)]
  API --> Local["Document processing, ML and retrieval"]
  API --> Scheduler["Local scheduler"]
  Scheduler --> Mongo
  API --> Jobs["Cached Remotive listings"]
  API --> Groq["Optional consented generation"]
```

The [architecture guide](docs/architecture.md) traces 11 workflows, including account access, document ingestion, training, retrieval, graph traversal, specialist orchestration, recovery and approval.

**Career ranking.** Confirmed skills are aligned to a vocabulary fitted on training data. A role receives 65% of its rank from checklist coverage and 35% from the occupational family signal. Required skills count twice. Only roles with positive overlap appear among the top suggestions. Family scores are uncalibrated.

**Evidence retrieval.** MiniLM cosine similarity and BM25 contribute to reciprocal rank fusion. The assistant adds relevant graph relationships and checks source IDs. When personal context is enabled, the model can select evidence, but the displayed answer uses source excerpts. Public generated prose still requires human judgment.

**Bounded automation.** The planner can select only allowed tools. Runs store execution status and evidence, with at most one replan. The scheduler uses a revision-checked claim, a 90-second lease and a 30-second execution limit. Missed intervals coalesce into one run. **Scheduled execution requires the backend to be running.**

### Technology stack

| Layer                 | Tools                                                                                                                     |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Web                   | React 19, TypeScript 5.9, Vite 7, React Router, TanStack Query, React Hook Form, Zod, MUI, Emotion, Sass, Lucide, Manrope |
| API and persistence   | Python 3.12, FastAPI, Uvicorn, Pydantic, PyMongo, MongoDB, Argon2id, HTTPX, ZoneInfo and tzdata                           |
| Document intelligence | PDFium, defusedxml, Pillow, RapidOCR, PP-OCRv4, ONNX Runtime, browser print and OOXML                                     |
| ML and retrieval      | NumPy, SciPy, scikit-learn, Tokenizers, MiniLM, BM25, reciprocal rank fusion, BERT Tiny research                          |
| Integrations          | Optional Groq structured generation, compatible loopback chat, Remotive public API, browser speech interfaces             |
| Verification          | pytest, Ruff, Vitest, Testing Library, Playwright Core, Chrome, ESLint and Prettier                                       |

## AI capabilities

The matrix distinguishes application behavior from experiments. The [technical audit](docs/research.md) maps each capability to source files and evaluation scripts.

| Capability                     | Implementation                                              | Evidence and limits                               |
| ------------------------------ | ----------------------------------------------------------- | ------------------------------------------------- |
| Machine learning               | Occupational family classification and skill coverage       | Grouped test set of 49 occupations                |
| Natural language processing    | NFKC normalization, aliases and section prototypes          | Skill F1 .950 on six fixtures                     |
| Named entity recognition       | Rules for roles, organizations and institutions             | Entity F1 .857, limited OCR recall                |
| Large language models          | Optional Groq chat and structured generation                | Live private selection passed, feedback fell back |
| Generative AI                  | Lessons, exam questions and writing proposals               | Malayalam explanation returned HTTP 200           |
| Retrieval-augmented generation | Evidence supplied to the assistant                          | Private replies show selected excerpts            |
| Vector embeddings              | Quantized MiniLM with normalized pooling                    | CPU inference, 48-token limit                     |
| Vector search                  | Exact NumPy dot products over permitted records             | Small local indexes                               |
| Semantic similarity            | Centroids and nearest skills for job comparisons            | Three ordering probes passed                      |
| Hybrid retrieval               | BM25 and dense ranks fused with RRF                         | Public Recall@3 1.000 on ten queries              |
| Reranking                      | Feature-weighted experimental second pass                   | No personal gain, public MRR decreased            |
| Agentic AI                     | Typed planning with bounded replanning                      | Earlier live selection, manual workflow verified  |
| AI agents                      | Research, learning, matching and preparation tools          | Structural result checks, human handoff           |
| Explainable AI                 | Leave-one-skill-out effects and permutation importance      | 39 local deltas checked                           |
| Structured LLM output          | JSON schema, Pydantic and citation validation               | Invalid responses rejected or repaired            |
| AI evaluation                  | Grouped classification, extraction and retrieval scripts    | Small development fixtures                        |
| Prompt engineering             | Separate system instructions and structured inputs          | Policy probes passed, injection risk remains      |
| AI guardrails                  | Consent, source selection, redaction and approvals          | Cross-account and replay tests                    |
| Multimodal AI                  | OCR, geometry, visual prominence and text fusion            | Raster PDF and image fixtures                     |
| Graph RAG                      | Two-hop traversal with typed source relationships           | Expected node in 10 of 10 public probes           |
| Fine-tuning                    | Experimental BERT Tiny final projection and head            | Test macro F1 declined from .734 to .717          |
| Deep learning                  | Two-hidden-layer MLP, transformer embeddings and neural OCR | MLP training F1 1.000 suggests overfitting        |

Transformer transfer learning supports embeddings and the separate BERT experiment. Tool selection is constrained by application code. Persistent memory is user-selected. Observability includes saved timings, provider attempt counts, run history and approval events.

## Evaluation

### Occupational classification

The [data card](docs/architecture.md#data-card-and-validation) describes 240 occupations from the O*NET® 29.3 Database across five families. Related occupations were grouped by SOC root or high tool overlap. A seeded stratified group split allocated 145 training, 46 validation and 49 test records. The training-only vocabulary retained 950 binary features.

| Classifier          | Train macro F1 | Validation macro F1 | Test accuracy | Test macro F1 | Top-3 accuracy |
| ------------------- | -------------: | ------------------: | ------------: | ------------: | -------------: |
| Prior               |           .088 |                .059 |          .224 |          .073 |           .776 |
| Logistic regression |           .979 |                .682 |          .776 |          .776 |          1.000 |
| Decision tree       |          1.000 |                .419 |          .592 |          .564 |           .857 |
| Random forest       |           .967 |                .653 |          .776 |      **.783** |           .980 |
| MLP                 |          1.000 |            **.717** |      **.796** |          .777 |           .939 |

The MLP was selected on validation macro F1. Its 48- and 16-unit ReLU layers use Adam and softmax cross-entropy. The forest scored higher on test macro F1. Only three computing records reached the test set. The results measure occupational classification, with no individual hiring or fairness validation. [Full metrics](backend/app/career_metrics.json)

The BERT Tiny experiment used occupational descriptions. A frozen encoder with a linear head reached .755 accuracy and .734 macro F1. Updating the final projection and head reduced those figures to .735 and .717. The experiment remains separate from live recommendations.

### Extraction and retrieval

Six fictional documents covered three DOCX files, a raster PDF, PNG and JPEG. Exact-match skill precision, recall and F1 were .950 each. Entity precision was 1.000, recall .750 and F1 .857. Mean extraction and analysis time was 1.08 seconds locally.

| Dataset                                | Method   | Recall@3 | MRR@3 | nDCG@3 |
| -------------------------------------- | -------- | -------: | ----: | -----: |
| Public, 10 queries                     | Dense    |    1.000 |  .900 |   .926 |
| Public                                 | BM25     |     .900 |  .850 |   .863 |
| Public                                 | Hybrid   |    1.000 | 1.000 |  1.000 |
| Public                                 | Reranked |    1.000 |  .950 |   .963 |
| Personal, 14 queries over 12 documents | Dense    |    1.000 | 1.000 |  1.000 |
| Personal                               | BM25     |     .786 |  .738 |   .744 |
| Personal                               | Hybrid   |    1.000 |  .929 |   .947 |
| Personal                               | Reranked |    1.000 |  .929 |   .947 |

Actual served personal excerpts included relevant evidence for **10 of 14** questions. Ranking metrics count unique documents before filtering. One unsupported query returned no hits. Median indexed retrieval took 3.72 ms. These authored fixtures cannot establish generalization.

## Local setup

Clone or unpack the career-intelligence-agentic-ai source snapshot. The application is named Career Growth Tracker AI. The tracked evaluation metrics are included. Runtime models and datasets are prepared locally using the commands below.

Use Windows PowerShell, Node.js 24.19.0 with npm, Python 3.12, an AVX2-capable x64 CPU and a running MongoDB 8.0 service on loopback port 27017. Use fictional records. Commands start from the repository root in separate terminals.

**Backend**

```powershell
Set-Location backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env -NoClobber
.\.venv\Scripts\python.exe download_model.py
.\.venv\Scripts\python.exe download_career.py
.\.venv\Scripts\python.exe train.py
.\.venv\Scripts\python.exe -m app
```

The download scripts check pinned artifact identities. The MiniLM ONNX model and tokenizer come from download_model.py. The career classifier requires career.npz from train.py after download_career.py. These runtime artifacts are absent from the source snapshot. MiniLM supports document analysis and retrieval. Career training creates ignored weights and refreshes tracked aggregate metrics, including machine-dependent timings. Training runs offline after downloads and never runs automatically at startup.

**Frontend**

```powershell
Set-Location frontend
npm.cmd ci
Copy-Item .env.example .env -NoClobber
npm.cmd run dev
```

| Service            | Local URL                                                 |
| ------------------ | --------------------------------------------------------- |
| Workspace          | [127.0.0.1:5174](http://127.0.0.1:5174)                   |
| API documentation  | [127.0.0.1:8001/docs](http://127.0.0.1:8001/docs)         |
| Health             | [GET /api/v1/health](http://127.0.0.1:8001/api/v1/health) |
| Database readiness | [GET /api/v1/ready](http://127.0.0.1:8001/api/v1/ready)   |

**Configuration.** The [backend example](backend/.env.example) covers MongoDB, origin, cookie policy, limits and optional providers. Leave the key blank for local use. Keep development and test databases separate. The [frontend example](frontend/.env.example) sets the public API base. Every Vite environment variable is client-visible.

Local résumé processing, ranking, search, standard lessons, exams, interview rubrics, manual agent plans and document editing work without Groq. The job feed needs network access or a usable cache. To enable external generation, configure the provider, model and key in the ignored backend environment file and restart the API. Approve each relevant request in the UI. Generated lessons, AI assessments and writing proposals use Groq.

**Troubleshooting.** Use the exact loopback host and port so cookies and CORS agree. For readiness failures, check the MongoDB service and dedicated database permissions. For unavailable models, verify the ignored cache and CPU compatibility. If a port is occupied, identify the service before changing configuration. Stop your own servers with Ctrl+C.

## Verification

Run from the corresponding application directory. The test database uses fictional accounts. Evaluation scripts require the downloaded artifacts. The optional browser harness requires the existing Windows Chrome installation and free ports 5174 and 8001.

```powershell
# backend
.\.venv\Scripts\python.exe -m pytest -q -p no:cacheprovider
.\.venv\Scripts\ruff.exe check app tests verify_phase6.py
.\.venv\Scripts\ruff.exe format --check app tests verify_phase6.py
.\.venv\Scripts\python.exe evaluate.py
.\.venv\Scripts\python.exe evaluate_career.py
.\.venv\Scripts\python.exe evaluate_guide.py
.\.venv\Scripts\python.exe evaluate_personal.py
```

For the optional Chrome workflow, run the following in a fresh backend terminal with both application ports free. It starts temporary servers and cleans up the fictional account. Job discovery can refresh the public Remotive cache.

```powershell
$env:CGT_BROWSER_FINAL = 'all'
.\.venv\Scripts\python.exe browser_check.py
```

```powershell
# frontend
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run build
```

The [verification record](docs/day4-progress.md) preserves failures and reruns. **40 backend tests passed across the initial and targeted runs. All 15 frontend tests passed.** Chrome covered representative desktop, tablet and mobile workflows. Final targeted checks reported zero browser errors and horizontal overflow.

- **Groq** · Seven fictional requests. Private evidence selection returned the exact excerpt in 1.22 seconds. A Malayalam lesson returned HTTP 200. Two interview calls fell back to the local rubric. Three advanced diagram requests returned 502. The subsequent English graph fallback passed a controlled test.
- **Remotive** · One refresh returned 12 listings. A fictional profile matched one of 18 extracted requirements on a selected listing. The other 17 appeared as gaps.
- **Exports** · The bilingual Chrome PDF had six pages. First-page Malayalam rendering and extracted text were checked. DOCX package integrity and content passed. Word counted ten pages, but its export stalled before visual review.

## Screenshots

These are selected local Chrome captures with fictional records. The live job listing is omitted from the gallery to avoid republishing a listing without its original link.

![Dashboard for the fictional Alex Demo account](docs/assets/dashboard.webp)

| Career intelligence                                        | Evidence and learning                                       |
| ---------------------------------------------------------- | ----------------------------------------------------------- |
| [Résumé analysis](docs/assets/resume.webp)                 | [Assistant with cited excerpts](docs/assets/assistant.webp) |
| [Career recommendations](docs/assets/recommendations.webp) | [Personal knowledge graph](docs/assets/graph.webp)          |
| [Document Studio](docs/assets/documents.webp)              | [Learning Studio](docs/assets/learning.webp)                |
| [Agent Command Center](docs/assets/agents.webp)            | [Timed exam](docs/assets/exam.webp)                         |
| [Dark dashboard](docs/assets/dark.webp)                    | [Mobile landing page](docs/assets/mobile.webp)              |

## Security and limitations

- Argon2id hashes passwords. Opaque session cookies use HttpOnly and SameSite Strict. The API stores token digests and checks expiry, account revision, Origin, CSRF and record ownership. HTTPS requires secure cookies.
- Structured writes have a 256 KiB limit. Résumé uploads default to 5 MiB and five pages. Personal uploads have separate caps. Parsing runs in a bounded child process. Production use would require stronger isolation and malware scanning.
- External requests require consent for AI context. Redaction and citation validation are partial protections. Deleting an indexed document leaves historical excerpts in chats. Database administrators can read local records.
- Approval binds the exact message, destination and saved document revisions. Authorization expires after 30 minutes and is consumed once. Users attach files and submit manually. No automatic email delivery or application submission is configured.
- Browser cancellation was observed. A simulated disconnect closed the mocked transport. Provider-side termination remains unknown. Speech controls were detected, with microphone recognition and playback unverified.
- Pillow 13.0.0 retains an [ImageMath advisory](https://github.com/advisories/GHSA-rr9w-vmjp-9cg9). The application does not invoke ImageMath. This is a local prototype without a production security or accessibility certification.

**Future work** includes independent retrieval and fairness evaluation, broader multilingual and speech testing, stronger upload isolation, shared rate limits and transactional approval checks.

## Repository structure

| Path                                            | Purpose                                              |
| ----------------------------------------------- | ---------------------------------------------------- |
| [frontend](frontend/)                           | React workspace, public site and browser harness     |
| [backend/app](backend/app/)                     | API routes, schemas, persistence and ML services     |
| [backend](backend/)                             | Training, downloads, evaluation scripts and tests    |
| [docs](docs/)                                   | Architecture, research, verification and screenshots |

## Attribution

The occupational data is derived from the [O*NET® 29.3 Database](https://www.onetcenter.org/db_releases.html) by the U.S. Department of Labor, Employment and Training Administration under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). This project selected five families, normalized tool names and aggregated features. USDOL/ETA has neither approved nor tested these changes. O*NET® is a trademark of USDOL/ETA.

See [dataset, model, library and image credits](docs/attribution.md) for MiniLM, BERT, OCR, Remotive, Manrope, Lucide and project imagery. No project-wide open-source license has been assigned.
