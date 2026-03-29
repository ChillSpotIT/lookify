const I18N = {
  it: {
    enterIp: "Inserisci un indirizzo IP",
    placeholder: "es. 8.8.8.8",
    search: "Cerca",
    myIp: "Usa il mio IP",
    loading: "Ricerca in corso...",
    city: "Città",
    region: "Regione",
    country: "Paese",
    isp: "ISP",
    coords: "Coordinate",
    settings: "Impostazioni",
    errInvalid: "Inserisci un indirizzo IP valido.",
    errFail: "Impossibile recuperare le informazioni.",
    errPrivate: "IP privato o riservato, nessun dato disponibile.",
    cooldown: "Rallenta! Riprova tra",
    cooldownSec: "sec...",
  },
  en: {
    enterIp: "Enter an IP address",
    placeholder: "e.g. 8.8.8.8",
    search: "Search",
    myIp: "Use my IP",
    loading: "Looking up...",
    city: "City",
    region: "Region",
    country: "Country",
    isp: "ISP",
    coords: "Coordinates",
    settings: "Settings",
    errInvalid: "Please enter a valid IP address.",
    errFail: "Could not retrieve information.",
    errPrivate: "Private or reserved IP, no data available.",
    cooldown: "Slow down! Retry in",
    cooldownSec: "sec...",
  },
  es: {
    enterIp: "Introduce una dirección IP",
    placeholder: "ej. 8.8.8.8",
    search: "Buscar",
    myIp: "Usar mi IP",
    loading: "Buscando...",
    city: "Ciudad",
    region: "Región",
    country: "País",
    isp: "ISP",
    coords: "Coordenadas",
    settings: "Ajustes",
    errInvalid: "Introduce una dirección IP válida.",
    errFail: "No se pudo obtener la información.",
    errPrivate: "IP privada o reservada, sin datos disponibles.",
    cooldown: "¡Despacio! Reintenta en",
    cooldownSec: "seg...",
  }
};

let currentLang = "en";

const SPAM_LIMIT    = 5;
const WINDOW_MS     = 10000;
const COOLDOWN_MS   = 3000;
let searchTimestamps = [];
let cooldownActive  = false;
let isLoading       = false;
let cooldownTimer   = null;
let cooldownInterval = null;

const ipInput    = document.getElementById("ipInput");
const searchBtn  = document.getElementById("searchBtn");
const myIpBtn    = document.getElementById("myIpBtn");
const cooldownMsg = document.getElementById("cooldownMsg");
const loader     = document.getElementById("loader");
const errorBox   = document.getElementById("errorBox");
const results    = document.getElementById("results");
const openSettings = document.getElementById("openSettings");
const viewMain   = document.getElementById("viewMain");
const viewSettings = document.getElementById("viewSettings");

function init() {
  chrome.storage.local.get(["ip_lookup_lang", "ip_lookup_onboarded"], (res) => {
    if (res.ip_lookup_lang && I18N[res.ip_lookup_lang]) {
      currentLang = res.ip_lookup_lang;
    }
    if (res.ip_lookup_onboarded) {
      document.getElementById("viewOnboarding").classList.remove("active");
      openSettings.classList.remove("hidden");
      viewMain.classList.add("active");
    }
    applyLang();
    updateLangSelection();
  });
}

document.getElementById("onboardingBtn").addEventListener("click", () => {
  chrome.storage.local.set({ ip_lookup_onboarded: true });
  document.getElementById("viewOnboarding").classList.remove("active");
  openSettings.classList.remove("hidden");
  viewMain.classList.add("active");
});

function applyLang() {
  const t = I18N[currentLang];
  document.getElementById("lbl-enter").textContent     = t.enterIp;
  ipInput.placeholder                                  = t.placeholder;
  if (!cooldownActive) searchBtn.textContent           = t.search;
  myIpBtn.textContent                                  = t.myIp;
  document.getElementById("lbl-loading").textContent   = t.loading;
  document.getElementById("lbl-city").textContent      = t.city;
  document.getElementById("lbl-region").textContent    = t.region;
  document.getElementById("lbl-country").textContent   = t.country;
  document.getElementById("lbl-isp").textContent       = t.isp;
  document.getElementById("lbl-coords").textContent    = t.coords;
  document.getElementById("lbl-settings").textContent  = t.settings;
}

function updateLangSelection() {
  document.querySelectorAll(".lang-item").forEach(el => {
    el.classList.toggle("selected", el.dataset.lang === currentLang);
  });
}

openSettings.addEventListener("click", () => {
  if (openSettings.classList.contains("is-close")) {
    openSettings.classList.remove("is-close");
    openSettings.textContent = "⚙";
    viewSettings.classList.remove("active");
    viewMain.classList.add("active");
  } else {
    openSettings.classList.add("is-close");
    openSettings.textContent = "✕";
    viewMain.classList.remove("active");
    viewSettings.classList.add("active");
  }
});

document.querySelectorAll(".lang-item").forEach(el => {
  el.addEventListener("click", () => {
    currentLang = el.dataset.lang;
    chrome.storage.local.set({ ip_lookup_lang: currentLang });
    applyLang();
    updateLangSelection();
  });
});


