  const MISSIONS = [
    {
      id: 0, code: '#101', short: 'Setup', title: 'Workspace & Repo Setup',
      pair: ['chat', 'vscode'],
      requester: { name: 'Sam', role: 'Senior Dev', avatar: 'S', color: '#2563eb' },
      desc: 'Open VS Code, clone the OrderFlow repository to your workspace, switch to a feature branch, and verify status.',
      concept: {
        title: 'Primer · Git, Cloning & Feature Branches',
        analogy: '<b>Git</b> tracks full project history. <code>main</code> is the shared production branch. Clone a local copy and create a separate feature <b>branch</b> so in-progress work stays isolated.',
        example: 'git clone https://git.local/team/billing.git\ncd billing\ngit switch -c fix/tax\ngit status',
        lead: 'Select any command segment to inspect its role:',
        tokens: [
          ['git clone <url>', 'Downloads a local copy of the shared repository into a new folder.'],
          ['cd orderflow', 'Changes the terminal working directory into the cloned repository folder.'],
          [`git switch -c ${V.branch}`, 'Creates (-c) and switches to a dedicated feature branch, leaving main untouched.'],
          ['git status', 'Read-only check confirming your active branch and working tree state.']
        ],
        warmup: {
          q: `Warmup (ungraded): Why create a branch such as ${V.branch} instead of editing main directly?`,
          options: [
            'It isolates unfinished changes while keeping main clean and deployable for the team.',
            'Git blocks local edits on main without administrator permissions.'
          ],
          answer: 0,
          explain: 'Correct. Branches isolate work in progress and allow structured pull request review before merging into main.'
        },
        glossary: [
          ['Repository (Repo)', 'A project directory tracked by Git with complete change history.'],
          ['Clone', 'Create a full local copy of a remote repository on your workstation.'],
          ['Branch', 'An isolated line of development kept separate from main until reviewed.'],
          ['.env.example', 'A safe template documenting required environment variables without real secrets.']
        ],
        cta: 'Open VS Code for #101 →'
      },
      unlockMsg: 'The orderflow repository is cloned on your feature branch. Next: set up your local .env, complete the Dockerfile, and make your first real Git commit (#102).',
      hints: [
        { ping: '[data-open="vscode"]', text: 'Open VS Code from the desktop or bottom taskbar.' },
        { text: `Run these 4 commands in VS Code Terminal: git clone https://git.local/team/orderflow.git → cd orderflow → git switch -c ${V.branch} → git status` },
        { text: SHIFT_SEED === 0 ? 'Press Tab ↹ to autocomplete the active command, or expand "Stuck? Quick insert ▸".' : 'Recall Mode is active in Shift #2+: type each command directly, or expand "Stuck? Quick insert ▸" if stuck.' }
      ],
      defense: [
        { q: 'Why create a feature branch before editing code in a team repository?', options: ['Isolates in-progress changes so main remains stable and reviewable via pull request.', 'Git locks all files on main against local edits.', 'Creating a branch automatically runs unit tests.'], answer: 0, wrong: ['', 'Git allows local edits on main; teams branch as a workflow discipline.', 'Branches isolate code changes; tests run separately.'], explain: 'Feature branches keep main deployable and support peer review.' },
        { q: 'Why commit .env.example instead of a real .env file to Git?', options: ['Documents required variable names without exposing real credentials in Git history.', 'Applications cannot read .env files on Windows.', 'Git automatically encrypts .env.example.'], answer: 0, wrong: ['', 'Applications read .env normally; committing secrets exposes them in Git history.', 'Git stores committed text unencrypted in repository history.'], explain: 'Template files share configuration structure safely while keeping credentials out of Git.' }
      ]
    },
    {
      id: 1, code: '#102', short: 'Build', title: 'Local .env, Dockerfile & First Commit',
      pair: ['chat', 'vscode'],
      requester: { name: 'Sam', role: 'Senior Dev', avatar: 'S', color: '#2563eb' },
      desc: 'Before debugging containers, learn how one is built: copy .env.example to local .env, complete the Dockerfile to package the Python API, build the image, and commit + push with Git.',
      concept: {
        title: 'Primer · Dockerfiles, Local .env & Git Add/Commit/Push',
        analogy: 'A <b>Dockerfile</b> is the step-by-step recipe that builds a container image (base OS + dependencies + app code + startup command). Once it builds cleanly, <b>git add → git commit → git push</b> saves your changes to your feature branch.',
        example: '# Parallel Dockerfile (Billing Service — pair with .dockerignore excluding .env & .git!)\nFROM python:3.12-slim\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY . .\nEXPOSE 5000\nCMD ["python", "src/billing.py"]',
        lead: 'Select any Dockerfile or Git instruction to see what it does:',
        tokens: [
          ['cp .env.example .env', 'Copies the safe template into your own untracked local .env file for workstation settings.'],
          ['FROM / WORKDIR / COPY', 'Picks the base Python image, sets /app as the working folder, and copies requirements.txt + source code in.'],
          ['RUN pip install ... / CMD', 'RUN installs dependencies while building the image; CMD defines the command that starts the server.'],
          ['git add / commit / push', 'Stages your edited file (add), records a titled snapshot locally (commit -m), and uploads your branch (push).']
        ],
        warmup: {
          q: 'Warmup (ungraded): Why do Dockerfiles usually COPY requirements.txt and RUN pip install BEFORE "COPY . ."?',
          options: [
            'Docker caches layers, so changing Python app code later will not force pip to re-download every package.',
            'Python refuses to import packages unless requirements.txt is copied separately.'
          ],
          answer: 0,
          explain: 'Correct. Layer caching makes rebuilds fast whenever your source code changes but dependencies stay the same.'
        },
        glossary: [
          ['Dockerfile', 'Text blueprint listing the exact steps Docker follows to build a runnable image.'],
          ['docker build -t name .', 'Executes Dockerfile in the current directory (.) and tags (-t) the resulting image.'],
          ['git add / git commit', 'add chooses which modified files go into the next snapshot; commit saves that snapshot with a message.'],
          ['git push', 'Uploads your local branch commits to the shared remote repository for review.']
        ],
        cta: 'Open VS Code for #102 →'
      },
      unlockMsg: 'You created .env, built the orderflow-api image from a real Dockerfile, and pushed your first Git commit. Next: write a JSON API request and SQL verification query from scratch (#103).',
      hints: [
        { text: 'Step 1: In VS Code terminal, run: cp .env.example .env' },
        { text: 'Step 2: In Dockerfile, add COPY requirements.txt ., RUN pip install -r requirements.txt, COPY . ., and CMD ["python", "src/routes.py"], then run: docker build -t local/orderflow-api .' },
        { text: `Step 3: Stage, commit & push: git add Dockerfile → git commit -m "Add API Dockerfile" → git push -u origin ${V.branch}` }
      ],
      defense: [
        { q: 'What is the difference between RUN and CMD inside a Dockerfile?', options: ['RUN executes during docker build to assemble the image (like installing packages); CMD defines the default process started when a container runs.', 'CMD runs first during build and RUN starts the web server.', 'They are interchangeable aliases in Docker.'], answer: 0, wrong: ['', 'Build-time setup uses RUN; container startup uses CMD.', 'RUN bakes filesystem layers at build time, while CMD runs when the container launches.'], explain: 'Build-time dependencies belong in RUN; runtime startup belongs in CMD.' },
        { q: 'Why should you stage specific files (git add Dockerfile) and check git status before committing?', options: ['Prevents accidentally staging untracked local secrets like .env or stray debug files.', 'Git cannot commit more than one file at a time.', 'git add automatically encrypts .env files.'], answer: 0, wrong: ['', 'Git can commit many files at once; selective staging prevents leaking secrets or unrelated edits.', 'Git never encrypts staged files — anything committed enters history as plain text.'], explain: 'Reviewing git status and staging intentionally is a core engineering habit.' }
      ]
    },
    {
      id: 2, code: '#103', short: 'Author', title: 'Write First JSON Request & SQL Query',
      pair: ['postman', 'supabase'],
      requester: { name: 'Nina', role: 'QA Lead', avatar: 'N', color: '#7c3aed' },
      desc: 'Practice authoring from a blank slate: write a valid nested POST /orders JSON payload from an empty Postman body, then write a SELECT ... FROM orders WHERE ... query from an empty Supabase editor to verify it saved.',
      concept: {
        title: 'Primer · Writing Nested JSON & Basic SQL SELECT From Scratch',
        analogy: 'Before debugging broken requests or complex JOINs, you need muscle memory writing clean <b>JSON</b> (curly braces, double-quoted keys, bare integers vs quoted strings) and basic <b>SQL SELECT ... FROM ... WHERE</b> from a blank editor.',
        example: '// Parallel JSON payload (Invoices API)\n{\n  "invoice_id": "INV-204",\n  "client": {\n    "id": 19,\n    "email": "ops@example.test"\n  }\n}\n\n-- Parallel SQL verification\nSELECT invoice_id, client_id, status\nFROM invoices\nWHERE invoice_id = \'INV-204\';',
        lead: 'Select any syntax rule to review before writing from scratch:',
        tokens: [
          ['{ "key": "value" }', 'JSON objects wrap key-value pairs in curly braces { }. All keys MUST use double quotes "".'],
          ['"customer": { ... }', 'Nested objects place another { } block inside a key — remember commas between sibling fields, and NO trailing comma on the last field.'],
          ['42 vs "42"', 'Unquoted digits are JSON integers; quoted characters are strings (emails & order IDs use quotes).'],
          ['SELECT ... FROM orders WHERE', 'SQL reads columns from a table and filters matching rows using single-quoted text like \'A-105\'.']
        ],
        warmup: {
          q: 'Warmup (ungraded): Which JSON snippet is 100% valid syntax?',
          options: [
            '{"order_id": "A-105", "customer": {"id": 42, "email": "maya@example.com"}}',
            '{\'order_id\': \'A-105\', \'customer\': {id: 42, email: "maya@example.com",}}'
          ],
          answer: 0,
          explain: 'Correct. Standard JSON requires double quotes around all keys and strings, and forbids trailing commas.'
        },
        glossary: [
          ['JSON Object { }', 'Structured text format with double-quoted keys and typed values (string, number, boolean, object, array).'],
          ['Schema Contract', 'Rules defining required field names, nesting, and types accepted by an API endpoint.'],
          ['SQL String Literal', 'Text values inside SQL WHERE clauses use single quotes, e.g. WHERE order_id = \'A-105\'.']
        ],
        cta: 'Open Postman & Supabase for #103 →'
      },
      unlockMsg: 'You authored a valid nested JSON payload and verified the live row in Postgres from a blank slate. Now you are ready for real production debugging—starting with a crashing Docker stack (#104)!',
      hints: [
        { text: `In Postman ("POST /orders (Blank Slate)"), write a JSON object with "order_id": "${V.api.freshOrderId}" and nested "customer": { "id": ${V.user.id}, "email": "${V.user.email}" }.` },
        { text: 'Click Send (or Ctrl+Enter) in Postman — 201 Created writes your brand-new order straight into public.orders.' },
        { text: `In Supabase Studio (right), write: SELECT order_id, user_id, status FROM orders WHERE order_id = '${V.api.freshOrderId}'; and click ▶ Run.` }
      ],
      defense: [
        { q: 'Why does JSON.parse reject {\'id\': 42,} even though similar syntax works in JavaScript or Python?', options: ['Strict JSON requires double-quoted keys/strings and forbids trailing commas so every language parses payloads identically.', 'JSON does not support integer values.', 'HTTP POST bodies cannot exceed 2 fields.'], answer: 0, wrong: ['', 'JSON supports bare integers like 42 cleanly.', 'HTTP POST bodies can hold arbitrarily nested JSON objects.'], explain: 'Strict JSON syntax guarantees cross-language interoperability between clients and APIs.' },
        { q: 'Why verify your newly created API order directly with a SELECT query in the database?', options: ['Confirms the write actually persisted with the expected user_id and status rather than relying solely on an HTTP 200 response.', 'HTTP 200 responses delete records unless queried.', 'PostgreSQL requires a SELECT to unlock INSERT statements.'], answer: 0, wrong: ['', 'HTTP 200 never deletes rows; querying the DB verifies true end-to-end persistence.', 'INSERT commits independently; SELECT is how engineers verify state end-to-end.'], explain: 'Checking database state after API writes catches silent persistence or mapping bugs.' }
      ]
    },
    {
      id: 3, code: '#104', short: 'Docker', title: 'Boot the Local Stack',
      pair: ['docker', 'vscode'],
      requester: { name: 'Leo', role: 'Platform Engineer', avatar: 'L', color: '#0d9488' },
      desc: 'orderflow-api exits on startup. Review the container logs in Docker Desktop, then fix the port mapping and missing environment variable in docker-compose.yml.',
      concept: {
        title: 'Primer · Docker Containers, Ports & Environment Variables',
        analogy: `A <b>Docker container</b> packages an application with its exact runtime. A port mapping like <code>${V.docker.freePort}:${V.docker.port}</code> routes traffic from an available <b>host port</b> (${V.docker.freePort}) on your machine to the <b>container port</b> (${V.docker.port}) inside.`,
        example: 'services:\n  billing-api:\n    ports:\n      - "3001:3000"\n    environment:\n      API_KEY: local-dev',
        lead: 'Select any part of docker-compose.yml to inspect its function:',
        tokens: [
          [String(V.docker.freePort), `Host port on your machine. Because ${V.docker.port} is occupied, select an available host port such as ${V.docker.freePort}.`],
          [':', 'Forwards host traffic on the left to the container port on the right.'],
          [String(V.docker.port), 'Internal container port where the API listens. Keep this right-hand value unchanged.'],
          [`${V.docker.env}: local-dev`, 'Required startup environment variable (mapping or - KEY=val list syntax).']
        ],
        warmup: {
          q: `Warmup (ungraded): Host port ${V.docker.port} is busy, while the container app still listens on ${V.docker.port}. Which mapping resolves the conflict?`,
          options: [
            `"${V.docker.freePort}:${V.docker.port}" (available host port ${V.docker.freePort} mapped to container port ${V.docker.port})`,
            `"${V.docker.port}:${V.docker.freePort}" (busy host port ${V.docker.port} mapped to container port ${V.docker.freePort})`
          ],
          answer: 0,
          explain: 'Correct. Compose port mappings always follow HOST:CONTAINER order.'
        },
        glossary: [
          ['Container', 'An isolated runtime unit bundling an application and its dependencies.'],
          ['Port (HOST:CONTAINER)', 'Left side binds on your workstation; right side targets the listening port inside the container.'],
          ['Environment Variable', 'A key-value configuration setting injected into a process at startup.'],
          ['Healthcheck', 'A readiness check confirming a running container can serve requests.']
        ],
        cta: 'Open Docker Desktop for #104 →'
      },
      unlockMsg: `orderflow-api is running and healthy on localhost:${V.docker.freePort}. Next: trace a failing POST /orders request in Datadog and Postman (#105).`,
      hints: [
        { ping: '[data-open="docker"]', text: 'Open Docker Desktop to read both startup errors in the Logs tab.' },
        { ping: '[data-open="vscode"]', text: `Open docker-compose.yml in VS Code and change "${V.docker.port}:${V.docker.port}" to "${V.docker.freePort}:${V.docker.port}".` },
        { text: `Add ${V.docker.env}: local-dev (or - ${V.docker.env}=local-dev) under environment:, then click Rebuild & Up.` }
      ],
      defense: [
        { q: `Why did changing "${V.docker.port}:${V.docker.port}" to "${V.docker.freePort}:${V.docker.port}" fix the port conflict without editing application code?`, options: [`The left value binds a free host port and forwards traffic to container port ${V.docker.port} where the server still listens.`, `Docker rewrites the application to listen on port ${V.docker.freePort}.`, 'Host and container ports cannot use the same number.'], answer: 0, wrong: ['', 'Docker forwards network ports; it does not modify application code.', `Matching ports such as ${V.docker.port}:${V.docker.port} work whenever host port ${V.docker.port} is free.`], explain: 'HOST:CONTAINER forwarding isolates external port choices from internal service code.' },
        { q: 'Why inspect container logs and health checks even after status changes to Running?', options: ['A running process can still fail readiness checks, configuration validation, or live requests.', 'Docker labels crashed containers as Running.', 'Container logs are cleared if not opened immediately.'], answer: 0, wrong: ['', 'Crashed processes show Exited (1); the risk is a running but unhealthy process.', 'Inspecting logs and health checks verifies actual service readiness.'], explain: 'Running confirms the process started, not that it is healthy.' }
      ]
    },
    {
      id: 4, code: '#105', short: 'API', title: 'Broken Checkout API (Auth & Schema)',
      pair: ['datadog', 'postman'],
      requester: { name: 'Nina', role: 'QA Lead', avatar: 'N', color: '#7c3aed' },
      desc: 'POST /orders returns HTTP 422. Inspect the correlated error log in Datadog, then repair the JSON payload in Postman.',
      concept: {
        title: 'Primer · HTTP Status Codes, JSON Types & Logs',
        analogy: `An <b>API</b> validates incoming <b>JSON</b> against a strict contract. Missing credentials return <b>401</b>; wrong data types (such as quoted text <code>"${V.api.custId}"</code> instead of integer <code>${V.api.custId}</code>) or missing nested keys return <b>422</b>.`,
        example: '{\n  "invoice_id": "INV-9",\n  "client": {\n    "id": 19,\n    "email": "ops@example.test"\n  }\n}',
        lead: 'Select any request or response element to inspect its meaning:',
        tokens: [
          ['POST /orders', 'HTTP POST sends a JSON body to create a new record at the /orders endpoint.'],
          ['401 vs 422', '401 indicates missing or invalid Authorization headers; 422 indicates invalid JSON schema or types.'],
          [`"id": ${V.api.custId} vs "${V.api.custId}"`, `In JSON, quotes denote strings ("${V.api.custId}"). Bare digits denote numbers (${V.api.custId}).`],
          ['customer.email', 'Dot notation indicates an "email" key nested inside the "customer" object.']
        ],
        warmup: {
          q: 'Warmup (ungraded): The log states "customer.id must be an integer". Which JSON field satisfies this requirement?',
          options: [
            `"id": ${V.api.custId}  (unquoted integer)`,
            `"id": "${V.api.custId}"  (quoted string)`
          ],
          answer: 0,
          explain: 'Correct. Removing the quotes sends a JSON integer rather than a text string.'
        },
        glossary: [
          ['API Endpoint', 'A URL path and HTTP method (such as POST /orders) exposed by a service.'],
          ['JSON', 'Structured key-value data format distinguishing strings ("42") from numbers (42).'],
          ['Header', 'Request metadata such as Content-Type or Authorization tokens.'],
          ['422 Unprocessable', 'The request was well-formed HTTP, but one or more JSON fields failed schema validation.']
        ],
        cta: 'Open Datadog & Postman for #105 →'
      },
      unlockMsg: `Order ${V.api.orderId} succeeded (200 OK) and is now visible in public.orders. Next: resolve a locked customer account in Supabase Studio (#106).`,
      hints: [
        { ping: '[data-open="datadog"]', text: 'Open Datadog and select the ERROR 422 log row to inspect the failing field paths.' },
        { ping: '[data-open="postman"]', text: `In Postman Body (JSON), remove quotes around ${V.api.custId} and add "email": "nina@example.test" inside "customer".` },
        { text: `Keep Authorization: Bearer ${V.api.token} in Headers, then click Send (or press Ctrl+Enter).` }
      ],
      defense: [
        { q: 'Why did the API return 200 OK after your revision?', options: [`The Authorization header was valid, customer.id was an integer (${V.api.custId}), and customer.email was present inside customer.`, `JSON automatically converts quoted "${V.api.custId}" into an integer.`, 'A single 200 OK proves the endpoint has no edge-case defects.'], answer: 0, wrong: ['', 'Strict schema validators reject strings when an integer is required.', 'One passing request verifies that input case, not all edge cases.'], explain: 'Schema validation checks object nesting, required keys, and exact data types.' },
        { q: 'Why return 400 or 422 for invalid client JSON instead of 500 Internal Server Error?', options: ['Identifies a client-correctable input error without triggering false server-outage alerts.', 'Browsers prevent scripts from reading 500 response bodies.', 'HTTP 422 automatically corrects the client payload.'], answer: 0, wrong: ['', '500 bodies are readable; 4xx vs 5xx separates client input errors from server faults.', '422 reports validation errors without altering input.'], explain: 'Accurate 4xx vs 5xx status codes keep monitoring and debugging reliable.' }
      ]
    },
    {
      id: 5, code: '#106', short: 'SQL', title: 'Locked Account Hotfix',
      pair: ['chat', 'supabase'],
      requester: { name: 'Maya', role: 'Customer Support', avatar: 'M', color: '#0284c7' },
      desc: `Customer ${V.user.name} (${V.user.email}) is locked out. In Supabase Studio, verify their exact user ID with SELECT JOIN, then safely unlock only their row.`,
      concept: {
        title: 'Primer · Relational SQL, JOIN & Scoped UPDATE',
        analogy: 'A <b>SQL database</b> stores linked tables. <b>SELECT ... JOIN</b> reads combined records without modifying data. <b>UPDATE</b> modifies live rows immediately — omitting <b>WHERE</b> alters every row in the table.',
        example: 'SELECT a.id, a.email, p.tier\nFROM accounts a\nJOIN plans p ON p.account_id = a.id\nWHERE a.email = \'sam@example.com\';\n\nUPDATE accounts SET active = true WHERE id = 19;',
        lead: 'Select any SQL clause to review its behavior:',
        tokens: [
          ['SELECT ... FROM users u', 'Read-only query retrieving columns from users (aliased as u) without changing data.'],
          ['JOIN subscriptions s ON s.user_id = u.id', 'Links each user record to its matching subscription using the shared ID key.'],
          ['UPDATE users SET locked = false', 'Write statement modifying only the specified column. Never alter unrelated fields.'],
          [`WHERE id = ${V.user.id}`, 'Restricts the update to one primary key. Without WHERE, all customer rows are modified.']
        ],
        warmup: {
          q: 'Warmup (ungraded): What happens if you run "UPDATE users SET locked = false;" without a WHERE clause?',
          options: [
            'It modifies every row in the users table, causing a production incident.',
            'It automatically limits the update to the row returned by your previous SELECT.'
          ],
          answer: 0,
          explain: 'Correct. Every UPDATE executes independently and requires its own explicit WHERE filter.'
        },
        glossary: [
          ['SELECT', 'Read-only statement used to inspect records safely before making changes.'],
          ['JOIN ... ON', 'Combines rows from two tables where their key columns match.'],
          ['Primary Key (PK / id)', 'A unique identifier guaranteeing at most one row matches.'],
          ['WHERE', 'Condition filtering which rows a SELECT returns or an UPDATE modifies.']
        ],
        cta: 'Open Supabase Studio for #106 →'
      },
      unlockMsg: `${V.user.name} (id=${V.user.id}) is unlocked with zero unintended changes. Next: audit an AI-generated Pull Request in GitHub and VS Code (#107).`,
      hints: [
        { ping: '[data-open="supabase"]', text: `Open Supabase Studio. Order ${V.api.orderId} from #105 is also live in public.orders.` },
        { text: `Step 1: Run SELECT u.id, u.email, s.status FROM users u JOIN subscriptions s ON s.user_id = u.id WHERE u.email = '${V.user.email}';` },
        { text: `Step 2: Run UPDATE users SET locked = false WHERE id = ${V.user.id}; (never omit WHERE or modify email).` }
      ],
      defense: [
        { q: 'Why execute a filtered SELECT JOIN before running an UPDATE?', options: [`Confirms the exact primary key (${V.user.id}) and subscription status first, since SELECT does not scope later writes.`, 'SQL automatically scopes the next UPDATE to the previous SELECT.', 'JOIN locks the table against accidental writes.'], answer: 0, wrong: ['', 'Each UPDATE requires its own explicit WHERE clause.', 'JOIN only combines read results; it does not prevent writes.'], explain: 'Confirm target rows with read-only queries, then scope writes explicitly.' },
        { q: `Why is "WHERE id = ${V.user.id}" safer than "WHERE locked = true"?`, options: ['The unique primary key affects at most one account, whereas locked = true could unlock suspended or fraud-flagged accounts.', 'SQL rejects boolean values in WHERE clauses.', `WHERE id = ${V.user.id} automatically creates a table backup.`], answer: 0, wrong: ['', 'Booleans are valid SQL; the risk is matching unintended locked accounts.', 'WHERE restricts affected rows; backups are managed separately.'], explain: 'Targeting a verified primary key minimizes blast radius during production hotfixes.' }
      ]
    },
    {
      id: 6, code: '#107', short: 'AI PR', title: 'Multi-File Bug & AI PR #184',
      pair: ['github', 'vscode'],
      requester: { name: 'Ravi', role: 'Backend Dev', avatar: 'R', color: '#ea580c' },
      desc: 'An AI agent opened PR #184 reporting that tests pass. Audit the diff in Browser (GitHub), strengthen tests/test_cart.py and fix src/cart.py in VS Code, then merge and deploy.',
      concept: {
        title: 'Primer · Pull Request Audits, Merge Conflicts & AI Test Gaps',
        analogy: 'A <b>Pull Request (PR)</b> stages proposed changes for review before merging. Automated assistants can leave unresolved <b>conflict markers</b> or write a <b>single-call test</b> that misses state leaking across consecutive calls.',
        example: 'def add_tag(tag, tags=None):\n    if tags is None:\n        tags = []\n    tags.append(tag)\n    return tags',
        lead: 'Select any PR or Python concept to inspect the underlying risk:',
        tokens: [
          ['<<<<<<< / =======', 'Unresolved Git merge conflict markers; Python raises a SyntaxError until removed.'],
          ['items=[] (Mutable Default)', 'Evaluated once at function definition and shared across omitted calls, leaking cart state.'],
          ['items=None', 'Safe Python idiom: default to None and initialize a fresh list inside the function per call.'],
          ['1-call AI Test', 'Passes on call 1 even when call 2 leaks state. Add an independent second-call assertion.']
        ],
        warmup: {
          q: 'Warmup (ungraded): Why did the AI-generated test pass even though cart items leaked across customers?',
          options: [
            'The test invoked add_item() only once, so it never verified that a second call started with an empty list.',
            'Pytest skips assertions written by automated assistants.'
          ],
          answer: 0,
          explain: 'Correct. Passing tests only verify the behaviors they actually assert. Always review test coverage for edge cases.'
        },
        glossary: [
          ['Pull Request (PR)', 'A reviewable change proposal showing file diffs and automated check results before merging.'],
          ['Diff (- red / + green)', 'Line-by-line record of removed (red) and added (green) code.'],
          ['Mutable Default Argument', 'Using [] as a Python default value causes callers to share a single list instance.'],
          ['Pytest', 'Python test framework used to run automated behavioral checks.']
        ],
        cta: 'Open GitHub & VS Code for #107 →'
      },
      unlockMsg: 'You caught the weak test, fixed the mutable default, and deployed cleanly. Next: layered staging outage triage (#108).',
      hints: [
        { ping: '[data-open="github"]', text: 'Open Browser -> PR #184 -> Files changed to audit the diff, alongside VS Code.' },
        { ping: '[data-open="vscode"]', text: 'In VS Code, add the 2nd-call test in tests/test_cart.py, fix src/cart.py (remove conflict markers and use items=None), then Run Pytest.' },
        { text: 'In GitHub: Files changed -> Push local edit -> Approve -> Conversation -> Merge -> Confirm -> Deploy PR in VS Code.' }
      ],
      defense: [
        { q: 'Why does items=[] leak state across calls while items=None prevents it?', options: ['Default expressions evaluate once when def runs; None allows each call to allocate a new list.', 'Python treats all local variables as global unless set to None.', 'Setting items=None resolves Git merge conflicts automatically.'], answer: 0, wrong: ['', 'Local variables inside a function are fresh per call; only default argument values are reused.', 'Python default arguments are unrelated to Git conflict markers.'], explain: 'Use None as the sentinel default and allocate mutable containers inside the function body.' },
        { q: 'When a caller passes an existing list into add_item(item, my_list), how do "return items" and "return list(items)" differ?', options: ['Both append to my_list in place, but list(items) returns a shallow copy rather than the same list reference.', 'return list(items) prevents append() from mutating my_list.', 'Both return the exact same object identity.'], answer: 0, wrong: ['', 'items.append(item) mutates the list before the return statement executes.', 'list(items) allocates a distinct shallow copy.'], explain: 'Inspect small return-value differences carefully against caller expectations.' }
      ]
    },
    {
      id: 7, code: '#108', short: 'On-Call', title: 'Staging Outage Triage',
      pair: ['terminal', 'postman'],
      requester: { name: 'On-Call', role: 'Nina & Leo · Staging', avatar: '!', color: '#dc2626' },
      desc: 'Staging checkout fails after a configuration update. Use Terminal, Datadog, and Postman to isolate the failing layer and restore HTTP 200.',
      concept: {
        title: 'Primer · Layered Outage Triage (Network → Auth → Data)',
        analogy: 'Isolate outages systematically from the bottom up rather than restarting blindly: verify <b>DNS resolution</b> (<code>nslookup</code>), then <b>TCP reachability</b> (<code>Test-NetConnection</code>), then <b>application logs</b> (401/422 in Datadog).',
        example: `nslookup api.staging.local\nTest-NetConnection api.staging.local -Port ${V.docker.freePort}\ncat .env.example`,
        lead: 'Select any triage step to review what it confirms:',
        tokens: [
          ['nslookup <host>', 'Verifies DNS resolution from hostname to IP address.'],
          [`Test-NetConnection -Port ${V.docker.freePort}`, 'Confirms TCP connectivity to the target port (does not verify HTTP logic).'],
          ['cat .env.example', 'Displays documented configuration keys to verify the expected staging token.'],
          [`"zip": "${V.stg.zip}"`, 'Store postal codes as strings to preserve leading zeros (such as "02139") and alphanumeric formats.']
        ],
        warmup: {
          q: `Warmup (ungraded): Both nslookup (DNS) and Test-NetConnection (port ${V.docker.freePort}) succeed, yet checkout still fails. Where should you investigate next?`,
          options: [
            'Application logs (Datadog) and request headers/body, since the network path is reachable.',
            'Repeatedly restart the router until the HTTP response changes.'
          ],
          answer: 0,
          explain: 'Correct. Once DNS and TCP succeed, focus immediately on application-layer HTTP errors.'
        },
        glossary: [
          ['Staging', 'A pre-production environment used to verify changes before customer release.'],
          ['DNS (nslookup)', 'Directory service mapping hostnames to IP addresses.'],
          ['TCP Port Check', 'Confirms a network path reaches an open port; does not prove application health.'],
          ['Bearer Token', 'Credential passed in the Authorization header to authenticate API requests.']
        ],
        cta: 'Start Staging Triage (#108) →'
      },
      unlockMsg: 'Staging checkout is healthy (200 OK). Next: investigate an authorization vulnerability (401 vs 403 IDOR) (#109).',
      hints: [
        { ping: '[data-open="terminal"]', text: `Open Terminal and run ipconfig, nslookup staging.orderflow.local, Test-NetConnection staging.orderflow.local -Port ${V.docker.freePort}, and cat .env.example.` },
        { ping: '[data-open="datadog"]', text: 'In Datadog (orderflow-stg), check the 401 Bearer token warning and 422 numeric shipping.zip error.' },
        { ping: '[data-open="postman"]', text: `In Postman ("POST /orders (Staging)"), set Authorization: Bearer ${V.stg.token} and "zip": "${V.stg.zip}".` }
      ],
      defense: [
        { q: 'How did running nslookup and Test-NetConnection narrow down this outage?', options: ['They ruled out DNS and TCP port failures, directing attention to HTTP auth and validation errors in Datadog.', 'They proved the application and database had no defects.', 'They refreshed the expired Bearer token automatically.'], answer: 0, wrong: ['', 'TCP reachability does not guarantee HTTP 200 application health.', 'Diagnostic commands are read-only and never modify credentials.'], explain: 'Ruling out network layers quickly narrows investigation to the true root cause.' },
        { q: 'Why represent postal/ZIP codes as JSON strings ("02139") instead of integers?', options: ['Integers drop leading zeros (02139 becomes 2139) and cannot store alphanumeric postal codes.', 'JSON integers cannot store five digits.', 'Strings transmit faster over HTTP.'], answer: 0, wrong: ['', 'JSON integers easily store five digits; formatting preservation is the concern.', 'Data types preserve identifier accuracy rather than transport speed.'], explain: 'Use strings for formatted identifiers and reserve numbers for arithmetic quantities.' }
      ]
    },
    {
      id: 8, code: '#109', short: 'Security', title: 'Auth vs Authorization (403 IDOR)',
      pair: ['postman', 'vscode'],
      requester: { name: 'Ravi', role: 'Security & Backend', avatar: 'R', color: '#be123c' },
      desc: `GET /orders/${V.authz.orderId} allows authenticated user ${V.user.name} (id ${V.user.id}) to read ${V.owner.name}'s order (id ${V.owner.id}). Reproduce the leak in Postman, then enforce a 403 ownership check in VS Code.`,
      concept: {
        title: 'Primer · Authentication (401) vs Authorization (403 IDOR)',
        analogy: `Checking your employee badge at reception is <b>Authentication (401 if missing)</b>. Verifying that you actually own locker #${V.authz.orderId} before opening it is <b>Authorization (403 Forbidden)</b>. Skipping that check creates an <b>IDOR</b> data leak.`,
        example: 'if doc["owner_id"] != user["id"]:\n    return 403, {"error": "forbidden"}',
        lead: 'Select any security concept to inspect how it protects user data:',
        tokens: [
          ['401 Unauthorized', 'Missing or invalid credentials — the server cannot identify the caller.'],
          ['403 Forbidden', 'Caller is authenticated, but lacks permission to access the requested record.'],
          ['IDOR Vulnerability', 'Insecure Direct Object Reference: changing a URL ID exposes another user\'s private record.'],
          ['order["user_id"] != user["id"]', 'Explicit ownership guard ensuring only the record owner receives HTTP 200.']
        ],
        warmup: {
          q: `Warmup (ungraded): Authenticated user ${V.user.name} requests ${V.owner.name}'s private order #${V.authz.orderId}. Which HTTP status should the API return?`,
          options: [
            `403 Forbidden (identity is verified, but access to ${V.owner.name}'s record is denied)`,
            '401 Unauthorized (treat a valid session as unauthenticated)'
          ],
          answer: 0,
          explain: 'Correct. 401 means identity is unknown; 403 means identity is verified but permission is denied.'
        },
        glossary: [
          ['Authentication (401)', 'Verifying who the caller is via a valid token or session.'],
          ['Authorization (403)', 'Verifying whether an authenticated caller has permission for a specific resource.'],
          ['IDOR', 'Insecure Direct Object Reference — unauthorized access by substituting another record ID.'],
          ['Negative Test', 'A test verifying that unauthorized or invalid actions are properly rejected.']
        ],
        cta: 'Reproduce & Patch #109 →'
      },
      unlockMsg: `IDOR closed and verified for both ${V.user.name} (403) and ${V.owner.name} (200). Next: P1 incident triage and safe Git rollback (#110).`,
      hints: [
        { ping: '[data-open="postman"]', text: `In Postman ("GET /orders/${V.authz.orderId} (Authz)"), send as ${V.user.name} to reproduce the 200 OK leak.` },
        { ping: '[data-open="vscode"]', text: 'Open src/orders_get.py in VS Code (and review src/auth.py & src/orders_repo.py).' },
        { text: `Before return 200, order add: if order["user_id"] != user["id"]: return 403, {"error": "forbidden"} — then verify ${V.user.name} (403) and ${V.owner.name} (200).` }
      ],
      defense: [
        { q: `Why return 403 Forbidden rather than 401 when ${V.user.name} requests ${V.owner.name}'s order #${V.authz.orderId}?`, options: [`${V.user.name} presented a valid token (authenticated), so 403 accurately signals insufficient permission (some high-security APIs return 404 to hide whether an ID exists).`, '401 applies only to POST requests while 403 applies to GET.', '403 automatically deletes the exposed record.'], answer: 0, wrong: ['', 'Both status codes apply across all HTTP methods.', 'Status codes report access decisions without deleting records.'], explain: '401 = unauthenticated; 403 = authenticated but forbidden (and note: returning 404 is a valid security alternative when preventing object-ID enumeration).' },
        { q: 'Why did this IDOR defect pass an AI-generated test suite?', options: ['The generated tests only checked an owner reading their own order and omitted a cross-user negative test.', 'Python cannot compare numeric user IDs inside route handlers.', 'Bearer tokens enforce resource ownership automatically.'], answer: 0, wrong: ['', 'Ownership checks take two lines; the gap was missing cross-user test coverage.', 'Tokens establish identity; route logic must still verify ownership.'], explain: 'Always add cross-user negative security tests to AI-generated endpoints.' }
      ]
    },
    {
      id: 9, code: '#110', short: 'Incident', title: 'P1 Triage & Safe Git Revert',
      pair: ['chat', 'terminal'],
      requester: { name: 'Pager', role: 'Production On-Call', avatar: 'P', color: '#b91c1c' },
      desc: `Two production alerts fired concurrently. Prioritize the customer-blocking P1 outage in TeamChat, then safely roll back commit ${V.git.sha} in Terminal using git revert.`,
      concept: {
        title: 'Primer · Incident Triage (P1 vs P3) & Safe Git Revert',
        analogy: 'Triage incidents by customer impact: resolve revenue-blocking <b>P1 outages</b> before minor <b>P3 cosmetic issues</b>. On shared <code>main</code>, undo bad commits with <b>git revert</b> (an auditable correction entry) rather than <b>git reset --hard</b> (which rewrites shared history).',
        example: 'git log --oneline\ngit diff HEAD~1\ngit revert a73f21',
        lead: 'Select any incident-response tool to inspect its purpose:',
        tokens: [
          ['P1 vs P3 Alert', 'P1 blocks live customer transactions and requires immediate response; P3 is low-impact cosmetic noise.'],
          ['git log --oneline', `Lists recent commits and short hashes (such as ${V.git.sha}) deployed before errors began.`],
          [`git revert ${V.git.sha}`, `Creates a new commit that safely reverses ${V.git.sha} while preserving shared audit history.`],
          ['git reset --hard', 'Rewrites branch history; unsafe on shared main and disrupts teammates\' clones.']
        ],
        warmup: {
          q: `Warmup (ungraded): Commit ${V.git.sha} was pushed to shared main and broke checkout. Which rollback command is safest?`,
          options: [
            `git revert ${V.git.sha}  (adds a clean, auditable undo commit)`,
            'git reset --hard HEAD~1  (rewrites shared history)'
          ],
          answer: 0,
          explain: 'Correct. git revert restores production safely without altering shared commit history.'
        },
        glossary: [
          ['P1 (Priority 1)', 'Critical production outage impacting live customers or revenue.'],
          [`Commit Hash (${V.git.sha})`, 'Unique identifier referencing a specific saved change in Git history.'],
          ['git revert', 'Non-destructive rollback creating a new inverse commit on shared branches.'],
          ['git reset --hard', 'Destructive history rewrite; avoid on shared branches like main.']
        ],
        cta: 'Start Incident Triage (#110) →'
      },
      unlockMsg: 'Week 1 complete. Next, Week 2 begins with Browser DevTools (F12) & CORS debugging (#111).',
      hints: [
        { ping: '[data-open="chat"]', text: 'In TeamChat, prioritize Alert B (P1 Prod Checkout 500) over Alert A (P3 favicon 404).' },
        { ping: '[data-open="terminal"]', text: 'Open Terminal and run git log --oneline and git diff HEAD~1.' },
        { text: `Run git revert ${V.git.sha} (not git reset --hard), then click Verify Prod Checkout.` }
      ],
      defense: [
        { q: `Why use "git revert ${V.git.sha}" instead of "git reset --hard HEAD~1" on shared main?`, options: ['Adds a safe, auditable undo commit without rewriting shared history or breaking teammates\' workspaces.', 'git reset --hard only operates on Python files.', 'git revert deletes and re-clones the repository.'], answer: 0, wrong: ['', 'The risk is rewriting shared history and requiring a destructive force-push.', 'git revert simply commits the inverse patch cleanly.'], explain: 'Reverting preserves full auditability and team stability during live rollbacks.' },
        { q: 'Why address P1 checkout 500 errors before a P3 /favicon.ico 404?', options: ['P1 blocks live customer orders and revenue, whereas a missing icon is minor cosmetic impact.', 'HTTP 404 errors cannot be resolved.', 'Fixing the P1 error automatically generates a favicon.'], answer: 0, wrong: ['', 'Effective triage prioritizes strictly by customer blast radius.', 'The two issues are independent.'], explain: 'Calm prioritization by user impact is essential during production incidents.' }
      ]
    },
    {
      id: 10, code: '#111', short: 'DevTools', title: 'Browser DevTools, CORS & 404 Path',
      pair: ['github', 'vscode'],
      requester: { name: 'Nina', role: 'Frontend & QA · Week 2', avatar: 'N', color: '#7c3aed' },
      desc: 'POST /orders succeeds in Postman but fails in the browser. Inspect the CORS and 404 errors in Browser DevTools (F12), then fix src/cors_config.py and web/checkout.js in VS Code.',
      concept: {
        title: 'Primer · Browser DevTools (F12), CORS & HTML-vs-JSON',
        analogy: '<b>CORS</b> is a browser-enforced origin allow-list that Postman ignores. Your API must explicitly allow <code>http://shop.orderflow.local:3000</code>. Additionally, <code>Unexpected token "&lt;"</code> indicates <code>res.json()</code> received an HTML 404 page from a mistyped URL.',
        example: '# Backend CORS allow-list\nALLOWED_ORIGINS = ["http://portal.local:3000"]\n\n// Frontend fetch\nfetch("http://localhost:8081/api/v1/invoices", { method: "POST" })',
        lead: 'Select any DevTools clue to inspect its root cause:',
        tokens: [
          ['CORS Blocked', 'Browser blocked JS from reading the response because the web origin was missing from ALLOWED_ORIGINS.'],
          ['Why Postman worked', 'CORS is enforced exclusively by web browsers, not Postman or curl.'],
          ['Unexpected token "<"', 'res.json() attempted to parse an HTML 404 error page returned by a mistyped endpoint (/ordres).'],
          ['DevTools Network Tab', 'Shows exact request URL, HTTP status, headers, and raw response body.']
        ],
        warmup: {
          q: 'Warmup (ungraded): An API call returns 200 OK in Postman but fails in Chrome with a CORS error. Where should you apply the fix?',
          options: [
            'Allow the frontend origin (http://shop.orderflow.local:3000) in the backend CORS configuration.',
            'Instruct users to send requests through Postman instead of a browser.'
          ],
          answer: 0,
          explain: 'Correct. Browsers enforce CORS; the backend must explicitly authorize trusted frontend origins.'
        },
        glossary: [
          ['CORS', 'Cross-Origin Resource Sharing — browser rule requiring the API to whitelist trusted web origins.'],
          ['Origin', 'Scheme + hostname + port (for example, http://shop.orderflow.local:3000).'],
          ['DevTools (F12)', 'Browser inspector providing Console error logs and Network request details.'],
          ['Unexpected token "<"', 'Common JSON parse error triggered when an endpoint returns HTML (such as a 404 page) instead of JSON.']
        ],
        cta: 'Open Browser DevTools for #111 →'
      },
      unlockMsg: 'Browser checkout now returns 200 OK JSON with valid CORS headers. Next: pre-push secret and package hygiene (#112).',
      hints: [
        { ping: '[data-open="github"]', text: 'Open Browser -> "OrderFlow Web + DevTools" and click "Place Test Order" to reproduce Console and Network errors.' },
        { ping: '[data-open="vscode"]', text: 'In src/cors_config.py, add "http://shop.orderflow.local:3000" to ALLOWED_ORIGINS.' },
        { text: 'In web/checkout.js, correct /api/v1/ordres to /api/v1/orders (or /orders), then re-test in Browser.' }
      ],
      defense: [
        { q: 'Why did POST /orders succeed in Postman while failing with a CORS error in Chrome?', options: ['CORS is a browser security check comparing page origin against API headers; Postman does not enforce browser CORS.', 'Postman automatically updates backend CORS rules.', 'Chrome blocks all POST requests by default.'], answer: 0, wrong: ['', 'Postman is an HTTP client and does not modify server configuration.', 'Chrome permits POST requests once the API allows the page origin.'], explain: 'Browsers enforce CORS to protect user sessions; APIs must whitelist trusted origins.' },
        { q: 'When Chrome Console reports "SyntaxError: Unexpected token \'<\', is not valid JSON", what should you check first in the Network tab?', options: ['Inspect the request URL, status code (often 404 or 500), and raw response body to check if HTML was returned instead of JSON.', 'Reinstall Chrome to restore JSON parsing.', 'Remove the Content-Type header from the request.'], answer: 0, wrong: ['', 'The "<" character is typically the start of an HTML error page from a wrong URL or server error.', 'Checking Network -> Response immediately reveals the HTML error body.'], explain: 'Unexpected "<" almost always signals an HTML 404/502 response parsed as JSON.' }
      ]
    },
    {
      id: 11, code: '#112', short: 'Secrets', title: 'Secret Hygiene & AI Package Trap',
      pair: ['vscode', 'terminal'],
      requester: { name: 'Ravi', role: 'Security & Platform · Week 2', avatar: 'R', color: '#be123c' },
      desc: 'Before pushing, git status shows an untracked .env secret file and requirements.txt contains an AI-suggested typosquatted package ("reqeusts"). Fix both files in VS Code and verify in Terminal.',
      concept: {
        title: 'Primer · .gitignore, Secret Rotation & Package Verification',
        analogy: '<b>.gitignore</b> keeps local credentials (<code>.env</code>) out of Git. If a secret is ever pushed, deleting it later leaves it in Git history — you must <b>revoke and rotate</b> the key. Always verify AI-suggested dependency names to avoid <b>typosquatting</b>.',
        example: '# Parallel .gitignore (Billing repo)\n.env.local\n*.pem\n\n# Parallel requirements.txt (verified PyPI names)\nhttpx==0.27.0',
        lead: 'Select any security hygiene practice to inspect why it matters:',
        tokens: [
          ['.env in .gitignore', 'Prevents Git from tracking or staging local credential files.'],
          ['Secret Rotation', 'Revoking and regenerating any pushed credential is mandatory because Git retains prior commits.'],
          ['reqeusts (Typosquat)', 'Lookalike package misspelled by one letter from "requests"; attackers register common AI typos.'],
          ['pip check / git status', 'Pre-push checks confirming no secrets are staged and dependencies resolve cleanly.']
        ],
        warmup: {
          q: 'Warmup (ungraded): A real API key was pushed to GitHub and deleted in a follow-up commit. Is the credential safe?',
          options: [
            'No. Prior commits remain in Git history; the key must be revoked and rotated immediately.',
            'Yes. Deleting the line in the latest commit removes all earlier copies.'
          ],
          answer: 0,
          explain: 'Correct. Automated scanners scrape pushed keys rapidly and Git preserves history — always rotate leaked secrets.'
        },
        glossary: [
          ['.gitignore', 'File listing path patterns (such as .env and .venv/) that Git excludes from tracking.'],
          ['Secret Rotation', 'Revoking an exposed key and issuing a replacement credential immediately.'],
          ['Typosquatting / Slopsquatting', 'Malicious or nonexistent packages named closely after legitimate libraries (for example, reqeusts).'],
          ['requirements.txt', 'Pinned dependency list installed locally and in CI pipelines.']
        ],
        cta: 'Start Security Audit (#112) →'
      },
      unlockMsg: 'Secrets are properly ignored and dependencies verified. Next: repair the failing GitHub Actions CI pipeline (#113).',
      hints: [
        { ping: '[data-open="vscode"]', text: 'Open .gitignore in VS Code and add .env on its own line.' },
        { text: 'Open requirements.txt in VS Code and replace "reqeusts" with "requests".' },
        { ping: '[data-open="terminal"]', text: 'In Terminal, run git status and pip check, then click Verify Pre-Push Hygiene.' }
      ],
      defense: [
        { q: 'If a real API key is accidentally pushed to a remote repository, why is deleting it in a new commit insufficient?', options: ['Git retains prior commits in history (and .gitignore only ignores untracked files — already-tracked files need git rm --cached); always revoke and rotate the leaked key.', 'Git cannot delete lines from .env files.', 'Adding .env to .gitignore automatically removes past remote commits.'], answer: 0, wrong: ['', 'Deleting the file removes it from HEAD, not from historical commits.', '.gitignore applies only to untracked files going forward (use git rm --cached <file> to untrack a tracked file).'], explain: 'Treat any pushed credential as compromised and rotate it immediately; use git rm --cached to untrack already-tracked files.' },
        { q: 'Why verify AI-suggested packages in requirements.txt or package.json before installing?', options: ['Assistants can hallucinate or misspell library names ("slopsquatting"), risking installation of malicious lookalike packages.', 'pip blocks packages recommended by automated tools.', 'Pinning package versions degrades Python performance.'], answer: 0, wrong: ['', 'Package managers install any matching registry name, including attacker-registered typos.', 'Verifying package names and pinning versions protects supply-chain integrity.'], explain: 'Always confirm dependency names against official registries before installing.' }
      ]
    },
    {
      id: 12, code: '#113', short: 'CI / CD', title: 'Fix Red GitHub Actions Pipeline',
      pair: ['github', 'vscode'],
      requester: { name: 'Leo', role: 'DevOps & CI · Week 2', avatar: 'L', color: '#0d9488' },
      desc: 'Tests pass locally but fail on GitHub Actions. Review the failed job steps in Browser (Actions CI), repair .github/workflows/ci.yml in VS Code, and re-run the pipeline.',
      concept: {
        title: 'Primer · CI/CD Pipelines (GitHub Actions)',
        analogy: '<b>Continuous Integration (CI)</b> runs every PR on a clean virtual machine with none of your local packages or environment variables. Your <code>ci.yml</code> workflow must explicitly install dependencies and supply safe test configuration.',
        example: '- name: Install dependencies\n  run: pip install -r requirements.txt\n- name: Run tests\n  env:\n    API_KEY: ${{ secrets.CI_API_KEY }}   # or safe dummy token for unit tests\n  run: pytest -q',
        lead: 'Select any workflow element in .github/workflows/ci.yml:',
        tokens: [
          ['runs-on: ubuntu-latest', 'Provisions a fresh Linux runner for every workflow run with no local workstation state.'],
          ['pip install -r requirements.txt', 'Installs project dependencies and pytest on the runner before tests execute.'],
          [`env: ${V.docker.env}: ...`, 'Provides safe dummy test configuration so tests do not fail with KeyError.'],
          ['run: pytest -q', 'Executes the test suite and reports exit code 0 (pass) or non-zero (fail).']
        ],
        warmup: {
          q: 'Warmup (ungraded): Pytest passes locally, but GitHub Actions fails with "No module named pytest". What is the cause?',
          options: [
            'CI runs on a clean runner, so ci.yml must execute pip install -r requirements.txt before running pytest.',
            'GitHub Actions does not support Python test runners.'
          ],
          answer: 0,
          explain: 'Correct. Clean CI runners expose undeclared local dependencies; every setup step belongs in ci.yml.'
        },
        glossary: [
          ['CI (Continuous Integration)', 'Automated build and test pipeline executed on every push or pull request.'],
          ['Workflow YAML (ci.yml)', 'Declarative pipeline specification defining triggers, runner OS, setup steps, and checks.'],
          ['Ephemeral Runner', 'A fresh temporary VM spun up per job without any files from your local laptop.'],
          ['Exit Code 0 vs Non-Zero', 'Shell convention where 0 indicates success and any non-zero value marks a CI step failed.']
        ],
        cta: 'Open GitHub Actions for #113 →'
      },
      unlockMsg: 'CI pipeline is green (4/4 steps). Next: patch a critical SQL Injection vulnerability (#114).',
      hints: [
        { ping: '[data-open="github"]', text: 'Open Browser -> "Actions CI" and inspect the failed step logs.' },
        { ping: '[data-open="vscode"]', text: 'In .github/workflows/ci.yml, add a step running "pip install -r requirements.txt" before pytest.' },
        { text: `Add env: ${V.docker.env}: ci-test-token to the job or test step, then click Re-run CI Pipeline.` }
      ],
      defense: [
        { q: 'Why did pytest pass locally yet fail in GitHub Actions with ModuleNotFoundError and KeyError?', options: ['CI runs on a clean machine without local installed packages or environment variables, so ci.yml must declare both.', 'GitHub Actions removes Python files during checkout.', 'Pytest runs only on Windows, not Ubuntu.'], answer: 0, wrong: ['', 'actions/checkout clones the repository cleanly; dependency install and env configuration were missing.', 'Pytest runs reliably on ubuntu-latest once installed.'], explain: 'Clean CI runners catch hidden workstation assumptions before deployment.' },
        { q: 'Why use a dummy token (ci-test-token) or encrypted GitHub Secrets in ci.yml rather than a real production key?', options: ['ci.yml is committed to Git history; hardcoding production keys exposes them to anyone with repository access.', 'YAML values are limited to 10 characters.', 'GitHub Actions disallows env: blocks in workflow files.'], answer: 0, wrong: ['', 'YAML supports arbitrary string lengths; the issue is credential security.', 'env: blocks are standard in CI — reserve real secrets for encrypted secret stores.'], explain: 'Keep CI deterministic with non-production test values and store real credentials in secret managers.' }
      ]
    },
    {
      id: 13, code: '#114', short: 'SQLi', title: 'SQL Injection & Parameterized Queries',
      pair: ['postman', 'vscode'],
      requester: { name: 'Ravi', role: 'AppSec & Backend · Hiring Bar', avatar: 'R', color: '#be123c' },
      desc: 'GET /users/search dumps every customer row when sent \' OR \'1\'=\'1. Reproduce the breach in Postman, then replace string interpolation with a parameterized query in src/user_search.py.',
      concept: {
        title: 'Primer · SQL Injection & Parameterized Queries',
        analogy: 'Building SQL with string formatting (<code>f"... \'{email}\'"</code>) lets untrusted input rewrite the query itself. A <b>parameterized query</b> passes SQL structure and user data separately so the database treats input strictly as literal text.',
        example: 'cursor.execute(\n    "SELECT id, title FROM docs WHERE slug = %s",\n    (slug,)\n)',
        lead: 'Select any element to see why parameterization stops SQL injection:',
        tokens: [
          ['f"... \'{email}\'"', 'Unsafe string interpolation: quotes inside user input break out and inject SQL clauses.'],
          ['\' OR \'1\'=\'1', 'Classic SQLi payload making WHERE always evaluate to true, leaking every row.'],
          ['%s or ? placeholder', 'Parameter placeholder telling the DB driver to bind user input strictly as data, never SQL syntax.'],
          ['(email,) tuple', 'Passes the raw user value safely as the second argument to cursor.execute().']
        ],
        warmup: {
          q: 'Warmup (ungraded): Why do parameterized queries prevent SQL injection reliably?',
          options: [
            'The database compiles the SQL structure separately from parameter values, so input can never execute as SQL syntax.',
            'Parameterized queries automatically delete quotes from user passwords.'
          ],
          answer: 0,
          explain: 'Correct. Separating SQL syntax from bound data values prevents untrusted input from altering query logic.'
        },
        glossary: [
          ['SQL Injection (SQLi)', 'Vulnerability where untrusted input alters a SQL statement to leak or modify unauthorized data.'],
          ['Parameterized Query', 'Prepared statement using placeholders (%s or ?) with separate bound parameters.'],
          ['String Interpolation', 'Inserting variables directly into SQL text (f"..." or +) — unsafe for user input.']
        ],
        cta: 'Reproduce & Patch #114 →'
      },
      unlockMsg: 'SQL injection is closed and verified against attack and normal inputs. Next: fix a payment double-charge (Idempotency) & 429 rate-limit ticket (#115).',
      hints: [
        { ping: '[data-open="postman"]', text: 'Open Postman -> select "GET /users/search (SQLi)" and send the attack payload \' OR \'1\'=\'1 to reproduce the breach.' },
        { ping: '[data-open="vscode"]', text: 'Open src/user_search.py in VS Code. Remove the f-string query.' },
        { text: `Use cursor.execute("SELECT id, email FROM users WHERE email = %s", (email,)) (or ? placeholder), then verify both attacker (0 rows) and ${V.user.email} (1 row) in Postman.` }
      ],
      defense: [
        { q: 'Why is a parameterized query safer than stripping single quotes from user input manually?', options: ['Parameterization separates SQL grammar from data at the driver/DB layer, whereas manual escaping misses encoding and edge-case bypasses.', 'Single quotes are not valid in email addresses or names.', 'Parameterized queries encrypt the entire database table.'], answer: 0, wrong: ['', 'Names like O\'Connor legitimately contain apostrophes; manual filtering breaks valid data and misses bypasses.', 'Parameterization protects query parsing, separate from encryption.'], explain: 'Always rely on parameterized queries or ORM bindings instead of ad-hoc string sanitization.' },
        { q: 'Why did the attack string \' OR \'1\'=\'1 return every customer in the users table?', options: ['The injected OR \'1\'=\'1 clause evaluated true for every row after breaking out of the interpolated string literal.', 'SQL treats single quotes as wildcards like *.', 'cursor.execute() ignores WHERE clauses on SELECT.'], answer: 0, wrong: ['', 'Single quotes delimit string literals in SQL; breaking out let the attacker inject OR \'1\'=\'1.', 'WHERE ran normally — the injected condition simply matched every row.'], explain: 'Any tautology (1=1) injected via OR bypasses the intended WHERE filter completely.' }
      ]
    },
    {
      id: 14, code: '#115', short: 'Reliability', title: 'Double-Charge (Idempotency) & 429',
      pair: ['postman', 'vscode'],
      requester: { name: 'Maya', role: 'Customer Support & API · Hiring Bar', avatar: 'M', color: '#0284c7' },
      desc: 'Retrying POST /payments with the same Idempotency-Key charges customers twice, and rapid retries trigger HTTP 429. Reproduce in Postman, patch src/payments.py in VS Code, and handle customer comms cleanly.',
      concept: {
        title: 'Primer · API Idempotency Keys & HTTP 429 Rate Limits',
        analogy: 'Network retries happen constantly. An <b>Idempotency-Key</b> acts like a unique receipt number so retrying the same payment returns the original receipt instead of charging twice. <b>HTTP 429</b> signals rate limiting and includes a <b>Retry-After</b> wait time.',
        example: '# Parallel pattern (Refund idempotency — in prod back with Redis/Postgres UNIQUE, not a local dict!)\nif req_id in REFUND_CACHE:\n    return 200, REFUND_CACHE[req_id]\nresult = create_refund(req_id, cents)\nREFUND_CACHE[req_id] = result\nreturn 200, result',
        lead: 'Select any reliability concept to inspect how it prevents duplicate charges:',
        tokens: [
          ['Idempotency-Key', 'Client-generated unique ID per logical payment so retries never execute a second charge.'],
          ['PROCESSED_KEYS cache', 'Stores the first completed receipt by key and replays it cleanly on duplicate requests.'],
          ['429 Too Many Requests', 'Rate-limit response indicating too many calls in a short window — back off using Retry-After.'],
          ['Customer Update', 'Support engineers confirm facts, avoid guessing root causes, and provide an honest status update.']
        ],
        warmup: {
          q: 'Warmup (ungraded): A mobile client times out after sending POST /payments and retries with the same Idempotency-Key. What should the API do?',
          options: [
            'Return the original saved receipt (200 OK) without charging the card a second time.',
            'Create a second charge so both requests succeed independently.'
          ],
          answer: 0,
          explain: 'Correct. Idempotent payment endpoints replay the stored result for matching keys to prevent double-billing.'
        },
        glossary: [
          ['Idempotency', 'Property ensuring repeating the exact same request produces the same state change once, never twice.'],
          ['429 Too Many Requests', 'HTTP status enforcing rate limits; clients should wait per Retry-After with exponential backoff.'],
          ['Escalation Note', 'Concise engineering handoff containing request_id, reproduction steps, and observed impact.']
        ],
        cta: 'Inspect Payments & Patch #115 →'
      },
      unlockMsg: 'Duplicate charges eliminated and rate-limit handling verified. Next ticket: resolve an N+1 slow endpoint with SQL CTE & Window Functions (#116).',
      hints: [
        { ping: '[data-open="postman"]', text: 'Open Postman -> select "POST /payments (Idempotency)" and click Send twice with the same key to reproduce the duplicate charge.' },
        { ping: '[data-open="vscode"]', text: 'Open src/payments.py in VS Code. Check if key in PROCESSED_KEYS before creating a new charge, and store PROCESSED_KEYS[key] = receipt.' },
        { text: 'Re-send twice in Postman with the same key to verify 0 duplicate charges (idempotent replay), then complete defense in TeamChat.' }
      ],
      defense: [
        { q: 'Why do payment APIs require an Idempotency-Key on POST /payments (and why is an in-memory dict NOT enough across multiple containers)?', options: ['Safe retries return the first receipt instead of double-billing — and in multi-container prod, the key must live in shared Redis or a Postgres UNIQUE table with atomic locking.', 'Replaces the need for Authorization headers.', 'Prevents the server from returning HTTP 429.'], answer: 0, wrong: ['', 'Idempotency prevents duplicate writes; authentication is still enforced separately.', 'Rate limiting (429) is enforced independently of idempotency keys.'], explain: 'Idempotency keys make retries safe, and production services store them in shared Postgres UNIQUE / Redis so all replicas agree.' },
        { q: 'When an API returns HTTP 429 with Retry-After: 5, what should a well-behaved client do?', options: ['Wait at least 5 seconds (using backoff) before retrying instead of hammering the endpoint in a tight loop.', 'Immediately send 10 parallel requests to get through faster.', 'Treat 429 as a successful 200 OK response.'], answer: 0, wrong: ['', 'Tight retry loops create retry storms that worsen outages.', '429 means the request was rejected due to rate limiting, not processed.'], explain: 'Honoring Retry-After and exponential backoff protects both client reliability and server stability.' }
      ]
    },
    {
      id: 15, code: '#116', short: 'SQL Pro', title: 'Slow Endpoint (N+1) & SQL Window / CTE',
      pair: ['datadog', 'supabase'],
      requester: { name: 'Leo', role: 'SRE & Data · Hiring Bar', avatar: 'L', color: '#0d9488' },
      desc: 'Datadog flags GET /reports/latest-orders taking 3,840 ms due to an N+1 loop query. Replace it in Supabase Studio with one fast SQL query using WITH (CTE) and ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY order_id DESC).',
      concept: {
        title: 'Primer · N+1 Query Bottlenecks, CTEs (WITH) & Window Functions',
        analogy: 'An <b>N+1 query</b> runs 1 query to list users and then N separate queries in a loop — causing seconds of network latency. A <b>CTE (WITH)</b> plus <b>ROW_NUMBER() OVER (PARTITION BY ...)</b> ranks each user\'s orders inside Postgres in a single fast round-trip.',
        example: 'WITH ranked AS (\n  SELECT id, account_id,\n         ROW_NUMBER() OVER (PARTITION BY account_id ORDER BY id DESC) AS rn\n  FROM invoices\n)\nSELECT * FROM ranked WHERE rn = 1;',
        lead: 'Select any SQL performance concept to inspect how it eliminates N+1 latency:',
        tokens: [
          ['N+1 Queries', '1 parent query + N loop queries (101 round-trips = 3,840 ms) instead of 1 set-based query (14 ms).'],
          ['WITH ranked AS (...)', 'Common Table Expression (CTE): a readable named temporary result set scoped to one query.'],
          ['ROW_NUMBER() OVER (...)', 'Window function assigning rank 1, 2, 3... within each PARTITION BY group without collapsing rows.'],
          ['WHERE rn = 1', 'Selects only the single latest order per user cleanly in one query.']
        ],
        warmup: {
          q: 'Warmup (ungraded): Why does fetching 100 users and querying each user\'s latest order inside a Python for-loop cause severe latency?',
          options: [
            'It triggers 101 sequential database round-trips (N+1) instead of 1 set-based SQL query.',
            'Python for-loops cannot execute SQL queries.'
          ],
          answer: 0,
          explain: 'Correct. Network round-trip overhead multiplies linearly with N; consolidating into one CTE/window query fixes latency.'
        },
        glossary: [
          ['N+1 Query Problem', 'Performance anti-pattern executing 1 query to fetch N records followed by N individual queries in a loop.'],
          ['CTE (WITH)', 'Common Table Expression — named intermediate subquery improving readability and enabling filtering on window outputs.'],
          ['Window Function', 'Function like ROW_NUMBER(), RANK(), or LAG() computing values across partitions without GROUP BY collapse.']
        ],
        cta: 'Optimize #116 in Datadog & Supabase →'
      },
      unlockMsg: 'CTE query verified! Next up: #117 (Database Indexing & EXPLAIN ANALYZE) — diagnose a 412 ms full table scan and speed it up 980x.',
      hints: [
        { ping: '[data-open="datadog"]', text: 'Check Datadog (switch to orderflow-api or inspect the N+1 slow trace warning) and review src/order_report.py.' },
        { ping: '[data-open="supabase"]', text: 'Open Supabase Studio. Use the preloaded WITH ranked_orders CTE template.' },
        { text: 'Finish the query with SELECT order_id, user_id, status FROM ranked_orders WHERE rn = 1; and press Ctrl+Enter.' }
      ],
      defense: [
        { q: 'Why did replacing the Python loop with a single WITH + ROW_NUMBER() query cut latency from 3,840 ms to ~14 ms?', options: ['Eliminated 100 separate network round-trips (N+1) and let the database rank and filter all rows in one set-based execution.', 'CTE queries disable database security checks.', 'Window functions skip reading the orders table.'], answer: 0, wrong: ['', 'CTEs follow standard permissions; the speedup comes from eliminating N+1 round-trips.', 'The database still reads orders efficiently in one pass rather than N separate round-trips.'], explain: 'Set-based SQL eliminates N+1 round-trip latency and scales cleanly.' },
        { q: 'Why wrap ROW_NUMBER() inside a CTE (WITH ranked_orders AS ...) before filtering WHERE rn = 1?', options: ['Standard SQL evaluates WHERE before window functions, so a CTE lets the outer query filter on the computed rn column.', 'ROW_NUMBER() can only run inside a CTE, never in a plain SELECT.', 'CTEs automatically create permanent database tables.'], answer: 0, wrong: ['', 'ROW_NUMBER() runs in plain SELECTs, but you cannot reference its alias directly in the same query\'s WHERE clause.', 'CTEs exist only for the duration of that single statement.'], explain: 'CTEs make window-function filtering clean, readable, and standard across Postgres/SQL dialects.' }
      ]
    },
    {
      id: 16, code: '#117', short: 'DB Index', title: 'EXPLAIN ANALYZE & B-Tree Indexing',
      requester: { name: 'Ravi', role: 'Backend Lead', avatar: 'R', color: '#8b5cf6' },
      desc: `Customer order history queries (WHERE user_id = ${V.user.id}) take 412 ms on 120,000 rows. Inspect the query plan with EXPLAIN ANALYZE in Supabase, create a B-tree index on orders(user_id), and verify it switches from Seq Scan to Index Scan.`,
      pair: ['supabase', 'chat'],
      concept: {
        title: 'EXPLAIN ANALYZE, Seq Scan vs Index Scan & Safe Migrations',
        analogy: 'Reading a 120,000-row table without an index (Seq Scan) is like flipping every page of a phone book to find one name. A B-tree index is the alphabetical index in the back — Postgres jumps straight to the matching rows in <1 ms.',
        lead: 'Click each SQL clause to see how Postgres plans and indexes queries:',
        tokens: [
          ['EXPLAIN ANALYZE', 'Runs the query and shows the real execution plan, scan type, rows scanned, and milliseconds.'],
          ['Seq Scan', 'Sequential (full table) scan — reads every row because no matching index exists.'],
          ['CREATE INDEX', 'Builds a B-tree lookup structure on a filtered/joined column (e.g. orders(user_id)).'],
          ['Index Scan', 'Uses the B-tree index to jump directly to matching rows (980x faster on large tables).']
        ],
        example: `-- Parallel example (invoices table, NOT orders!)\n-- 1. Inspect slow plan:\nEXPLAIN ANALYZE SELECT id, total FROM invoices WHERE account_id = 12;\n\n-- 2. Add B-tree index on the filtered foreign key:\nCREATE INDEX idx_invoices_account_id ON invoices (account_id);\n\n-- 3. Re-run EXPLAIN ANALYZE to confirm Index Scan`,
        warmup: {
          q: 'EXPLAIN ANALYZE shows "Seq Scan on orders · Rows Removed by Filter: 119998 · Execution Time: 412 ms" for WHERE user_id = 42. Best first fix?',
          options: [
            'Add a B-tree index on orders(user_id) and re-verify with EXPLAIN ANALYZE.',
            'Delete 100,000 customer orders from production.'
          ],
          answer: 0,
          explain: 'Correct. Indexing the high-selectivity WHERE/JOIN foreign key turns O(N) Seq Scan into O(log N) Index Scan.'
        },
        glossary: [
          ['EXPLAIN ANALYZE', 'Postgres command that executes a query and reports the real query plan, scan operator, and timing.'],
          ['B-Tree Index', 'Balanced tree data structure enabling O(log N) lookups on equality (=) and range (<, >, BETWEEN) predicates.'],
          ['Additive Migration', 'Safe schema change (e.g. ADD COLUMN nullable or CREATE INDEX CONCURRENTLY) that does not break running code.']
        ],
        cta: 'Profile #117 in Supabase Studio →'
      },
      unlockMsg: 'Query plan cut from 412 ms to 0.42 ms! Next up: #118 (Multi-File Feature — JWT Expiry & Cursor Pagination).',
      hints: [
        { ping: '[data-open="supabase"]', text: 'Step 1: Run the preloaded EXPLAIN ANALYZE SELECT order_id, user_id, status FROM orders WHERE user_id = ...; to observe the 412 ms Seq Scan.' },
        { text: 'Step 2: Run CREATE INDEX idx_orders_user_id ON orders (user_id); in Supabase Studio.' },
        { text: 'Step 3: Re-run EXPLAIN ANALYZE SELECT order_id, user_id, status FROM orders WHERE user_id = ...; and confirm Index Scan (0.42 ms).' }
      ],
      defense: [
        { q: 'Why shouldn\'t you blindly add a B-tree index on every single column of a write-heavy table?', options: ['Every INSERT/UPDATE/DELETE must also maintain each index, increasing write latency and disk usage — index columns used in WHERE, JOIN, and ORDER BY.', 'Postgres allows at most one index per database.', 'Indexes break SELECT queries.'], answer: 0, wrong: ['', 'Postgres supports many indexes per table; the real tradeoff is write amplification and storage overhead.', 'Indexes speed up reads; the tradeoff is slower writes and extra storage.'], explain: 'Good engineers balance read speed against write amplification by indexing real query predicates.' },
        { q: 'When deploying a database schema change to a live production app with zero downtime, which migration pattern is safest?', options: ['Additive first (e.g. CREATE INDEX CONCURRENTLY / ADD COLUMN nullable), deploy new code, then clean up old columns later.', 'Drop and recreate the live production table during peak traffic.', 'Edit production columns manually without a migration script.'], answer: 0, wrong: ['', 'Dropping live tables causes immediate downtime and data loss.', 'Untracked manual edits cause schema drift across staging/prod and break rollbacks.'], explain: 'Expand-and-contract (additive-first) migrations keep old and new app instances compatible during deploys.' }
      ]
    },
    {
      id: 17, code: '#118', short: 'Multi-File', title: 'Multi-File Feature: JWT Expiry & Cursor Pagination',
      requester: { name: 'Sam', role: 'Senior Dev', avatar: 'S', color: '#2563eb' },
      desc: 'Final capstone across 3 files in VS Code: (1) src/auth.py accepts expired JWTs — enforce exp <= now -> 401; (2) src/orders_repo.py ignores cursor pagination — filter id > cursor before [:limit]; (3) tests/test_orders_api.py needs real regression tests for both. Run pytest -v in Terminal to verify!',
      pair: ['vscode', 'chat'],
      concept: {
        title: 'Multi-File Feature Delivery: JWT Expiry + Cursor Pagination',
        analogy: 'On Day 1, real work rarely lives in one line. A single feature touches auth (verify the cryptographic signature first via PyJWT `algorithms=["HS256"]`, then reject expired `exp <= now`), data access (cursor pagination `WHERE id > %s ORDER BY id ASC LIMIT %s` avoids OFFSET drift), and automated tests.',
        lead: 'Click each part of the 3-file feature to inspect how they connect:',
        tokens: [
          ['src/auth.py (JWT exp)', 'Reject tokens when not claims.get("exp") or claims["exp"] <= now -> return 401.'],
          ['src/orders_repo.py (Cursor)', 'Return [r for r in rows if r["id"] > cursor][:limit] instead of fragile OFFSET pagination.'],
          ['tests/test_orders_api.py', 'Add assertions verifying BOTH expired JWT (401) and cursor page 2!'],
          ['pytest -v', 'Run the integrated terminal test runner to verify all 3 files pass together.']
        ],
        example: `# Parallel example (invoices service — NOT orders!)\n# 1. auth check:\nif not claims.get("exp") or claims["exp"] <= now:\n    return 401, {"error": "token expired"}\n\n# 2. cursor pagination:\ndef list_invoices(rows, cursor=0, limit=2):\n    return [r for r in rows if r["id"] > cursor][:limit]\n\n# 3. pytest assertion:\ndef test_expired_and_cursor():\n    st, _ = verify_token({"sub": 1, "exp": 500}, 1000)\n    assert st == 401\n    assert [r["id"] for r in list_invoices([{"id":1},{"id":2},{"id":3}], cursor=1, limit=2)] == [2, 3]`,
        warmup: {
          q: 'Why do high-traffic APIs prefer cursor pagination (WHERE id > last_seen_id LIMIT 20) over OFFSET 20000?',
          options: [
            'OFFSET must scan and discard 20,000 rows and duplicates/skips items when new rows are inserted; cursor jumps straight via index.',
            'SQL does not support OFFSET.',
            'Cursor pagination disables authentication.'
          ],
          answer: 0,
          explain: 'Correct. Keyset/cursor pagination stays O(log N) at deep pages and remains stable under live writes.'
        },
        glossary: [
          ['JWT exp claim', 'Unix timestamp marking when a JSON Web Token expires; servers must always reject exp <= now with 401.'],
          ['Cursor / Keyset Pagination', 'Paginating with WHERE id > cursor LIMIT N instead of OFFSET so deep pages stay fast and consistent.'],
          ['Multi-File Regression Test', 'Test suite verifying auth, data layer, and edge cases together before opening a PR.']
        ],
        cta: 'Open #118 in VS Code →'
      },
      unlockMsg: 'All Chapter 4 Hiring Bar tickets complete! Next up: Chapter 5 · Modern Systems (#119 Node.js Async/Await, #120 Redis Caching, #121 Cloud IAM & S3).',
      hints: [
        { ping: '[data-open="vscode"]', text: 'File 1 (src/auth.py): Inside verify_jwt_claims(claims, now), check if not claims.get("exp") or claims["exp"] <= now: return 401, {"error": "token expired"}.' },
        { text: 'File 2 (src/orders_repo.py): In list_orders_page(rows, cursor=0, limit=2), return [r for r in rows if r["id"] > cursor][:limit].' },
        { text: 'File 3 (tests/test_orders_api.py): Add a test calling verify_jwt_claims with exp < now asserting 401, and a test calling list_orders_page with cursor=102 asserting the next page, then run pytest -v in Terminal.' }
      ],
      defense: [
        { q: 'Why must JWT expiry (exp) — AND cryptographic signatures — be verified on the backend server?', options: ['Attackers can forge unsigned tokens or replay stolen tokens via curl/Postman — always verify the JWT signature with an explicit algorithm (e.g. HS256/RS256) AND enforce exp <= now server-side.', 'Browsers cannot read timestamps.', 'Checking exp makes JSON smaller.'], answer: 0, wrong: ['', 'Clients can read timestamps, but any attacker can bypass the browser and forge or replay tokens directly.', 'Security enforcement belongs on the server, not payload size.'], explain: 'Never base64-decode untrusted JWT payloads without verifying the cryptographic signature AND exp/iss/aud server-side.' },
        { q: 'What breaks when a fast-moving orders feed uses LIMIT 20 OFFSET 20 instead of cursor pagination?', options: ['New orders inserted at the top shift row positions, causing page 2 to repeat items from page 1, and large offsets scan thousands of discarded rows.', 'OFFSET deletes rows after reading them.', 'OFFSET only works on strings.'], answer: 0, wrong: ['', 'OFFSET is read-only; the issue is row drift and O(offset) scan cost.', 'OFFSET works on any ordered query, but degrades and drifts on live feeds.'], explain: 'Keyset/cursor pagination avoids both O(offset) slowness and duplicate-item drift.' }
      ]
    },
    {
      id: 18, code: '#119', short: 'Node Async', title: 'Node.js Async/Await & Unhandled Rejections',
      requester: { name: 'Dev', role: 'Full-Stack Lead', avatar: 'D', color: '#16a34a' },
      desc: 'Our Node.js checkout worker returns totalCents: undefined on valid orders and crashes the process on upstream timeouts. Fix the missing await and unhandled Promise rejection in node/checkout_service.js, then run node --test in Terminal.',
      pair: ['vscode', 'chat'],
      concept: {
        title: 'Node.js Promises, await, try/catch & npm ci',
        analogy: 'Calling an async function without await hands you a restaurant buzzer (Promise { <pending> }) instead of the food. Reading buzzer.totalCents gives undefined — and if the kitchen throws an error with no try/catch, the whole Node process crashes.',
        lead: 'Click each Node.js pattern to see what happens at runtime:',
        tokens: [
          ['await fetchOrderAsync(id)', 'Pauses inside the async function until the Promise resolves to the actual order object.'],
          ['try { ... } catch (err)', 'Catches rejected Promises and returns a clean 502 error object instead of crashing Node.'],
          ['npm ci vs npm install', 'npm ci installs exact locked versions from package-lock.json cleanly in CI/prod builds.']
        ],
        example: `// Parallel example (billing worker — NOT checkout!)\nexport async function getInvoiceTotal(id, fetchInvoiceAsync) {\n  try {\n    const inv = await fetchInvoiceAsync(id);\n    return { ok: true, status: 200, id, cents: inv.cents };\n  } catch (err) {\n    return { ok: false, status: 502, error: err.message };\n  }\n}`,
        warmup: {
          q: 'const data = fetchUserAsync(42); console.log(data.email); prints undefined. Why?',
          options: [
            'Missing await — data is a pending Promise object, not the resolved user.',
            'JavaScript does not support .email properties.'
          ],
          answer: 0,
          explain: 'Without await, async functions immediately return a Promise wrapper, not the resolved value.'
        },
        glossary: [
          ['Promise / await', 'Represents an async result; await unwraps the resolved value inside an async function.'],
          ['UnhandledPromiseRejection', 'Occurs when an awaited/unhandled Promise rejects without a try/catch or .catch(), crashing Node.js.'],
          ['npm ci', 'Clean Install — deletes node_modules and installs exact versions from package-lock.json.']
        ],
        cta: 'Fix #119 in VS Code (Node.js) →'
      },
      unlockMsg: 'Node.js async worker passing! Next up: #120 (Redis Caching & Stale Cache Invalidation).',
      hints: [
        { ping: '[data-open="vscode"]', text: 'Open node/checkout_service.js in VS Code. Notice fetchOrderAsync(orderId) is missing await.' },
        { text: 'Wrap const order = await fetchOrderAsync(orderId); in try { ... } catch (err) { return { ok: false, status: 502, error: err.message }; }.' },
        { text: 'Click ▶ Run node --test (or type node --test in the bottom terminal) to verify both resolving and rejecting Promise tests pass.' }
      ],
      defense: [
        { q: 'Why do production CI pipelines run `npm ci` instead of `npm install`?', options: ['npm ci installs exact versions strictly from package-lock.json and fails fast if package.json drifted, guaranteeing reproducible builds.', 'npm ci skips installing dependencies.', 'npm install only works on macOS.'], answer: 0, wrong: ['', 'npm ci installs all locked dependencies cleanly.', 'npm install works on all OSes, but can mutate package-lock.json and cause drift.'], explain: 'Reproducible builds depend on lockfiles (`npm ci`) rather than floating ranges.' },
        { q: 'What happens in Node.js if an async handler calls an API without try/catch and the Promise rejects?', options: ['It triggers an UnhandledPromiseRejection that can crash the worker or hang the HTTP request instead of returning a clean 502.', 'Node automatically retries 5 times and returns 200 OK.', 'Promises cannot reject inside async functions.'], answer: 0, wrong: ['', 'Node does not auto-retry failed promises; unhandled rejections terminate modern Node processes.', 'Any thrown error or network failure rejects the Promise.'], explain: 'Always handle async errors at service boundaries and return explicit 5xx/fallback responses.' }
      ]
    },
    {
      id: 19, code: '#120', short: 'Redis Cache', title: 'Redis Cache-Aside & Stale Cache Invalidation',
      requester: { name: 'Maya', role: 'Support Lead', avatar: 'M', color: '#ec4899' },
      desc: `Customers upgrade to Pro in Postgres, yet GET /users/${V.user.id}/plan keeps returning "free" (X-Cache: HIT) indefinitely! Inspect src/plan_cache.py in VS Code: add a TTL on cache writes and invalidate the Redis key on upgrade, then verify in Postman.`,
      pair: ['postman', 'vscode'],
      concept: {
        title: 'Redis Cache-Aside, TTLs & Write Invalidation',
        analogy: 'Redis is a sticky note on your monitor so you don\'t walk to the filing cabinet (Postgres) every second. If someone updates the folder in the cabinet but forgets to rip off the sticky note (redis.delete), you keep reading the stale answer forever.',
        lead: 'Click each cache step to see the stale-read bug vs. the fix:',
        tokens: [
          ['redis.setex(key, 300, val)', 'Caches a value WITH a 300-second TTL so stale data can never live forever.'],
          ['redis.delete(f"plan:{id}")', 'Immediately evicts the old Redis key right after updating Postgres so the next GET reads fresh data.'],
          ['X-Cache: HIT vs MISS', 'HIT = served from RAM (~1 ms); MISS = fetched from Postgres and cached for next callers.']
        ],
        example: `# Parallel example (feature flags — NOT user plans!)\ndef get_flag(db, redis, org_id):\n    key = f"flag:{org_id}"\n    cached = redis.get(key)\n    if cached:\n        return cached, "HIT"\n    val = db.get_flag(org_id)\n    redis.setex(key, 300, val)\n    return val, "MISS"\n\ndef set_flag(db, redis, org_id, val):\n    db.update_flag(org_id, val)\n    redis.delete(f"flag:{org_id}")`,
        warmup: {
          q: 'A user upgrades to Pro in Postgres, but the app still shows Free until Redis restarts. Root cause?',
          options: [
            'The write endpoint updated Postgres without invalidating (deleting) the cached Redis key, and the key had no TTL.',
            'Postgres cannot store the word "pro".'
          ],
          answer: 0,
          explain: 'Cache-aside requires evicting (or updating) the cache key on writes plus bounding keys with a TTL.'
        },
        glossary: [
          ['Cache-Aside (Lazy Loading)', 'App checks Redis first; on MISS it queries DB, writes to Redis with a TTL, and returns.'],
          ['TTL (Time-To-Live)', 'Expiration timer in seconds (setex / ex=300) preventing unbounded memory growth and permanent stale reads.'],
          ['Cache Invalidation', 'Deleting stale cache keys (redis.delete) whenever the underlying database row changes.']
        ],
        cta: 'Debug #120 in Postman & VS Code →'
      },
      unlockMsg: 'Stale Redis cache eliminated! Next ticket: #121 (Cloud IAM & S3 403 AccessDenied).',
      hints: [
        { ping: '[data-open="postman"]', text: 'In Postman (left), click GET /users/plan -> Upgrade to Pro -> GET /users/plan again to reproduce the stale "free" (X-Cache: HIT) bug.' },
        { text: 'In VS Code (src/plan_cache.py): change redis.set(key, plan) to redis.setex(key, 300, plan) (or ex=300).' },
        { text: 'In upgrade_user_plan, add redis.delete(f"plan:{user_id}") right after db.update_plan(...), then re-test Upgrade + GET in Postman.' }
      ],
      defense: [
        { q: 'Why do production teams BOTH invalidate the Redis key on write AND attach a TTL (e.g. 300s)?', options: ['Invalidation makes updates visible immediately; TTL acts as a safety net against missed writes and prevents Redis memory exhaustion.', 'TTL makes Redis slower than disk.', 'You can never delete keys in Redis.'], answer: 0, wrong: ['', 'TTL metadata is negligible and protects memory.', 'redis.delete(key) deletes keys in O(1) time.'], explain: 'Write invalidation gives instant freshness; TTL guarantees bounded staleness and memory safety.' },
        { q: 'When a support ticket says "my account upgrade didn\'t take effect even though billing succeeded," what should you check?', options: ['Verify the DB row AND check for stale Redis/CDN caches or stale JWT claims before asking engineering to re-bill.', 'Immediately charge the customer a second time.', 'Tell the customer to reinstall Windows.'], answer: 0, wrong: ['', 'Never double-bill when DB/cache staleness explains the symptom.', 'Server-side Redis/JWT staleness is unaffected by client OS reinstalls.'], explain: 'Distinguishing stale cache/token state from failed writes is a top Support & Backend skill.' }
      ]
    },
    {
      id: 20, code: '#121', short: 'Cloud IAM', title: 'Cloud IAM Policy & S3 403 AccessDenied',
      requester: { name: 'Leo', role: 'Ops / Cloud Eng', avatar: 'L', color: '#0ea5e9' },
      desc: 'Invoice PDF downloads return AWS 403 AccessDenied! Inspect infra/s3_policy.json in VS Code: fix the conflicting IAM rule and grant least-privilege s3:GetObject ONLY on arn:aws:s3:::orderflow-invoices/receipts/* (no wildcards *), then verify in Postman.',
      pair: ['postman', 'vscode'],
      concept: {
        title: 'Cloud IAM Evaluation: Explicit Deny vs Least-Privilege Allow',
        analogy: 'Cloud IAM works like a building badge scanner: by default every door is locked (Implicit Deny). One explicit "DENY" rule overrides 100 "ALLOW" rules — and handing out a master key ("*") fails security review.',
        lead: 'Click each AWS IAM field to see how cloud permissions evaluate:',
        tokens: [
          ['Effect: Deny > Allow', 'Any matching explicit Deny ALWAYS wins over any Allow statement in AWS/GCP IAM.'],
          ['Action: "s3:GetObject"', 'Exact read permission for downloading files (s3:ListBucket only lists filenames!).'],
          ['Least-Privilege Resource', 'Scope to "arn:aws:s3:::orderflow-invoices/receipts/*", never "*".']
        ],
        example: `// Parallel example (exports bucket — NOT orderflow-invoices!)\n{\n  "Version": "2012-10-17",\n  "Statement": [\n    {\n      "Sid": "ReadExportsOnly",\n      "Effect": "Allow",\n      "Action": "s3:GetObject",\n      "Resource": "arn:aws:s3:::acme-reports/monthly/*"\n    }\n  ]\n}`,
        warmup: {
          q: 'An IAM role has Statement 1: Allow s3:GetObject and Statement 2: Deny s3:GetObject on the same bucket. Result?',
          options: [
            '403 AccessDenied — an explicit Deny always overrides Allow in IAM.',
            '200 OK — Allow overrides Deny.'
          ],
          answer: 0,
          explain: 'AWS IAM evaluation order: Explicit Deny -> Explicit Allow -> Default Implicit Deny.'
        },
        glossary: [
          ['Explicit Deny', 'An IAM Deny statement matching the request; overrides every Allow rule unconditionally.'],
          ['Principle of Least Privilege', 'Grant only the exact Action and Resource prefix required — never Action:"*" or Resource:"*".'],
          ['Presigned URL / IAM Role', 'Short-lived credential mechanism avoiding hardcoded AWS_SECRET_ACCESS_KEY strings in code.']
        ],
        cta: 'Fix #121 in Postman & VS Code →'
      },
      unlockMsg: 'Least-privilege S3 IAM verified! Next: #122 (React State, Immutability & useEffect Loops).',
      hints: [
        { ping: '[data-open="postman"]', text: 'Click Send in Postman (left) to reproduce the AWS S3 403 AccessDenied error on GET /invoices/inv-402.pdf.' },
        { text: 'Open infra/s3_policy.json in VS Code: remove the LegacyTempDeny statement (Explicit Deny always wins!).' },
        { text: 'Change Action in AllowInvoicesRead from "s3:ListBucket" to "s3:GetObject" (keeping Resource scoped to "arn:aws:s3:::orderflow-invoices/receipts/*" — no "*") and re-test in Postman.' }
      ],
      defense: [
        { q: 'Why did the S3 download fail with 403 AccessDenied even after adding s3:GetObject to the Allow statement if the Deny statement stayed?', options: ['In AWS IAM, an explicit Deny always overrides every Allow statement.', 'JSON files only read the second statement.', 'S3 does not support HTTPS downloads.'], answer: 0, wrong: ['', 'IAM evaluates ALL applicable statements; explicit Deny always wins.', 'S3 serves downloads over HTTPS via presigned URLs or IAM roles.'], explain: 'Always check for explicit Denies (including SCPs and bucket policies) when debugging 403 AccessDenied.' },
        { q: 'Why did the security audit reject "Action": "s3:*" and "Resource": "*" even though it made downloads work?', options: ['Wildcard permissions violate least privilege — a compromised app could delete or exfiltrate every bucket in the account.', 'AWS rejects JSON containing asterisks.', 'Wildcards slow down S3 download speeds.'], answer: 0, wrong: ['', 'AWS syntax permits wildcards, which is why human/CI least-privilege review is critical.', 'Least privilege is about blast radius, not throughput.'], explain: 'Scope IAM policies to exact actions (s3:GetObject) and bucket prefixes.' }
      ]
    },
    {
      id: 21, code: '#122', short: 'React Hooks', title: 'React useEffect Infinite Loop & Immutable State',
      requester: { name: 'Maya', role: 'Frontend / Support', avatar: 'M', color: '#ec4899' },
      desc: 'The React CartPanel component is hammering /api/orders in an infinite loop on every render AND clicking "Add Item" never updates the UI! Open web/CartPanel.js in VS Code: fix the useEffect dependency array and replace direct array mutation with an immutable update, then run node --test.',
      pair: ['chat', 'vscode'],
      concept: {
        title: 'React useEffect Dependency Arrays & Immutable State Updates',
        analogy: 'React checks whether state changed by comparing object addresses (Object.is). Mutating items.push(x) edits the same box so React thinks nothing changed; omitting [] from useEffect tells React to re-fetch after EVERY single render, creating an infinite loop.',
        lead: 'Click each React hook pattern to see the bug vs. the fix:',
        tokens: [
          ['useEffect(() => {...}, [])', 'Empty dependency array `[]` runs the initial fetch ONCE on mount instead of after every render.'],
          ['setItems(prev => [...prev, item])', 'Creates a NEW array reference so React detects the change and re-renders cleanly.'],
          ['Never items.push()', 'Mutating state in place keeps the same reference (`Object.is(old, next) === true`), causing React to skip rendering!']
        ],
        example: `// Parallel React pattern (in real JSX components, also pass AbortController cleanup & key={a.id}!)\nexport function AlertsPanel({ loadAlerts }) {\n  const [alerts, setAlerts] = useState([]);\n  useEffect(() => {\n    const ctrl = new AbortController();\n    loadAlerts(ctrl.signal).then(rows => setAlerts(rows));\n    return () => ctrl.abort(); // cleanup prevents stale setState on unmount\n  }, []);\n  const addAlert = msg => setAlerts(prev => [...prev, msg]);\n  return <ul>{alerts.map(a => <li key={a.id}>{a.text}</li>)}</ul>;\n}`,
        warmup: {
          q: 'Why did clicking Add Item leave the React UI frozen when addItem ran `items.push(newItem); setItems(items);`?',
          options: [
            'React compares state references with Object.is — mutating the existing array passes the exact same reference, so React bails out of re-rendering.',
            'JavaScript arrays do not have a .push() method.'
          ],
          answer: 0,
          explain: 'Always pass a new array/object reference (e.g. `[...items, newItem]`) to React state setters.'
        },
        glossary: [
          ['Dependency Array ([])', '2nd argument to useEffect controlling when the effect re-runs (`[]` = mount only; `[id]` = when id changes; omitted = EVERY render!).'],
          ['Immutable State Update', 'Creating a new array/object copy (`[...prev, item]`, `{ ...user, name }`) instead of mutating state in place.'],
          ['Re-render Bailout', 'React skips re-rendering when `Object.is(prevState, nextState)` is true.']
        ],
        cta: 'Fix #122 in VS Code (React) →'
      },
      unlockMsg: 'React hooks & immutable state verified! Next: #123 (Express/REST Middleware Order & Auth Guard).',
      hints: [
        { ping: '[data-open="vscode"]', text: 'Open web/CartPanel.js in VS Code. Look at useEffect(() => { ... }); — it is missing its 2nd argument `[]`.' },
        { text: 'Change `useEffect(() => { fetchOrders().then(data => setItems(data)); });` to end with `, []);`.' },
        { text: 'Replace `items.push(newItem); setItems(items);` with `setItems(prev => [...prev, newItem]);` (or `setItems([...items, newItem]);`), then click ▶ Run React Tests.' }
      ],
      defense: [
        { q: 'Why does omitting the dependency array on `useEffect(() => { fetch().then(setData); })` cause an infinite network loop?', options: ['Calling setData triggers a re-render, and without `[]` React runs useEffect again after every render — calling fetch() endlessly.', 'React bans fetch() inside components.', 'useEffect only runs when a browser tab closes.'], answer: 0, wrong: ['', 'fetch() inside useEffect with proper deps (or React Query) is standard.', 'Without a dependency array, useEffect fires after every single render.'], explain: 'Always pass an explicit dependency array (`[]` for mount-only) to prevent infinite render-fetch loops.' },
        { q: 'Why should React state updates use `setItems(prev => [...prev, item])` instead of `items.push(item); setItems(items)`?', options: ['Spread syntax creates a new array reference so React detects the change (Object.is) and avoids stale closures when updates batch.', 'push() deletes all earlier items.', 'Spread syntax makes the array read-only in SQL.'], answer: 0, wrong: ['', 'push() mutates the existing array in place without creating a new reference.', 'React state lives in browser memory, not SQL.'], explain: 'Immutable updates guarantee predictable re-renders and prevent subtle mutation bugs.' }
      ]
    },
    {
      id: 22, code: '#123', short: 'Express MW', title: 'REST Middleware Order & Auth Short-Circuit',
      requester: { name: 'Ravi', role: 'Staff Backend Eng', avatar: 'R', color: '#f59e0b' },
      desc: 'Unauthenticated POST /api/orders requests are leaking through AND throwing `ERR_HTTP_HEADERS_SENT` / `TypeError: Cannot read properties of undefined (reading item)`! Open node/api_router.js in VS Code: fix the middleware registration order AND add the missing `return` in requireAuth, then run node --test.',
      pair: ['chat', 'vscode'],
      concept: {
        title: 'Express / REST Middleware Pipeline Order & Early Return',
        analogy: 'Middleware is airport security BEFORE the boarding gate. If you put security (`app.use(requireAuth)`) and baggage scanning (`app.use(jsonParser)`) AFTER the boarding gate (`app.post(...)`), passengers walk straight onto the plane unscreened — and forgetting `return` after rejecting someone at security lets them keep walking to the gate anyway!',
        lead: 'Click each middleware rule to see why order & early return matter:',
        tokens: [
          ['app.use(jsonParser) FIRST', 'Must run BEFORE routes so `req.body` is parsed before handlers read `req.body.item`.'],
          ['app.use(requireAuth) BEFORE routes', 'Protects every route registered below it; mounting after `app.post(...)` leaves the route open!'],
          ['return res.status(401).json(...)', '`return` stops execution immediately so `next()` never fires after sending a 401 (`ERR_HTTP_HEADERS_SENT`).']
        ],
        example: `// Parallel example (Billing router — NOT Orders router!)\nexport function checkAdmin(req, res, next) {\n  if (!req.headers["x-admin"]) {\n    return res.status(401).json({ error: "unauthorized" });\n  }\n  req.admin = true;\n  next();\n}\n\nexport function buildBillingApp(app, jsonParser) {\n  app.use(jsonParser);\n  app.use(checkAdmin);\n  app.post("/api/refunds", (req, res) => {\n    res.status(201).json({ ok: true, id: req.body.id });\n  });\n  return app;\n}`,
        warmup: {
          q: 'In Express, why does `if (!token) { res.status(401).json(...); } next();` crash with `ERR_HTTP_HEADERS_SENT`?',
          options: [
            'Without `return`, JavaScript keeps executing and calls `next()`, so the downstream route tries to send a second response!',
            'Express forbids status code 401 inside middleware.'
          ],
          answer: 0,
          explain: '`res.status(401).json(...)` does NOT exit the function by itself — always `return` when short-circuiting middleware.'
        },
        glossary: [
          ['Middleware Pipeline', 'Chain of `(req, res, next)` functions executed strictly in top-to-bottom registration order.'],
          ['Short-Circuit (`return`)', 'Returning immediately after sending an error response so `next()` is never called.'],
          ['ERR_HTTP_HEADERS_SENT', 'Classic Node/Express crash when two handlers try to send HTTP responses for the same request.']
        ],
        cta: 'Fix #123 in VS Code (Express) →'
      },
      unlockMsg: 'Express middleware pipeline secured! Next ticket: #124 (Safe Zero-Downtime SQL Schema Migrations).',
      hints: [
        { ping: '[data-open="vscode"]', text: 'Open node/api_router.js in VS Code. Look at two bugs: `requireAuth` lacks `return` before `res.status(401)...`, and `app.use(...)` is below `app.post(...)`.' },
        { text: 'In `requireAuth`: change `res.status(401).json({ error: "unauthorized" });` to `return res.status(401).json({ error: "unauthorized" });`.' },
        { text: 'In `buildOrdersApp`: move `app.use(jsonParser);` and `app.use(requireAuth);` ABOVE `app.post("/api/orders", ...)`, then click ▶ Run Middleware Tests.' }
      ],
      defense: [
        { q: 'Why was `req.body` undefined inside `app.post("/api/orders", ...)` before your fix?', options: ['`app.use(jsonParser)` was registered AFTER `app.post(...)`, so the route executed before the JSON body parser middleware ever ran.', 'Express only parses bodies on GET requests.', 'JSON bodies require WebSockets.'], answer: 0, wrong: ['', 'GET requests rarely carry bodies; POST/PUT/PATCH rely on body-parser middleware registered before routes.', 'Standard HTTP POST parses JSON via `express.json()` middleware.'], explain: 'Express executes middleware and routes strictly in the order they are registered.' },
        { q: 'What security + runtime bug happens if auth middleware sends 401 without `return` before calling `next()`?', options: ['Execution falls through to `next()`, running the protected route (leaking/mutating data) AND crashing with `ERR_HTTP_HEADERS_SENT`.', 'Node automatically cancels `next()` on 401.', 'It only affects static CSS files.'], answer: 0, wrong: ['', 'Node/Express does NOT auto-return after `res.json()`; `next()` will still execute.', 'Any route behind that middleware is exposed.'], explain: 'Always `return res.status(401).json(...)` in auth guards so execution stops immediately.' }
      ]
    },
    {
      id: 23, code: '#124', short: 'DB Migration', title: 'Safe Zero-Downtime SQL Schema Migration',
      requester: { name: 'Leo', role: 'Ops / DB Eng', avatar: 'L', color: '#0ea5e9' },
      desc: 'Deploying migrations/004_add_phone.sql crashed staging! Adding `NOT NULL` with no default fails on the 4 existing rows in `users`. Open migrations/004_add_phone.sql in VS Code, make the migration backward-compatible without dropping data, and test it on a populated SQLite database.',
      pair: ['chat', 'vscode'],
      concept: {
        title: 'Zero-Downtime Database Schema Migrations (Expand & Contract)',
        analogy: 'You cannot rebuild a highway bridge while cars are driving on it by demolishing it (`DROP TABLE`). Adding a new required column (`NOT NULL`) with no `DEFAULT` fails immediately because existing rows have nothing to put in that column — always add nullable or include a safe `DEFAULT`.',
        lead: 'Click each migration safety rule to avoid production deploy crashes:',
        tokens: [
          ['ADD COLUMN ... DEFAULT \'\'', 'Provides a safe value for every existing row so `NOT NULL` succeeds without failing on populated tables.'],
          ['Nullable First (Expand)', 'Alternatively add `phone TEXT` (nullable), backfill rows in batches, then enforce `NOT NULL` later.'],
          ['Never DROP TABLE', 'Production migrations must preserve existing customer rows — never drop/recreate live tables!']
        ],
        example: `-- Parallel example (adding region to populated accounts table)\nALTER TABLE accounts ADD COLUMN region TEXT NOT NULL DEFAULT 'us-east';\n-- Or nullable-first expand step:\n-- ALTER TABLE accounts ADD COLUMN region TEXT;`,
        warmup: {
          q: 'Why does `ALTER TABLE users ADD COLUMN phone TEXT NOT NULL;` fail on a live database with 10,000 existing users?',
          options: [
            'Existing rows have NULL for the new column, violating NOT NULL unless you provide a DEFAULT value (or add it nullable first).',
            'SQL forbids adding columns after table creation.'
          ],
          answer: 0,
          explain: 'Always make schema migrations backward-compatible: supply a safe DEFAULT or expand nullable first.'
        },
        glossary: [
          ['Schema Migration', 'Versioned SQL script (`004_add_phone.sql`) that evolves database tables safely across environments.'],
          ['Expand & Contract Pattern', 'Add new column nullable/with default -> deploy app code -> backfill -> enforce constraints later (zero downtime).'],
          ['Backward-Compatible DDL', 'A schema change that won\'t break existing rows or currently-running app servers during rolling deploys.']
        ],
        cta: 'Fix #124 in VS Code (SQL Migration) →'
      },
      unlockMsg: 'Zero-downtime SQL migration verified! Final ticket: #125 (TypeScript Interfaces, Strict Nulls & Discriminated Unions).',
      hints: [
        { ping: '[data-open="vscode"]', text: 'Open migrations/004_add_phone.sql in VS Code and click ▶ Test Migration on Populated DB to see the real SQLite OperationalError.' },
        { text: 'Change `ALTER TABLE users ADD COLUMN phone TEXT NOT NULL;` to include `DEFAULT \'\'` (e.g. `ALTER TABLE users ADD COLUMN phone TEXT NOT NULL DEFAULT \'\';`) — or remove `NOT NULL`.' },
        { text: 'Click ▶ Test Migration on Populated DB to confirm `phone` is added AND all 4 existing rows are preserved cleanly.' }
      ],
      defense: [
        { q: 'Why did `ALTER TABLE users ADD COLUMN phone TEXT NOT NULL;` pass on an empty dev DB but crash in staging/production?', options: ['An empty table has 0 rows to violate NOT NULL, whereas production has existing rows that have no value unless a DEFAULT is provided.', 'Staging databases reject all TEXT columns.', 'SQLite and Postgres ignore NOT NULL in production.'], answer: 0, wrong: ['', 'TEXT columns are standard; the crash is specifically NOT NULL without a DEFAULT on populated rows.', 'Production databases strictly enforce NOT NULL constraints.'], explain: 'Always test migrations against a populated database snapshot, not an empty dev table.' },
        { q: 'Why do production teams use the Expand & Contract pattern (add nullable/default first, deploy code, then tighten) instead of destructive edits?', options: ['During rolling deploys old and new app containers run simultaneously — additive changes keep both versions working (and in Postgres, set `lock_timeout` so `ALTER TABLE` ACCESS EXCLUSIVE locks never queue up traffic).', 'It deletes old customer rows to save RAM.', 'SQL does not support transactions.'], answer: 0, wrong: ['', 'Expand & Contract preserves 100% of customer data safely.', 'Rolling deploys need schema compatibility across both old and new code versions.'], explain: 'Backward-compatible additive migrations + short `lock_timeout` prevent outages during rolling deployments.' }
      ]
    },
    {
      id: 24, code: '#125', short: 'TypeScript', title: 'TypeScript Interfaces, Optional Narrowing & Unions',
      requester: { name: 'Ravi', role: 'Staff Full-Stack Eng', avatar: 'R', color: '#f59e0b' },
      desc: 'Billing totals crashed in production with `TypeError: Cannot read properties of undefined (reading percent)` AND counted refunded orders as revenue because `netPaidCents(order: any)` bypassed TypeScript! Open ts/order_total.ts in VS Code: replace `any` with `OrderInput`, narrow `status === "paid"`, safely handle optional `discount?`, and run native Node TypeScript tests.',
      pair: ['chat', 'vscode'],
      concept: {
        title: 'TypeScript Strict Types, Optional Chaining (`?.`) & Discriminated Unions',
        analogy: 'Typing a parameter as `any` is like unplugging the smoke detector so it stops beeping — the bug still burns down prod. Typing `order: OrderInput` forces you to handle optional fields (`discount?.percent ?? 0`) and union states (`"paid" | "refunded" | "pending"`) before code ever ships.',
        lead: 'Click each TypeScript safety rule to see how it stops production crashes:',
        tokens: [
          ['order: OrderInput', 'Replaces `any` with the strict `interface OrderInput` contract so typos and missing checks are caught.'],
          ['order.discount?.percent ?? 0', 'Optional chaining (`?.`) + nullish coalescing (`?? 0`) prevents `TypeError` when `discount?` is undefined.'],
          ['if (order.status !== "paid") return 0;', 'Narrows the `"paid" | "refunded" | "pending"` union so only paid orders count toward net revenue.']
        ],
        example: `// Parallel True Discriminated Union (different payload fields per status!)\nexport interface Fee { rate: number; }\nexport type Invoice =\n  | { state: "settled"; amountCents: number; fee?: Fee }\n  | { state: "void"; voidedAt: string };\n\nexport function netPayout(inv: Invoice): number {\n  if (inv.state !== "settled") return 0;\n  const feeRate = inv.fee?.rate ?? 0;\n  return Math.round(inv.amountCents * (1 - feeRate / 100));\n}`,
        warmup: {
          q: 'Why does `const pct = order.discount?.percent ?? 0;` beat `order.discount.percent || 0` in strict TypeScript?',
          options: [
            '`?.` safely short-circuits to `undefined` when `discount` is missing (avoiding TypeError), and `?? 0` only falls back on null/undefined (preserving 0).',
            'TypeScript forbids the `||` operator completely.'
          ],
          answer: 0,
          explain: 'Always pair optional chaining (`?.`) with nullish coalescing (`??`) for optional interface properties.'
        },
        glossary: [
          ['interface / type', 'Compile-time shape contract describing required fields, optional fields (`?`), and allowed literal values.'],
          ['Optional Chaining (`?.`) & `??`', 'Safely reads nested optional fields and supplies a fallback only when null or undefined.'],
          ['Discriminated Union', 'A union of exact literal states (`"paid" | "refunded" | "pending"`) narrowed with `if`/`switch` checks.']
        ],
        cta: 'Fix #125 in VS Code (TypeScript) →'
      },
      unlockMsg: 'All 25/25 OrderFlow tickets across all 5 Chapters are complete! Open Shift Debrief to export your STAR Interview Sheet and test yourself in Cold DSA + 15m Mock Screen.',
      hints: [
        { ping: '[data-open="vscode"]', text: 'Open ts/order_total.ts in VS Code. First replace `order: any` with `order: OrderInput`.' },
        { text: 'Add `if (order.status !== "paid") return 0;` at the top of `netPaidCents` so refunded/pending orders return 0.' },
        { text: 'Change `const pct = order.discount.percent;` to `const pct = order.discount?.percent ?? 0;` and click ▶ Run TypeScript Tests.' }
      ],
      defense: [
        { q: 'Why do engineering teams ban `: any` in TypeScript code reviews (and enforce `strict: true` in `tsconfig.json`)?', options: ['`any` disables TypeScript type checking for that value, letting undefined property access and invalid union states slip straight into production crashes.', '`any` makes JavaScript run 10× slower at runtime.', '`any` is only valid in Python.'], answer: 0, wrong: ['', 'Types are erased at runtime; the danger of `any` is losing compile-time bug detection.', '`any` is a TypeScript escape hatch that should be avoided in favor of explicit interfaces or `unknown`.'], explain: 'Use strict interfaces or `unknown` (which forces narrowing) instead of `any`.' },
        { q: 'What is the difference between `??` (nullish coalescing) and `||` (logical OR) when providing defaults in TypeScript/JavaScript?', options: ['`??` only falls back when the left side is `null` or `undefined` (keeping valid `0` or `""`), whereas `||` overwrites falsy values like `0` or `false`.', 'They are 100% identical in every case.', '`??` only works inside SQL queries.'], answer: 0, wrong: ['', 'For `0 || 10`, `||` returns `10`, while `0 ?? 10` preserves `0`.', '`??` is standard ES2020 JavaScript and TypeScript syntax.'], explain: 'Prefer `??` for numeric/boolean defaults so `0` and `false` aren\'t accidentally overwritten.' }
      ]
    }
  ];

  const MISSION_SLUGS = ['setup', 'build', 'author', 'docker', 'api', 'sql', 'pr', 'oncall', 'authz', 'incident', 'devtools', 'secrets', 'ci', 'sqli', 'idempotency', 'perf', 'dbindex', 'multifile', 'node_async', 'redis_cache', 'cloud_iam', 'react_hooks', 'express_mw', 'db_migration', 'ts_types'];
  MISSIONS.forEach((m, i) => { m.slug = MISSION_SLUGS[i] || ('m' + i); });

  // ADHD Spaced-Repetition Cold-Recall Cards (linked by mission index)
  const RECALL_CARDS = [
    { m: 0, tag: 'Git Branch', q: 'Cold Recall (#101): Command to create and switch to a new branch named fix/cart?', check: s => /^git\s+(?:switch\s+-c|checkout\s+-b)\s+fix\/cart$/i.test(s.trim().replace(/\s+/g, ' ')), ans: 'git switch -c fix/cart' },
    { m: 1, tag: 'Docker Build', q: 'Cold Recall (#102): Command to build a Docker image tagged local/api from the current folder?', check: s => /^docker\s+build\s+-t\s+local\/api\s+\.$/i.test(s.trim().replace(/\s+/g, ' ')), ans: 'docker build -t local/api .' },
    { m: 3, tag: 'Docker Ports', q: 'Cold Recall (#104): Laptop port 8080 is busy; container listens on 8080. Write the HOST:CONTAINER mapping for host 8081:', check: s => /^["']?8081:8080["']?$/.test(s.trim()), ans: '8081:8080' },
    { m: 4, tag: 'HTTP Status', q: 'Cold Recall (#105): Which 3-digit HTTP status code means valid JSON syntax but failed field validation (e.g. string instead of int)?', check: s => /^422\b/.test(s.trim()), ans: '422' },
    { m: 5, tag: 'Safe SQL', q: 'Cold Recall (#106): Write a safe UPDATE to set locked = false ONLY for user id 42:', check: s => /^update\s+users\s+set\s+locked\s*=\s*false\s+where\s+id\s*=\s*42\s*;?$/i.test(s.trim().replace(/\s+/g, ' ')), ans: 'UPDATE users SET locked = false WHERE id = 42;' },
    { m: 6, tag: 'Python Bug', q: 'Cold Recall (#107): What default value should replace items=[] in def add_item(item, items=[]):?', check: s => /^(?:items\s*=\s*)?None$/.test(s.trim()), ans: 'items=None' },
    { m: 8, tag: 'Authz 403', q: 'Cold Recall (#109): Logged-in user Maya requests Leo\'s private order. Which 3-digit HTTP status code must the server return?', check: s => /^403\b/.test(s.trim()), ans: '403' },
    { m: 9, tag: 'Prod Revert', q: 'Cold Recall (#110): Safe Git command to undo bad commit c92a1e already pushed to shared main?', check: s => /^git\s+revert\s+c92a1e$/i.test(s.trim().replace(/\s+/g, ' ')), ans: 'git revert c92a1e' },
    { m: 13, tag: 'SQLi Fix', q: 'Cold Recall (#114): What placeholder prevents SQL injection in Python psycopg2 cursor.execute("... WHERE email = ?", (email,))?', check: s => /^(?:%s|\?|\$1)$/.test(s.trim()), ans: '%s (or ? in sqlite3)' },
    { m: 16, tag: 'DB Index', q: 'Cold Recall (#117): Write SQL to create an index named idx_orders_uid on orders(user_id):', check: s => /^create\s+index\s+idx_orders_uid\s+on\s+orders\s*\(\s*user_id\s*\)\s*;?$/i.test(s.trim().replace(/\s+/g, ' ')), ans: 'CREATE INDEX idx_orders_uid ON orders (user_id);' },
    { m: 18, tag: 'Node CI', q: 'Cold Recall (#119): Which npm command installs exact locked dependencies from package-lock.json in CI?', check: s => /^npm\s+ci$/i.test(s.trim().replace(/\s+/g, ' ')), ans: 'npm ci' },
    { m: 19, tag: 'Redis Cache', q: 'Cold Recall (#120): What Redis operation removes a stale cache key right after a Postgres UPDATE?', check: s => /^(?:redis\.)?(?:del|delete)\b/i.test(s.trim()), ans: 'redis.delete(key) / DEL' },
    { m: 20, tag: 'Cloud IAM', q: 'Cold Recall (#121): In AWS IAM, if one statement says Allow and another says Deny on the same resource, which wins?', check: s => /\bdeny\b/i.test(s.trim()), ans: 'Explicit Deny always wins' },
    { m: 21, tag: 'React Hooks', q: 'Cold Recall (#122): What 2nd argument do you pass to useEffect(() => { ... }, ___) so an API fetch runs ONLY once on mount?', check: s => /^\[\s*\]$/.test(s.trim()), ans: '[]' },
    { m: 22, tag: 'Express MW', q: 'Cold Recall (#123): What JavaScript keyword before `res.status(401).json(...)` stops middleware from falling through to `next()`?', check: s => /^return\b/i.test(s.trim()), ans: 'return' },
    { m: 23, tag: 'DB Migration', q: 'Cold Recall (#124): What SQL keyword lets `ALTER TABLE users ADD COLUMN phone TEXT NOT NULL ___ \'\'` succeed on populated rows?', check: s => /^default\b/i.test(s.trim()), ans: "DEFAULT ''" },
    { m: 24, tag: 'TypeScript', q: 'Cold Recall (#125): Write the safe TypeScript expression to read optional `order.discount?.percent` defaulting to `0` ONLY when null/undefined:', check: s => /^order\.discount\?\.percent\s*\?\?\s*0$/.test(s.trim()), ans: 'order.discount?.percent ?? 0' }
  ];

  const CLARIFY = {
    5: {
      prompt: 'Ask Support before touching SQL:',
      options: [
        { label: '"Confirm exact customer email & subscription status?"', good: true, reply: `✓ Support: "${V.user.email}, Pro (active). Please unlock only their row."` },
        { label: '"Unlock all locked users right now?"', good: false, reply: '✗ Sam: "Never broaden prod scope—other accounts may be locked for fraud."' }
      ]
    },
    7: {
      prompt: 'Ask On-Call before touching staging:',
      options: [
        { label: '"Did the push change DNS/ports or auth/validation?"', good: true, reply: '✓ Leo: "Updated API validation & staging token (see .env.example). Verify DNS/TCP first."' },
        { label: '"Restart staging 3 times first?"', good: false, reply: '✗ Sam: "Blind restarts erase live clues and won\'t fix auth/schema bugs."' }
      ]
    },
    14: {
      prompt: 'Customer asks for an immediate update on the duplicate charge:',
      options: [
        { label: '"Acknowledge the duplicate charge, share we are reproducing with request IDs, and confirm refund/fix once verified."', good: true, reply: '✓ Maya: "Clear, calm, and honest — no premature promises, and engineering gets the exact request_id."' },
        { label: '"Tell the customer it is probably their bank\'s fault without checking logs."', good: false, reply: '✗ Sam: "Never blame the customer or guess before verifying logs and reproducing the bug."' }
      ]
    }
  };

  const RUNBOOK_DOCS = [
    { id: 'api', title: '1. API & Status Codes', tags: '401 403 422 500 json idor auth', body: '<h4>HTTP &amp; Security Standards</h4><ul><li><b>401 Unauthorized:</b> Missing/invalid login token.</li><li><b>403 Forbidden:</b> Logged in, but not owner of resource (prevents IDOR).</li><li><b>422 Unprocessable:</b> Invalid JSON or schema type/key (never return 500 for client input).</li><li><b>Identifiers:</b> Keep ZIP codes (<code>"02139"</code>) as strings to preserve leading zeros.</li></ul>' },
    { id: 'sql', title: '2. SQL Hotfix Policy', tags: 'select join where update begin rollback null', body: '<h4>Safe Production Writes</h4><ul><li>Preview targets with <code>SELECT ... JOIN ... WHERE</code> first.</li><li>Always scope <code>UPDATE</code> with a unique primary key (<code>WHERE id = 42</code>).</li><li>Test dry-runs with <code>BEGIN; ... ROLLBACK;</code> and check missing values with <code>IS NULL</code>.</li></ul>' },
    { id: 'git', title: '3. Git & AI PR Review', tags: 'branch revert reset mutable none pytest diff', body: '<h4>Branching, AI Audits &amp; Rollbacks</h4><ul><li>Work on feature branches (<code>git switch -c fix/...</code>), never directly on <code>main</code>.</li><li>Audit AI diffs line-by-line and check whether AI-written tests actually test edge cases (like 2 independent calls).</li><li>Rollback bad commits on shared <code>main</code> with <code>git revert &lt;sha&gt;</code>, never <code>git reset --hard</code>.</li></ul>' },
    { id: 'ops', title: '4. Docker & Triage', tags: 'docker compose 8081 8080 service_token nslookup tcp p1', body: '<h4>Runtime &amp; On-Call</h4><ul><li>Compose ports map <code>HOST:CONTAINER</code>; change only host port when busy.</li><li>Both mapping (<code>KEY: val</code>) and list (<code>- KEY=val</code>) env forms are valid.</li><li>Triage P1 revenue outages before P3 cosmetic noise; isolate DNS → TCP → HTTP logs.</li></ul>' },
    { id: 'web', title: '5. DevTools & CORS', tags: 'cors devtools f12 console network 404 html json origin', body: '<h4>Browser Debugging &amp; CORS</h4><ul><li><b>CORS:</b> Enforced by web browsers, NOT Postman. Backend <code>ALLOWED_ORIGINS</code> must include the exact frontend origin (protocol + host + port).</li><li><b>Unexpected token "&lt;":</b> Usually means a URL typo returned an HTML 404/500 page instead of JSON. Always inspect Network → Response.</li></ul>' },
    { id: 'ci', title: '6. Secrets, Packages & CI', tags: 'gitignore env secret rotate typosquat requirements github actions ci yaml', body: '<h4>Security Hygiene &amp; CI/CD</h4><ul><li>Add <code>.env</code> to <code>.gitignore</code>; if a real key is ever pushed, <b>rotate it immediately</b> (Git history keeps past commits).</li><li>Verify AI-suggested package names in <code>requirements.txt</code> to avoid typosquatting.</li><li>CI runners start blank: always declare <code>pip install -r requirements.txt</code> and safe dummy test <code>env:</code> vars in <code>ci.yml</code>.</li></ul>' },
    { id: 'sqli', title: '7. SQLi, Idempotency & 429', tags: 'sqli injection parameterized idempotency double charge 429 retry-after support', body: '<h4>AppSec &amp; API Reliability</h4><ul><li><b>SQL Injection:</b> Never interpolate user input into SQL strings; always use parameterized queries (<code>%s</code> or <code>?</code>).</li><li><b>Idempotency:</b> Require an <code>Idempotency-Key</code> on payment/write endpoints so network retries replay the first receipt instead of charging twice.</li><li><b>429 Rate Limits:</b> Honor <code>Retry-After</code> with exponential backoff; never retry in tight loops.</li></ul>' },
    { id: 'perf', title: '8. CTEs, Windows & N+1', tags: 'cte with row_number over partition n+1 slow query latency performance', body: '<h4>SQL Analytics &amp; Performance</h4><ul><li><b>N+1 Anti-Pattern:</b> Avoid querying inside loops (1 + N round-trips). Consolidate into one set-based SQL query.</li><li><b>CTEs &amp; Windows:</b> Use <code>WITH ranked AS (SELECT ..., ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY order_id DESC) AS rn FROM orders) SELECT * FROM ranked WHERE rn = 1;</code></li></ul>' },
    { id: 'trace', title: '9. Reading Python Tracebacks', tags: 'traceback stack trace exception bottom up error line keyerror typeerror', body: '<h4>How to Read Any Python Traceback (Bottom-Up!)</h4><ul><li><b>1. Read the VERY LAST line first:</b> That names the actual exception type and message (e.g. <code>ValidationError: customer.id must be an integer</code> or <code>KeyError: \'SERVICE_TOKEN\'</code>).</li><li><b>2. Walk UP to your own file:</b> Skip framework frames and find the first <code>File "src/...", line X, in ...</code> line belonging to your repo.</li><li><b>3. Inspect that exact line &amp; its inputs:</b> Check types (<code>int</code> vs <code>str</code>), <code>None</code> values, and missing dict keys before editing.</li></ul>' },
    { id: 'realpc', title: '10. Real-PC Companion Lab', tags: 'real local practice powershell git python pytest sqlite docker bridge real-lab', body: '<h4>Runnable Local Companion Lab (<code>real-lab/</code>)</h4><p class="small muted">This repo includes a real, zero-secret local Python + SQLite + Docker + Git companion lab in <code>real-lab/</code> so you can practice on real runtimes with automated grading:</p><pre style="background:#0b111c;padding:9px 11px;border-radius:6px;border:1px solid #263854;font:12px/1.5 var(--mono);color:#bae6fd;white-space:pre-wrap"># Inside your local orderflow-workday-trainer checkout:\ncd real-lab\npython verify_local.py          # Runs real Python, SQLite, JWT &amp; pagination tests\n\n# Real Git branch, commit &amp; safe revert drill (in a throwaway folder):\nmkdir C:\\temp\\orderflow-lab &amp;&amp; cd C:\\temp\\orderflow-lab\ngit init -b main\n"hello" &gt; notes.txt &amp;&amp; git add notes.txt &amp;&amp; git commit -m "Initial commit"\ngit switch -c fix/demo &amp;&amp; "bug" &gt;&gt; notes.txt &amp;&amp; git commit -am "Bad change"\ngit log --oneline &amp;&amp; git revert HEAD --no-edit</pre>' },
    { id: 'modern', title: '11. Node.js, Redis & Cloud IAM', tags: 'node npm ci async await promise redis cache ttl invalidation aws iam s3 deny least privilege', body: '<h4>Modern Cloud &amp; Full-Stack Patterns</h4><ul><li><b>Node.js Async:</b> Always <code>await</code> Promises inside <code>async</code> functions and wrap external calls in <code>try/catch</code> so rejections return clean <code>502</code> errors instead of crashing workers. Use <code>npm ci</code> in CI builds for lockfile reproducibility.</li><li><b>Redis Caching:</b> Always set a TTL (<code>redis.setex(key, 300, val)</code>) AND delete stale keys (<code>redis.delete(key)</code>) right after database writes.</li><li><b>Cloud IAM:</b> Explicit <code>Deny</code> always overrides <code>Allow</code>. Follow least privilege (exact <code>s3:GetObject</code> + bucket prefix, never <code>*</code>).</li></ul>' },
    { id: 'bigo_repo', title: '12. Big-O Visual Guide & Portfolio Checklist', tags: 'big o complexity time space o(1) o(log n) o(n) o(n log n) o(n^2) portfolio repo checklist github', body: '<h4>Spot Big-O by Code Shape (Zero Math Proofs!)</h4><ul><li><code>O(1)</code> <b>Instant:</b> Dict/set lookup (<code>x in seen</code>) or index access (<code>arr[0]</code>). 10,000 items = 1 op.</li><li><code>O(log n)</code> <b>Cut in Half:</b> Binary search (<code>mid = (lo + hi) // 2</code>). 1,000,000 items = ~20 steps.</li><li><code>O(n)</code> <b>Single Pass:</b> One loop touching each item once (<code>for x in items</code>).</li><li><code>O(n log n)</code> <b>Sort / Heap:</b> <code>.sort()</code> or <code>heapq</code> over <code>n</code> items.</li><li><code>O(n²)</code> <b>Danger Zone:</b> Nested loops OR hidden <code>x in list</code> inside a <code>for</code> loop! 10,000 items = 100M ops.</li></ul><h4>1-Hour Portfolio Repo Hardening Checklist (Apply to Your Real Projects)</h4><ol><li>Add <code>.env.example</code> + verify <code>.env</code> is in <code>.gitignore</code> (zero leaked keys).</li><li>Add a clean <code>Dockerfile</code> + <code>docker-compose.yml</code> so any hiring manager can run it locally.</li><li>Audit every SQL query for parameterized bindings (<code>%s</code>/<code>?</code>) &amp; indexes on foreign keys.</li><li>Add at least 5 automated tests (including 401/403/422 negative cases) run via <code>pytest</code> or <code>node --test</code>.</li><li>Add <code>.github/workflows/ci.yml</code> so your GitHub repo shows a live green CI badge.</li><li>Write a concise README: problem solved, architecture diagram, local run command, and test command.</li></ol>' }
  ];

  const DRILLS = [
    ['API · Types', 'Log: customer.id expected integer; payload has {"customer":{"id":"42"}}. Fix?', ['Send 42 without quotes', 'Rename id to name', 'Restart API'], 0, 'JSON quotes make a string; 42 without quotes is a number.', 'Plain English: In JSON data, quotes ("42") mean text. Removing quotes (42) makes it a real number (integer).'],
    ['API · 401 vs 403', 'Maya is logged in with a valid token but requests Leo\'s private order. Status?', ['401 Unauthorized', '403 Forbidden', '200 OK'], 1, '401 = unauthenticated; 403 = authenticated but forbidden (IDOR protection).', 'Plain English: 401 means "Who are you? Sign in." 403 means "I know who you are, but you cannot open someone else\'s record."'],
    ['SQL · NULL', 'Find rows where deleted_at is missing:', ['deleted_at = NULL', 'deleted_at IS NULL', 'deleted_at = 0'], 1, 'SQL requires IS NULL to match NULL values.', 'Plain English: In SQL databases, NULL means "blank / unknown" — not zero. You must check blanks using IS NULL, never = NULL.'],
    ['Python · Default', 'Why does def f(x, acc=[]): leak state?', ['Default list is created once at def time', 'Python lists are always global', 'append() mutates bytecode'], 0, 'Use acc=None and initialize inside the function.', 'Plain English: Putting an empty list [] in a Python function\'s header creates ONE shared basket reused by every future call.'],
    ['Git · Rollback', 'Safest way to undo a bad commit already pushed to shared main?', ['git reset --hard HEAD~1 && push -f', 'git revert <commit>', 'Delete the repo'], 1, 'git revert adds an auditable undo commit without rewriting shared history.', 'Plain English: git revert writes a new "undo" entry (safe for teams); git reset --hard rips pages out of shared history.'],
    ['Docker · Ports', 'Host 8080 is busy; app listens on 8080 inside container. Mapping?', ['8080:8081', '8081:8080', '8080:8080'], 1, 'Compose maps HOST:CONTAINER.', 'Plain English: Docker ports are always OUTSIDE(your laptop) : INSIDE(the app container). Only change the left side when busy.']
  ];

  const HANDSON_DRILLS = [
    { title: 'Fix 1 · JSON Integer & ZIP String', plainTip: 'Plain English: Bare digits (88) are numbers. Quotes ("02139") keep text intact so leading zeros don\'t get erased.', prompt: 'Make id an integer (88) and zip a 5-digit string preserving leading zero "02139":', starter: '{\n  "customer": {\n    "id": "88",\n    "zip": 2139\n  }\n}', check: s => { try { const c = JSON.parse(s).customer; if (!Number.isInteger(c?.id)) return { ok: false, msg: '✗ customer.id must be an integer without quotes.' }; if (c?.zip !== '02139') return { ok: false, msg: '✗ customer.zip must be string "02139".' }; return { ok: true, msg: '✓ Clean! Integer id and string ZIP preserved.' }; } catch (e) { return { ok: false, msg: '✗ Invalid JSON: ' + e.message }; } } },
    { title: 'Fix 2 · SQL IS NULL', plainTip: 'Plain English: In SQL, NULL means "empty/unknown". Comparing "= NULL" never matches — replace it with "IS NULL".', prompt: 'Fix the query to find users where deleted_at is NULL:', starter: 'SELECT id, email FROM users WHERE deleted_at = NULL;', check: s => { const clean = (s || '').replace(/--[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/'[^']*'|"[^"]*"/g, ''); return /^\s*select\b[\s\S]*\bfrom\s+users\b[\s\S]*\bwhere\b[\s\S]*\bdeleted_at\s+is\s+null\b/i.test(clean) && !/=\s*null/i.test(clean) ? { ok: true, msg: '✓ Correct! IS NULL checks for missing SQL values.' } : { ok: false, msg: '✗ Replace = NULL with IS NULL inside the SELECT ... WHERE clause.' }; } },
    { title: 'Fix 3 · Python Mutable Default', plainTip: 'Plain English: Change "tags=[]" to "tags=None", then inside the function write "if tags is None: tags = []" so every call gets a fresh list.', prompt: 'Prevent shared state across calls to append_tag:', starter: 'def append_tag(tag, tags=[]):\n    tags.append(tag)\n    return tags', check: s => { const clean = (s || '').replace(/#[^\n]*/g, '').replace(/'[^']*'|"[^"]*"/g, ''); return /\bdef\s+append_tag\s*\(\s*tag\s*,\s*tags\s*=\s*None\s*\)\s*:/.test(clean) && /\bif\s+tags\s+is\s+None\b|\btags\s*=\s*tags\s+or\s*\[\s*\]/.test(clean) && /\breturn\b/.test(clean) ? { ok: true, msg: '✓ Fixed! Fresh list per omitted call.' } : { ok: false, msg: '✗ Default tags=None in def append_tag(...) and initialize a fresh list inside.' }; } },
    { title: 'Fix 4 · Docker Port Mapping', plainTip: 'Plain English: Docker ports read LEFT(your laptop):RIGHT(container). Change only the left number to 3001.', prompt: 'Host 3000 is busy; container listens on 3000. Map host 3001:', starter: 'ports:\n  - "3000:3000"', check: s => { const clean = (s || '').replace(/#[^\n]*/g, ''); return /^\s*ports\s*:/m.test(clean) && /^\s*-\s*["']?3001:3000["']?\s*$/m.test(clean) && !/^\s*-\s*["']?3000:3000["']?\s*$/m.test(clean) ? { ok: true, msg: '✓ Right! Host 3001 -> container 3000.' } : { ok: false, msg: '✗ Replace "3000:3000" with HOST:CONTAINER format "3001:3000".' }; } }
  ];

