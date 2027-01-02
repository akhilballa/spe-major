# 💬 Chat App

A simple chat app, like WhatsApp, that runs in your web browser. You can send messages, photos and videos to another person and see their replies instantly.

![A chat between two people](docs/images/chat.png)

**This guide has three parts:**

1. [Start the app](#part-1-start-the-app) (about 15 minutes the first time)
2. [Use the app](#part-2-use-the-app)
3. [Run the full project with Kubernetes and Jenkins](#part-3-run-the-full-project-kubernetes-and-jenkins) (for developers)

> The app runs on your own computer. If someone has already started it for you, skip to [Part 2](#part-2-use-the-app).

---

## Part 1: Start the app

You don't need to know any programming. Just follow the steps in order.

### Step 1. Install Docker Desktop

Docker Desktop is a free program that runs the app for you.

1. Download it from [docker.com/products/docker-desktop](https://www.docker.com/products/docker-desktop/).
2. Install it like any other program.
3. Open it, and wait until it says it is running. Keep it open.

### Step 2. Download the app

1. At the top of this page, click the green **Code** button, then **Download ZIP**.
2. Open your **Downloads** folder and unzip the file. You will get a folder called **spe-major-main**.

### Step 3. Open a command window in that folder

- **Mac:** open the **Terminal** app. Type `cd ` (with a space after it), drag the **spe-major-main** folder into the window, and press **Enter**.
- **Windows:** open the **spe-major-main** folder, right-click an empty area, and choose **Open in Terminal**.

> On Windows, if you see another **spe-major-main** folder inside the first one, open that one.

### Step 4. Prepare the app (first time only)

Copy the line for your computer, paste it into the window, and press **Enter**. It creates a private key that keeps logins safe.

**Mac:**

```bash
bash setup.sh
```

**Windows:**

```powershell
"JWT_SECRET_KEY=$([guid]::NewGuid().ToString('N'))$([guid]::NewGuid().ToString('N'))`nREACT_APP_CLOUDINARY_CLOUD_NAME=dc5tnb82m" | Out-File -Encoding ascii .env
```

### Step 5. Start it

Paste this and press **Enter**:

```bash
docker compose up --build -d
```

The first time takes a few minutes, because it downloads what it needs. It is finished when you can type in the window again.

### Step 6. Open the app

Open your web browser and go to **http://localhost:3000**

You should see **"Welcome to Chat App!"** 🎉

### Stopping and starting again

Do Step 3 first, then paste one of these:

| I want to… | Paste this |
|---|---|
| Stop the app | `docker compose down` |
| Start it again | `docker compose up -d` |

Your accounts and messages are kept when you stop the app.

---

## Part 2: Use the app

### Create your account

1. Click **Register**.
2. Enter your name, email and a password. A photo is optional.
3. Click **Register**.

> Remember your password. It can't be reset yet.

### Log in

1. Enter your email and click **Let's Go**.
2. Enter your password and click **Login**.

You stay logged in for one day.

### Start a chat

1. Click the **person with a plus sign** on the left.
2. Type the other person's name or email. They need an account too.
3. Click their name.

**Trying it alone?** Make two accounts. Use one in your normal browser window and the other in a private (incognito) window. Put the windows side by side and chat with yourself.

### Send a message

Type at the bottom of the screen and press **Enter**, or click the arrow.

### Send a photo or video

1. Click the **+** next to the message box.
2. Choose **Image** or **Video** and pick your file.
3. Wait for the preview, add some words if you like, and click the arrow.

You need an internet connection for this.

### Reply or delete

Move your mouse over a message and click the **small arrow** in its corner. On a phone-sized screen the arrow is always visible.

- **Reply** shows the original message above your answer.
- **Delete for everyone** removes the message for both of you. You can only delete your own messages, and you can't undo it.

![The menu with Reply and Delete for everyone](docs/images/message-menu.png)

### What the ticks mean

| You see | It means |
|---|---|
| One grey tick | Sent |
| Two grey ticks | It reached the other person |
| Two blue ticks | They have read it |

### Other things you'll see

- **Green dot** or **online**: the person is using the app now.
- **last seen**: when they last used it.
- **typing…**: they are writing to you.
- **A number next to a name**: how many new messages you have.

### Change your name or photo, or log out

Both are at the bottom left. Click your **picture** to change your name or photo. Click the **door with an arrow** below it to log out.

---

## Something not working?

| Problem | What to do |
|---|---|
| "docker: command not found", or "Cannot connect to the Docker daemon" | Open Docker Desktop, wait until it is running, then try again. |
| "no configuration file provided" | The command window is in the wrong folder. Do Step 3 again. |
| "Run ./setup.sh first" | Do Step 4, then Step 5. |
| "port is already allocated" | Another program is using the same address. Close it and do Step 5 again. |
| The page doesn't open | Wait a minute and refresh. Check that Docker Desktop is running. |
| "User does not exist" | Check the spelling of your email, or register first. |
| I can't find my friend in the search | They need to register in the same app first. |
| My photo won't send | Check your internet connection and try a smaller file. |

**Can I chat with someone on another computer?** Not with these steps. The app only works on the computer it runs on.

---

## Part 3: Run the full project (Kubernetes and Jenkins)

This part is for developers. It runs the app on Kubernetes (Minikube) and sets up Jenkins, so every push to `main` goes live by itself. If you only want to chat, [Part 1](#part-1-start-the-app) is enough.

```
git push → GitHub → Jenkins → Docker Hub → Ansible → Minikube → http://localhost:8000
```

These steps are for a **Mac** with [Homebrew](https://brew.sh). They describe a setup that works on a MacBook Air with an Apple chip and 8 GB of memory.

**Already set up?** Go straight to [Start it again after a restart](#start-it-again-after-a-restart).

### Step 1. Install the tools

Install and open [Docker Desktop](https://www.docker.com/products/docker-desktop/), then run:

```bash
brew install git minikube kubectl ansible jenkins-lts
ansible-galaxy collection install kubernetes.core
```

### Step 2. Download the code

```bash
git clone https://github.com/akhilballa/spe-major.git
cd spe-major
```

**Using your own GitHub and Docker Hub accounts?** Fork this repository and clone your fork. Create a Docker Hub repository, put its name in `IMAGE_REPO` in the `Jenkinsfile`, and push that change.

### Step 3. Start Minikube

If the app from Part 1 is running, stop it first to free memory: `docker compose stop`

```bash
minikube start
minikube addons enable ingress
```

Check it with `minikube status`. The host, kubelet and apiserver should all say **Running**.

### Step 4. Start Jenkins

```bash
brew services start jenkins-lts
```

1. Open **http://localhost:8080**. It can take a minute to appear.
2. The first time, Jenkins asks for a password. This shows it:
   ```bash
   cat ~/.jenkins/secrets/initialAdminPassword
   ```
3. Choose **Install suggested plugins**. This includes Git and Pipeline.
4. Create your admin user. Write down the username and password.

### Step 5. Connect Jenkins to Git

1. In Jenkins, open **Manage Jenkins → Tools** and find **Git installations**.
2. Set **Path to Git executable** to the Homebrew Git. This command prints the path:
   ```bash
   echo "$(brew --prefix)/bin/git"
   ```
3. Click **Save**.

The repository is public, so Jenkins needs no GitHub password to read it.

### Step 6. Connect Jenkins to Docker Hub

1. On [Docker Hub](https://hub.docker.com), open **Account settings → Personal access tokens** and create a token with **Read & Write** permission.
2. In Jenkins, open **Manage Jenkins → Credentials → System → Global credentials → Add Credentials**.
3. Fill in:

| Field | Value |
|---|---|
| Kind | Username with password |
| Username | Your Docker Hub username |
| Password | The token from step 1 |
| ID | `docker-hub-creds` (exactly this) |

Never put the token in the code. This repository is public.

### Step 7. Create the Jenkins job

1. On the Jenkins home page, click **New Item**, type `chat-application`, choose **Pipeline**, and click **OK**.
2. Go to the **Pipeline** section and fill in:

| Field | Value |
|---|---|
| Definition | Pipeline script from SCM |
| SCM | Git |
| Repository URL | `https://github.com/akhilballa/spe-major.git` (or your fork) |
| Credentials | none |
| Branch Specifier | `*/main` |
| Script Path | `Jenkinsfile` |
| Lightweight checkout | **Unticked** |

3. Click **Save**.

### Step 8. Run the first build

Click **Build Now** once. Jenkins builds both images, pushes them to Docker Hub, and deploys them to Minikube. The first build takes several minutes. To watch it, click the build number, then **Console Output**. It should end with `Finished: SUCCESS`.

You only do this once. From now on, Jenkins checks GitHub every two minutes and starts by itself.

### Step 9. Open the app

Run this and keep the window open:

```bash
kubectl --context minikube port-forward -n ingress-nginx svc/ingress-nginx-controller 8000:80
```

Open **http://localhost:8000**. Use `localhost`, not `127.0.0.1`. This version has its own database, so accounts from Part 1 don't exist here.

### Step 10. Check that a push goes live by itself

1. Change something small, such as the welcome text in `client/src/pages/CheckEmailPage.js`.
2. Push it:
   ```bash
   git add client/src/pages/CheckEmailPage.js
   git commit -m "Change the welcome text"
   git push origin main
   ```
3. Don't click Build Now. A new build should start within about two minutes, marked **Started by an SCM change**.
4. When it finishes, refresh the app. This shows the version that is running, which should match your commit ID:
   ```bash
   kubectl --context minikube -n mern-app get deploy -o wide
   ```

### What should be running

**With Kubernetes (Part 3):** `docker ps` shows only one container, `minikube`. The app runs inside it. To see the app's containers:

```bash
kubectl --context minikube -n mern-app get pods
```

You should see 5, all `1/1 Running`:

| Container | How many | Image |
|---|---|---|
| backend | 2 | `akhilballa112/chat-app:backend-COMMIT_ID` |
| frontend | 1 | `akhilballa112/chat-app:frontend-COMMIT_ID` |
| mongo | 1 | `mongo:6.0` |
| redis | 1 | `redis:7-alpine` |

**With Docker Compose (Part 1):** `docker compose ps` shows 4 containers:

| Container | Image | Address |
|---|---|---|
| frontend | `spe-major-frontend` | http://localhost:3000 |
| backend | `spe-major-backend` | http://localhost:8081 |
| mongo | `mongo:6.0` | inside Docker only |
| redis | `redis:7-alpine` | inside Docker only |

### Start it again after a restart

1. Open Docker Desktop and wait until it is running.
2. Start Minikube:
   ```bash
   minikube start
   ```
3. Jenkins starts by itself when you log in. If http://localhost:8080 doesn't open, run `brew services start jenkins-lts`.
4. Run this and keep the window open:
   ```bash
   kubectl --context minikube port-forward -n ingress-nginx svc/ingress-nginx-controller 8000:80
   ```
5. Open **http://localhost:8000**.

### Stop everything

Press **Ctrl+C** in the port-forward window, then run:

```bash
minikube stop
brew services stop jenkins-lts
```

Accounts and messages are kept. `minikube delete` removes them for good.

### Go back to an older version

Use the first 12 characters of the older commit ID:

```bash
ansible-playbook -i inventory-k8 playbook-k8.yml -e image_tag=OLD_COMMIT_ID
```

### Problems with Kubernetes or Jenkins

| Problem | What to do |
|---|---|
| The build fails at once with `unable to load libxcrun` | Jenkins is using Apple's Git. Do Step 5. |
| The build fails at once with `MissingObjectException` | Untick **Lightweight checkout** in the job (Step 7). |
| `unauthorized` or `incorrect username or password` | Create a new Docker Hub token and update `docker-hub-creds` (Step 6). |
| `docker: not found` | Run `which docker` and put that path in `DOCKER_BIN` in the `Jenkinsfile`. |
| Ansible can't connect to the cluster | Minikube is stopped. Run `minikube start`. |
| A new push doesn't start a build | Run **Build Now** once (Step 8). Then check **Git Polling Log** in the job. |
| `ImagePullBackOff` | The image isn't on Docker Hub, or it was built for another type of processor. Run a build on this computer. |
| http://localhost:8000 doesn't open | The port-forward window was closed. Run the command in Step 9 again. |
| http://localhost:8000 shows 404 | Use `localhost`, not `127.0.0.1`, and check that the ingress addon is on (Step 3). |

---

## For developers

How it is built, tested and deployed (React, Node.js, WebSockets, MongoDB, Redis, Docker, Kubernetes, Jenkins and Ansible) is in the **[technical guide](docs/TECHNICAL.md)**.

Made by **Akhil Balla**
