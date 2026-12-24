# Career Growth Tracker AI

## System architecture

The React workspace uses credentialed requests to a local FastAPI process. MongoDB stores account-scoped state. CPU inference reads local artifacts. External access is limited to the requested feed and consented AI actions.

```mermaid
flowchart LR
  UI["React 19 / TypeScript"] --> API["FastAPI /api/v1"]
  API --> DB[(MongoDB)]
  API --> Worker["Document worker"]
  API --> Search["Search and career services"]
  Worker --> Models["Local OCR and MiniLM"]
  Search --> Models
  Search --> Weights["MLP and public index"]
  API --> Scheduler["In-process scheduler"]
  Scheduler --> DB
  API --> Feed["Remotive feed cache"]
  API --> Provider["Optional Groq requests"]
```

## Account and record access

```mermaid
sequenceDiagram
  participant UI as React
  participant API as FastAPI
  participant DB as MongoDB
  UI->>API: Login or register
  API->>DB: Check account and store session digest
  API-->>UI: HttpOnly cookie and in-memory CSRF token
  UI->>API: Write with cookie, Origin and CSRF
  API->>DB: Validate session, expiry and account revision
  API->>DB: Match owner, record ID and revision
  DB-->>API: Updated record or conflict
  API-->>UI: Return result and refresh query
```

## Résumé to recommendations

```mermaid
flowchart LR
  File["PDF, DOCX or image"] --> Limits["Validate size and format"]
  Limits --> Parse["PDFium, bounded XML or OCR"]
  Parse --> Lines["Text and layout evidence"]
  Lines --> NLP["Section labels, aliases and entities"]
  NLP --> Review["User confirms skills"]
  Review --> Inventory["Skill inventory"]
  Inventory --> Rank["Coverage and family scores"]
  Rank --> Explain["Gaps and per-skill effects"]
```

## Training and inference

```mermaid
flowchart TD
  Data["O*NET 29.3 technology examples"] --> Split["Group related occupations"]
  Split --> Train["145 training records"]
  Split --> Validation["46 validation records"]
  Split --> Test["49 held-out records"]
  Train --> Vector["Fit 950-feature vocabulary"]
  Vector --> Candidates["Train five classifier families"]
  Validation --> Select["Select by macro F1"]
  Candidates --> Select
  Select --> Test
  Select --> Export["Export MLP weights"]
  Profile["Confirmed inventory"] --> Align["Align to training vocabulary"]
  Align --> Infer["NumPy inference"]
  Export --> Infer
  Infer --> Rank["35% family signal and 65% coverage"]
```

## Retrieval and generation

```mermaid
flowchart TD
  Query["Question and source scope"] --> Filter["Select eligible public or owned passages"]
  Filter --> Dense["MiniLM cosine"]
  Filter --> Sparse["BM25"]
  Dense --> Fusion["Reciprocal rank fusion"]
  Sparse --> Fusion
  Fusion --> Context["Filtered excerpts and graph links"]
  Context --> Consent{"Generation enabled and authorized?"}
  Consent -->|No| Local["Local excerpts"]
  Consent -->|Yes| Provider["Bounded provider request"]
  Provider --> Verify{"Valid structure and citations?"}
  Verify -->|No| Local
  Verify -->|Yes| Scope{"Private context?"}
  Scope -->|Yes| Selected["Return cited source text"]
  Scope -->|No| Public["Validated public answer"]
```

## Personal knowledge ingestion

```mermaid
flowchart LR
  Source["Upload, note or owned snapshot"] --> Extract["Extract and normalize text"]
  Extract --> Chunks["Bounded chunks with section and page"]
  Chunks --> Check["Owner-scoped duplicate check"]
  Check --> Encode["MiniLM vectors"]
  Encode --> Index[("Personal library record")]
  Index --> Search["Selected-document search"]
  Index --> Delete["Delete indexed copy"]
```

Deleting a library record leaves earlier chat excerpts and original documents intact. Reindexing refreshes the retained chunks.

## Graph RAG

```mermaid
flowchart LR
  Public["Editorial prerequisites"] --> Links["Typed relationships"]
  Private["Owned profile and records"] --> Links
  Query["Question and permitted scope"] --> Traverse["Seed nodes and two-hop traversal"]
  Links --> Traverse
  Traverse --> Evidence["Relationship IDs and provenance"]
  Evidence --> Guide["Assistant context"]
  Evidence --> View["Interactive graph"]
```

