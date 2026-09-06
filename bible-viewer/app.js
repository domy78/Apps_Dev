(function () {
  "use strict";

  const state = {
    index: [],
    bookBySlug: new Map(),
    currentBook: null,
    currentChapter: 1,
    cache: new Map(),
  };

  const els = {
    otList: document.getElementById("otList"),
    ntList: document.getElementById("ntList"),
    sidebar: document.getElementById("sidebar"),
    sidebarBackdrop: document.getElementById("sidebarBackdrop"),
    menuToggle: document.getElementById("menuToggle"),
    content: document.getElementById("content"),
    chapterNav: document.getElementById("chapterNav"),
    currentBookLabel: document.getElementById("currentBook"),
    chapterSelect: document.getElementById("chapterSelect"),
    prevChapter: document.getElementById("prevChapter"),
    nextChapter: document.getElementById("nextChapter"),
    searchForm: document.getElementById("searchForm"),
    searchInput: document.getElementById("searchInput"),
    searchResults: document.getElementById("searchResults"),
  };

  function dataUrl(path) {
    return new URL(path, document.baseURI).toString();
  }

  async function loadIndex() {
    const res = await fetch(dataUrl("data/index.json"));
    if (!res.ok) throw new Error("Failed to load Bible index");
    state.index = await res.json();
    state.index.forEach((b) => state.bookBySlug.set(b.slug, b));
    renderBookLists();
  }

  async function loadBook(slug) {
    if (state.cache.has(slug)) return state.cache.get(slug);
    const res = await fetch(dataUrl(`data/books/${slug}.json`));
    if (!res.ok) throw new Error(`Failed to load ${slug}`);
    const data = await res.json();
    state.cache.set(slug, data);
    return data;
  }

  function renderBookLists() {
    els.otList.innerHTML = "";
    els.ntList.innerHTML = "";
    for (const book of state.index) {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = book.book;
      btn.dataset.slug = book.slug;
      btn.addEventListener("click", () => {
        navigateTo(book.slug, 1);
        closeSidebarOnMobile();
      });
      li.appendChild(btn);
      (book.testament === "OT" ? els.otList : els.ntList).appendChild(li);
    }
  }

  function setActiveBookButton(slug) {
    document.querySelectorAll(".book-list button").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.slug === slug);
    });
  }

  function populateChapterSelect(book) {
    els.chapterSelect.innerHTML = "";
    for (let i = 1; i <= book.chapterCount; i++) {
      const opt = document.createElement("option");
      opt.value = String(i);
      opt.textContent = `Chapter ${i}`;
      els.chapterSelect.appendChild(opt);
    }
  }

  async function navigateTo(slug, chapter, options) {
    const meta = state.bookBySlug.get(slug);
    if (!meta) return;
    chapter = Math.min(Math.max(1, chapter), meta.chapterCount);

    state.currentBook = meta;
    state.currentChapter = chapter;

    hideSearchResults();
    els.chapterNav.hidden = false;
    els.currentBookLabel.textContent = meta.book;
    populateChapterSelect(meta);
    els.chapterSelect.value = String(chapter);
    setActiveBookButton(slug);

    els.content.innerHTML = '<p class="hint">Loading…</p>';
    try {
      const data = await loadBook(slug);
      renderChapter(data, chapter);
    } catch (err) {
      els.content.innerHTML = `<p class="hint">Could not load ${meta.book}. Please try again.</p>`;
      console.error(err);
      return;
    }

    updatePrevNextState();
    if (!(options && options.skipHash)) {
      const verse = options && options.verse;
      const hash = verse ? `#${slug}/${chapter}/${verse}` : `#${slug}/${chapter}`;
      history.replaceState(null, "", hash);
    }
    if (!(options && options.skipScroll)) {
      els.content.closest(".reader").scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
    }
    if (options && options.verse) {
      scrollToVerse(options.verse);
    }
  }

  function renderChapter(bookData, chapter) {
    const verses = bookData.chapters[chapter - 1] || [];
    const title = document.createElement("h2");
    title.className = "chapter-title";
    title.textContent = `${bookData.book} ${chapter}`;

    const frag = document.createDocumentFragment();
    frag.appendChild(title);
    for (const v of verses) {
      const p = document.createElement("p");
      p.className = "verse";
      p.id = `v${v.v}`;
      const num = document.createElement("span");
      num.className = "vnum";
      num.textContent = v.v;
      p.appendChild(num);
      p.appendChild(document.createTextNode(v.t));
      frag.appendChild(p);
    }
    els.content.innerHTML = "";
    els.content.appendChild(frag);
  }

  function scrollToVerse(verseNum) {
    requestAnimationFrame(() => {
      const el = document.getElementById(`v${verseNum}`);
      if (el) {
        el.scrollIntoView({ block: "center" });
        el.classList.add("highlighted");
        setTimeout(() => el.classList.remove("highlighted"), 2000);
      }
    });
  }

  function updatePrevNextState() {
    const meta = state.currentBook;
    const atFirst = meta.order === 1 && state.currentChapter === 1;
    const atLast =
      meta.order === state.index.length && state.currentChapter === meta.chapterCount;
    els.prevChapter.disabled = atFirst;
    els.nextChapter.disabled = atLast;
  }

  function stepChapter(delta) {
    const meta = state.currentBook;
    if (!meta) return;
    let targetOrder = meta.order;
    let targetChapter = state.currentChapter + delta;

    if (targetChapter < 1) {
      targetOrder -= 1;
      if (targetOrder < 1) return;
      const prevMeta = state.index.find((b) => b.order === targetOrder);
      targetChapter = prevMeta.chapterCount;
    } else if (targetChapter > meta.chapterCount) {
      targetOrder += 1;
      const nextMeta = state.index.find((b) => b.order === targetOrder);
      if (!nextMeta) return;
      targetChapter = 1;
    }

    const targetMeta = state.index.find((b) => b.order === targetOrder);
    navigateTo(targetMeta.slug, targetChapter);
  }

  function hideSearchResults() {
    els.searchResults.hidden = true;
    els.searchResults.innerHTML = "";
  }

  function escapeRegExp(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function highlightMatch(text, query) {
    const re = new RegExp(`(${escapeRegExp(query)})`, "ig");
    return text.replace(re, "<mark>$1</mark>");
  }

  async function runSearch(query) {
    query = query.trim();
    if (query.length < 2) return;

    els.chapterNav.hidden = true;
    els.content.innerHTML = "";
    els.searchResults.hidden = false;
    els.searchResults.innerHTML = `<p class="hint">Searching for "${escapeHtml(query)}"…</p>`;

    const lowerQuery = query.toLowerCase();
    const results = [];
    const MAX_RESULTS = 150;

    for (const meta of state.index) {
      let data;
      try {
        data = await loadBook(meta.slug);
      } catch (err) {
        continue;
      }
      data.chapters.forEach((verses, chIdx) => {
        for (const v of verses) {
          if (v.t.toLowerCase().includes(lowerQuery)) {
            results.push({
              book: meta.book,
              slug: meta.slug,
              chapter: chIdx + 1,
              verse: v.v,
              text: v.t,
            });
            if (results.length >= MAX_RESULTS) break;
          }
        }
        if (results.length >= MAX_RESULTS) return;
      });
      if (results.length >= MAX_RESULTS) break;
    }

    renderSearchResults(query, results);
  }

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  function renderSearchResults(query, results) {
    if (results.length === 0) {
      els.searchResults.innerHTML = `<p class="no-results">No verses found for "${escapeHtml(query)}".</p>`;
      return;
    }

    const frag = document.createDocumentFragment();
    const heading = document.createElement("h2");
    heading.textContent = `${results.length} result${results.length === 1 ? "" : "s"} for "${query}"`;
    frag.appendChild(heading);

    for (const r of results) {
      const item = document.createElement("div");
      item.className = "result-item";
      const ref = document.createElement("button");
      ref.className = "ref";
      ref.type = "button";
      ref.textContent = `${r.book} ${r.chapter}:${r.verse}`;
      ref.addEventListener("click", () => {
        navigateTo(r.slug, r.chapter, { verse: r.verse });
      });
      const text = document.createElement("p");
      text.innerHTML = highlightMatch(escapeHtml(r.text), query);
      item.appendChild(ref);
      item.appendChild(text);
      frag.appendChild(item);
    }
    els.searchResults.innerHTML = "";
    els.searchResults.appendChild(frag);
  }

  function closeSidebarOnMobile() {
    els.sidebar.classList.remove("open");
    els.sidebarBackdrop.classList.remove("open");
    els.menuToggle.setAttribute("aria-expanded", "false");
  }

  function toggleSidebar() {
    const isOpen = els.sidebar.classList.toggle("open");
    els.sidebarBackdrop.classList.toggle("open", isOpen);
    els.menuToggle.setAttribute("aria-expanded", String(isOpen));
  }

  function parseHash() {
    const hash = location.hash.replace(/^#/, "");
    if (!hash) return null;
    const [slug, chapter, verse] = hash.split("/");
    if (!slug || !state.bookBySlug.has(slug)) return null;
    return {
      slug,
      chapter: parseInt(chapter, 10) || 1,
      verse: verse ? parseInt(verse, 10) : undefined,
    };
  }

  function initFromHash() {
    const parsed = parseHash();
    if (parsed) {
      navigateTo(parsed.slug, parsed.chapter, { skipHash: true, verse: parsed.verse });
    }
  }

  els.menuToggle.addEventListener("click", toggleSidebar);
  els.sidebarBackdrop.addEventListener("click", closeSidebarOnMobile);

  els.chapterSelect.addEventListener("change", () => {
    navigateTo(state.currentBook.slug, parseInt(els.chapterSelect.value, 10));
  });
  els.prevChapter.addEventListener("click", () => stepChapter(-1));
  els.nextChapter.addEventListener("click", () => stepChapter(1));

  els.searchForm.addEventListener("submit", (e) => {
    e.preventDefault();
    runSearch(els.searchInput.value);
  });

  window.addEventListener("hashchange", initFromHash);

  document.addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
    if (!state.currentBook) return;
    if (e.key === "ArrowRight") stepChapter(1);
    if (e.key === "ArrowLeft") stepChapter(-1);
  });

  loadIndex()
    .then(initFromHash)
    .catch((err) => {
      els.content.innerHTML = '<p class="hint">Failed to load the Bible index. Please refresh.</p>';
      console.error(err);
    });
})();
