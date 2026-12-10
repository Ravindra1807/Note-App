/* =
   NOTES APP – complete JS (sidebar, modal, colors, CRUD,
   pin / favorite / archive / trash, filters, search,
   grid/list view, localStorage)
= */

const STORE_KEY = "notes-app-v1";
const DEFAULT_COLOR = "#ffffff";
const CATEGORY_DOT = {
  Work: "#7C6CF2",
  Personal: "#EF8C61",
  Ideas: "#E0A82E",
  Travel: "#56A984",
};
const PRESETS = [
  "#E8E0FF",
  "#FFD5E5",
  "#D3EDFF",
  "#DBF8E4",
  "#FFF0C8",
  "#FFE0CC",
  "#E4E4E4",
  "#FDF5F7",
];

// Helpers  //
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (t = "") =>
  String(t).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function lighten(hex, amt = 0.55) {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c) => Math.round(c + (255 - c) * amt);
  return `rgb(${mix(n >> 16)}, ${mix((n >> 8) & 255)}, ${mix(n & 255)})`;
}
const bgOf = (hex, gradient) =>
  gradient ? `linear-gradient(135deg, ${hex}, ${lighten(hex)})` : hex;

function dateLabel(ts) {
  const d = new Date(ts),
    now = new Date();
  const day = (x) =>
    new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(now) - day(d)) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/* ---------- State & Storage ---------- */
const DAY = 86400000;
function seedNotes() {
  const t = Date.now();
  const mk = (title, content, category, color, ago) => ({
    id: uid(),
    title,
    content,
    category,
    color,
    gradient: false,
    pinned: false,
    favorite: false,
    archived: false,
    trashed: false,
    createdAt: t - ago * DAY,
    updatedAt: t - ago * DAY,
  });
  return [
    mk(
      "Product ideas",
      "Build a calmer daily workflow\nAdd a quick-capture widget\nExplore voice notes",
      "Work",
      "#E8E0FF",
      0,
    ),
    mk(
      "Books to read",
      "The Creative Act\nFour Thousand Weeks\nSteal Like an Artist",
      "Personal",
      "#FFD5E5",
      1,
    ),
    mk(
      "Weekend escape",
      "Book the cabin by the lake. Pack the camera, hiking shoes, and that blue thermos.",
      "Travel",
      "#DBF8E4",
      4,
    ),
    mk(
      "Meeting notes",
      "Launch is on track for next Thursday. Final copy review on Monday with the brand team.",
      "Work",
      "#D3EDFF",
      6,
    ),
  ];
}

function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.warn("Load failed", e);
  }
  return null;
}
function save() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state.notes));
  } catch (e) {
    console.warn("Save failed", e);
  }
}

const state = {
  notes: load() || seedNotes(),
  view: "all", // all | favorites | archived | trash
  category: "All",
  query: "",
  layout: "grid", // grid | list
  editingId: null,
  draft: { color: DEFAULT_COLOR, gradient: false, pinned: false },
};
save();

/*  Elements  */
const sidebar = $("#sidebarID");
const sideBtn = $("#side_Btn");
const notesEl = $(".notes");
const noteOverlay = $("#noteOverlay");
const noteModal = $("#noteModal");
const closeNote = $("#closeNote");
const colorPicker = $("#colorPicker");
const colorInput = $("#colorInput");
const colorCode = $("#colorCode");
const noteTitle = $("#noteTitle");
const noteContent = $("#noteContent");
const noteCategory = $("#noteCategory");
const pinBtn = $("#pinNote");
const saveBtn = $("#saveNote");
const searchInput = $(".search input");
const sectionTitle = $(".note-group .section-heading h2");
const sectionCount = $(".note-group .section-heading span");

/* 
   SIDEBAR (mobile)
= */
sideBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  sidebar.classList.toggle("active");
});
document.addEventListener("click", (e) => {
  if (!sidebar.contains(e.target)) sidebar.classList.remove("active");
});

/* =
   GREETING
= */
(function greet() {
  const h = new Date().getHours();
  const word =
    h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  const h1 = $(".welcome h1");
  if (h1) h1.textContent = `${word}`;
})();

/* =
   RENDER
= */
const MORE_SVG = `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="5" cy="12" r="1.2" fill="currentColor" stroke="none"></circle><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"></circle><circle cx="19" cy="12" r="1.2" fill="currentColor" stroke="none"></circle></svg>`;

const VIEW_TITLES = {
  all: "All notes",
  favorites: "Favorites",
  archived: "Archived",
  trash: "Trash",
};
const EMPTY_TEXT = {
  all: "No notes yet. Create your first one!",
  favorites: "No favorite notes yet.",
  archived: "Nothing archived.",
  trash: "Trash is empty.",
};

