const state = {
  countries: [],
  filtered: [],
  currentPage: 1,
  rowsPerPage: 20,
  query: "",
  lang: "en",
  selectedCountryCode: null,
  selectedCountryRank: null,
};

const rankingBody = document.getElementById("ranking-body");
const searchInput = document.getElementById("country-search");
const rowsPerPageSelect = document.getElementById("rows-per-page");
const prevPageButton = document.getElementById("prev-page");
const nextPageButton = document.getElementById("next-page");
const pageInfo = document.getElementById("page-info");
const languageSelect = document.getElementById("language-select");
const detailPanel = document.getElementById("detail-panel");
const detailCloseButton = document.getElementById("detail-close");

const detailCountryName = document.getElementById("detail-country-name");
const detailRank = document.getElementById("detail-rank");
const detailTfr = document.getElementById("detail-tfr");
const detailPop = document.getElementById("detail-pop");
const detailAged = document.getElementById("detail-aged");
const detailPgr = document.getElementById("detail-pgr");
const detailPop2050 = document.getElementById("detail-pop2050");
const detailPop2100 = document.getElementById("detail-pop2100");
const measuresList = document.getElementById("detail-measures-list");
const measuresNone = document.getElementById("detail-measures-none");

let measuresByIso3 = null;

function formatNumber(value, digits = 2) {
  return Number(value).toLocaleString(state.lang, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function t(key) {
  if (!window.i18n) return key;
  return window.i18n.t(key);
}

function getLocalizedCountryName(country) {
  return country.name?.[state.lang] || country.name?.en || "-";
}

function getLocalizedRegionName(country) {
  return country.region?.[state.lang] || country.region?.en || "";
}

function sortCountriesForList(countries) {
  return [...countries].sort((a, b) => {
    if (a.tfr !== b.tfr) return a.tfr - b.tfr;
    const an = a.name?.en ?? "";
    const bn = b.name?.en ?? "";
    return an.localeCompare(bn, "en");
  });
}

function renderMeasures(country) {
  if (!measuresByIso3 || !country.iso3) {
    measuresList.innerHTML = "";
    measuresNone.style.display = "block";
    return;
  }
  const entry = measuresByIso3[country.iso3];
  const items = entry?.[state.lang] || entry?.en || null;
  if (!items || items.length === 0) {
    measuresList.innerHTML = "";
    measuresNone.style.display = "block";
    return;
  }

  measuresNone.style.display = "none";
  measuresList.innerHTML = items.map((x) => `<li>${x}</li>`).join("");
}

function applyFilters() {
  const normalizedQuery = state.query.trim().toLowerCase();
  const base = sortCountriesForList(state.countries);
  if (!normalizedQuery) {
    state.filtered = base;
    return;
  }

  state.filtered = base.filter((country) => {
    const nameLocalized = getLocalizedCountryName(country);
    const regionLocalized = getLocalizedRegionName(country);
    const nameEn = country.name?.en ?? "";
    const regionEn = country.region?.en ?? "";
    return (
      nameLocalized.toLowerCase().includes(normalizedQuery) ||
      regionLocalized.toLowerCase().includes(normalizedQuery) ||
      nameEn.toLowerCase().includes(normalizedQuery) ||
      regionEn.toLowerCase().includes(normalizedQuery)
    );
  });
}

function getTotalPages() {
  return Math.max(1, Math.ceil(state.filtered.length / state.rowsPerPage));
}

function renderRows() {
  const totalPages = getTotalPages();
  if (state.currentPage > totalPages) {
    state.currentPage = totalPages;
  }

  const start = (state.currentPage - 1) * state.rowsPerPage;
  const pageItems = state.filtered.slice(start, start + state.rowsPerPage);

  rankingBody.innerHTML = "";
  if (pageItems.length === 0) {
    rankingBody.innerHTML =
      `<tr><td colspan="6" class="empty">${t("no_results")}</td></tr>`;
  } else {
    const rowsHtml = pageItems
      .map((country, index) => {
        const rank = start + index + 1;
        return `
          <tr data-country-code="${country.country_code}" class="country-row">
            <td>${rank}</td>
            <td>${getLocalizedCountryName(country)}</td>
            <td>${formatNumber(country.tfr)}</td>
            <td>${formatNumber(country.pop)}</td>
            <td>${formatNumber(country.aged)}</td>
            <td>${formatNumber(country.pgr)}</td>
          </tr>
        `;
      })
      .join("");
    rankingBody.innerHTML = rowsHtml;
  }

  pageInfo.textContent = `${t("page")} ${state.currentPage} / ${totalPages}`;
  prevPageButton.disabled = state.currentPage <= 1;
  nextPageButton.disabled = state.currentPage >= totalPages;

  rankingBody.querySelectorAll(".country-row").forEach((row) => {
    row.addEventListener("click", () => {
      const code = Number(row.dataset.countryCode);
      const country = state.filtered.find((item) => item.country_code === code);
      if (!country) return;
      const rank = state.filtered.findIndex((item) => item.country_code === code) + 1;
      openDetail(country, rank);
    });
  });
}

function updateAndRender() {
  applyFilters();
  renderRows();
}

function openDetail(country, rank) {
  state.selectedCountryCode = country.country_code;
  state.selectedCountryRank = rank;
  detailCountryName.textContent = getLocalizedCountryName(country);
  detailRank.textContent = String(rank);
  detailTfr.textContent = formatNumber(country.tfr);
  detailPop.textContent = formatNumber(country.pop);
  detailAged.textContent = formatNumber(country.aged);
  detailPgr.textContent = formatNumber(country.pgr);
  detailPop2050.textContent = formatNumber(country.pop2050);
  detailPop2100.textContent = formatNumber(country.pop2100);

  if (typeof window.renderPopulationChart === "function") {
    window.renderPopulationChart(country);
  }
  if (typeof window.renderAgeDistributionChart === "function") {
    window.renderAgeDistributionChart(country);
  }

  renderMeasures(country);

  detailPanel.classList.add("open");
  detailPanel.setAttribute("aria-hidden", "false");
}

function closeDetail() {
  state.selectedCountryCode = null;
  state.selectedCountryRank = null;
  detailPanel.classList.remove("open");
  detailPanel.setAttribute("aria-hidden", "true");
}

async function init() {
  try {
    if (window.i18n) {
      await window.i18n.initI18n("en");
      state.lang = window.i18n.getCurrentLanguage();
      languageSelect.value = state.lang;
      window.i18n.onLanguageChange((lang) => {
        state.lang = lang;
        languageSelect.value = lang;
        updateAndRender();
        if (state.selectedCountryCode !== null) {
          const selected = state.filtered.find((item) => item.country_code === state.selectedCountryCode);
          if (selected) {
            const rank = state.filtered.findIndex((item) => item.country_code === selected.country_code) + 1;
            openDetail(selected, rank);
          }
        }
      });
    }

    const response = await fetch("data/countries.json");
    if (!response.ok) {
      throw new Error(`Failed to load countries.json: ${response.status}`);
    }
    state.countries = await response.json();

    const measuresResponse = await fetch("data/measures.json");
    if (measuresResponse.ok) {
      measuresByIso3 = await measuresResponse.json();
    } else {
      measuresByIso3 = null;
    }

    updateAndRender();
  } catch (error) {
    rankingBody.innerHTML =
      `<tr><td colspan="6" class="empty">${t("error_prefix")}: ${error.message}</td></tr>`;
  }
}

searchInput.addEventListener("input", (event) => {
  state.query = event.target.value;
  state.currentPage = 1;
  updateAndRender();
});

rowsPerPageSelect.addEventListener("change", (event) => {
  state.rowsPerPage = Number(event.target.value);
  state.currentPage = 1;
  renderRows();
});

prevPageButton.addEventListener("click", () => {
  state.currentPage -= 1;
  renderRows();
});

nextPageButton.addEventListener("click", () => {
  state.currentPage += 1;
  renderRows();
});

languageSelect.addEventListener("change", async (event) => {
  if (window.i18n) {
    await window.i18n.setLanguage(event.target.value);
  }
});

detailCloseButton.addEventListener("click", closeDetail);

init();
