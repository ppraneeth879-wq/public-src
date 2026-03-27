# 🚀 Qaulium Lab IDE Integration – Backend Documentation

---

## 🧠 1. Overview

Qaulium Lab integrates a **browser-based VS Code environment** into the platform using an embedded iframe.

### Architecture

```
Frontend (React)
   └── /notebook route
        └── iframe → VS Code Server

Backend (to be built)
   └── Workspace provisioning
   └── File system management
   └── User isolation
   └── Execution APIs
```

---

## 🎯 2. Current Implementation (Frontend)

### Entry Point

`NotebookPage.jsx`

### Behavior

* Reads IDE URL from environment:

```env
VITE_QAULIUM_LAB_IDE_URL=http://localhost:3000
```

* Embeds IDE:

```jsx
<iframe src={ideUrl} />
```

---

## ⚙️ 3. Current Local Development Setup

### Run VS Code Server (Docker)

```bash
docker run -it -p 3000:3000 gitpod/openvscode-server
```

### Mount Local Workspace (Optional)

```bash
docker run -it -p 3000:3000 -v "%cd%":/workspace gitpod/openvscode-server --workspace-folder /workspace
```

---

## 🚨 4. Problem Statement

Current system limitations:

```
❌ Single shared workspace
❌ No user isolation
❌ No persistence
❌ No authentication
❌ No backend control
```

---

# 🔥 5. Backend Responsibilities

---

## 🧩 5.1 Workspace Management

### Goal

Each user gets an isolated VS Code environment.

### Flow

```
User opens /notebook
   ↓
Frontend requests backend
   ↓
Backend provisions workspace
   ↓
Returns IDE URL
   ↓
Frontend loads iframe
```

### API

```
POST /api/workspace/create
```

#### Response

```json
{
  "workspaceId": "abc123",
  "ideUrl": "http://server:3000/?workspace=abc123"
}
```

---

## 🧩 5.2 Container Orchestration

Each workspace runs in its own Docker container.

### Example

```bash
docker run -d \
  -p <dynamic_port>:3000 \
  -v /data/workspaces/<userId>:/workspace \
  gitpod/openvscode-server \
  --workspace-folder /workspace
```

### Requirements

* Dynamic port allocation
* Container lifecycle management
* Resource limits (CPU/RAM)

---

## 🧩 5.3 File System Management

Each user should have:

```
/data/workspaces/{userId}/
```

### Features

* Persistent storage
* Project isolation
* Future Git integration

---

## 🧩 5.4 Authentication Layer

### Current (Insecure)

```
--auth none
```

### Required

* Token-based authentication OR
* Reverse proxy authentication

---

## 🧩 5.5 Proxy Layer

VS Code instances should not be directly exposed.

### Example

```
/ide/{workspaceId} → container:3000
```

### Benefits

* Secure routing
* Hide ports
* Multi-user support

---

## 🧩 5.6 Execution Engine Integration

### API

```
POST /api/execute
```

### Example

```json
{
  "workspaceId": "abc123",
  "file": "main.py"
}
```

---

## 🧩 5.7 Lifecycle Management

### Required

* Auto shutdown inactive containers
* Cleanup expired workspaces

### Suggested

```
TTL: 30 minutes inactivity
```

---

# 🔐 6. Security Considerations

* Run containers in sandbox mode
* Restrict network access