function inView(n, view) {
  if (view === "trash") return n.trashed;
  if (n.trashed) return false;
  if (view === "archived") return n.archived;
  if (view === "favorites") return n.favorite && !n.archived;
  return !n.archived; // all
}

function visibleNotes() {
  const q = state.query.trim().toLowerCase();
  return state.notes
    .filter((n) => inView(n, state.view))
    .filter((n) => state.category === "All" || n.category === state.category)
    .filter(
      (n) =>
        !q ||
        (n.title + " " + n.content + " " + n.category)
          .toLowerCase()
          .includes(q),
    )
    .sort((a, b) => b.pinned - a.pinned || b.updatedAt - a.updatedAt);
}

function cardHTML(n) {
  const dot = CATEGORY_DOT[n.category] || "#7666e8";
  return `
    <article class="note-card" data-id="${n.id}" style="background:${bgOf(n.color, n.gradient)}">
      <div class="card-top">
        <span class="tag"><i style="background:${dot}"></i>${esc(n.category)}</span>
        <div class="card-right">
          <span class="card-badges"> ${n.favorite ? "📌" : ""}</span>
          <button class="more-btn" aria-label="Actions for ${esc(n.title)}">${MORE_SVG}</button>
        </div>
      </div>
      <div class="note-copy">
        <h3>${esc(n.title) || "Untitled"}</h3>
        <p>${esc(n.content)}</p>
      </div>
      <div class="card-footer"><span>${dateLabel(n.updatedAt)}</span></div>
    </article>`;
}

function render() {
  const list = visibleNotes();
  notesEl.className = `notes ${state.layout}`;
  notesEl.innerHTML = list.length
    ? list.map(cardHTML).join("")
    : `<div class="empty-state">${state.query ? "No notes match your search." : EMPTY_TEXT[state.view]}</div>`;

  sectionTitle.textContent = VIEW_TITLES[state.view];
  sectionCount.textContent = list.length;

  // sidebar badge + storage text
  const badge = $(".nav-list b");
  if (badge)
    badge.textContent = state.notes.filter((n) => inView(n, "all")).length;
  const stor = $(".storage .details span");
  if (stor)
    stor.textContent = `${state.notes.filter((n) => !n.trashed).length} saved locally`;

  // nav active states
  const order = ["all", "favorites", "archived", "trash"];
  $$(".nav-list button").forEach((b, i) =>
    b.classList.toggle("active", order[i] === state.view),
  );
  $$(".bottom-nav button:not(.create)").forEach((b, i) =>
    b.classList.toggle("active", order[i] === state.view),
  );

  // layout toggle
  $$(".view-toggle button").forEach((b, i) =>
    b.classList.toggle("active", (i === 0) === (state.layout === "grid")),
  );
}

/* =
   NAVIGATION (sidebar + bottom nav)
= */
const VIEWS = ["all", "favorites", "archived", "trash"];
$$(".nav-list button").forEach((b, i) =>
  b.addEventListener("click", () => {
    state.view = VIEWS[i];
    sidebar.classList.remove("active");
    render();
  }),
);
$$(".bottom-nav button:not(.create)").forEach((b, i) =>
  b.addEventListener("click", () => {
    state.view = VIEWS[i];
    render();
  }),
);

/* =
   CATEGORY FILTER PILLS
= */
$$(".filter-pills button").forEach((btn, i) =>
  btn.addEventListener("click", () => {
    state.category = i === 0 ? "All" : btn.textContent.trim();
    $$(".filter-pills button").forEach((b) =>
      b.classList.toggle("active", b === btn),
    );
    render();
  }),
);

/* =
   GRID / LIST TOGGLE
= */
$$(".view-toggle button").forEach((b, i) =>
  b.addEventListener("click", () => {
    state.layout = i === 0 ? "grid" : "list";
    render();
  }),
);

/* =
   SEARCH (+ Ctrl/Cmd + K)
= */
searchInput.addEventListener("input", () => {
  state.query = searchInput.value;
  render();
});
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    searchInput.focus();
  }
});

/* =
   MODAL: open / close / colors
= */
function applyColor(hex, gradient = state.draft.gradient) {
  state.draft.color = hex;
  state.draft.gradient = gradient;
  noteModal.style.background = bgOf(hex, gradient);
  if (/^#[0-9a-f]{6}$/i.test(hex)) {
    colorInput.value = hex;
    colorCode.value = hex;
  }
}

function setPinUI() {
  pinBtn.classList.toggle("active", state.draft.pinned);
  pinBtn.textContent = state.draft.pinned ? "📌 Pinned" : "Pin";
}

