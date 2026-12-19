/* ============================================
   KSENIA SHLEPOTINA — WORKS ARCHIVE
   Gallery, filters, image viewer, video modal
   ============================================ */

(() => {
  "use strict";

  const LABELS = {
    eleganzza: "ELEGANZZA",
    labbra: "LABBRA",
    igor: "IGOR YORK",
    fiore: "FIORE BAG",
    gift: "GIFT CARDS",
    brands: "BRANDS",
    personal: "PERSONAL",
  };

  const PLAY_ICON =
    '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M3 1.6v12.8c0 .8.9 1.3 1.6.9l9.4-6.4c.6-.4.6-1.3 0-1.7L4.6.7C3.9.3 3 .8 3 1.6Z" fill="currentColor"/></svg>';

  const works = Array.isArray(window.WORKS) ? window.WORKS : [];
  const grid = document.getElementById("grid");
  const countEl = document.getElementById("count");
  const chipEls = Array.from(document.querySelectorAll(".chip"));
  const validFilters = new Set(chipEls.map((chip) => chip.dataset.filter));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pad = (number) => String(number).padStart(2, "0");

  /* ---------- Render ---------- */

  const cells = [];
  const counts = { image: {}, video: {} };
  const fragment = document.createDocumentFragment();

  works.forEach((work) => {
    if (!work || !work.t || !work.p || !work.s) return;

    const isVideo = work.t === "video";
    const typeCounts = counts[isVideo ? "video" : "image"];
    typeCounts[work.p] = (typeCounts[work.p] || 0) + 1;
    const number = typeCounts[work.p];
    const projectLabel = LABELS[work.p] || work.p.toUpperCase();

    const cell = document.createElement("div");
    cell.className = "cell";
    cell.dataset.type = isVideo ? "video" : "image";
    cell.dataset.project = work.p;
    cell.dataset.src = work.s;
    if (isVideo) {
      cell.dataset.video = work.s;
      cell.dataset.poster = work.po || "";
    }

    const button = document.createElement("button");
    button.type = "button";
    button.className = isVideo ? "item item--video" : "item";
    button.setAttribute(
      "aria-label",
      `${projectLabel} — ${isVideo ? "видео" : "фото"} ${number}`
    );

    const image = document.createElement("img");
    image.src = isVideo ? work.po : work.s;
    if (work.w) image.width = work.w;
    if (work.h) image.height = work.h;
    image.loading = "lazy";
    image.decoding = "async";
    image.alt = "";
    button.appendChild(image);

    if (isVideo) {
      const play = document.createElement("span");
      play.className = "play";
      play.setAttribute("aria-hidden", "true");
      play.innerHTML = PLAY_ICON;
      button.appendChild(play);
    }

    cell.appendChild(button);
    fragment.appendChild(cell);
    cells.push(cell);
  });

  grid.appendChild(fragment);

  /* ---------- Filters ---------- */

  const getHashFilter = () => {
    const raw = decodeURIComponent(window.location.hash.replace(/^#/, "")).toLowerCase();
    return validFilters.has(raw) ? raw : "all";
  };

  const updateUrl = (filter) => {
    const base = window.location.pathname + window.location.search;
    const next = filter === "all" ? base : `${base}#${filter}`;
    if (`${window.location.pathname}${window.location.search}${window.location.hash}` === next) return;
    try {
      window.history.replaceState(null, "", next);
    } catch (error) {
      /* file:// or restricted context — hash is not critical */
    }
  };

  const applyFilter = (filter, options = {}) => {
    const nextFilter = validFilters.has(filter) ? filter : "all";
    const { syncUrl = true, scroll = false } = options;
    let photos = 0;
    let videos = 0;

    cells.forEach((cell) => {
      const show =
        nextFilter === "all" ||
        (nextFilter === "video"
          ? cell.dataset.type === "video"
          : cell.dataset.project === nextFilter);
      cell.hidden = !show;
      if (!show) return;
      if (cell.dataset.type === "video") videos += 1;
      else photos += 1;
    });

    chipEls.forEach((chip) => {
      const active = chip.dataset.filter === nextFilter;
      chip.classList.toggle("is-active", active);
      chip.setAttribute("aria-pressed", active ? "true" : "false");
    });

    const parts = [];
    if (photos) parts.push(`${photos} фото`);
    if (videos) parts.push(`${videos} видео`);
    countEl.textContent = parts.join(" · ");

    if (syncUrl) updateUrl(nextFilter);
    if (scroll && window.scrollY > 140) {
      window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    }
  };

  chipEls.forEach((chip) => {
    chip.addEventListener("click", () => {
      applyFilter(chip.dataset.filter, { scroll: true });
    });
  });

  window.addEventListener("hashchange", () => {
    applyFilter(getHashFilter(), { syncUrl: false, scroll: false });
  });

  applyFilter(getHashFilter(), { syncUrl: false, scroll: false });

  /* ---------- Shared helpers ---------- */

  const updateBodyLock = () => {
    const viewer = document.getElementById("viewer");
    const videoModal = document.getElementById("video-modal");
    const locked =
      Boolean(viewer?.classList.contains("is-open")) ||
      Boolean(videoModal?.classList.contains("is-open"));
    document.body.classList.toggle("is-locked", locked);
  };

  const trapFocus = (container, event) => {
    if (event.key !== "Tab") return;
    const focusable = Array.from(
      container.querySelectorAll(
        'a[href], button:not([disabled]), video[controls], [tabindex]:not([tabindex="-1"])'
      )
    ).filter((element) => element.getClientRects().length > 0);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  /* ---------- Image viewer ---------- */

  const viewer = document.getElementById("viewer");
  const viewerImage = document.getElementById("viewer-img");
  const viewerCount = document.getElementById("viewer-count");
  const viewerClose = document.getElementById("viewer-close");
  const viewerPrev = document.getElementById("viewer-prev");
  const viewerNext = document.getElementById("viewer-next");
  let viewerItems = [];
  let viewerIndex = 0;
  let viewerLastFocus = null;

  const preloadNeighbor = (index) => {
    if (!viewerItems.length) return;
    const cell = viewerItems[(index + viewerItems.length) % viewerItems.length];
    if (!cell) return;
    const preload = new Image();
    preload.src = cell.dataset.src;
  };

  const showViewer = (index) => {
    if (!viewerItems.length) return;
    viewerIndex = (index + viewerItems.length) % viewerItems.length;
    const cell = viewerItems[viewerIndex];
    const button = cell.querySelector(".item");
    viewerImage.src = cell.dataset.src;
    viewerImage.alt = button?.getAttribute("aria-label") || "";
    viewerCount.textContent = `${pad(viewerIndex + 1)} / ${pad(viewerItems.length)}`;
    preloadNeighbor(viewerIndex + 1);
    preloadNeighbor(viewerIndex - 1);
  };

  const openViewer = (cell, button) => {
    viewerItems = cells.filter(
      (item) => !item.hidden && item.dataset.type === "image"
    );
    viewerIndex = viewerItems.indexOf(cell);
    if (viewerIndex < 0) return;
    viewerLastFocus = button;
    showViewer(viewerIndex);
    viewer.classList.add("is-open");
    viewer.setAttribute("aria-hidden", "false");
    updateBodyLock();
    viewerClose.focus({ preventScroll: true });
    window.setTimeout(() => {
      if (document.activeElement !== viewerClose) viewerClose.focus({ preventScroll: true });
    }, 60);
  };

  const closeViewer = (returnFocus = true) => {
    if (!viewer || !viewer.classList.contains("is-open")) return;
    viewer.classList.remove("is-open");
    viewer.setAttribute("aria-hidden", "true");
    updateBodyLock();
    if (returnFocus && viewerLastFocus && document.contains(viewerLastFocus)) {
      viewerLastFocus.focus();
    }
  };

  viewerClose?.addEventListener("click", () => closeViewer());
  viewerPrev?.addEventListener("click", () => showViewer(viewerIndex - 1));
  viewerNext?.addEventListener("click", () => showViewer(viewerIndex + 1));

  viewer?.addEventListener("click", (event) => {
    if (
      event.target === viewer ||
      event.target.classList.contains("viewer__stage")
    ) {
      closeViewer();
    }
  });

  let touchStartX = null;
  viewer?.addEventListener(
    "touchstart",
    (event) => {
      touchStartX = event.changedTouches[0]?.clientX ?? null;
    },
    { passive: true }
  );
  viewer?.addEventListener(
    "touchend",
    (event) => {
      if (touchStartX === null) return;
      const delta = (event.changedTouches[0]?.clientX ?? touchStartX) - touchStartX;
      if (Math.abs(delta) > 55) {
        showViewer(viewerIndex + (delta < 0 ? 1 : -1));
      }
      touchStartX = null;
    },
    { passive: true }
  );

  /* ---------- Video modal ---------- */

  const videoModal = document.getElementById("video-modal");
  const videoPlayer = document.getElementById("video-player");
  const videoClose = document.getElementById("video-close");
  let videoLastFocus = null;

  const openVideo = (cell, button) => {
    if (!videoModal || !videoPlayer) return;
    const source = cell.dataset.video;
    if (!source) return;
    videoLastFocus = button;
    videoPlayer.poster = cell.dataset.poster || "";
    videoPlayer.src = source;
    videoModal.classList.add("is-open");
    videoModal.setAttribute("aria-hidden", "false");
    updateBodyLock();
    videoClose.focus({ preventScroll: true });
    window.setTimeout(() => {
      if (document.activeElement !== videoClose) videoClose.focus({ preventScroll: true });
    }, 60);
    videoPlayer.muted = false;
    const playPromise = videoPlayer.play();
    if (playPromise) playPromise.catch(() => {});
  };

  const closeVideo = (returnFocus = true) => {
    if (!videoModal || !videoModal.classList.contains("is-open")) return;
    videoModal.classList.remove("is-open");
    videoModal.setAttribute("aria-hidden", "true");
    videoPlayer.pause();
    videoPlayer.removeAttribute("src");
    videoPlayer.load();
    updateBodyLock();
    if (returnFocus && videoLastFocus && document.contains(videoLastFocus)) {
      videoLastFocus.focus();
    }
  };

  videoClose?.addEventListener("click", () => closeVideo());

  videoModal?.addEventListener("click", (event) => {
    if (event.target === videoModal) closeVideo();
  });

  /* ---------- Grid clicks ---------- */

  grid.addEventListener("click", (event) => {
    const button = event.target.closest(".item");
    if (!button || !grid.contains(button)) return;
    const cell = button.closest(".cell");
    if (!cell) return;
    if (cell.dataset.type === "video") openVideo(cell, button);
    else openViewer(cell, button);
  });

  /* ---------- Keyboard ---------- */

  document.addEventListener("keydown", (event) => {
    if (viewer?.classList.contains("is-open")) {
      if (event.key === "Escape") {
        closeViewer();
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        showViewer(viewerIndex + 1);
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        showViewer(viewerIndex - 1);
        return;
      }
      trapFocus(viewer, event);
      return;
    }

    if (videoModal?.classList.contains("is-open")) {
      if (event.key === "Escape") {
        closeVideo();
        return;
      }
      trapFocus(videoModal, event);
    }
  });
})();