## Agent orchestration

```mermaid
flowchart TD
  Goal["Objective and tool allowlist"] --> Plan["Manual steps or consented LLM plan"]
  Plan --> Validate{"Allowed and ordered?"}
  Validate -->|No| Review["Needs review"]
  Validate -->|Yes| Tools["Run bounded specialist tools"]
  Tools --> Log["Persist result, timing and status"]
  Log --> Retry{"Failure with replan available?"}
  Retry -->|Yes| Plan
  Retry -->|No| Result["Completed, partial or failed"]
  Result --> Draft["Optional draft for human review"]
```

## Scheduling and recovery

```mermaid
flowchart TD
  Scan["30-second scan or Run now"] --> Claim{"Revision and lease check"}
  Claim -->|Busy or stale revision| Skip["Skip competing claim"]
  Claim -->|Acquired| Execute["90-second lease and 30-second task limit"]
  Execute -->|Interrupted| Expire["Wait for lease expiry"]
  Expire --> Scan
  Execute -->|Result or failure| Save["Append run and release lease"]
  Save --> Next["Compute next slot or disable"]
  Next --> Scan
```

## Human approval and handoff

```mermaid
flowchart LR
  Draft["Application, recipient and message"] --> Package["Bind saved versions and payload digest"]
  Package --> Review{"Human decision"}
  Review -->|Reject or cancel| End["Close package"]
  Review -->|Approve| Verify["Recheck expiry, digest and revisions"]
  Verify -->|Changed| Replace["Prepare new package"]
  Verify -->|Valid| Consume["Consume approval once"]
  Consume --> Link["Open composer or application page"]
  Link --> User["User attaches files and submits manually"]
  User --> Record["Explicitly record submission"]
```

## Learning and assessment feedback

```mermaid
flowchart LR
  Skills["Goals and skill gaps"] --> Plan["Prerequisites and study plan"]
  Plan --> Practice["Study notes, exercises and flashcards"]
  Practice --> Exam["Timed server-side assessment"]
  Exam --> Score["MCQ scoring or advisory rubric"]
  Score --> History["Attempt history and weak topics"]
  History --> Plan
  Interview["Interview revision topics"] --> Plan
```

## Running the foundation

