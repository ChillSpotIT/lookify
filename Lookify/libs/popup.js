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
    back: "Torna indietro",
    errInvalid: "Inserisci un indirizzo IP valido.",
    errFail: "Impossibile recuperare le informazioni.",
    errPrivate: "IP privato o riservato, nessun dato disponibile.",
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
    back: "Go back",
    errInvalid: "Please enter a valid IP address.",
    errFail: "Could not retrieve information.",
    errPrivate: "Private or reserved IP, no data available.",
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
    back: "Volver",
    errInvalid: "Introduce una dirección IP válida.",
    errFail: "No se pudo obtener la información.",
    errPrivate: "IP privada o reservada, sin datos disponibles.",
  }
};

let currentLang = "en";

const ipInput = document.getElementById("ipInput");
const searchBtn = document.getElementById("searchBtn");
const myIpBtn = document.getElementById("myIpBtn");
const loader = document.getElementById("loader");
const errorBox = document.getElementById("errorBox");
const results = document.getElementById("results");
const openSettings = document.getElementById("openSettings");
const viewMain = document.getElementById("viewMain");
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
  document.getElementById("lbl-enter").textContent = t.enterIp;
  ipInput.placeholder = t.placeholder;
  searchBtn.textContent = t.search;
  myIpBtn.textContent = t.myIp;
  document.getElementById("lbl-loading").textContent = t.loading;
  document.getElementById("lbl-city").textContent = t.city;
  document.getElementById("lbl-region").textContent = t.region;
  document.getElementById("lbl-country").textContent = t.country;
  document.getElementById("lbl-isp").textContent = t.isp;
  document.getElementById("lbl-coords").textContent = t.coords;
  document.getElementById("lbl-settings").textContent = t.settings;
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

function isValidIP(ip) {
  const ipv4 = /^(\d{1,3}\.){3}\d{1,3}$/;
  const ipv6 = /^[0-9a-fA-F:]+$/;
  if (ipv4.test(ip)) {
    return ip.split(".").every(p => parseInt(p) <= 255);
  }
  return ipv6.test(ip) && ip.length > 2;
}

async function lookupIP(ip) {
  const t = I18N[currentLang];
  errorBox.classList.remove("active");
  results.classList.remove("active");
  loader.classList.add("active");

  try {
    let targetIp = ip;

    if (!targetIp) {
      const ipRes = await fetch("https://get.geojs.io/v1/ip.json");
      const ipData = await ipRes.json();
      targetIp = ipData.ip;
      ipInput.value = targetIp;
    }

    if (!isValidIP(targetIp)) {
      loader.classList.remove("active");
      errorBox.textContent = t.errInvalid;
      errorBox.classList.add("active");
      return;
    }

    const url = `https://get.geojs.io/v1/ip/geo/${encodeURIComponent(targetIp)}.json`;
    const res = await fetch(url);
    const data = await res.json();

    loader.classList.remove("active");

    if (!data || !data.ip) {
      errorBox.textContent = t.errFail;
      errorBox.classList.add("active");
      return;
    }

    document.getElementById("res-ip").textContent = data.ip || targetIp;
    document.getElementById("res-city").textContent = data.city || "—";
    document.getElementById("res-region").textContent = data.region || "—";
    document.getElementById("res-country").textContent = data.country || "—";
    document.getElementById("res-isp").textContent = data.organization_name || data.asn_org || data.org || "—";
    document.getElementById("res-coords").textContent =
      (data.latitude && data.longitude)
        ? `${Number(data.latitude).toFixed(4)}, ${Number(data.longitude).toFixed(4)}`
        : "—";

    results.classList.add("active");

  } catch (err) {
    loader.classList.remove("active");
    errorBox.textContent = I18N[currentLang].errFail;
    errorBox.classList.add("active");
  }
}

searchBtn.addEventListener("click", () => {
  const val = ipInput.value.trim();
  lookupIP(val || "");
});

ipInput.addEventListener("keydown", e => {
  if (e.key === "Enter") lookupIP(ipInput.value.trim());
});

myIpBtn.addEventListener("click", () => {
  ipInput.value = "";
  lookupIP("");
});

init();