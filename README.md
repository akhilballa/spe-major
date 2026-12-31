# 💬 Chat App

A simple chat app, like WhatsApp, that runs in your web browser. You can send messages, photos and videos to another person and see their replies instantly.

![A chat between two people](docs/images/chat.png)

**This guide has two parts:**

1. [Start the app](#part-1-start-the-app) (about 15 minutes the first time)
2. [Use the app](#part-2-use-the-app)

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

You should see **"Welcome to Chat app!"** 🎉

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

## For developers

How it is built, tested and deployed (React, Node.js, WebSockets, MongoDB, Redis, Docker, Kubernetes, Jenkins and Ansible) is in the **[technical guide](docs/TECHNICAL.md)**.

Made by **Akhil Balla**
