# OVERALL STUDIO — Video Editor & Visual Designer Portfolio

Welcome! This is a dark-mode, zero-dependency portfolio website built with clean HTML, CSS, and JavaScript. No Node.js, npm install, or build step is required to run or edit it.

---

## 1. How to Run This Website on Your Computer

First, **extract (unzip)** the entire folder anywhere on your computer (for example, `Documents/overall-studio-portfolio`).

### Option A: Windows (Recommended — Full Video Streaming & Seeking)
1. Open the extracted folder.
2. Right-click inside the folder (while holding **Shift**, or click the address bar, type `powershell`, and press **Enter**).
3. Run:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\serve.ps1
   ```
4. Open your browser (Chrome, Edge, etc.) and go to:
   **http://localhost:8080/**
5. To stop the server later, press `Ctrl + C` in the PowerShell window.

### Option B: Mac / Linux (Recommended)
1. Open **Terminal** inside the extracted folder.
2. Run:
   ```bash
   python3 -m http.server 8080
   ```
3. Open **http://localhost:8080/** in your browser.

### Option C: Quick Preview (No Terminal)
- Simply double-click **`index.html`** to open it directly in Chrome, Edge, or Safari.  
  *(Note: For smoother scrubbing/seeking on large `.mp4` files, Option A or B is recommended.)*

---

## 2. How to Edit Text, Email, Studio Name & Social Links

Open **`js/config.js`** in any text editor (Notepad, VS Code, etc.). Every setting is clearly labeled:

- **Studio Name & Monogram:** Edit `brand.name` and `brand.mark`.
- **Hero Headline & Showreel:** Edit `hero.headline`, `hero.subheadline`, and `hero.showreel.src`.
- **Stats & Testimonials:** Edit `stats` and `testimonials`.
- **Contact Email & Socials:** Edit `contact.email`, `contact.whatsappUrl`, `contact.instagramUrl`, `contact.behanceUrl`, and `contact.youtubeUrl`.

Save the file and refresh your browser to see your changes immediately.

---

## 3. How to Add or Swap Videos & Thumbnails

Open **`js/projects.js`** in any text editor. Each project card is a simple block in `PORTFOLIO_PROJECTS`:

- **Local `.mp4` video** (placed in the project folder):
  ```js
  mediaType: "mp4",
  videoUrl: "./my-new-reel.mp4", // Replace spaces with %20 if needed
  poster: "./assets/posters/philips-reel.svg",
  ```
- **YouTube video** (regular video, Shorts, or `youtu.be` link):
  ```js
  mediaType: "youtube",
  videoUrl: "https://www.youtube.com/watch?v=YOUR_VIDEO_ID",
  poster: "./assets/graphics/thumb-tech-review.svg",
  ```
- **Vimeo video**:
  ```js
  mediaType: "vimeo",
  videoUrl: "https://vimeo.com/YOUR_VIDEO_ID",
  poster: "./assets/graphics/thumb-documentary.svg",
  ```
- **Thumbnail / Graphic Design card**:
  ```js
  mediaType: "image",
  videoUrl: "",
  poster: "./assets/graphics/your-design.png",
  ```
- **Aspect Ratios & Categories:**
  - `aspect`: `"9:16"` for vertical reels/shorts, or `"16:9"` for widescreen videos.
  - `category`: `"reels"`, `"longform"`, `"commercial"`, or `"graphics"`.

---

## 4. How to Customize Colors & Fonts

Open **`css/styles.css`** and edit the CSS variables at the very top (`:root`):
- `--bg-obsidian`: `#0a0a0a` (main background)
- `--accent-lime`: `#ccff00` (primary neon accent)
- `--accent-cyan`: `#00e5ff` & `--accent-purple`: `#a855f7` (secondary highlights)

---

## 5. Folder Structure

- `index.html` — Main webpage layout
- `css/styles.css` — Styling, dark glassmorphism, animations, responsive grids
- `js/config.js` — Brand name, email, showreel, stats, testimonials, social links
- `js/projects.js` — Portfolio video & graphic card catalog
- `js/app.js` — Interactive filtering, lazy loading, hover previews, and theater lightbox player
- `assets/posters/` — Poster cover artwork for video cards
- `assets/graphics/` — Artwork for the Thumbnails & Graphics category
- `serve.ps1` — Built-in Windows local preview server
- `.gitignore` — Excludes `node_modules/`, logs, OS junk, and temp files

---

## 6. Free Hosting / Deployment

To put the site online for free, drag and drop the extracted folder into **Netlify Drop** (`app.netlify.com/drop`), or deploy with **Vercel** / **Cloudflare Pages** / **GitHub Pages**.  
*(Tip: If you have very large `.mp4` files over 100 MB, consider hosting them on YouTube/Vimeo/Cloudflare R2 and pasting those links into `js/projects.js`.)*
