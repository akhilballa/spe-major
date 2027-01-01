# Chat App: technical guide

For developers. If you just want to use the app, read the [simple guide](../README.md).

## 📌 Project Overview

This project is a **full‑stack real‑time chat application** developed as part of the **SPE Major Project**. It demonstrates how to design, build, and deploy a scalable messaging system using modern web technologies and DevOps practices.

The application allows multiple users to communicate in **real time** using WebSockets, while messages and user data are persisted in a database. The project also focuses heavily on **deployment automation**, making it suitable for real‑world production scenarios.

---

## ✨ Key Features

- 🔐 User authentication and session management
- 💬 Real‑time one‑to‑one chat over WebSockets, with image and video sharing
- 🟢 Online status, last seen, "typing…" and unread counts
- ✅ Sent, delivered and read ticks
- ↩️ Reply to a message, and delete for everyone
- 🔁 Several backend replicas, kept in sync through Redis
- 🗂 Persistent message storage in MongoDB
- ⚡ Fast and responsive frontend using React
- 🔄 Centralized state management with Redux Toolkit
- 🐳 Docker & Docker‑Compose support
- ☸️ Kubernetes deployment configuration
- 🤖 CI/CD automation using Jenkins
- 📦 Infrastructure automation with Ansible

---

## 🏗️ System Architecture

```
Browser (React)
     │
     │ HTTP / WebSocket
     ▼
Node.js + Express + Socket.io
     │
     │ Database Queries
     ▼
MongoDB  (and Redis, which carries live messages between backend replicas)
```

- **Frontend** handles UI and user interactions
- **Backend** manages APIs, authentication, and real‑time events
- **Socket.io** enables bidirectional real‑time communication. It is set to WebSocket only, with no HTTP long-polling fallback, so replicas need no sticky sessions
- **MongoDB** stores users, chats, and messages

---

## 🧰 Tech Stack

### Frontend
- React
- Redux Toolkit
- JavaScript (ES6+)
- HTML & CSS

### Backend
- Node.js
- Express.js
- Socket.io

### Database
- MongoDB

### DevOps & Deployment
- Docker
- Docker Compose
- Kubernetes
- Jenkins
- Ansible

---

## 📂 Project Structure

```
spe-major/
│
├── client/                 # Frontend (React)
│   ├── src/
│   ├── public/
│   └── package.json
│
├── server/                 # Backend (Node.js + Express)
│   ├── controller/
│   ├── models/
│   ├── routes/
│   ├── socket/
│   ├── test/
│   └── package.json
│
├── docker-compose.yml      # Multi-container setup
├── Jenkinsfile             # CI/CD pipeline
├── k8/                     # Kubernetes manifests
├── inventory               # Ansible inventory
├── playbook.yml            # Ansible playbook
├── setup.sh                # Setup script
└── README.md
```

---

## ⚙️ Prerequisites

Make sure the following are installed:

- Node.js (v20.19 or later)
- npm or yarn
- MongoDB (local or Atlas)
- Docker & Docker Compose
- (Optional) Kubernetes cluster (Minikube / EKS / AKS)

---

## 🚀 Running the Project Locally (Without Docker)

### 1️⃣ Clone the Repository

```bash
git clone https://github.com/akhilballa/spe-major.git
cd spe-major
```

---

### 2️⃣ Backend Setup

```bash
cd server
npm install
```

Create a `.env` file inside `server/`:

```env
PORT=8081
MONGODB_URI=mongodb://localhost:27017/chatapp
JWT_SECRET_KEY=your_secret_key
```

Start the backend server:

```bash
npm start
```

Server will run on:

```
http://localhost:8081
```

---

### 3️⃣ Frontend Setup

Open a new terminal:

```bash
cd client
npm install
export REACT_APP_BASE_URL=http://localhost:8081
export REACT_APP_CLOUDINARY_CLOUD_NAME=your_cloud_name
npm start
```

Frontend will run on:

```
http://localhost:3000
```

---

## 🐳 Running with Docker Compose (Recommended)

This is the **easiest way** to run the entire stack.

### 1️⃣ Start Containers

From the root directory (the first command creates `.env` with a generated key):

```bash
./setup.sh
docker compose up --build
```

Open http://localhost:3000. If that port is taken, use another one: `FRONTEND_PORT=3090 docker compose up --build`.

### 2️⃣ Stop Containers

```bash
docker compose down
```

Services started:
- Frontend
- Backend
- MongoDB
- Redis

---

## ☸️ Kubernetes Deployment (Optional)

### 1️⃣ Apply Kubernetes Configurations

The cluster needs the nginx ingress controller (`minikube addons enable ingress`).

```bash
kubectl create namespace mern-app
kubectl -n mern-app create secret generic mern-backend-secret \
  --from-literal=JWT_SECRET_KEY="$(openssl rand -hex 32)"
kubectl apply -f k8/
```

Or let Ansible do the same: `ansible-playbook -i inventory-k8 playbook-k8.yml`
(needs `ansible-galaxy collection install kubernetes.core`). It creates the login key the first time
and always deploys to the `minikube` context. For another cluster, add `-e kube_context=NAME`.

### 2️⃣ Check Pods & Services

```bash
kubectl -n mern-app get pods
kubectl -n mern-app get services
```

---

## 🤖 CI/CD Pipeline (Jenkins)

A push to `main` reaches the running app without any manual step:

1. Jenkins checks GitHub for new commits every two minutes.
2. It builds both images and tags them with the commit ID, for example `backend-3f2a91c04b7e`.
3. It pushes them to Docker Hub.
4. It runs `playbook-k8.yml`, which puts the new tags into the Kubernetes deployments.
5. Kubernetes starts the new containers, waits until they are ready, and then stops the old ones.

If the new containers don't become ready within five minutes, the build fails and the old ones keep running.

**Jenkins needs:** the Git and Pipeline plugins, a `docker-hub-creds` credential, Docker, Ansible with the
`kubernetes.core` collection, and a kubeconfig that has the `minikube` context. Run the job once by hand;
after that it starts by itself.

**Go back to an older version:** `ansible-playbook -i inventory-k8 playbook-k8.yml -e image_tag=OLD_COMMIT_ID`
(the first 12 characters of the commit ID).

---

## 📦 Ansible Automation

To provision servers or configure deployments:

```bash
ansible-playbook -i inventory playbook.yml
```

---

## 🔐 Environment Variables Summary

| Variable | Description |
|--------|------------|
| PORT | Backend server port |
| MONGODB_URI | MongoDB connection string |
| JWT_SECRET_KEY | Key that signs login tokens (required) |
| FRONTEND_URL | Address allowed to call the API |
| REDIS_URL | Redis address, needed when running several backend replicas |
| REACT_APP_BASE_URL | Backend address, read when the frontend is built. Empty means the same address as the page |
| REACT_APP_CLOUDINARY_CLOUD_NAME | Cloudinary account for image and video uploads, read when the frontend is built |

---

## 🧪 Common Commands Cheat Sheet

```bash
# Install dependencies
npm install

# Run the backend tests
cd server && npm test

# Start backend
npm start

# Start frontend
npm start

# Docker compose
docker compose up --build

# Kubernetes deploy
kubectl apply -f k8/
```

---

## 👨‍💻 Author

**Akhil Balla**  
SPE Major Project

---
