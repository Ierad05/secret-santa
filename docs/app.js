let lang = "fr";
let appData = null;
let currentUser = null;
let currentRecipient = null;
let wishMap = {};

const TEXT = {
  fr: {
    langBtn: "English",
    s1Heading: "Étape 1 : Qui êtes-vous ?",
    s1Desc: "Appuyez sur votre prénom ci-dessous. Attention : ne regardez pas les autres prénoms !",
    back1: "← Changer de prénom",
    s2Heading: "Étape 2 : Vérification",
    s2Warning: (name) =>
      `Promis ? Vous êtes bien <strong>${name}</strong> et personne d'autre ne regarde l'écran ?`,
    revealBtn: "Oui, voir à qui j'offre un cadeau",
    back2: "← Fermer et cacher mon résultat",
    s3Intro: "Cette année, vous offrez un cadeau à :",
    recipientWishTitle: (name) => `Idées de cadeaux pour ${name} :`,
    noWishes: "Aucune idée ajoutée pour l'instant. Revenez voir plus tard !",
    myWishTitle: "Vos idées de cadeaux",
    myWishDesc: "Écrivez quelques idées ci-dessous pour aider la personne qui vous offre un cadeau :",
    saveWishBtn: "Enregistrer mes idées",
    savingBtn: "Enregistrement en cours...",
    saveSuccess: "C'est enregistré ! Votre Secret Santa pourra voir vos idées.",
    saveError: "Erreur lors de l'enregistrement. Vérifiez votre connexion internet et réessayez.",
  },
  en: {
    langBtn: "Français",
    s1Heading: "Step 1: Who are you?",
    s1Desc: "Tap your name below. Please do not look at anyone else's name!",
    back1: "← Choose a different name",
    s2Heading: "Step 2: Quick Check",
    s2Warning: (name) =>
      `Promise? Are you really <strong>${name}</strong> and nobody else is looking at the screen?`,
    revealBtn: "Yes, show who I am buying for",
    back2: "← Close and hide my result",
    s3Intro: "This year, you are buying a gift for:",
    recipientWishTitle: (name) => `Gift ideas for ${name}:`,
    noWishes: "No gift ideas added yet. Check back later!",
    myWishTitle: "Your own gift ideas",
    myWishDesc: "Write a few ideas below to help the person buying your gift:",
    saveWishBtn: "Save my gift ideas",
    savingBtn: "Saving...",
    saveSuccess: "Saved! Your Secret Santa can now see your gift ideas.",
    saveError: "Could not save. Please check your internet connection and try again.",
  },
};

async function init() {
  const grid = document.getElementById("name-grid");
  try {
    const res = await fetch("data.json");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    appData = await res.json();

    const names = Object.keys(appData.matches).sort((a, b) =>
      a.localeCompare(b)
    );
    names.forEach((name) => {
      const btn = document.createElement("button");
      btn.className = "name-btn";
      btn.textContent = name;
      btn.onclick = () => selectUser(name);
      grid.appendChild(btn);
    });

    await loadWishes();
    applyTranslations();
  } catch (e) {
    grid.innerHTML = `<p class="error-text">Impossible de charger <code>data.json</code>. Vérifiez que vous avez exécuté <code>python3 generate_santa.py</code> et que vous ouvrez le site via GitHub Pages (ou un serveur local).</p>`;
  }
}

async function loadWishes() {
  if (!appData || !appData.wishlist_url) return;
  try {
    const res = await fetch(appData.wishlist_url, {
      headers: { Accept: "application/json" },
    });
    if (res.ok) {
      wishMap = await res.json();
    }
  } catch (e) {
    console.warn("Could not load wishlists:", e);
  }
}

function selectUser(name) {
  currentUser = name;
  document.getElementById("save-status").classList.add("hidden");
  applyTranslations();
  goToStep(2);
}

async function revealMatch() {
  if (!currentUser || !appData.matches[currentUser]) return;

  // Refresh wishlists right before showing Step 3 so latest edits appear
  await loadWishes();

  currentRecipient = appData.matches[currentUser];
  document.getElementById("recipient-name").textContent = currentRecipient;
  document.getElementById("my-wish-input").value = wishMap[currentUser] || "";
  document.getElementById("save-status").classList.add("hidden");
  applyTranslations();
  goToStep(3);
}

async function submitWishlist() {
  if (!appData || !appData.wishlist_url || !currentUser) return;

  const btn = document.getElementById("save-wish-btn");
  const statusEl = document.getElementById("save-status");
  const text = document.getElementById("my-wish-input").value.trim();

  btn.disabled = true;
  btn.textContent = TEXT[lang].savingBtn;
  statusEl.classList.add("hidden");

  try {
    await loadWishes();
    wishMap[currentUser] = text;

    const res = await fetch(appData.wishlist_url, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(wishMap),
    });

    if (!res.ok) throw new Error("Save failed");

    statusEl.textContent = TEXT[lang].saveSuccess;
    statusEl.className = "success-text";
    statusEl.classList.remove("hidden");
  } catch (e) {
    statusEl.textContent = TEXT[lang].saveError;
    statusEl.className = "error-text";
    statusEl.classList.remove("hidden");
  } finally {
    btn.disabled = false;
    btn.textContent = TEXT[lang].saveWishBtn;
  }
}

function goToStep(step) {
  [1, 2, 3].forEach((n) => {
    document.getElementById(`step-${n}`).classList.toggle("hidden", n !== step);
  });
}

function toggleLang() {
  lang = lang === "fr" ? "en" : "fr";
  applyTranslations();
}

function applyTranslations() {
  const t = TEXT[lang];
  document.getElementById("lang-btn").textContent = t.langBtn;
  document.getElementById("s1-heading").textContent = t.s1Heading;
  document.getElementById("s1-desc").textContent = t.s1Desc;
  document.getElementById("back-1").textContent = t.back1;
  document.getElementById("s2-heading").textContent = t.s2Heading;
  if (currentUser) {
    document.getElementById("s2-warning").innerHTML = t.s2Warning(currentUser);
  }
  document.getElementById("reveal-btn").textContent = t.revealBtn;
  document.getElementById("back-2").textContent = t.back2;
  document.getElementById("s3-intro").textContent = t.s3Intro;
  if (currentRecipient) {
    document.getElementById("recipient-wish-title").textContent =
      t.recipientWishTitle(currentRecipient);
    document.getElementById("recipient-wishes").textContent =
      wishMap[currentRecipient] || t.noWishes;
  }
  document.getElementById("my-wish-title").textContent = t.myWishTitle;
  document.getElementById("my-wish-desc").textContent = t.myWishDesc;
  document.getElementById("save-wish-btn").textContent = t.saveWishBtn;
}

init();