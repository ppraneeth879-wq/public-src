# Quanta VS

Quanta VS is a browser-based quantum development platform that combines a visual quantum circuit composer with algorithm exploration, notebook workflows, cloud-style execution, and repository management.

It is inspired by IBM Quantum Composer, JupyterLab, and IDE-style workflows, while extending into a broader multi-page quantum workspace.

---

## Core Platform Modules

Quanta VS currently includes:

- **Quantum Composer** — drag-and-drop circuit design with simulation, debugging, and code generation
- **Algorithm Library** — browse, inspect, compare, and load quantum algorithms into the composer
- **Qaulium Lab Notebook** — JupyterLab-inspired notebook experience with an in-browser Python kernel powered by Pyodide
- **Qaulium Cloud** — cloud-style quantum workload submission, monitoring, and result inspection
- **Qaulium Hub** — repository explorer for quantum projects, files, branches, metadata, pull requests, and issues
- **AI Assistant Panel** — embedded assistant panel for guided workflow support inside the composer

---

## Feature Overview

### Quantum Composer

- Drag-and-drop visual circuit building
- Multi-qubit gate rendering with control/target wiring
- Collision-aware gate placement
- Dynamic qubit creation and editing
- Gate parameter editing
- Gate selection, multi-select, copy, paste, delete
- Custom grouped operations
- Undo/redo history
- Persistent workspace layout

### Code Generation

Supports generation to:

- OpenQASM 2.0
- Qiskit
- Cirq
- PennyLane
- AWS Braket
- Q#

OpenQASM can be edited and synchronized back into the circuit model.

### Simulation + Visualizations

- State-vector simulation engine
- Measurement sampling
- Probability histogram
- State vector table
- Bloch sphere visualization
- Q-sphere visualization
- Per-step state history for debugging

### Debugger

- Timeline stepping
- Play/pause execution
- Jump to start/end
- Breakpoints
- Watches
- Execution timeline inspection

### Algorithm Library

- Searchable quantum algorithm catalog
- Detailed algorithm descriptions
- Complexity summaries
- Code examples
- Side-by-side comparison tray
- Favorites and recently viewed algorithms
- Load algorithm circuit directly into the composer

### Qaulium Lab Notebook

- JupyterLab-style menu bar, toolbar, notebook canvas, and status bar
- Markdown, code, and raw cells
- In-browser Python execution via Pyodide
- Local persistence of notebook sessions
- `.ipynb` import/export
- Drag-to-reorder cells
- Command/edit mode shortcuts
- Live execution outputs and variable inspection

### Qaulium Cloud

- Cloud-style workload editor
- Starter templates
- Job submission simulation
- Execution status tracking
- Result overview, logs, and artifacts
- Attachment support
- Re-run and reload workflows

### Qaulium Hub

- Repository listing and selection
- Branch-aware file explorer
- File editing and saving
- Create/delete files and folders
- Rename/move/duplicate paths
- Circuit metadata previews for QASM-like assets
- Pull requests and issue surfaces
- Commit timeline browsing

### Persistent Browser Sessions

- Save/open browser-stored workspace state
- Session autosave support
- Circuit, UI layout, and simulation settings persistence

---

## Tech Stack

- **React 18**
- **Vite 5**
- **Zustand** for state management
- **Three.js**
- **@react-three/fiber**
- **@react-three/drei**
- **Recharts**
- **Pyodide** for in-browser Python execution
- **React Router**
- **react-markdown + remark-gfm**

---

## Routes

The application currently exposes these routes:

- `/` — Quantum Composer
- `/algorithms` — Algorithm Library
- `/notebook` — Qaulium Lab Notebook
- `/cloud` — Qaulium Cloud
- `/hub` — Qaulium Hub

---

## Quick Start

### 1. Install dependencies

```bash
npm install
```

### 2. Start the development server

```bash
npm run dev
```

### 3. Open the app

```text
http://localhost:5173/
```

### 4. Build for production

```bash
npm run build
```

---

## Keyboard Shortcuts

### Global / Composer

- `Ctrl+K` — Open platform search
- `Alt+1` — Toggle operations panel
- `Alt+2` — Toggle bottom panels
- `Alt+3` — Toggle AI panel
- `Alt+C` — Open Code tab
- `Alt+D` — Open Debugger tab
- `Alt+P` — Open Control tab
- `Alt+ArrowLeft / Alt+ArrowRight` — Resize operations panel
- `Alt+Shift+ArrowLeft / Alt+Shift+ArrowRight` — Resize AI panel
- `Alt+ArrowUp / Alt+ArrowDown` — Resize bottom panel
- `Alt+0` — Reset layout sizing
- `F11` — Toggle fullscreen

