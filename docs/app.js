let lang = "fr";
let appData = null;
let currentUser = null;
let currentRecipient = null;
let wishMap = {};
let wishlistAvailable = false;

const TEXT = {
  fr: {
    langBtn: "English",
    s1Heading: "Étape 1 : Qui êtes-vous ?",
    s1Desc: "Appuyez sur votre prénom ci-dessous. Attention : ne regardez pas les autres prénoms !",
    back1: "← Changer de prénom",
    s2Heading: "Étape 2 : Vérification",
    warningBefore: "Promis ? Vous êtes bien ",
    warningAfter: " et personne d'autre ne regarde l'écran ?",
    revealBtn: "Oui, voir à qui j'offre un cadeau",
    back2: "← Fermer et cacher mon résultat",
    s3Intro: "Cette année, vous offrez un cadeau à :",
    recipientWishTitle: (name) => `Idées de cadeaux pour ${name} :`,
    noWishes: "Aucune idée ajoutée pour l'instant. Revenez voir plus tard !",
    wishlistUnavailable: "La liste partagée est indisponible pour le moment.",
    wishlistNotConfigured: "La liste de souhaits n'est pas encore configurée.",
    myWishTitle: "Vos idées de cadeaux",
    myWishDesc: "Écrivez quelques idées ci-dessous pour aider la personne qui vous offre un cadeau :",
    wishPlaceholder: "Ex. : un bon livre, du chocolat noir, des chaussettes chaudes...",
    saveWishBtn: "Enregistrer mes idées",
    savingBtn: "Enregistrement en cours...",
    saveSuccess: "C'est enregistré ! Votre Secret Santa pourra voir vos idées.",
    saveError: "Erreur lors de l'enregistrement. Vérifiez votre connexion internet et réessayez.",
    loadError: "Impossible de charger le tirage. Vérifiez que le site est publié avec le fichier data.json.",
  },
  en: {
    langBtn: "Français",
    s1Heading: "Step 1: Who are you?",
    s1Desc: "Tap your name below. Please do not look at anyone else's name!",
    back1: "← Choose a different name",
    s2Heading: "Step 2: Quick Check",
    warningBefore: "Promise? Are you really ",
    warningAfter: " and nobody else is looking at the screen?",
    revealBtn: "Yes, show who I am buying for",
    back2: "← Close and hide my result",
    s3Intro: "This year, you are buying a gift for:",
    recipientWishTitle: (name) => `Gift ideas for ${name}:`,
    noWishes: "No gift ideas added yet. Check back later!",
    wishlistUnavailable: "The shared wishlist is unavailable right now.",
    wishlistNotConfigured: "The wishlist has not been configured yet.",
    myWishTitle: "Your own gift ideas",
    myWishDesc: "Write a few ideas below to help the person buying your gift:",
    wishPlaceholder: "For example: a good book, dark chocolate, warm socks...",
    saveWishBtn: "Save my gift ideas",
    savingBtn: "Saving...",
    saveSuccess: "Saved! Your Secret Santa can now see your gift ideas.",
    saveError: "Could not save. Please check your internet connection and try again.",
    loadError: "Could not load the draw. Check that the published site includes data.json.",
  },
};

async function init() {
  const grid = document.getElementById("name-grid");
  try {
    const response = await fetch("./data.json");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (!data || !data.matches || typeof data.matches !== "object") {
      throw new Error("data.json does not contain a matches object.");
    }
    appData = data;

    Object.keys(appData.matches)
      .sort((a, b) => a.localeCompare(b))
      .forEach((name) => {
        const button = document.createElement("button");
        button.className = "name-btn";
        button.textContent = name;
        button.addEventListener("click", () => selectUser(name));
        grid.appendChild(button);
      });

    document.getElementById("load-error").classList.add("hidden");
    applyTranslations();
  } catch (error) {
    console.error("Could not load Secret Santa draw:", error);
    document.getElementById("load-error").classList.remove("hidden");
    applyTranslations();
  }
}

