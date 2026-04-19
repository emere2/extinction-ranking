const SUPPORTED_LANGUAGES = ["ja", "en", "zh", "es", "hi", "ar", "fr", "ru", "pt", "de"];
const FALLBACK_LANGUAGE = "en";

const i18nState = {
  currentLanguage: FALLBACK_LANGUAGE,
  dictionaries: {},
  listeners: [],
};

async function loadLocale(language) {
  if (i18nState.dictionaries[language]) {
    return i18nState.dictionaries[language];
  }

  const response = await fetch(`locales/${language}.json`);
  if (!response.ok) {
    throw new Error(`Failed to load locale: ${language}`);
  }
  const dictionary = await response.json();
  i18nState.dictionaries[language] = dictionary;
  return dictionary;
}

function t(key) {
  const current = i18nState.dictionaries[i18nState.currentLanguage] || {};
  const fallback = i18nState.dictionaries[FALLBACK_LANGUAGE] || {};
  return current[key] ?? fallback[key] ?? key;
}

function applyTranslationsToDom() {
  document.querySelectorAll("[data-i18n]").forEach((element) => {
    const key = element.dataset.i18n;
    element.textContent = t(key);
  });

  document.querySelectorAll("[data-i18n-placeholder]").forEach((element) => {
    const key = element.dataset.i18nPlaceholder;
    element.setAttribute("placeholder", t(key));
  });
}

async function setLanguage(language) {
  const selected = SUPPORTED_LANGUAGES.includes(language) ? language : FALLBACK_LANGUAGE;
  await loadLocale(FALLBACK_LANGUAGE);
  if (selected !== FALLBACK_LANGUAGE) {
    await loadLocale(selected);
  }

  i18nState.currentLanguage = selected;
  document.documentElement.lang = selected;
  localStorage.setItem("extinction-ranking-lang", selected);
  applyTranslationsToDom();
  i18nState.listeners.forEach((listener) => listener(selected));
}

function getCurrentLanguage() {
  return i18nState.currentLanguage;
}

function onLanguageChange(callback) {
  i18nState.listeners.push(callback);
}

async function initI18n(defaultLanguage = FALLBACK_LANGUAGE) {
  const stored = localStorage.getItem("extinction-ranking-lang");
  const browserLanguage = (navigator.language || "en").slice(0, 2).toLowerCase();
  const preferred = stored || browserLanguage || defaultLanguage;
  await setLanguage(preferred);
}

window.i18n = {
  t,
  setLanguage,
  initI18n,
  getCurrentLanguage,
  onLanguageChange,
  supportedLanguages: SUPPORTED_LANGUAGES,
};