function openModal(note = null) {
  state.editingId = note ? note.id : null;
  noteTitle.value = note ? note.title : "";
  noteContent.value = note ? note.content : "";
  noteCategory.value = note ? note.category : noteCategory.options[0].value;
  state.draft.pinned = note ? note.pinned : false;
  state.draft.gradient = note ? note.gradient : false;
  applyColor(note ? note.color : DEFAULT_COLOR, state.draft.gradient);
  $$(".color-tabs button").forEach((b, i) =>
    b.classList.toggle("active", (i === 1) === state.draft.gradient),
  );
  colorPicker.classList.remove("active");
  setPinUI();
  saveBtn.textContent = note ? "✓ Update note" : "✓ Save note";
  noteOverlay.classList.add("active");
  setTimeout(() => (note ? noteContent : noteTitle).focus(), 150);
}

function closeModal() {
  noteOverlay.classList.remove("active");
  colorPicker.classList.remove("active");
  state.editingId = null;
}

// open buttons (sidebar, bottom nav, desktop) – works even with duplicate ids
$$(".new_note, .desktop-create, .bottom-nav .create").forEach((b) =>
  b.addEventListener("click", () => openModal()),
);
closeNote.addEventListener("click", closeModal);
noteOverlay.addEventListener("click", (e) => {
  if (e.target === noteOverlay) closeModal();
});

// preset dots
$$(".color-dot").forEach((dot) =>
  dot.addEventListener("click", () => applyColor(dot.dataset.color)),
);

// custom colour button (opens the picker panel)
(function addCustomDot() {
  const wrap = $(".color-options");
  const b = document.createElement("button");
  b.type = "button";
  b.className = "color-dot custom-dot";
  b.title = "Custom colour";
  b.style.background =
    "conic-gradient(red, yellow, lime, aqua, blue, magenta, red)";
  b.addEventListener("click", (e) => {
    e.stopPropagation();
    colorPicker.classList.toggle("active");
  });
  wrap.appendChild(b);
})();

// close picker when clicking elsewhere in the modal
noteModal.addEventListener("click", (e) => {
  if (!e.target.closest("#colorPicker") && !e.target.closest(".custom-dot")) {
    colorPicker.classList.remove("active");
  }
});

// Solid / Gradient tabs
$$(".color-tabs button").forEach((tab, i) =>
  tab.addEventListener("click", () => {
    $$(".color-tabs button").forEach((b) =>
      b.classList.toggle("active", b === tab),
    );
    applyColor(state.draft.color, i === 1);
  }),
);

// native picker + hex input
colorInput.addEventListener("input", () => applyColor(colorInput.value));
colorCode.addEventListener("input", () => {
  if (/^#[0-9a-f]{6}$/i.test(colorCode.value)) applyColor(colorCode.value);
});

// preset swatches inside the picker
const presetWrap = $(".preset-colors");
presetWrap.innerHTML = PRESETS.map(
  (c) =>
    `<button type="button" data-color="${c}" style="--dot-color:${c}" aria-label="${c}"></button>`,
).join("");
presetWrap.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (b) applyColor(b.dataset.color);
});

// pin toggle
pinBtn.addEventListener("click", () => {
  state.draft.pinned = !state.draft.pinned;
  setPinUI();
});

/* =
   SAVE NOTE (create / update)
= */
function saveNote() {
  const title = noteTitle.value.trim();
  const content = noteContent.value.trim();

  if (!title && !content) {
    noteModal.animate(
      [
        { transform: "translateX(0)" },
        { transform: "translateX(-8px)" },
        { transform: "translateX(8px)" },
        { transform: "translateX(0)" },
      ],
      { duration: 260 },
    );
    noteTitle.focus();
    return;
  }

  const now = Date.now();
  const data = {
    title,
    content,
    category: noteCategory.value,
    color: state.draft.color,
    gradient: state.draft.gradient,
    pinned: state.draft.pinned,
    updatedAt: now,
  };

  if (state.editingId) {
    const n = state.notes.find((x) => x.id === state.editingId);
    if (n) Object.assign(n, data);
  } else {
    state.notes.unshift({
      id: uid(),
      favorite: false,
      archived: false,
      trashed: false,
      createdAt: now,
      ...data,
    });
  }

  // make sure the category pill/filter doesn't hide the new note
  if (state.category !== "All" && state.category !== data.category) {
    state.category = "All";
    $$(".filter-pills button").forEach((b, i) =>
      b.classList.toggle("active", i === 0),
    );
  }
  if (state.view !== "all") state.view = "all";

  save();
  render();
  closeModal();
}
saveBtn.addEventListener("click", saveNote);

noteOverlay.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") saveNote();
});

