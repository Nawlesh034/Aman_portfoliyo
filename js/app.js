/**
 * ============================================================================
 * PORTFOLIO INTERACTIVE ENGINE (js/app.js)
 * Zero-dependency modular JS compatible with both http:// and file://
 * ============================================================================
 */
(function () {
  "use strict";

  const CONFIG = window.PORTFOLIO_CONFIG || {};
  const PROJECTS = Array.isArray(window.PORTFOLIO_PROJECTS) ? window.PORTFOLIO_PROJECTS : [];
  const VIDEO_PROJECTS = PROJECTS.filter((project) => !project.behanceUrl);
  const BEHANCE_PROJECTS = PROJECTS.filter((project) => Boolean(project.behanceUrl));
  const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const FINE_POINTER = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  // App state
  const activeFilters = { videos: "all", behance: "all" };
  let lightboxList = [];
  let lightboxIndex = -1;
  let activeLightboxVideo = null;
  let heroWasPlayingBeforeLightbox = false;
  let lazyObserver = null;
  let toastTimer = null;

  // DOM helpers
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* --------------------------------------------------------------------------
     1. UTILITIES (Time formatting, Embed URL Parsers, Toast)
     -------------------------------------------------------------------------- */
  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function formatTimecode(seconds, fps = 30) {
    if (!Number.isFinite(seconds) || seconds < 0) return "00:00:00:00";
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    const frames = Math.floor((seconds % 1) * fps);
    return [hrs, mins, secs, frames].map((n) => String(n).padStart(2, "0")).join(":");
  }

  function parseYouTubeId(url) {
    if (!url) return null;
    const match = url.match(
      /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/
    );
    return match ? match[1] : null;
  }

  function parseVimeoId(url) {
    if (!url) return null;
    const match = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    return match ? match[1] : null;
  }

  function showToast(message) {
    const toast = $("#toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove("is-visible");
    }, 2600);
  }

  function getNestedValue(obj, path) {
    return path.split(".").reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : null), obj);
  }

  /* --------------------------------------------------------------------------
     2. HYDRATE STATIC CONFIG, STATS, TESTIMONIALS & SOCIAL LINKS
     -------------------------------------------------------------------------- */
  function hydrateConfig() {
    $$("[data-config]").forEach((el) => {
      const val = getNestedValue(CONFIG, el.dataset.config);
      if (val !== null) el.textContent = val;
    });

    if (CONFIG.brand && CONFIG.brand.name) {
      document.title = `${CONFIG.brand.name} — ${CONFIG.brand.role || "Video Editor & Visual Designer"}`;
    }

    // Contact links
    const contact = CONFIG.contact || {};
    const emailLink = $("#contactEmailLink");
    if (emailLink && contact.email) {
      emailLink.textContent = contact.email;
      emailLink.href = `mailto:${contact.email}`;
    }

    const socialMap = {
      "#socialWhatsapp": contact.whatsappUrl,
      "#socialInstagram": contact.instagramUrl,
      "#socialBehance": contact.behanceUrl,
      "#socialYoutube": contact.youtubeUrl
    };
    Object.entries(socialMap).forEach(([sel, href]) => {
      const node = $(sel);
      if (node && href) node.href = href;
    });

    renderStats();
    renderTestimonials();
  }

  function renderStats() {
    const grid = $("#statsGrid");
    if (!grid || !Array.isArray(CONFIG.stats)) return;

    grid.innerHTML = CONFIG.stats
      .map(
        (stat, idx) => `
      <div class="stat-card" style="transition-delay: ${idx * 70}ms">
        <div class="stat-card__value"
             data-count-target="${stat.value}"
             data-count-decimals="${stat.decimals || 0}"
             data-count-suffix="${stat.suffix || ""}">
          0${stat.suffix || ""}
        </div>
        <div class="stat-card__label">${stat.label}</div>
      </div>
    `
      )
      .join("");
  }

  function renderTestimonials() {
    const container = $("#testimonialsGrid");
    if (!container || !Array.isArray(CONFIG.testimonials)) return;

    container.innerHTML = CONFIG.testimonials
      .map(
        (item) => `
      <article class="testimonial-card glass-card reveal">
        <p class="testimonial-card__quote">“${item.quote}”</p>
        <div class="testimonial-card__footer">
          <div>
            <span class="testimonial-card__author">${item.author}</span>
            <span class="testimonial-card__role">${item.role}</span>
          </div>
          <span class="spec-pill spec-pill--lime">${item.metric}</span>
        </div>
      </article>
    `
      )
      .join("");
  }

  /* --------------------------------------------------------------------------
     3. HERO FEATURED SHOWREEL PLAYER
     -------------------------------------------------------------------------- */
  function initHeroShowreel() {
    const reel = CONFIG.hero && CONFIG.hero.showreel;
    const video = $("#heroVideo");
    const playBtn = $("#heroPlayBtn");
    const muteBtn = $("#heroMuteBtn");
    const lightboxBtn = $("#heroLightboxBtn");
    const titleEl = $("#heroShowreelTitle");
    const timecodeEl = $("#heroTimecode");

    if (!reel || !video) return;
    if (titleEl) titleEl.textContent = reel.title;
    if (reel.poster) video.poster = reel.poster;

    if (reel.type === "mp4" && reel.src) {
      video.src = reel.src;
      video.muted = true;
      video.play().catch(() => {
        // Autoplay blocked fallback: toggle play icon state cleanly
        updateHeroPlayIcon(false);
      });
    }

    function updateHeroPlayIcon(isPlaying) {
      if (!playBtn) return;
      $(".icon-pause", playBtn).classList.toggle("hidden", !isPlaying);
      $(".icon-play", playBtn).classList.toggle("hidden", isPlaying);
      playBtn.setAttribute("aria-label", isPlaying ? "Pause showreel" : "Play showreel");
    }

    function updateHeroMuteIcon(isMuted) {
      if (!muteBtn) return;
      $(".icon-muted", muteBtn).classList.toggle("hidden", !isMuted);
      $(".icon-unmuted", muteBtn).classList.toggle("hidden", isMuted);
      muteBtn.setAttribute("aria-label", isMuted ? "Unmute showreel" : "Mute showreel");
    }

    video.addEventListener("timeupdate", () => {
      if (timecodeEl) timecodeEl.textContent = formatTimecode(video.currentTime, 30);
    });

    video.addEventListener("play", () => updateHeroPlayIcon(true));
    video.addEventListener("pause", () => updateHeroPlayIcon(false));

    if (playBtn) {
      playBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (video.paused) {
          video.play().catch(() => {});
        } else {
          video.pause();
        }
      });
    }

    if (muteBtn) {
      muteBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        video.muted = !video.muted;
        updateHeroMuteIcon(video.muted);
      });
    }

    const openShowreelTheater = () => {
      const showreelProject = {
        id: "hero-showreel",
        title: reel.title,
        client: reel.client,
        categoryLabel: reel.category,
        aspect: reel.aspect || "16:9",
        duration: reel.duration || "Showreel",
        mediaType: reel.type || "mp4",
        videoUrl: reel.src,
        poster: reel.poster || "",
        metrics: "Featured Reel",
        breakdown: reel.breakdown
      };
      openLightbox(showreelProject, [showreelProject], 0);
    };

    if (lightboxBtn) {
      lightboxBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        openShowreelTheater();
      });
    }

    const frame = $("#heroShowreelFrame");
    if (frame) {
      frame.addEventListener("click", (e) => {
        if (e.target.closest("button")) return;
        openShowreelTheater();
      });
    }
  }

  /* --------------------------------------------------------------------------
     4. INTERACTIVE VIDEO SHOWCASE GRID, FILTERS & LAZY HOVER PLAYBACK
     -------------------------------------------------------------------------- */
  function projectMatchesFilter(project, filterKey) {
    if (filterKey === "all") return true;
    if (project.category === filterKey) return true;
    return Array.isArray(project.tags) && project.tags.includes(filterKey);
  }

  function updateFilterCounts() {
    $$(".filter-tab").forEach((tab) => {
      const filter = tab.dataset.filter;
      const sourceProjects = tab.dataset.filterGroup === "behance" ? BEHANCE_PROJECTS : VIDEO_PROJECTS;
      const count = sourceProjects.filter((project) => projectMatchesFilter(project, filter)).length;
      const badge = $(".filter-tab__count", tab);
      if (badge) badge.textContent = count;
    });
  }

  function setupLazyVideoObserver() {
    if (lazyObserver) lazyObserver.disconnect();

    lazyObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const video = entry.target;
          attachVideoSource(video);
          lazyObserver.unobserve(video);
        });
      },
      { rootMargin: "240px 0px" }
    );
  }

  function attachVideoSource(video) {
    if (!video || video.dataset.loaded === "true") return;
    const rawSrc = video.dataset.src;
    if (!rawSrc) return;
    video.dataset.loaded = "true";
    video.preload = "metadata";
    // Request a frame around 0.6s so thumbnails look lively without buffering the entire file
    video.src = rawSrc.includes("#") ? rawSrc : `${rawSrc}#t=0.6`;
    video.addEventListener(
      "loadeddata",
      () => {
        video.classList.add("is-ready");
      },
      { once: true }
    );
  }

  function renderShowcaseGrid(group) {
    const isBehance = group === "behance";
    const grid = isBehance ? $("#behanceGrid") : $("#videoGrid");
    if (!grid) return;

    const sourceProjects = isBehance ? BEHANCE_PROJECTS : VIDEO_PROJECTS;
    const visibleProjects = sourceProjects.filter((project) => projectMatchesFilter(project, activeFilters[group]));
    if (!isBehance) setupLazyVideoObserver();

    if (!visibleProjects.length) {
      grid.innerHTML = `<p class="section-lead">No projects found in this category yet.</p>`;
      return;
    }

    grid.innerHTML = visibleProjects
      .map((project, idx) => {
        const isWide = project.aspect === "16:9";
        const aspectClass = isWide
          ? "video-card--wide"
          : project.aspect === "4:3"
          ? "video-card--landscape"
          : "video-card--vertical";
        const isExternalProject = Boolean(project.behanceUrl);
        const cardElement = isExternalProject ? "a" : "article";
        const mediaBadge =
          project.mediaType === "youtube"
            ? "YOUTUBE"
            : project.mediaType === "vimeo"
            ? "VIMEO"
            : project.mediaType === "image"
            ? "BEHANCE"
            : "MP4";

        const mediaMarkup =
          project.mediaType === "mp4"
            ? `
              ${
                project.poster
                  ? `<img class="video-card__img" src="${project.poster}" alt="${project.title}" loading="lazy" />`
                  : ""
              }
              <video
                class="video-card__video"
                data-src="${project.videoUrl}"
                muted
                loop
                playsinline
                preload="none"
              ></video>
            `
            : `
              <img
                class="video-card__img"
                src="${project.poster || "./assets/graphics/thumb-tech-review.svg"}"
                alt="${project.title}"
                loading="lazy"
              />
            `;

        return `
          <${cardElement}
            class="video-card ${aspectClass}"
            ${isExternalProject ? `href="${project.behanceUrl}" target="_blank" rel="noopener noreferrer"` : `role="button" tabindex="0"`}
            data-index="${idx}"
            data-accent="${project.accent || "lime"}"
            data-cursor="${isExternalProject ? "OPEN" : "PLAY"}"
            aria-label="${isExternalProject ? `View ${project.title} on Behance (opens in a new tab)` : `Play ${project.title}`}"
          >
            <div class="video-card__backdrop" aria-hidden="true"></div>
            <div class="video-card__media">${mediaMarkup}</div>
            <div class="video-card__scrim" aria-hidden="true"></div>

            <div class="video-card__top">
              <span class="card-badge">${mediaBadge}</span>
              <span class="card-badge">${isExternalProject ? "OPEN PROJECT ↗" : `${project.duration || "VIDEO"} · PREVIEW`}</span>
            </div>

            <div class="video-card__center-play" aria-hidden="true">
              ${
                project.mediaType === "image"
                  ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" width="22" height="22">
                       <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" stroke-linecap="round" stroke-linejoin="round"/>
                     </svg>`
                  : `<svg viewBox="0 0 24 24" fill="currentColor" width="22" height="22">
                       <polygon points="8,5 19,12 8,19" />
                     </svg>`
              }
            </div>

            <div class="video-card__bottom">
              <div class="video-card__meta">
                <span>${project.categoryLabel}</span>
                <span>${isExternalProject ? "BEHANCE ↗" : project.duration || "VIDEO"}</span>
              </div>
              <h3 class="video-card__title">${project.title}</h3>
              <p class="video-card__client">${project.client}${project.metrics ? ` · ${project.metrics}` : ""}</p>
            </div>

            <div class="video-card__progress" aria-hidden="true">
              <div class="video-card__progress-fill"></div>
            </div>
          </${cardElement}>
        `;
      })
      .join("");

    // Bind lazy-loading, hover previews, and video theater playback
    $$(".video-card", grid).forEach((card) => {
      const idx = Number(card.dataset.index);
      const project = visibleProjects[idx];
      const video = $(".video-card__video", card);
      const progressFill = $(".video-card__progress-fill", card);

      if (video) {
        lazyObserver.observe(video);

        video.addEventListener("timeupdate", () => {
          if (progressFill && video.duration) {
            progressFill.style.width = `${(video.currentTime / video.duration) * 100}%`;
          }
        });

        if (FINE_POINTER) {
          card.addEventListener("mouseenter", () => {
            attachVideoSource(video);
            card.classList.add("is-playing");
            video.play().catch(() => {});
          });

          card.addEventListener("mouseleave", () => {
            video.pause();
            card.classList.remove("is-playing");
          });
        }

        const handleOpen = () => openLightbox(project, visibleProjects, idx);
        card.addEventListener("click", handleOpen);
        card.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            handleOpen();
          }
        });
      }

    });

    bindCursorTargets();
  }

  function initFilters() {
    updateFilterCounts();
    $$(".filter-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        const group = tab.dataset.filterGroup;
        const nextFilter = tab.dataset.filter;
        if (!group || !Object.prototype.hasOwnProperty.call(activeFilters, group)) return;
        if (nextFilter === activeFilters[group]) return;
        activeFilters[group] = nextFilter;

        $$(".filter-tab").filter((button) => button.dataset.filterGroup === group).forEach((btn) => {
          const isCurrent = btn.dataset.filter === activeFilters[group];
          btn.classList.toggle("is-active", isCurrent);
          btn.setAttribute("aria-selected", String(isCurrent));
        });

        renderShowcaseGrid(group);
      });
    });
  }

  /* --------------------------------------------------------------------------
     5. THEATER-MODE LIGHTBOX MODAL & CUSTOM VIDEO CONTROLS
     -------------------------------------------------------------------------- */
  function openLightbox(project, list, index) {
    const lightbox = $("#lightbox");
    const mediaWrap = $("#lightboxMediaWrap");
    const playerBar = $("#playerBar");
    if (!lightbox || !mediaWrap || !project) return;

    lightboxList = list || [project];
    lightboxIndex = index;

    // Pause hero showreel while lightbox is active
    const heroVideo = $("#heroVideo");
    if (heroVideo && !heroVideo.paused) {
      heroWasPlayingBeforeLightbox = true;
      heroVideo.pause();
    } else {
      heroWasPlayingBeforeLightbox = false;
    }

    // Clear previous media
    mediaWrap.innerHTML = "";
    activeLightboxVideo = null;
    playerBar.classList.add("hidden");

    // Render appropriate player
    if (project.mediaType === "mp4") {
      const video = document.createElement("video");
      video.src = project.videoUrl;
      if (project.poster) video.poster = project.poster;
      video.playsInline = true;
      video.autoplay = true;
      video.controls = false;
      mediaWrap.appendChild(video);
      activeLightboxVideo = video;
      playerBar.classList.remove("hidden");
      bindLightboxVideoControls(video);
      video.play().catch(() => {});
    } else if (project.mediaType === "youtube") {
      const ytId = parseYouTubeId(project.videoUrl);
      const iframe = document.createElement("iframe");
      iframe.className = `lightbox__embed-frame ${project.aspect === "9:16" ? "lightbox__embed-frame--vertical" : ""}`;
      iframe.src = ytId
        ? `https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&rel=0`
        : project.videoUrl;
      iframe.title = project.title;
      iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen";
      iframe.allowFullscreen = true;
      mediaWrap.appendChild(iframe);
    } else if (project.mediaType === "vimeo") {
      const vimeoId = parseVimeoId(project.videoUrl);
      const iframe = document.createElement("iframe");
      iframe.className = `lightbox__embed-frame ${project.aspect === "9:16" ? "lightbox__embed-frame--vertical" : ""}`;
      iframe.src = vimeoId
        ? `https://player.vimeo.com/video/${vimeoId}?autoplay=1`
        : project.videoUrl;
      iframe.title = project.title;
      iframe.allow = "autoplay; fullscreen; picture-in-picture";
      iframe.allowFullscreen = true;
      mediaWrap.appendChild(iframe);
    } else {
      const img = document.createElement("img");
      img.src = project.poster || project.videoUrl;
      img.alt = project.title;
      mediaWrap.appendChild(img);
    }

    // Populate Editing Breakdown Sidebar
    $("#lightboxCategory").textContent = project.categoryLabel || "Project";
    $("#lightboxClient").textContent = project.client || "Client";
    $("#lightboxMetrics").textContent = project.metrics || project.duration || "";
    $("#lightboxTitle").textContent = project.title;

    const bd = project.breakdown || {};
    $("#lbPacing").textContent = bd.pacing || "Precision rhythm cut engineered for high viewer retention.";
    $("#lbColor").textContent = bd.color || "Custom color pipeline graded for consistent contrast and tone.";
    $("#lbSound").textContent = bd.sound || "Balanced sound design, foley transitions, and dialogue clarity.";

    const toolsWrap = $("#lbTools");
    toolsWrap.innerHTML = (bd.tools || ["Premiere Pro"])
      .map((tool) => `<span class="spec-pill">${tool}</span>`)
      .join("");

    const prevBtn = $("#lbPrevBtn");
    const nextBtn = $("#lbNextBtn");
    const hasMultiple = lightboxList.length > 1;
    prevBtn.disabled = !hasMultiple;
    nextBtn.disabled = !hasMultiple;

    lightbox.classList.add("is-open");
    lightbox.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function bindLightboxVideoControls(video) {
    const playPauseBtn = $("#lbPlayPause");
    const seek = $("#lbSeek");
    const currentTimeEl = $("#lbCurrentTime");
    const durationEl = $("#lbDuration");
    const muteBtn = $("#lbMuteBtn");
    const speedBtn = $("#lbSpeedBtn");
    const fsBtn = $("#lbFullscreenBtn");
    const speeds = [1, 1.25, 1.5, 2, 0.5];
    let speedIdx = 0;

    seek.value = 0;
    currentTimeEl.textContent = "00:00";
    durationEl.textContent = "00:00";
    speedBtn.textContent = "1x";

    const syncPlayIcons = () => {
      const paused = video.paused;
      $(".lb-icon-play", playPauseBtn).classList.toggle("hidden", !paused);
      $(".lb-icon-pause", playPauseBtn).classList.toggle("hidden", paused);
    };

    const syncMuteIcons = () => {
      const muted = video.muted || video.volume === 0;
      $(".lb-icon-vol", muteBtn).classList.toggle("hidden", muted);
      $(".lb-icon-mute", muteBtn).classList.toggle("hidden", !muted);
    };

    syncPlayIcons();
    syncMuteIcons();

    video.addEventListener("loadedmetadata", () => {
      durationEl.textContent = formatTime(video.duration);
    });

    video.addEventListener("timeupdate", () => {
      if (!video.duration) return;
      seek.value = (video.currentTime / video.duration) * 100;
      currentTimeEl.textContent = formatTime(video.currentTime);
    });

    video.addEventListener("play", syncPlayIcons);
    video.addEventListener("pause", syncPlayIcons);
    video.addEventListener("ended", syncPlayIcons);

    video.onclick = () => (video.paused ? video.play().catch(() => {}) : video.pause());
    playPauseBtn.onclick = () => (video.paused ? video.play().catch(() => {}) : video.pause());

    seek.oninput = () => {
      if (!video.duration) return;
      video.currentTime = (Number(seek.value) / 100) * video.duration;
    };

    muteBtn.onclick = () => {
      video.muted = !video.muted;
      syncMuteIcons();
    };

    speedBtn.onclick = () => {
      speedIdx = (speedIdx + 1) % speeds.length;
      video.playbackRate = speeds[speedIdx];
      speedBtn.textContent = `${speeds[speedIdx]}x`;
    };

    fsBtn.onclick = () => {
      const stage = $("#lightboxStage");
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      } else if (stage && stage.requestFullscreen) {
        stage.requestFullscreen().catch(() => {});
      }
    };
  }

  function closeLightbox() {
    const lightbox = $("#lightbox");
    const mediaWrap = $("#lightboxMediaWrap");
    if (!lightbox || !lightbox.classList.contains("is-open")) return;

    if (activeLightboxVideo) {
      activeLightboxVideo.pause();
      activeLightboxVideo.removeAttribute("src");
      activeLightboxVideo = null;
    }

    if (mediaWrap) mediaWrap.innerHTML = "";
    lightbox.classList.remove("is-open");
    lightbox.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";

    const heroVideo = $("#heroVideo");
    if (heroVideo && heroWasPlayingBeforeLightbox) {
      heroVideo.play().catch(() => {});
    }
  }

  function stepLightbox(delta) {
    if (lightboxList.length <= 1) return;
    const nextIdx = (lightboxIndex + delta + lightboxList.length) % lightboxList.length;
    openLightbox(lightboxList[nextIdx], lightboxList, nextIdx);
  }

  function initLightboxEvents() {
    $("#lightboxClose")?.addEventListener("click", closeLightbox);
    $("#lightboxBackdrop")?.addEventListener("click", closeLightbox);
    $("#lbPrevBtn")?.addEventListener("click", () => stepLightbox(-1));
    $("#lbNextBtn")?.addEventListener("click", () => stepLightbox(1));

    document.addEventListener("keydown", (e) => {
      const lightbox = $("#lightbox");
      if (!lightbox || !lightbox.classList.contains("is-open")) return;

      if (e.key === "Escape") closeLightbox();
      else if (e.key === "ArrowLeft") stepLightbox(-1);
      else if (e.key === "ArrowRight") stepLightbox(1);
      else if (e.key === " " && activeLightboxVideo && document.activeElement.tagName !== "BUTTON") {
        e.preventDefault();
        activeLightboxVideo.paused ? activeLightboxVideo.play().catch(() => {}) : activeLightboxVideo.pause();
      }
    });
  }

  /* --------------------------------------------------------------------------
     6. SCROLL REVEALS, COUNTER STATS & NAVBAR STATE
     -------------------------------------------------------------------------- */
  function initScrollAndCounters() {
    const navbar = $("#navbar");
    const navToggle = $("#navToggle");
    const mobileDrawer = $("#mobileDrawer");

    window.addEventListener(
      "scroll",
      () => {
        if (navbar) navbar.classList.toggle("is-scrolled", window.scrollY > 24);
      },
      { passive: true }
    );

    if (navToggle && mobileDrawer) {
      navToggle.addEventListener("click", () => {
        const open = !mobileDrawer.classList.contains("is-open");
        mobileDrawer.classList.toggle("is-open", open);
        navToggle.classList.toggle("is-open", open);
        navToggle.setAttribute("aria-expanded", String(open));
        mobileDrawer.setAttribute("aria-hidden", String(!open));
      });

      $$(".mobile-drawer a", mobileDrawer).forEach((link) => {
        link.addEventListener("click", () => {
          mobileDrawer.classList.remove("is-open");
          navToggle.classList.remove("is-open");
          navToggle.setAttribute("aria-expanded", "false");
          mobileDrawer.setAttribute("aria-hidden", "true");
        });
      });
    }

    // Reveal animations
    const revealObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          revealObs.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );

    $$(".reveal").forEach((el) => revealObs.observe(el));

    // Stat count-up animation
    const statObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target;
          animateCounter(el);
          statObs.unobserve(el);
        });
      },
      { threshold: 0.4 }
    );

    $$("[data-count-target]").forEach((el) => statObs.observe(el));
  }

  function animateCounter(el) {
    const target = Number(el.dataset.countTarget);
    const decimals = Number(el.dataset.countDecimals || 0);
    const suffix = el.dataset.countSuffix || "";

    if (REDUCED_MOTION || !Number.isFinite(target)) {
      el.textContent = `${target.toFixed(decimals)}${suffix}`;
      return;
    }

    const duration = 1250;
    const start = performance.now();

    function tick(now) {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = target * eased;
      el.textContent = `${current.toFixed(decimals)}${suffix}`;
      if (progress < 1) requestAnimationFrame(tick);
      else el.textContent = `${target.toFixed(decimals)}${suffix}`;
    }

    requestAnimationFrame(tick);
  }

  /* --------------------------------------------------------------------------
     7. CUSTOM CURSOR FOLLOWER & MAGNETIC BUTTON PHYSICS
     -------------------------------------------------------------------------- */
  function initCursorAndMagnetics() {
    if (!FINE_POINTER || REDUCED_MOTION) return;

    const dot = $("#cursorDot");
    const ring = $("#cursorRing");
    const label = $("#cursorLabel");
    if (!dot || !ring) return;

    let mouseX = -100;
    let mouseY = -100;
    let ringX = -100;
    let ringY = -100;

    document.addEventListener("mousemove", (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      dot.style.opacity = "1";
      ring.style.opacity = "1";
      dot.style.left = `${mouseX}px`;
      dot.style.top = `${mouseY}px`;
    });

    document.addEventListener("mouseleave", () => {
      dot.style.opacity = "0";
      ring.style.opacity = "0";
    });

    function loop() {
      ringX += (mouseX - ringX) * 0.16;
      ringY += (mouseY - ringY) * 0.16;
      ring.style.left = `${ringX}px`;
      ring.style.top = `${ringY}px`;
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);

    bindCursorTargets();

    // Magnetic button pull
    $$(".magnetic").forEach((el) => {
      el.addEventListener("mousemove", (e) => {
        const rect = el.getBoundingClientRect();
        const relX = (e.clientX - rect.left - rect.width / 2) * 0.22;
        const relY = (e.clientY - rect.top - rect.height / 2) * 0.22;
        el.style.transform = `translate(${relX}px, ${relY}px)`;
      });
      el.addEventListener("mouseleave", () => {
        el.style.transform = "";
      });
    });
  }

  function bindCursorTargets() {
    if (!FINE_POINTER || REDUCED_MOTION) return;
    const ring = $("#cursorRing");
    const label = $("#cursorLabel");
    if (!ring || !label) return;

    $$("[data-cursor]").forEach((target) => {
      if (target.dataset.cursorBound === "true") return;
      target.dataset.cursorBound = "true";

      target.addEventListener("mouseenter", () => {
        label.textContent = target.dataset.cursor || "VIEW";
        ring.classList.add("is-active");
      });

      target.addEventListener("mouseleave", () => {
        ring.classList.remove("is-active");
      });
    });
  }

  /* --------------------------------------------------------------------------
     8. ONE-CLICK COPY EMAIL & CONTACT BRIEF FORM
     -------------------------------------------------------------------------- */
  function initContact() {
    const copyBtn = $("#copyEmailBtn");
    const copyLabel = $("#copyEmailLabel");
    const email = (CONFIG.contact && CONFIG.contact.email) || "overallgraphics@gmail.com";

    if (copyBtn) {
      copyBtn.addEventListener("click", async () => {
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(email);
          } else {
            const temp = document.createElement("textarea");
            temp.value = email;
            document.body.appendChild(temp);
            temp.select();
            document.execCommand("copy");
            temp.remove();
          }
          if (copyLabel) copyLabel.textContent = "Copied!";
          showToast(`Email copied: ${email}`);
          setTimeout(() => {
            if (copyLabel) copyLabel.textContent = "Copy Email";
          }, 2200);
        } catch {
          showToast(`Email: ${email}`);
        }
      });
    }

    const form = $("#inquiryForm");
    const feedback = $("#formFeedback");
    if (form && feedback) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const data = new FormData(form);
        const name = String(data.get("name") || "").trim();
        const senderEmail = String(data.get("email") || "").trim();
        const projectType = String(data.get("projectType") || "").trim();
        const budget = String(data.get("budget") || "").trim();
        const message = String(data.get("message") || "").trim();

        if (!name || !senderEmail || !projectType || !budget || !message) {
          feedback.className = "form-feedback is-error";
          feedback.textContent = "Please complete all fields before sending your brief.";
          return;
        }

        const subject = encodeURIComponent(`[Portfolio Brief] ${projectType} — ${name}`);
        const body = encodeURIComponent(
          `Hi,\n\nName: ${name}\nEmail: ${senderEmail}\nProject Type: ${projectType}\nBudget: ${budget}\n\nProject Details:\n${message}`
        );
        const mailtoHref = `mailto:${email}?subject=${subject}&body=${body}`;

        feedback.className = "form-feedback is-success";
        feedback.innerHTML = `Brief prepared for <strong>${name}</strong>! <a href="${mailtoHref}" style="text-decoration:underline;">Click here to launch your email app</a> or message directly on WhatsApp.`;
        showToast("Project brief ready to send!");
        form.reset();
      });
    }
  }

  /* --------------------------------------------------------------------------
     BOOT
     -------------------------------------------------------------------------- */
  document.addEventListener("DOMContentLoaded", () => {
    hydrateConfig();
    initHeroShowreel();
    initFilters();
    renderShowcaseGrid("videos");
    renderShowcaseGrid("behance");
    initLightboxEvents();
    initScrollAndCounters();
    initCursorAndMagnetics();
    initContact();
  });
})();