async function loadWishes() {
  if (!appData || !appData.wishlist_url) {
    wishlistAvailable = false;
    return false;
  }

  const response = await fetch(appData.wishlist_url, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error(`Wishlist request failed: HTTP ${response.status}`);
  const wishes = await response.json();
  if (!wishes || typeof wishes !== "object" || Array.isArray(wishes)) {
    throw new Error("The shared wishlist has an invalid format.");
  }
  wishMap = wishes;
  wishlistAvailable = true;
  return true;
}

function selectUser(name) {
  currentUser = name;
  document.getElementById("save-status").classList.add("hidden");
  applyTranslations();
  goToStep(2);
}

async function revealMatch() {
  if (!currentUser || !appData?.matches[currentUser]) return;

  try {
    await loadWishes();
  } catch (error) {
    console.error("Could not load shared wishlists:", error);
    wishlistAvailable = false;
  }

  currentRecipient = appData.matches[currentUser];
  document.getElementById("recipient-name").textContent = currentRecipient;
  document.getElementById("my-wish-input").value = wishMap[currentUser] || "";
  document.getElementById("save-status").classList.add("hidden");
  applyTranslations();
  goToStep(3);
}

async function submitWishlist() {
  if (!appData?.wishlist_url || !currentUser || !wishlistAvailable) return;

  const button = document.getElementById("save-wish-btn");
  const status = document.getElementById("save-status");
  const text = document.getElementById("my-wish-input").value.trim();

  button.disabled = true;
  status.classList.add("hidden");
  applyTranslations(true);

  try {
    await loadWishes();
    if (text) {
      wishMap[currentUser] = text;
    } else {
      delete wishMap[currentUser];
    }

    const response = await fetch(appData.wishlist_url, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(wishMap),
    });
    if (!response.ok) throw new Error(`Wishlist save failed: HTTP ${response.status}`);

    status.textContent = TEXT[lang].saveSuccess;
    status.className = "success-text";
  } catch (error) {
    console.error("Could not save shared wishlist:", error);
    wishlistAvailable = false;
    status.textContent = TEXT[lang].saveError;
    status.className = "error-text";
  } finally {
    button.disabled = false;
    applyTranslations();
    status.classList.remove("hidden");
  }
}

function goToStep(step) {
  [1, 2, 3].forEach((number) => {
    document.getElementById(`step-${number}`).classList.toggle("hidden", number !== step);
  });
}

function toggleLang() {
  lang = lang === "fr" ? "en" : "fr";
  document.documentElement.lang = lang;
  applyTranslations();
}

function applyTranslations(saving = false) {
  const text = TEXT[lang];
  document.getElementById("lang-btn").textContent = text.langBtn;
  document.getElementById("s1-heading").textContent = text.s1Heading;
  document.getElementById("s1-desc").textContent = text.s1Desc;
  document.getElementById("back-1").textContent = text.back1;
  document.getElementById("s2-heading").textContent = text.s2Heading;

  const warning = document.getElementById("s2-warning");
  const selectedName = document.getElementById("selected-name-display");
  if (currentUser) {
    warning.firstChild.textContent = text.warningBefore;
    selectedName.textContent = currentUser;
    selectedName.nextSibling.textContent = text.warningAfter;
  }

  document.getElementById("reveal-btn").textContent = text.revealBtn;
  document.getElementById("back-2").textContent = text.back2;
  document.getElementById("s3-intro").textContent = text.s3Intro;
  document.getElementById("my-wish-title").textContent = text.myWishTitle;
  document.getElementById("my-wish-desc").textContent = text.myWishDesc;
  document.getElementById("my-wish-input").placeholder = text.wishPlaceholder;
  document.getElementById("save-wish-btn").textContent = saving
    ? text.savingBtn
    : text.saveWishBtn;

  const wishlistStatus = document.getElementById("wishlist-status");
  if (currentRecipient) {
    document.getElementById("recipient-wish-title").textContent =
      text.recipientWishTitle(currentRecipient);
    document.getElementById("recipient-wishes").textContent =
      wishMap[currentRecipient] || text.noWishes;
  }
  if (!appData?.wishlist_url) {
    wishlistStatus.textContent = text.wishlistNotConfigured;
    wishlistStatus.classList.remove("hidden");
  } else if (!wishlistAvailable) {
    wishlistStatus.textContent = text.wishlistUnavailable;
    wishlistStatus.classList.remove("hidden");
  } else {
    wishlistStatus.classList.add("hidden");
  }

  document.getElementById("load-error").textContent = text.loadError;
}

init();