/* =
   CARD MENU (pin / favorite / archive / delete / restore)
= */
function menuHTML(n) {
  if (n.trashed) {
    return `
      <div class="card-menu active">
        <button data-action="restore"> <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M22 12C22 17.52 17.52 22 12 22C6.48 22 3.11 16.44 3.11 16.44M3.11 16.44H7.63M3.11 16.44V21.44M2 12C2 6.48 6.44 2 12 2C18.67 2 22 7.56 22 7.56M22 7.56V2.56M22 7.56H17.56" stroke="#000000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg> Restore</button>
        <button class="danger" data-action="purge"><svg xmlns="http://www.w3.org/2000/svg" width="19" height="19" viewBox="0 0 24 24" fill="none"><path d="M14.9 2H9.10001C8.42001 2 7.46 2.4 6.98 2.88L2.88 6.98001C2.4 7.46001 2 8.42001 2 9.10001V14.9C2 15.58 2.4 16.54 2.88 17.02L6.98 21.12C7.46 21.6 8.42001 22 9.10001 22H14.9C15.58 22 16.54 21.6 17.02 21.12L21.12 17.02C21.6 16.54 22 15.58 22 14.9V9.10001C22 8.42001 21.6 7.46001 21.12 6.98001L17.02 2.88C16.54 2.4 15.58 2 14.9 2Z" stroke="#000000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><g><path d="M8.5 15.5L15.5 8.5" stroke="#000000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M15.5 15.5L8.5 8.5" stroke="#000000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></g></svg> Delete forever</button>
      </div>`;
  }
  return `
    <div class="card-menu active">
       
      <button data-action="favorite"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="m14 4 6 6-3 1-4 4-1 4-7-7 4-1 4-4z"></path>
            <path d="m9 16-5 5"></path>

          </svg> ${n.favorite ? "Unfavorite" : "Favorite"}</button>
      <button data-action="archive"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M4 7.5h16v12H4z"></path>
            <path d="M3 4.5h18v3H3zM9 11h6"></path>
          </svg> ${n.archived ? "Unarchive" : "Archive"}</button>
      <button class="danger" data-action="delete"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.0" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path fill="var(--fpl-icon-color, var(--color-icon))" d="M16.354 9a.5.5 0 0 1 .5.52l-.274 6.563-.018.198a2 2 0 0 1-1.782 1.71l-.198.009H9.418a2 2 0 0 1-1.998-1.917l-.274-6.562a.5.5 0 0 1 1-.042l.273 6.563a1 1 0 0 0 .999.958h5.164a1 1 0 0 0 1-.958l.271-6.563a.5.5 0 0 1 .5-.479M10.5 10a.5.5 0 0 1 .5.5v4a.5.5 0 0 1-1 0v-4a.5.5 0 0 1 .5-.5m3 0a.5.5 0 0 1 .5.5v4a.5.5 0 0 1-1 0v-4a.5.5 0 0 1 .5-.5M13 5a1 1 0 0 1 1 1v1h3.5a.5.5 0 0 1 0 1h-11a.5.5 0 0 1 0-1H10V6a1 1 0 0 1 1-1zm-2 2h2V6h-2z">
            </path>
          </svg> Delete</button>
    </div>`;
}

const closeMenus = () => $$(".card-menu").forEach((m) => m.remove());

function runAction(note, action) {
  switch (action) {
    case "pin":
      note.pinned = !note.pinned;
      break;
    case "favorite":
      note.favorite = !note.favorite;
      break;
    case "archive":
      note.archived = !note.archived;
      if (note.archived) note.pinned = false;
      break;
    case "delete":
      note.trashed = true;
      note.pinned = false;
      break;
    case "restore":
      note.trashed = false;
      break;
    case "purge":
      if (!confirm("Delete this note permanently?")) return;
      state.notes = state.notes.filter((n) => n.id !== note.id);
      break;
  }
  save();
  render();
}

notesEl.addEventListener("click", (e) => {
  const card = e.target.closest(".note-card");
  const moreBtn = e.target.closest(".more-btn");
  const menuBtn = e.target.closest(".card-menu button");

  // menu action
  if (menuBtn && card) {
    const note = state.notes.find((n) => n.id === card.dataset.id);
    if (note) runAction(note, menuBtn.dataset.action);
    return;
  }

  // open / toggle menu
  if (moreBtn && card) {
    const existing = $(".card-menu", card);
    closeMenus();
    if (existing) return; // clicked again → just close
    const note = state.notes.find((n) => n.id === card.dataset.id);
    $(".card-top", card).insertAdjacentHTML("beforeend", menuHTML(note));
    return;
  }

  // click on card → edit (not in trash)
  if (card) {
    closeMenus();
    const note = state.notes.find((n) => n.id === card.dataset.id);
    if (note && !note.trashed) openModal(note);
  }
});

// click anywhere else closes menus
document.addEventListener("click", (e) => {
  if (!e.target.closest(".note-card")) closeMenus();
});

// Esc closes menu / picker / modal
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  closeMenus();
  if (colorPicker.classList.contains("active"))
    colorPicker.classList.remove("active");
  else if (noteOverlay.classList.contains("active")) closeModal();
  sidebar.classList.remove("active");
});

/*  Init  */
render();
