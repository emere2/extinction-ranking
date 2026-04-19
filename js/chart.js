let populationChartInstance = null;
let ageDistributionChartInstance = null;
function t(key) {
  if (!window.i18n) return key;
  return window.i18n.t(key);
}

function interpolateUNPopulation(country) {
  const years = [];
  const values = [];
  for (let year = 2024; year <= 2100; year += 1) {
    let population;
    if (year <= 2050) {
      const ratio = (year - 2024) / (2050 - 2024);
      population = country.pop + (country.pop2050 - country.pop) * ratio;
    } else {
      const ratio = (year - 2050) / (2100 - 2050);
      population = country.pop2050 + (country.pop2100 - country.pop2050) * ratio;
    }
    years.push(year);
    values.push(Number(population.toFixed(4)));
  }
  return { years, values };
}

function renderPopulationChart(country) {
  const canvas = document.getElementById("population-chart");
  if (!canvas || typeof Chart === "undefined") return;

  const { years, values: unSeries } = interpolateUNPopulation(country);

  if (populationChartInstance) {
    populationChartInstance.destroy();
  }

  populationChartInstance = new Chart(canvas, {
    type: "line",
    data: {
      labels: years,
      datasets: [
        {
          label: t("chart_un_projection"),
          data: unSeries,
          borderColor: "#00ff88",
          backgroundColor: "rgba(0, 255, 136, 0.08)",
          borderWidth: 2,
          pointRadius: 0,
          tension: 0.2,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: { color: "#d8ffe8" },
        },
      },
      scales: {
        x: {
          ticks: { color: "rgba(216, 255, 232, 0.85)", maxTicksLimit: 8 },
          grid: { color: "rgba(0,255,136,0.1)" },
        },
        y: {
          ticks: { color: "rgba(216, 255, 232, 0.85)" },
          grid: { color: "rgba(0,255,136,0.1)" },
          title: {
            display: true,
            text: t("chart_population_millions"),
            color: "rgba(216, 255, 232, 0.85)",
          },
        },
      },
    },
  });
}

function renderAgeDistributionChart(country) {
  const canvas = document.getElementById("age-distribution-chart");
  if (!canvas || typeof Chart === "undefined") return;

  const labels = country.age_dist_2024?.labels || [];
  const values = country.age_dist_2024?.values || [];

  if (ageDistributionChartInstance) {
    ageDistributionChartInstance.destroy();
  }

  ageDistributionChartInstance = new Chart(canvas, {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: t("age_distribution_title"),
          data: values,
          backgroundColor: "rgba(0, 255, 136, 0.18)",
          borderColor: "rgba(0, 255, 136, 0.55)",
          borderWidth: 1,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => `${ctx.parsed.y.toFixed(2)}%`,
          },
        },
      },
      scales: {
        x: {
          ticks: { color: "rgba(216, 255, 232, 0.85)", maxTicksLimit: 9 },
          grid: { color: "rgba(0,255,136,0.1)" },
        },
        y: {
          ticks: { color: "rgba(216, 255, 232, 0.85)", callback: (v) => `${v}%` },
          grid: { color: "rgba(0,255,136,0.1)" },
          suggestedMax: 12,
        },
      },
    },
  });
}

window.renderPopulationChart = renderPopulationChart;
window.renderAgeDistributionChart = renderAgeDistributionChart;