### Circuit Editing

- `Ctrl+Z` — Undo
- `Ctrl+Y` — Redo
- `Ctrl+C` — Copy selected gates
- `Ctrl+V` — Paste copied gates
- `Delete` / `Backspace` — Delete selected gates

### Notebook

- `Ctrl+S` — Save notebook
- `Ctrl+O` — Import notebook
- `Ctrl+N` — New notebook
- `Enter` — Edit selected cell
- `Esc` — Return to command mode
- `A` — Insert cell above
- `B` — Insert cell below
- `M` — Convert cell to markdown
- `Y` — Convert cell to code
- `Shift+Enter` — Run cell and select next
- `Ctrl+Enter` — Run cell
- `Alt+Enter` — Run cell and insert new one below
- `D` then `D` — Delete selected cell

---

## Project Structure

```text
src/
  components/
    ActivityBar.jsx
    AIAssistantPanel.jsx
    BlochSphere.jsx
    BottomPanels.jsx
    CircuitCanvas.jsx
    CodeEditor.jsx
    ControlPanel.jsx
    Debugger.jsx
    GatePanel.jsx
    icons.jsx
    InsightsPanel.jsx
    PlatformNav.jsx
    ProbabilityHistogram.jsx
    QSphere.jsx
    RechartsHistogramPane.jsx
    ScrollJumpButtons.jsx
    StateVectorTable.jsx
    TemplatesModal.jsx
    TopBar.jsx
    Visualizations.jsx

    cloud/
      CloudComposerPanel.jsx
      CloudJobRail.jsx
      CloudResultsPanel.jsx

    hub/
      HubExplorerPanel.jsx
      HubRepositoryRail.jsx
      HubSignalsPanel.jsx

  data/
    algorithms.js

  engine/
    analysis.js
    export.js
    gates.js
    noise.js
    notebookKernelWorker.js
    qasm.js
    qauliumCloud.js
    qauliumHub.js
    sessions.js
    simulator.js

  pages/
    AlgorithmLibraryPage.jsx
    NotebookPage.jsx
    QauliumCloudPage.jsx
    QauliumHubPage.jsx

  stores/
    algorithmStore.js
    circuitStore.js
    simulationStore.js
    uiStore.js
```

---

## State Model

### `circuitStore`

Handles:

- qubits
- gates
- undo/redo history
- gate parameters
- grouped/custom operations
- selection
- clipboard
- circuit notes
- bookmarks
- simulation op export

### `simulationStore`

Handles:

- current simulation outputs
- probabilities and counts
- debugger state
- breakpoints
- watches
- runtime settings
- noise and backend-related controls

### `uiStore`

Handles:

- theme
- panel visibility
- panel sizing
- active tabs
- modal state
- layout preferences

### `algorithmStore`

Handles:

- algorithm catalog
- filtering
- sorting
- favorites
- recently viewed
- comparison tray
- selected algorithm
- active code example tab

---

## Internal Data Shapes

### Gate object

```js
{
  gateId: 'CX',
  row: 0,
  col: 3,
  qubits: [0, 1],
  params: { theta: 1.5708 }
}
```

### Circuit snapshot

```js
{
  numQubits: 3,
  numClassical: 3,
  gates: [/* gate objects */]
}
```

### Algorithm library item

```js
{
  id: 'grovers-search',
  name: "Grover's Search Algorithm",
  category: 'Search',
  difficulty: 'Intermediate',
  qubitCount: 4,
  gateDepth: 12,
  gateCount: 18,
  shortDescription: '...',
  longDescription: '...',
  steps: [],
  complexity: {},
  circuitData: {},
  codeExamples: {},
  references: [],
  tags: [],
  practicalApplications: []
}
```

---

## Current Strengths

- Strong visual composer + code workflow
- Rich simulation/debugger environment
- Integrated notebook experience
- Algorithm catalog with direct composer loading
- Browser-native cloud and repository workflows
- Modular React architecture with shared state stores

---

## Known Notes

- Some pages are more visually optimized for light mode than dark mode and may require further design-system alignment
- Reverse import support is strongest for common QASM / imperative SDK patterns
- Three.js visualizations and Pyodide add significant optional payload, but the app benefits from route- and component-level code splitting

---

## Roadmap Ideas

- Stronger global dark-mode tokenization
- Cloud ↔ Composer direct circuit submission flow
- Hub ↔ Composer direct file open/save flow
- Expanded algorithm catalog and collections
- Parameter sweep and experiment runner
- Circuit/version comparison workflows
- Advanced optimization and transpilation integrations
- Reproducibility / experiment lineage tracking
