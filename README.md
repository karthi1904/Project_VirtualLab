# CampusVLab — Full-Stack Virtual Laboratory (Phase 1: CS Dept)

**CampusVLab** is a full-stack Virtual Laboratory platform built for college project demonstration. It includes a **Register & Login authentication gate**, a **Python backend server** (`server.py`), and a **real SQLite database** (`data/campusvlab.db`) with **zero external packages required** (`pip install` not needed).

> **Requires Python 3** (already built-in SQLite + HTTP server — works completely offline, no Node.js or external database install required).

---

## How to Run (Full-Stack Local Mode)

1. **Easiest way:** Double-click **`start_lab.bat`** inside the project folder. It starts `server.py` and opens **`http://127.0.0.1:8000`** in your browser.
2. **Or via terminal:**
   ```bash
   python server.py
   ```
   Then open **`http://127.0.0.1:8000`**.
3. **Register & Log In:**
   - First time: Click **Register**, fill in your Name, Roll No., Email, Department, Semester, Role, and Password. Your account is saved in `data/campusvlab.db`.
   - Next time: Log in using your **Email or Roll No.** and **Password**. The server verifies that the account exists in SQLite and matches the hashed password before entering the Virtual Lab and restoring your saved progress.
4. **Automated engine test suite:** Open **`http://127.0.0.1:8000/tests/smoke_check.html`** to verify all core engines (SQL parser, OS scheduling math, CIDR subnetting, Digital Logic circuits, Registry) pass automatically.

### Backend Database & API Endpoints (`server.py`)
Database file: **`data/campusvlab.db`** (auto-created on startup with tables `users`, `sessions`, `lab_states`, and `student_reviews`).

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/health` | Server & SQLite DB status + registered user count |
| `POST` | `/api/auth/register` | Validates inputs, blocks duplicate email/roll no., hashes password (`scrypt`), inserts user into SQLite & starts session |
| `POST` | `/api/auth/login` | Verifies email/roll no. exists and password matches, updates `last_login_at`, restores saved lab state |
| `POST` | `/api/auth/logout` | Deletes session token from SQLite & clears `HttpOnly` cookie |
| `GET` | `/api/auth/me` | Returns the currently authenticated user & saved lab progress |
| `PUT` | `/api/profile` | Saves profile updates to the `users` table |
| `GET` / `PUT` | `/api/state` | Reads or persists tasks, observations, notes, quiz scores, and theme in `lab_states` |
| `GET` | `/api/faculty/cohort` | Lists real registered students from SQLite with computed lab progress |
| `POST` | `/api/faculty/review` | Saves faculty `Approved` / `Revision Needed` status in `student_reviews` |

---

## What's Included in Phase 1 (Computer Science Labs)

| # | Lab Module | Interactive Capabilities |
|---|---|---|
| 1 | **Data Structures & Algorithms (`CS301-LAB`)** | Live Sorting Visualizer (Bubble, Selection, Insertion, Merge, Quick) with pseudocode line highlighting, Pause/Step/Play, custom arrays; Interactive **Binary Search Tree (BST)** SVG (Insert/Search/Delete + traversals); **Graph BFS/DFS** animated traversal |
| 2 | **DBMS & SQL Engine (`CS402-LAB`)** | Real in-browser **Relational SQL Engine** pre-loaded with a normalized college database (`students`, `courses`, `enrollments`, `faculty`), Schema Explorer, supports `SELECT`, `WHERE` (`AND`/`OR`/`LIKE`/`IN`/`BETWEEN`), `INNER/LEFT JOIN`, `GROUP BY`, `HAVING`, aggregates, `INSERT`, `UPDATE`, `DELETE`, `CREATE/DROP TABLE`, `SHOW TABLES`, CSV export |
| 3 | **OS CPU Scheduling (`CS405-LAB`)** | Editable process table with **FCFS, SJF, SRTF, Round Robin (configurable quantum), Priority (NP & P)**, animated Gantt Chart, CT/TAT/WT/RT table, CPU Utilization & Throughput, plus **Compare All Algorithms** bar chart |
| 4 | **Computer Networks & OSI (`CS501-LAB`)** | IPv4 **CIDR Subnet Calculator** with live 32-bit binary network/host bit coloring + animated **OSI 7-Layer Packet Encapsulation Journey** (`HTTPS`, `DNS`, `TCP SYN`, `ICMP Ping`) |
| 5 | **Digital Logic & Architecture (`CS304-LAB`)** | Interactive SVG logic schematics (`AND/OR/NOT/NAND/NOR/XOR/XNOR`, **Half Adder**, **Full Adder**, **2:1 MUX**), clickable toggle switches, live green wire propagation, LEDs, and auto-generated Truth Table with active row highlighting |
| 6 | **Programming Playground (`CS201-LAB`)** | Offline JS code editor with captured console output and automated Pass/Fail unit test runner (Factorial, Prime Checker, Binary Search, Palindrome, Fibonacci) |

### Platform Features Across All Labs
- **Standardized 6-Tab Academic Flow:** Simulator Workbench → Aim & Theory → Guided Tasks (auto-checked!) → Observation Log (auto-recorded + CSV export) → Viva / Self-Assessment Quiz (instant explanations) → **Printable A4 College Lab Record** (`Ctrl+P` / Save as PDF).
- **Student & Faculty/Guide Portals:** Switch roles anytime using the sidebar toggle. Faculty view shows live student progress combined with a demo cohort, search/status filters, Approve/Revise actions, and Class CSV export.
- **Multi-Department Roadmap (`Departments`):** Shows CS active alongside ECE, Physics, Chemistry, Mechanical, and Civil planned modules with a live **Plugin Architecture Spec** modal.
- **Light & Dark Theme Toggle:** Crisp high-contrast Light Mode (great for college projectors) + Dark Lab Mode.
- **Offline Persistence:** All tasks, observations, notes, quiz scores, and approvals persist in browser `localStorage`. Reset anytime via the top-bar **Reset** button.

---

## Project Architecture

```text
Project_VirtualLab/
├── index.html                  # App shell, sidebar, topbar, modals, print container
├── start_lab.bat               # One-click Windows launcher
├── README.md                   # Documentation & guide presentation script
├── assets/
│   └── styles.css              # Design system, light/dark themes, responsive & @media print
├── js/
│   ├── core/
│   │   ├── icons.js            # Offline inline SVG icon library
│   │   ├── store.js            # Registry, localStorage state, cohort seed data
│   │   └── ui.js               # Escaping, toast, modal, CSV export, print helper
│   ├── data/
│   │   ├── departments.js      # Extensible department registry (1 active + 5 planned)
│   │   └── cs-labs.js          # Metadata, theory, formulas, tasks & MCQs for 6 CS labs
│   ├── labs/
│   │   ├── lab-dsa.js          # Sorting visualizer + BST + Graph BFS/DFS
│   │   ├── lab-dbms.js         # Client-side relational SQL engine
│   │   ├── lab-os.js           # CPU scheduling engine + Gantt + comparison chart
│   │   ├── lab-networks.js     # CIDR subnetting + OSI packet journey
│   │   ├── lab-digital.js      # Logic gates + combinational circuits + truth table
│   │   └── lab-coding.js       # Code playground + automated test runner
│   ├── views/
│   │   ├── dashboard.js        # Student dashboard & KPI cards
│   │   ├── departments.js      # Multi-department roadmap & plugin spec
│   │   ├── faculty.js          # Faculty / guide evaluation portal
│   │   └── lab-shell.js        # Shared 6-tab lab wrapper & printable report builder
│   └── app.js                  # Hash router, role switcher, theme toggle, bootstrap
└── tests/
    └── smoke_check.html        # Self-contained automated engine test suite