See the [current setup](../README.md#local-setup) and [verification record](day4-progress.md) for the current application. The development notes below describe earlier checkpoints.

The React and FastAPI applications use independent dependency locks.

From backend on Windows, run .\.venv\Scripts\python.exe -m app. From frontend in another terminal, run npm.cmd run dev. Open http://127.0.0.1:5174 and http://127.0.0.1:8001/docs. Both servers bind to loopback. Vite refuses a busy port. Stop each with Ctrl+C.

For a fresh checkout use Python 3.12 to create backend/.venv and install requirements.txt inside it. Use Node 24 and npm ci in frontend. Local .env files are optional. See each .env.example for defaults. VITE_ values are public. Keep credentials in the backend only. Changing a port also requires aligning the API URL or CORS allowlist.

Frontend checks are npm run lint, npm run typecheck, npm test and npm run build. Use the backend virtual environment for python -m pytest, ruff check app tests and ruff format --check app tests. Health tests mock MongoDB. Account tests require the local service, force the test database, generate random example.com records and remove only their own sessions and users. Indexes remain. Run npm ls --depth=0 and python -m pip check for dependency consistency.

From backend, run `.\.venv\Scripts\python.exe browser_check.py` with the two ports free, MongoDB running and the existing Windows Chrome installation available. The script starts temporary local servers in test mode and uses playwright-core with a fresh browser context. It removes its temporary account and sessions, leaves MongoDB running and writes screenshots under the ignored verification directory. Use the default development origin for this check.

## Implemented boundary

React Router owns the shell and page errors. Features consume the shared HTTP client through TanStack Query. Zod checks email and the health response. React Hook Form handles credentials. Native constraints and Pydantic validate profile fields. The server owns business rules. FastAPI routes delegate to services, with repositories isolating PyMongo and schemas controlling public data.

GET /api/v1/health checks the API process. GET /api/v1/ready pings MongoDB and returns 503 on driver failure. A ping does not establish write permission. OpenAPI is at /openapi.json. Errors expose a stable error.code. Application events contain event names and status codes only. Keep access logs disabled and review infrastructure logs before deployment.

## Local identity and ownership

Register or log in with POST /api/v1/auth/register or /api/v1/auth/login. Email is normalized and lowercased. Use fictional accounts only. Passwords accept 12–128 characters, are hashed with Argon2id, and never leave the API in responses. Missing accounts still incur hash verification. A five-minute in-process window caps credential requests per email (CGT_ATTEMPT_LIMIT, default 10) and IP (60), including successful attempts. The limiter resets on restart. Before horizontal scaling, use a shared limiter with trusted proxy configuration. Duplicate registration returns 409 and can reveal account existence. Email verification, recovery and federation are deferred.

A random 32-byte opaque token travels only in an HttpOnly, SameSite Strict, host-only cookie. Store its SHA-256 digest as sessions._id. Validate absolute expiry (CGT_SESSION_SECONDS, default 28800), owner and password revision on every request. GET /api/v1/auth/session returns the current account or null during restoration. GET /api/v1/auth/me requires a session. The independent random CSRF value returned with account data is held in memory. Include it in X-CSRF-Token for authenticated writes. Compare in constant time and validate Origin on all writes, including login and registration. POST /api/v1/auth/logout revokes the session. POST /api/v1/auth/password checks the current password, increments the revision atomically with the hash change and removes old sessions. Sign in again after a change. No browser storage holds bearer credentials.

Use http://127.0.0.1:5174 consistently. CGT_ORIGIN must match the browser origin exactly for credentialed CORS. Local HTTP disables Secure only for the loopback setup. Cookies do not isolate ports. Only run trusted services on this host. Production requires HTTPS, CGT_SECURE=true, a same-site HTTPS frontend and API, a dedicated host, restricted database credentials, TLS, a trusted reverse proxy with request size limits, private logging and a secrets manager. Set VITE_API_URL to the API base ending in /api/v1. Never put secrets in VITE_ configuration. Keep the development Swagger interface private.

CGT_MONGO_URI defaults to local port 27017. CGT_TESTING=false selects career_growth_tracker_ai_dev. True selects career_growth_tracker_ai_test. Do not point test runs at development data. Startup checks existing names and documents before index creation. This full scan is for a small prototype. Use versioned migrations and validators at scale. Users have random string IDs and unique email. Embed the bounded career profile and preferences with each user. Sessions have a unique digest, owner index and expires TTL index with zero delay. All timestamps are server-side UTC. TTL deletion is asynchronous.

GET and PUT /api/v1/profile and /api/v1/preferences read or replace the signed-in user's embedded data. Clients cannot supply an owner. The session determines the user and updates check password revision. Simultaneous edits use last write wins. Use optimistic profile versioning before multi-device collaboration.

## Routes and design

The public / page uses explicitly fictional previews. /register and /login are guest-only. /onboarding restores the last saved step. Save draft keeps the current step. Next validates and persists introduction, education, optional self-reported skills, goals and learning preferences. Review commits completion. /app/profile reuses the editor. /app/settings controls the theme and password. /app counts twelve disclosed fields equally, counting a nonempty skill list once. This is a completeness count, never an assessment.

The public landing page offers a fictional role examples and an interactive workflow. /app groups profile, intelligence, upcoming modules and settings in searchable navigation. /app/resume and /app/skills are lazy-loaded. The overview uses real skill counts, distribution, self-assessed proficiency, document review totals and a twelve-field completeness ring. CSS and accessible text carry the small charts without a plotting library. Manrope Variable is served locally (Fontsource 5.2.8, SIL OFL 1.1). SCSS provides theme tokens, a responsive evidence panel and reusable layout primitives. Upcoming children are roadmap, goals and progress.

## Day 1 document intelligence

For a fresh checkout, from backend run `.\.venv\Scripts\python.exe download_model.py` after installing requirements.txt. The local model cache is ignored. The download uses pinned upstream file identities. Inference never contacts a provider. From frontend use npm ci. On the existing machine the files are already installed.

1. Authenticated clients POST /api/v1/resumes?kind=pdf (also docx, png, jpg or jpeg) as application/octet-stream. No filename enters storage. Credentialed requests use the existing CSRF and Origin policy. The server enforces 5 MiB, 5 pages, 4,500 pixels per side, 12 MP, 50,000 characters and a 45-second worker response timeout by default. See backend/.env.example. The UI advertises the defaults. Additional ceilings are 1,200 lines, 200 findings, 20 saved analyses and 50 profile skills. A busy analyzer returns 429. Native parser failures return a generic error. One spawned child per API process reuses model sessions. Timeout terminates the child. There is no OS-level memory quota or security sandbox.
2. PDFium reads text layers and rasterizes pages without text. The parser rejects obvious active content and encrypted input, without executing scripts or actions. DOCX processing inspects ZIP names, sizes, compression and member types before reading bounded XML with defusedxml. External links and embedded objects are never fetched or executed. Page references use explicit breaks and do not reproduce Word pagination. Text extraction is best effort for tables, mixed text/scans, columns and unusual fonts. Pillow restricts image decoders. Production handling of untrusted uploads still needs malware scanning, request quotas and stronger process isolation.
3. RapidOCR 1.4.4 performs local neural detection and text recognition. PP-OCRv4 detector and recognizer files total 15,603,475 bytes. The bundled 585,532 byte orientation model is disabled. Visual features include bounding boxes, relative line height and luminance contrast. Greater visual prominence lowers the semantic threshold for a short heading. This is late fusion of visual hierarchy and text, not a generative vision-language model. With less than 1 GB of free RAM observed during setup, no large VLM was downloaded. No hidden API calls, provider keys or billing.
4. Text normalization uses NFKC and whitespace folding. Punctuation and line boundaries segment text. The tokenizer uses the upstream MiniLM vocabulary. Up to 120 short heading candidates are embedded in batches of 12, up to 48 tokens each. Mean-pooled normalized vectors are compared with six section descriptions. Literal headings take precedence. Thresholds 0.33 for prominent text and 0.48 otherwise are heuristics, not confidence probabilities. Evidence links to the original normalized line and page. Career NER uses patterns for job titles, organizations, institutions, periods and degrees, plus section rules for projects and certifications. MiniLM does not perform NER. English patterns have limited recall for unfamiliar names and OCR errors.
5. The original curated vocabulary in app/services/taxonomy.py uses bounded phrase matches, aliases, basic negation exclusions and stable canonical keys. JS, TS, sklearn and Postgres resolve to JavaScript, TypeScript, scikit-learn and PostgreSQL. Unknown manual skills are accepted. Additional role data can join on canonical keys. Ratings and months come only from the user. The local encoder is reusable. The document worker does no training.

### Persistence and review

GET /api/v1/resumes returns owner-filtered summaries. GET or DELETE /api/v1/resumes/{id} reads or deletes a single owned result. POST /api/v1/resumes/{id}/reanalyze repeats NLP on extracted lines and resets reviews. It cannot redo OCR without another upload. PUT /api/v1/resumes/{id}/review accepts a finding index, optional correction and pending, rejected or confirmed decision. Source values remain alongside corrections. Confirming a new skill appends an unrated entry without replacing ratings or other profile fields. Other confirmed fields stay on the analysis. GET and PUT /api/v1/skills read and replace the owner's inventory. A renamed canonical skill becomes a manual entry. Confirmed imports survive document deletion.

The resumes collection uses random _id and owner_1. It stores extracted text, geometry, timestamps, evidence, warnings and decisions until deletion. No raw document files are stored. Data is local, readable by the database administrator and may contain personal details. Use fictional data. Existing user profiles embed skills with optional key and source fields. Startup validates allowed collections, schemas and indexes before DDL. Concurrent writes to the user and analysis collections are not transactional on standalone MongoDB. Retry review if one write is interrupted. Refresh before editing in another tab.

### Runtime and evaluation

Pinned CPU dependencies include pypdfium2 5.6.0 (BSD-3-Clause or Apache 2.0 plus PDFium notices), Pillow 13.0.0 (MIT-CMU), defusedxml 0.7.1 (PSFL), NumPy 2.2.6 (BSD), rapidocr-onnxruntime 1.4.4 (Apache 2.0), ONNX Runtime 1.24.4 (MIT) and tokenizers 0.21.4 (Apache 2.0). See [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR) and [all-MiniLM-L6-v2](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/tree/1110a243fdf4706b3f48f1d95db1a4f5529b4d41) (Apache 2.0). Quantized AVX2 ONNX is 23,046,789 bytes, tokenizer 466,247 bytes. Use a compatible x64 CPU. PyTorch, GPU drivers and hosted services are unnecessary. Retain upstream notices on redistribution.

Run `.\.venv\Scripts\python.exe evaluate.py` from backend on Windows with Arial available. Six fictional cases cover three DOCX files, a raster PDF, PNG and JPEG. The exact-match micro evaluation measured 19 correct of 20 predicted and 20 expected skills (precision, recall and F1 0.95). Role, organization and institution names yielded 9 correct of 9 predicted and 12 expected (1.0, 0.75, 0.857). All six parsed. Mean local extraction and NLP latency was 1.02 seconds, range 0.008–2.656 seconds including first model loads, excluding fixture creation, worker startup, HTTP and database. This small development set informed rules and is not an independent benchmark. OCR missed names and the dictionary missed Airflow. Digital PDF text is separately covered by pytest.

## Day 2 occupational alignment

The public preview is authored fiction. The authenticated workspace uses real account state. The forest and ivory theme combines Manrope, local Georgia with serif fallback, CSS charts with text equivalents, original SVG marks, paths and a study illustration. The staircase and Monstera image was generated for this project with OpenAI image generation and compressed locally to WebP. No stock image requests or external tracking. The dark workspace has separate surface, text, focus and chart colors.

### Reproduction

Use the existing Python 3.12 environment from backend. On a fresh checkout first complete Day 1 setup. The following explicit setup downloads only the public data and weights listed in download_career.py, verifies identities, and trains offline. Keep model_cache private and restart the API after replacing weights. Training overwrites app/career_metrics.json with measured metadata including machine-dependent durations. Review before committing changes.

```powershell
.\.venv\Scripts\python.exe download_career.py
.\.venv\Scripts\python.exe train.py
.\.venv\Scripts\python.exe evaluate_career.py
.\.venv\Scripts\python.exe evaluate.py
```

No automatic startup training. The API reads aggregate metrics, lazily loads local NumPy arrays with pickle disabled and uses the existing local MiniLM. The export is checked numerically against scikit-learn across all 240 inputs. Only the validation winner is exported for live inference. Missing career weights yield 503. Added scikit-learn 1.7.2 and SciPy 1.16.3 (BSD-3-Clause), safetensors 0.6.2 (Apache-2.0), joblib 1.6.0, threadpoolctl 3.8.0 and cloudpickle 3.1.3 (BSD family). No CUDA, torch, paid API, or new frontend runtime dependency. Training uses one BLAS thread and one feature at a time for permutation analysis. On Ryzen 5 7520U, 7,413 MiB physical memory, about 779 MiB available at inspection and 23.18 GiB free disk, preprocessing, classifier experiments and importance took 21.48 s. Transfer learning took a further 1.78 s. These are local observations, not capacity guarantees.

### Data card and validation

Derived from the [O*NET® 29.3 Database](https://www.onetcenter.org/database.html), National Center for O*NET Development, U.S. Department of Labor, Employment and Training Administration, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [O\*NET terms](https://www.onetcenter.org/license_db.html). Modified by selecting five families, joining occupation descriptions to technology examples by SOC code, normalizing aliases, reducing to tool presence and aggregating results. USDOL/ETA has neither approved nor tested these modifications. O*NET® is a trademark of USDOL/ETA. The two pinned text files total 2,860,059 bytes. O*NET was chosen for the small direct technology-to-occupation join. No ESCO crosswalk. No private records, random labels or curated roles enter training.

One observation per occupation. Of 258 candidate codes, 18 lacked usable paired data. Zero blank example strings encountered in selected technology rows. Match the curated vocabulary, otherwise retain the case-folded example. Deduplicate within a code. Group transitively by common SOC root before the decimal or tool-set Jaccard at least 0.75, yielding 170 groups. StratifiedGroupKFold with shuffle and seed 42 holds fold 0 for test and 1 for validation. No group crosses partitions. Lower-similarity occupational relatives may remain. Fit a multi-hot vocabulary on training only, retaining terms seen in at least two occupations. Labels come from the first two SOC digits. Descriptions are used only in the separate transfer experiment.

| SOC and target, in matrix order | Train | Validation | Test |
| ------------------------------- | ----: | ---------: | ---: |
| 13 Business and finance         |    27 |         14 |    7 |
| 15 Computing and math           |    26 |          7 |    3 |
| 17 Engineering and architecture |    27 |          9 |   20 |
| 19 Science                      |    41 |          8 |   11 |
| 27 Arts and media               |    24 |          8 |    8 |
| Total                           |   145 |         46 |   49 |

All classifiers share 950 binary features and splits. Seed 42. Tune by validation macro F1, first choice on ties. Compare class priors, logistic C 0.1 or 1, decision tree depth 5 or 12, 120-tree forest depth 8 or unrestricted, and MLP L2 alpha 0.001 or 0.1. The MLP uses 48 then 16 ReLU units, softmax cross-entropy, Adam at initial 0.001, 400 iteration ceiling, 184 iterations at selected alpha 0.001. Full trial scores, macro precision, macro recall, F1, accuracy, top-three accuracy and confusion matrices (true rows, predicted columns) are in [career_metrics.json](../backend/app/career_metrics.json). Top-three uses sklearn tie handling, which can inflate tied baselines.

| Model    | Train F1 | Validation F1 | Test accuracy | Macro P | Macro R | Macro F1 | Top 3 |
| -------- | -------: | ------------: | ------------: | ------: | ------: | -------: | ----: |
| Prior    |     .088 |          .059 |          .224 |    .045 |    .200 |     .073 |  .776 |
| Logistic |     .979 |          .682 |          .776 |    .796 |    .800 |     .776 | 1.000 |
| Tree     |    1.000 |          .419 |          .592 |    .552 |    .605 |     .564 |  .857 |
| Forest   |     .967 |          .653 |          .776 |    .819 |    .777 |     .783 |  .980 |
| MLP      |    1.000 |          .717 |          .796 |    .772 |    .802 |     .777 |  .939 |

MLP wins validation. Forest scored higher on test macro F1. Four of 20 engineering profiles fell into science and one of just three computing profiles also fell into science. Shared analytical tools are a plausible source of ambiguity. Perfect training F1 and small uneven groups warn of overfitting. US occupational tool lists are much denser than a person's inventory. Family scores are uncalibrated. No individual-level career, hiring, ranking quality or fairness validation.

### Fine-tuning experiment

[Google BERT uncased L-2 H-128 A-2](https://huggingface.co/google/bert_uncased_L-2_H-128_A-2/tree/30b0a37ccaaa32f332884b96992754e246e48c5f), Apache 2.0, 17,739,144 bytes plus 231,508-byte vocabulary. adapt.py implements two attention blocks with NumPy and SciPy, WordPiece truncation at 64, batches of eight, no dropout. Cache hidden features and residual before the last pretrained feed-forward output projection for CLS. Use the same labels and partitions on occupational descriptions. The frozen benchmark fits a zero-initialized 645-parameter linear head. Continue from its best validation epoch with gradients through final layer normalization into the pretrained 128 by 512 weight and 128 biases, keeping normalization and earlier layers frozen. Full-batch Adam cross-entropy, 100 steps per stage, validation macro F1 checkpoint selection including epoch zero. Head learning rates 0.005 then 0.001, projection 0.0002. Save head and adapted projection to ignored adapted.npz. No quantized MiniLM updates.

Frozen epoch 80 achieved test accuracy .755 and macro F1 .734. Adapted epoch 13, 66,309 trainable parameters, weight change Frobenius norm .6194, achieved .735 and .717. One more science record moved to engineering. Keep adaptation experimental.

### Contracts and interpretation

All routes below use /api/v1 and the existing session. Writes require Origin and CSRF. No owner in client input.

- GET /career provides ranked roles, recognized and ignored inputs, family scores and local explanations. Thirteen editorial checklists map to families. Rank = 0.65 times weighted overlap plus 0.35 times family score. Count required twice, preferred once. Show at most three with positive overlap. No known model tools means overlap only. Remove each active input and recompute the score difference for that family. These differences are contextual, non-additive and non-causal.
- GET /career/model supplies validation and test metrics and global importance. Shuffle each feature five times on validation and average the macro F1 loss. Correlated features can mask effects. Top ten only.
- POST /jobs compares and saves a title (120 characters), description (10–6000) and optional owned résumé id. One active comparison per process off the event loop. GET /jobs lists snapshots and DELETE /jobs/{id} removes one. The new jobs collection has random IDs and an owner index. No existing account migration. Twenty per user in a single server process. Raw descriptions, matched excerpts, scores and neighbors persist independently of document deletion. No document uploads to external providers. Use fictional records only.
- Required and preferred headings switch dictionary parsing mode. Default required, required wins duplicates. Negation, trailing modifiers, ambiguous aliases, unfamiliar tools and implicit requirements can cause mistakes. Exact matches require inventory membership. Résumé mentions are evidence only. Mean normalized MiniLM vectors compare job versus inventory plus optional résumé, first 560 words each, chunks of 28 words truncated to 48 tokens. Exhaustive cosine search over confirmed skills returns nearest neighbors even when weak. Neither similarity nor keyword presence grants proficiency.
- GET /career/gaps returns current self-ratings and missing required and preferred skills by role and owned job. The interactive view derives the same comparison from /career, /jobs and current profile for immediate switching. Practice missing required skills first, then preferred in displayed order. Snapshots preserve earlier exact and semantic comparisons.

Evaluation on authored checks passed 4 requirement and gap fixtures, 3 semantic ordering pairs (SQL with Postgres over Photoshop, JavaScript with React over Excel, Docker with Kubernetes over Illustrator), and 39 independently recomputed local deltas. These checks do not estimate population accuracy. Day 1 rerun retained .950 skill and .857 entity F1, mean 1.069 s across six cases.

### Complete 22-technology roadmap

Demonstrated locally in bounded scope — Machine Learning, Natural Language Processing, Named Entity Recognition (rules), Vector embeddings, Vector search (exact in-memory), Semantic similarity, Explainable AI, AI evaluation, Multimodal AI (OCR and layout fusion), Fine-tuning (offline experiment), Deep Learning.

Day 3 adds measured Hybrid retrieval, Reranking and AI guardrails, bounded rule-based Agentic AI and Specialized AI agents, versioned Prompt engineering and validated Structured LLM output contracts. Large Language Models, Generative AI, Retrieval-Augmented Generation and Graph RAG have provider integrations. The current provider checks and limitations are recorded in the Phase 6 capability audit. See [the research desk](research.md) for setup, tests and limits.

## Earlier planning notes

1. Extend document processing with stronger isolation, consent and retention controls before real-world deployment.
2. Normalize aliases to canonical skill IDs while preserving raw labels. Version the role dataset with source, license, geography, date, target levels and weights. Keep unknown proficiency distinct from zero.
3. Compute gaps deterministically as max(0, target minus confirmed level) on a defined scale. Report evidence coverage separately. Prioritize weighted gaps and prerequisites. Build progress metrics from dated assessments and completed milestones with explicit denominators.
4. Benchmark ML ranking against the deterministic baseline. Combine normalized job requirements, semantic similarity from versioned embeddings and user preferences. Keep match scores separate from proficiency. Track model and dataset versions, cold-start behavior and user feedback.
5. Put LLM calls behind a server-side provider interface with timeouts, budgets, redaction and validated structured output. Generate roadmap explanations from ranked gaps, vetted resources, prerequisites and available time. Validate dates and references. Require user approval to save goals. Generated text cannot change scores or assessments.
6. Ground the assistant in authorized profile facts and cited role evidence. Decline unsupported claims. Add retrieval-augmented generation only when a curated, licensed knowledge base improves measured answer quality. Enforce document access before retrieval, treat retrieved text as untrusted and propagate deletions to embeddings.

## Release checks for future work

Test formulas, API contracts, permissions, browser workflows and database isolation. Use consented or synthetic evaluation data and split by user and time to limit leakage. Track extraction precision and recall, ranking NDCG, subgroup performance, citation correctness, abstention, latency and cost. Compare with a fixed baseline and review regressions before promotion. Test prompt injection, data disclosure and provider outages. Keep resumes, prompts, secrets and model artifacts out of Git and logs.