function startCooldown() {
  cooldownActive = true;
  setButtonsDisabled(true);

  const t = I18N[currentLang];
  let remaining = Math.ceil(COOLDOWN_MS / 1000);

  const tick = () => {
    cooldownMsg.textContent = `${t.cooldown} ${remaining} ${t.cooldownSec}`;
    cooldownMsg.classList.add("active");
  };
  tick();

  cooldownInterval = setInterval(() => {
    remaining--;
    if (remaining > 0) tick();
  }, 1000);

  cooldownTimer = setTimeout(() => {
    clearInterval(cooldownInterval);
    cooldownActive = false;
    searchTimestamps = [];
    setButtonsDisabled(false);
    cooldownMsg.classList.remove("active");
    cooldownMsg.textContent = "";
    searchBtn.textContent = I18N[currentLang].search;
  }, COOLDOWN_MS);
}

function setButtonsDisabled(disabled) {
  searchBtn.disabled = disabled;
  myIpBtn.disabled   = disabled;
  searchBtn.style.opacity = disabled ? "0.5" : "";
  myIpBtn.style.opacity   = disabled ? "0.5" : "";
  searchBtn.style.cursor  = disabled ? "not-allowed" : "";
  myIpBtn.style.cursor    = disabled ? "not-allowed" : "";
}


function isValidIPv4(ip) {
  const parts = ip.split(".");
  if (parts.length !== 4) return false;
  return parts.every(p => /^\d+$/.test(p) && !(/^0\d/.test(p)) && parseInt(p) <= 255);
}

function isValidIPv6(ip) {
  if (ip === "::") return true;
  const halves = ip.split("::");
  if (halves.length > 2) return false;

  const hexGroup = /^[0-9a-fA-F]{1,4}$/;

  if (halves.length === 2) {
    const left  = halves[0] ? halves[0].split(":") : [];
    const right = halves[1] ? halves[1].split(":") : [];
    if (left.length + right.length > 7) return false;
    return [...left, ...right].every(g => hexGroup.test(g));
  }

  const groups = ip.split(":");
  if (groups.length !== 8) return false;
  return groups.every(g => hexGroup.test(g));
}

function isPrivateIPv4(ip) {
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 10 ||
    a === 127 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 169 && b === 254) ||
    a === 0 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 198 && (b === 18 || b === 19)) ||
    (a === 192 && b === 0 && ip.startsWith("192.0.0.")) ||
    ip === "255.255.255.255"
  );
}

function isPrivateIPv6(ip) {
  const lower = ip.toLowerCase();
  return (
    lower === "::1" ||
    lower.startsWith("fe80:") ||
    lower.startsWith("fc") ||
    lower.startsWith("fd") ||
    lower === "::"
  );
}

function classifyIP(ip) {
  if (isValidIPv4(ip)) return isPrivateIPv4(ip) ? "private" : "public-v4";
  if (isValidIPv6(ip)) return isPrivateIPv6(ip) ? "private" : "public-v6";
  return "invalid";
}


async function lookupIP(ip) {
  if (cooldownActive || isLoading) return;

  const now = Date.now();
  searchTimestamps = searchTimestamps.filter(ts => now - ts < WINDOW_MS);
  searchTimestamps.push(now);

  if (searchTimestamps.length > SPAM_LIMIT) {
    startCooldown();
    return;
  }

  isLoading = true;
  const t = I18N[currentLang];
  errorBox.classList.remove("active");
  results.classList.remove("active");
  loader.classList.add("active");

  try {
    let targetIp = ip;

    if (!targetIp) {
      const ipRes  = await fetch("https://get.geojs.io/v1/ip.json");
      const ipData = await ipRes.json();
      targetIp     = ipData.ip;
      ipInput.value = targetIp;
    }

    const kind = classifyIP(targetIp);

    if (kind === "invalid") {
      loader.classList.remove("active");
      errorBox.textContent = t.errInvalid;
      errorBox.classList.add("active");
      isLoading = false;
      return;
    }

    if (kind === "private") {
      loader.classList.remove("active");
      errorBox.textContent = t.errPrivate;
      errorBox.classList.add("active");
      isLoading = false;
      return;
    }

    const url  = `https://get.geojs.io/v1/ip/geo/${encodeURIComponent(targetIp)}.json`;
    const res  = await fetch(url);
    const data = await res.json();

    loader.classList.remove("active");

    if (!data || !data.ip) {
      errorBox.textContent = t.errFail;
      errorBox.classList.add("active");
      isLoading = false;
      return;
    }

    document.getElementById("res-ip").textContent      = data.ip || targetIp;
    document.getElementById("res-city").textContent    = data.city || "—";
    document.getElementById("res-region").textContent  = data.region || "—";
    document.getElementById("res-country").textContent = data.country || "—";
    document.getElementById("res-isp").textContent     =
      data.organization_name || data.asn_org || data.org || "—";
    document.getElementById("res-coords").textContent  =
      (data.latitude && data.longitude)
        ? `${Number(data.latitude).toFixed(4)}, ${Number(data.longitude).toFixed(4)}`
        : "—";

    results.classList.add("active");
    isLoading = false;

  } catch (err) {
    loader.classList.remove("active");
    errorBox.textContent = I18N[currentLang].errFail;
    errorBox.classList.add("active");
    isLoading = false;
  }
}


searchBtn.addEventListener("click", () => {
  lookupIP(ipInput.value.trim());
});

ipInput.addEventListener("keydown", e => {
  if (e.key === "Enter") lookupIP(ipInput.value.trim());
});

myIpBtn.addEventListener("click", () => {
  ipInput.value = "";
  lookupIP("");
});

init();