```

### Why Classic Ordered `<script>` Tags Instead of ES Modules?
ES modules (`type="module"`) and `fetch()` calls to local JSON files are blocked by browser CORS policies when opening `index.html` directly over `file://`. Loading cleanly namespaced scripts (`window.CampusVLab`) in dependency order guarantees **zero setup friction** on any college projector or lab PC.

---

## Extending to Other Departments (Post-Approval)

To add a new department (e.g., **ECE**):
1. Flip `status: 'active'` for `ece` in `js/data/departments.js`.
2. Create `js/data/ece-labs.js` calling `CampusVLab.Registry.registerLab({ ... })`.
3. Create interactive simulator files calling `CampusVLab.Registry.registerLabEngine('lab-id', { mount(container) { ... }, unmount() { ... } })`.
4. Add `<script>` tags to `index.html`.

The dashboard, sidebar, tasks, observations, viva quiz grader, faculty portal, and printable Lab Record PDF all work automatically.

---

## 5-Minute Guide Presentation Script

1. **Dashboard Overview (30s):** Show overall CS progress, 6 active labs, offline indicator, and Light/Dark theme toggle.
2. **DSA Lab (45s):** Start Quick Sort vs. Bubble Sort, point out live pseudocode tracing, flip to **BST** and insert `42`.
3. **DBMS SQL Engine (60s):** Click **Top CSE (> 8.5)** and **3-Table JOIN** chips to show real SQL running directly in the browser with schema explorer and CSV export.
4. **OS Scheduling (45s):** Click **Compare All Algorithms** to show the Gantt chart + instant Avg Waiting Time bar chart ranking SRTF vs FCFS vs Round Robin.
5. **Networks / Digital Logic (45s):** Slide the CIDR prefix to show binary bits shifting live, or flip Half Adder switches `(1,1)` to watch green wires & active truth table row update.
6. **Lab Record & Faculty Portal (45s):** Open **Lab Record** tab → click **Print / Save PDF** preview; switch sidebar toggle to **Faculty** to show live submission tracking and **Departments** tab to pitch the Phase 2 expansion plan.
