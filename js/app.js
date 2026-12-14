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
  const BEHANCE_FEED_PROJECTS = Array.isArray(window.BEHANCE_FEED_PROJECTS) ? window.BEHANCE_FEED_PROJECTS : [];
  const BEHANCE_PROJECTS = [
    ...BEHANCE_FEED_PROJECTS,
    ...PROJECTS.filter((project) => Boolean(project.behanceUrl))
  ];
  const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const FINE_POINTER = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  // App state
  const activeFilters = { videos: "all", behance: "all" };
  let lightboxList = [];
  let lightboxIndex = -1;
  let activeLightboxVideo = null;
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
     2. HYDRATE STATIC CONFIG
     -------------------------------------------------------------------------- */
  function hydrateConfig() {
    $$("[data-config]").forEach((el) => {
      const val = getNestedValue(CONFIG, el.dataset.config);
      if (val !== null) el.textContent = val;
    });

    if (CONFIG.brand && CONFIG.brand.name) {
      document.title = `${CONFIG.brand.name} — ${CONFIG.brand.role || "Video Editor & Visual Designer"}`;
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
        const previewLabel = project.duration
          ? `${project.duration} · PREVIEW`
          : project.mediaType === "youtube"
          ? "WATCH"
          : "VIDEO · PREVIEW";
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
            class="video-card ${aspectClass}${isExternalProject ? " video-card--behance" : ""}${project.mediaType === "youtube" ? " video-card--youtube" : ""}"
            ${isExternalProject ? `href="${project.behanceUrl}" target="_blank" rel="noopener noreferrer"` : `role="button" tabindex="0"`}
            data-index="${idx}"
            data-accent="${project.accent || "lime"}"
            aria-label="${isExternalProject ? `View ${project.title} on Behance (opens in a new tab)` : `Play ${project.title}`}"
          >
            <div class="video-card__backdrop" aria-hidden="true"></div>
            <div class="video-card__media">${mediaMarkup}</div>
            <div class="video-card__scrim" aria-hidden="true"></div>

            ${
              isExternalProject
                ? ""
                : `
                  ${
                    project.mediaType === "youtube"
                      ? ""
                      : `
                        <div class="video-card__top">
                          <span class="card-badge">${mediaBadge}</span>
                          <span class="card-badge">${previewLabel}</span>
                        </div>
                      `
                  }

                  <div class="video-card__center-play" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="currentColor" width="22" height="22">
                      <polygon points="8,5 19,12 8,19" />
                    </svg>
                  </div>
                `
            }

            <div class="video-card__bottom">
              ${
                project.mediaType === "youtube"
                  ? ""
                  : `
                    <div class="video-card__meta">
                      <span>${project.categoryLabel}</span>
                      ${project.duration && !isExternalProject ? `<span>${project.duration}</span>` : ""}
                    </div>
                  `
              }
              <h3 class="video-card__title">${project.title}</h3>
              ${isExternalProject || project.mediaType === "youtube" ? "" : `<p class="video-card__client">${project.client}${project.metrics ? ` · ${project.metrics}` : ""}</p>`}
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

      }

      if (!project.behanceUrl) {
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
        ? `https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&controls=1&playsinline=1&rel=0`
        : project.videoUrl;
      iframe.title = project.title;
      iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen";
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
    $("#lightboxCategory").classList.toggle("hidden", project.mediaType === "youtube");
    $("#lightboxClient").textContent = project.client || "Client";
    $("#lightboxClient").classList.toggle("hidden", project.mediaType === "youtube");
    const metric = project.metrics || project.duration || "";
    $("#lightboxMetrics").textContent = metric;
    $("#lightboxMetrics").classList.toggle("hidden", !metric);
    $("#lightboxTitle").textContent = project.title;

    const bd = project.breakdown;
    $(".breakdown-list").classList.toggle("hidden", !bd);
    if (bd) {
      $("#lbPacing").textContent = bd.pacing || "";
      $("#lbColor").textContent = bd.color || "";
      $("#lbSound").textContent = bd.sound || "";

      $("#lbTools").innerHTML = (bd.tools || [])
        .map((tool) => `<span class="spec-pill">${tool}</span>`)
        .join("");
    }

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
     6. SCROLL REVEALS & NAVBAR STATE
     -------------------------------------------------------------------------- */
  function initScrollAndNavigation() {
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

  }

  /* --------------------------------------------------------------------------
     7. MAGNETIC BUTTON PHYSICS
     -------------------------------------------------------------------------- */
  function initMagneticButtons() {
    if (!FINE_POINTER || REDUCED_MOTION) return;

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

  /* --------------------------------------------------------------------------
     BOOT
     -------------------------------------------------------------------------- */
  document.addEventListener("DOMContentLoaded", () => {
    hydrateConfig();
    initFilters();
    renderShowcaseGrid("videos");
    renderShowcaseGrid("behance");
    initLightboxEvents();
    initScrollAndNavigation();
    initMagneticButtons();
  });
})();
