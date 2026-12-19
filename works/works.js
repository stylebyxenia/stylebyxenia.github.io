/* ============================================
   KSENIA SHLEPOTINA — WORKS ARCHIVE
   Folder tree, hash routing, masonry, viewer
   ============================================ */

(() => {
  "use strict";

  const TREE = Array.isArray(window.WORKS_TREE) ? window.WORKS_TREE : [];
  const WORKS = Array.isArray(window.WORKS) ? window.WORKS : [];

  const PLAY_ICON =
    '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M3 1.6v12.8c0 .8.9 1.3 1.6.9l9.4-6.4c.6-.4.6-1.3 0-1.7L4.6.7C3.9.3 3 .8 3 1.6Z" fill="currentColor"/></svg>';
  const FOLDER_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h5l2 2h8A1.5 1.5 0 0 1 21 9.5v8A1.5 1.5 0 0 1 19.5 19h-15A1.5 1.5 0 0 1 3 17.5v-10Z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>';

  const pad = (number) => String(number).padStart(2, "0");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const topEl = document.querySelector(".top");
  const view = document.getElementById("view");
  const treeEl = document.getElementById("tree");
  const crumbsEl = document.getElementById("crumbs");
  const selectEl = document.getElementById("folder-select");
  const countEl = document.getElementById("count");

  const projectByKey = new Map(TREE.map((project) => [project.key, project]));
  const projectOrder = new Map(TREE.map((project, index) => [project.key, index]));
  const groupOrder = new Map();
  TREE.forEach((project) => {
    project.groups.forEach((group, index) => {
      groupOrder.set(`${project.key}/${group.key}`, index);
    });
  });

  /* ---------- Stats ---------- */

  const newStats = () => ({ photos: 0, videos: 0 });
  const projectStats = new Map();
  const groupStats = new Map();

  const statsFor = (map, key) => {
    if (!map.has(key)) map.set(key, newStats());
    return map.get(key);
  };

  WORKS.forEach((work) => {
    const projectStat = statsFor(projectStats, work.p);
    const groupStat = statsFor(groupStats, `${work.p}/${work.g}`);
    if (work.t === "video") {
      projectStat.videos += 1;
      groupStat.videos += 1;
    } else {
      projectStat.photos += 1;
      groupStat.photos += 1;
    }
  });

  const totalStats = newStats();
  projectStats.forEach((stat) => {
    totalStats.photos += stat.photos;
    totalStats.videos += stat.videos;
  });

  const totalOf = (stat) => stat.photos + stat.videos;

  const formatCounts = (stat) => {
    const parts = [];
    if (stat.photos) parts.push(`${stat.photos} фото`);
    if (stat.videos) parts.push(`${stat.videos} видео`);
    return parts.join(" · ") || "0";
  };

  const getProjectStat = (key) => projectStats.get(key) || newStats();
  const getGroupStat = (projectKey, groupKey) =>
    groupStats.get(`${projectKey}/${groupKey}`) || newStats();

  const projectLabel = (key) => projectByKey.get(key)?.label || key.toUpperCase();

  /* ---------- All media in folder-tree order ---------- */

  const orderedWorks = WORKS.slice().sort((a, b) => {
    const projectDelta =
      (projectOrder.get(a.p) ?? 99) - (projectOrder.get(b.p) ?? 99);
    if (projectDelta) return projectDelta;
    return (
      (groupOrder.get(`${a.p}/${a.g}`) ?? 99) -
      (groupOrder.get(`${b.p}/${b.g}`) ?? 99)
    );
  });
  const allPhotos = orderedWorks.filter((work) => work.t !== "video");
  const allVideos = orderedWorks.filter((work) => work.t === "video");

  /* ---------- Accessible labels for media ---------- */

  const typeCounters = { image: {}, video: {} };
  const ariaFor = new WeakMap();
  WORKS.forEach((work) => {
    const counters = typeCounters[work.t] || typeCounters.image;
    counters[work.p] = (counters[work.p] || 0) + 1;
    const kind = work.t === "video" ? "видео" : "фото";
    ariaFor.set(work, `${projectLabel(work.p)} — ${kind} ${counters[work.p]}`);
  });

  /* ---------- Routes ---------- */

  const routeHref = (projectKey, groupKey) => {
    if (!projectKey) return "#/";
    return groupKey ? `#/${projectKey}/${groupKey}` : `#/${projectKey}`;
  };

  const parseRoute = () => {
    let raw = "";
    try {
      raw = decodeURIComponent(window.location.hash.replace(/^#\/?/, ""));
    } catch {
      raw = "";
    }
    if (!raw || raw === "all") return { view: "root" };
    if (raw === "photos") return { view: "photos" };
    if (raw === "videos") return { view: "videos" };
    const [projectKey, groupKey] = raw.split("/");
    const project = projectByKey.get(projectKey);
    if (!project) return { view: "root" };
    if (groupKey) {
      const group = project.groups.find((item) => item.key === groupKey);
      if (group) return { view: "group", project, group };
    }
    return { view: "project", project };
  };

  const routeValue = (route) => {
    if (route.view === "photos" || route.view === "videos") return route.view;
    if (route.view === "group") return `${route.project.key}/${route.group.key}`;
    if (route.view === "project") return route.project.key;
    return "";
  };

  /* ---------- Sidebar tree ---------- */

  const treeLinks = new Map();

  const makeTreeLink = (routeKey, label, count, className) => {
    const link = document.createElement("a");
    link.className = className;
    link.href = routeKey ? `#/${routeKey}` : "#/";
    link.dataset.route = routeKey;
    const name = document.createElement("span");
    name.textContent = label;
    const number = document.createElement("span");
    number.className = "tree__count";
    number.textContent = String(count);
    link.append(name, number);
    treeLinks.set(routeKey, link);
    return link;
  };

  const buildTree = () => {
    treeEl.replaceChildren();
    treeEl.append(
      makeTreeLink("", "Все работы", totalOf(totalStats), "tree__all")
    );

    const collections = document.createElement("div");
    collections.className = "tree__collections";
    collections.append(
      makeTreeLink("photos", "Все фото", totalStats.photos, "tree__collection"),
      makeTreeLink("videos", "Все видео", totalStats.videos, "tree__collection")
    );
    treeEl.append(collections);

    TREE.forEach((project) => {
      const wrap = document.createElement("div");
      wrap.className = "tree__project";
      const stat = getProjectStat(project.key);
      wrap.append(
        makeTreeLink(project.key, project.label, totalOf(stat), "tree__project-link")
      );

      if (project.groups.length > 1) {
        const children = document.createElement("div");
        children.className = "tree__children";
        project.groups.forEach((group) => {
          const groupStat = getGroupStat(project.key, group.key);
          children.append(
            makeTreeLink(
              `${project.key}/${group.key}`,
              group.label,
              totalOf(groupStat),
              "tree__sub-link"
            )
          );
        });
        wrap.append(children);
      }

      treeEl.append(wrap);
    });
  };

  /* ---------- Mobile folder picker ---------- */

  const buildSelect = () => {
    selectEl.replaceChildren();
    selectEl.append(new Option(`Все работы — ${totalOf(totalStats)}`, ""));
    selectEl.append(new Option(`Все фото — ${totalStats.photos}`, "photos"));
    selectEl.append(new Option(`Все видео — ${totalStats.videos}`, "videos"));

    TREE.forEach((project) => {
      const optgroup = document.createElement("optgroup");
      optgroup.label = project.label;
      const stat = getProjectStat(project.key);
      optgroup.append(new Option(`${project.label} — ${totalOf(stat)}`, project.key));

      if (project.groups.length > 1) {
        project.groups.forEach((group) => {
          const groupStat = getGroupStat(project.key, group.key);
          optgroup.append(
            new Option(
              `${group.label} — ${totalOf(groupStat)}`,
              `${project.key}/${group.key}`
            )
          );
        });
      }
      selectEl.append(optgroup);
    });

    selectEl.addEventListener("change", () => {
      window.location.hash = selectEl.value ? `#/${selectEl.value}` : "#/";
    });
  };

  const syncNav = (route) => {
    const current = routeValue(route);
    treeLinks.forEach((link, key) => {
      const exact = key === current;
      const parent = route.view === "group" && key === route.project.key;
      link.classList.toggle("is-active", exact);
      link.classList.toggle("is-parent", parent);
      if (exact) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
    selectEl.value = current;
  };

  /* ---------- Breadcrumbs ---------- */

  const renderCrumbs = (route) => {
    crumbsEl.replaceChildren();

    if (route.view === "root") {
      crumbsEl.hidden = true;
      return;
    }
    crumbsEl.hidden = false;

    const addLink = (label, href) => {
      const link = document.createElement("a");
      link.href = href;
      link.textContent = label;
      crumbsEl.append(link);
    };
    const addSep = () => {
      const sep = document.createElement("span");
      sep.className = "crumbs__sep";
      sep.setAttribute("aria-hidden", "true");
      sep.textContent = "/";
      crumbsEl.append(sep);
    };
    const addCurrent = (label) => {
      const current = document.createElement("span");
      current.className = "crumbs__current";
      current.setAttribute("aria-current", "page");
      current.textContent = label;
      crumbsEl.append(current);
    };

    addLink("Все работы", "#/");
    addSep();

    if (route.view === "photos") {
      addCurrent("Все фото");
      return;
    }
    if (route.view === "videos") {
      addCurrent("Все видео");
      return;
    }

    if (route.view === "project") {
      addCurrent(route.project.label);
      return;
    }

    addLink(route.project.label, routeHref(route.project.key));
    addSep();
    addCurrent(route.group.label);
  };

  /* ---------- View helpers ---------- */

  const makeHead = (title, countText) => {
    const head = document.createElement("div");
    head.className = "view-head";
    const heading = document.createElement("h2");
    heading.className = "view-title";
    heading.textContent = title;
    const count = document.createElement("span");
    count.className = "view-count";
    count.textContent = countText;
    head.append(heading, count);
    return head;
  };

  const makeChips = (project, activeGroupKey) => {
    if (project.groups.length <= 1) return null;

    const nav = document.createElement("nav");
    nav.className = "subfolders";
    nav.setAttribute("aria-label", `Папки ${project.label}`);

    const makeChip = (label, count, href, active) => {
      const link = document.createElement("a");
      link.className = "subchip";
      link.href = href;
      if (active) {
        link.classList.add("is-active");
        link.setAttribute("aria-current", "page");
      }
      const text = document.createElement("span");
      text.className = "subchip__label";
      text.textContent = label;
      link.append(text);
      const number = document.createElement("span");
      number.className = "subchip__count";
      number.textContent = String(count);
      link.append(number);
      return link;
    };

    const projectStat = getProjectStat(project.key);
    nav.append(
      makeChip("Все в папке", totalOf(projectStat), routeHref(project.key), !activeGroupKey)
    );

    project.groups.forEach((group) => {
      const groupStat = getGroupStat(project.key, group.key);
      nav.append(
        makeChip(
          group.label,
          totalOf(groupStat),
          routeHref(project.key, group.key),
          activeGroupKey === group.key
        )
      );
    });

    return nav;
  };

  const makeCollectionChips = (activeView) => {
    const nav = document.createElement("nav");
    nav.className = "subfolders collection-chips";
    nav.setAttribute("aria-label", "Подборки работ");

    const items = [
      { key: "root", label: "Все работы", count: totalOf(totalStats), href: "#/" },
      { key: "photos", label: "Все фото", count: totalStats.photos, href: "#/photos" },
      { key: "videos", label: "Все видео", count: totalStats.videos, href: "#/videos" },
    ];

    items.forEach((item) => {
      const link = document.createElement("a");
      link.className = "subchip";
      link.href = item.href;
      if (item.key === activeView) {
        link.classList.add("is-active");
        link.setAttribute("aria-current", "page");
      }
      const text = document.createElement("span");
      text.className = "subchip__label";
      text.textContent = item.label;
      const number = document.createElement("span");
      number.className = "subchip__count";
      number.textContent = String(item.count);
      link.append(text, number);
      nav.append(link);
    });

    return nav;
  };

  const buildMasonry = (items) => {
    const masonry = document.createElement("div");
    masonry.className = "masonry";

    const fragment = document.createDocumentFragment();
    items.forEach((work) => {
      const isVideo = work.t === "video";
      const cell = document.createElement("div");
      cell.className = "cell";
      cell.dataset.type = isVideo ? "video" : "image";
      cell.dataset.project = work.p;
      if (isVideo) {
        cell.dataset.video = work.s;
        cell.dataset.poster = work.po || "";
        if (work.w) cell.dataset.w = work.w;
        if (work.h) cell.dataset.h = work.h;
      } else {
        cell.dataset.src = work.s;
      }

      const button = document.createElement("button");
      button.type = "button";
      button.className = isVideo ? "item item--video" : "item";
      button.setAttribute("aria-label", ariaFor.get(work) || projectLabel(work.p));

      const image = document.createElement("img");
      image.src = isVideo ? work.po : work.s;
      if (work.w) image.width = work.w;
      if (work.h) image.height = work.h;
      image.loading = "lazy";
      image.decoding = "async";
      image.alt = "";
      button.append(image);

      if (isVideo) {
        const play = document.createElement("span");
        play.className = "play";
        play.setAttribute("aria-hidden", "true");
        play.innerHTML = PLAY_ICON;
        button.append(play);
      }

      cell.append(button);
      fragment.append(cell);
    });

    masonry.append(fragment);
    return masonry;
  };

  const makeGroupSection = (project, group) => {
    const items = WORKS.filter((work) => work.p === project.key && work.g === group.key);
    if (!items.length) return null;

    const section = document.createElement("section");
    section.className = "group";
    section.setAttribute("aria-label", group.label);

    const head = document.createElement("div");
    head.className = "group-head";

    const title = document.createElement("h3");
    title.className = "group-title";
    const titleLink = document.createElement("a");
    titleLink.href = routeHref(project.key, group.key);
    titleLink.textContent = group.label;
    title.append(titleLink);

    const count = document.createElement("span");
    count.className = "group-count";
    count.textContent = formatCounts(getGroupStat(project.key, group.key));

    const more = document.createElement("a");
    more.className = "group-more";
    more.href = routeHref(project.key, group.key);
    more.setAttribute("aria-label", `Открыть папку ${group.label}`);
    more.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

    head.append(title, count, more);
    section.append(head, buildMasonry(items));
    return section;
  };

  /* ---------- Views ---------- */

  const renderRoot = () => {
    view.append(
      makeHead("Все работы", `${TREE.length} папок`),
      makeCollectionChips("root")
    );

    const grid = document.createElement("div");
    grid.className = "folder-grid";

    TREE.forEach((project) => {
      const stat = getProjectStat(project.key);
      const card = document.createElement("a");
      card.className = "folder-card";
      card.href = routeHref(project.key);

      const image = document.createElement("img");
      image.src = project.cover;
      image.alt = "";
      image.loading = "lazy";
      image.decoding = "async";
      if (project.pos) image.style.objectPosition = project.pos;

      const body = document.createElement("span");
      body.className = "folder-card__body";

      const name = document.createElement("span");
      name.className = "folder-card__name";
      name.innerHTML = FOLDER_ICON;
      name.append(document.createTextNode(project.label));

      const count = document.createElement("span");
      count.className = "folder-card__count";
      count.textContent = formatCounts(stat);

      body.append(name, count);
      card.append(image, body);
      grid.append(card);
    });

    view.append(grid);
  };

  const renderProject = (project) => {
    const stat = getProjectStat(project.key);
    view.append(makeHead(project.label, formatCounts(stat)));

    const chips = makeChips(project, null);
    if (chips) view.append(chips);

    if (project.groups.length > 1) {
      project.groups.forEach((group) => {
        const section = makeGroupSection(project, group);
        if (section) view.append(section);
      });
    } else {
      view.append(
        buildMasonry(WORKS.filter((work) => work.p === project.key))
      );
    }
  };

  const renderGroup = (project, group) => {
    const stat = getGroupStat(project.key, group.key);
    view.append(makeHead(group.label, formatCounts(stat)));

    const chips = makeChips(project, group.key);
    if (chips) view.append(chips);

    view.append(
      buildMasonry(
        WORKS.filter((work) => work.p === project.key && work.g === group.key)
      )
    );
  };

  const renderCollection = (kind) => {
    const isPhotos = kind === "photos";
    const stat = isPhotos
      ? { photos: totalStats.photos, videos: 0 }
      : { photos: 0, videos: totalStats.videos };
    view.append(
      makeHead(isPhotos ? "Все фото" : "Все видео", formatCounts(stat)),
      makeCollectionChips(kind),
      buildMasonry(isPhotos ? allPhotos : allVideos)
    );
  };

  /* ---------- Render route ---------- */

  const renderRoute = (scroll = false) => {
    const route = parseRoute();
    syncNav(route);
    renderCrumbs(route);

    document.title =
      route.view === "photos"
        ? "Все фото — Работы — Ксения Шлепотина"
        : route.view === "videos"
        ? "Все видео — Работы — Ксения Шлепотина"
        : route.view === "project"
        ? `${route.project.label} — Работы — Ксения Шлепотина`
        : route.view === "group"
        ? `${route.group.label} — Работы — Ксения Шлепотина`
        : "Работы — Ксения Шлепотина";

    view.style.animation = "none";
    void view.offsetWidth;
    view.style.animation = "";
    view.replaceChildren();

    if (route.view === "photos" || route.view === "videos") {
      renderCollection(route.view);
    } else if (route.view === "project") {
      renderProject(route.project);
    } else if (route.view === "group") {
      renderGroup(route.project, route.group);
    } else {
      renderRoot();
    }

    if (scroll) window.scrollTo(0, 0);
  };

  /* ---------- Shared overlay helpers ---------- */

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
    viewerItems = Array.from(view.querySelectorAll('.cell[data-type="image"]'));
    viewerIndex = viewerItems.indexOf(cell);
    if (viewerIndex < 0) return;
    viewerLastFocus = button;
    showViewer(viewerIndex);
    viewer.classList.add("is-open");
    viewer.setAttribute("aria-hidden", "false");
    updateBodyLock();
    viewerClose.focus({ preventScroll: true });
    window.setTimeout(() => {
      if (document.activeElement !== viewerClose) {
        viewerClose.focus({ preventScroll: true });
      }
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
    const width = Number(cell.dataset.w) || 9;
    const height = Number(cell.dataset.h) || 16;
    const ratio = width / height;
    const maxWidth = height > width ? 430 : 860;
    videoPlayer.style.aspectRatio = `${width} / ${height}`;
    videoPlayer.style.width = `min(92vw, ${maxWidth}px, calc(80vh * ${ratio.toFixed(6)}))`;
    videoLastFocus = button;
    videoPlayer.poster = cell.dataset.poster || "";
    videoPlayer.src = source;
    videoModal.classList.add("is-open");
    videoModal.setAttribute("aria-hidden", "false");
    updateBodyLock();
    videoClose.focus({ preventScroll: true });
    window.setTimeout(() => {
      if (document.activeElement !== videoClose) {
        videoClose.focus({ preventScroll: true });
      }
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

  /* ---------- Grid interaction ---------- */

  view.addEventListener("click", (event) => {
    const button = event.target.closest(".item");
    if (!button || !view.contains(button)) return;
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

  /* ---------- Header height for sticky elements ---------- */

  const setBarHeight = () => {
    if (!topEl) return;
    document.documentElement.style.setProperty(
      "--bar-h",
      `${Math.ceil(topEl.getBoundingClientRect().height)}px`
    );
  };

  if (window.ResizeObserver && topEl) {
    new ResizeObserver(setBarHeight).observe(topEl);
  }
  window.addEventListener("resize", setBarHeight);

  /* ---------- Skip link ---------- */

  document.querySelector(".skip")?.addEventListener("click", (event) => {
    event.preventDefault();
    view.focus();
  });

  /* ---------- Init ---------- */

  buildTree();
  buildSelect();
  setBarHeight();
  if (countEl) countEl.textContent = formatCounts(totalStats);

  window.addEventListener("hashchange", () => {
    closeViewer(false);
    closeVideo(false);
    renderRoute(true);
  });

  renderRoute(false);
})();
