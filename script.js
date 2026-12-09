// ===================================
// VOLTWatch - IoT ELECTRICAL MONITORING
// Supabase | Mini Charts | Focus Popup | History | Cost
// ===================================


// ===================================
// 0. SUPABASE CONFIGURATION
// ===================================

const SUPABASE_URL = "https://icaxgrrfyezktkcxhplj.supabase.co";

// Publishable key Supabase
const SUPABASE_KEY = "sb_publishable_nwTGjj5lCyzkl1LIohEvMw_Lc1aI2a3";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

console.log("VOLTWatch berhasil terhubung ke Supabase");


// ===================================
// 0.1. TEST KONEKSI DATABASE
// ===================================

async function testSupabaseConnection() {
    const { data, error } = await supabaseClient
        .from("electrical_readings")
        .select("id")
        .limit(1);

    if (error) {
        console.error("Koneksi database gagal:", error.message);
    } else {
        console.log("Database Supabase berhasil diakses:", data);
    }
}

testSupabaseConnection();


// ===================================
// 1. VARIABEL BIAYA LISTRIK
// ===================================

const tariffInput = document.getElementById("tariff");
const dailyCost = document.getElementById("dailyCost");
const monthlyCost = document.getElementById("monthlyCost");
const totalEnergy = document.getElementById("totalEnergy");

let energyToday = 0;
let energyMonth = 0;

let savedDailyCost = 0;
let savedMonthlyCost = 0;

let customTariff = false;


// ===================================
// 1.1. FORMAT RUPIAH
// ===================================

function formatRupiah(value) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0
    }).format(value);
}


// ===================================
// 1.2. MENGHITUNG BIAYA LISTRIK
// ===================================

function calculateCost() {
    const tariff = Number(tariffInput.value) || 0;

    if (customTariff) {
        dailyCost.textContent = formatRupiah(
            energyToday * tariff
        );

        monthlyCost.textContent = formatRupiah(
            energyMonth * tariff
        );
    } else {
        dailyCost.textContent = formatRupiah(savedDailyCost);
        monthlyCost.textContent = formatRupiah(savedMonthlyCost);
    }

    totalEnergy.textContent = energyMonth.toFixed(2) + " KWH";
}


// ===================================
// 1.3. MENGAMBIL TANGGAL WIB
// ===================================

function getJakartaDateKey(timestamp) {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).formatToParts(new Date(timestamp));

    const values = {};

    parts.forEach(part => {
        values[part.type] = part.value;
    });

    return `${values.year}-${values.month}-${values.day}`;
}


// ===================================
// 1.4. MENGAMBIL REKAP BIAYA SUPABASE
// ===================================

async function loadCostDataFromSupabase() {
    const todayKey = getJakartaDateKey(new Date());
    const monthStartDate = todayKey.substring(0, 7) + "-01";

    const { data, error } = await supabaseClient
        .from("daily_electricity_summary")
        .select(`
            reading_date,
            total_energy_kwh,
            tariff_rp_per_kwh,
            total_cost_rp
        `)
        .gte("reading_date", monthStartDate)
        .lte("reading_date", todayKey)
        .order("reading_date", { ascending: true });

    if (error) {
        console.error(
            "Gagal mengambil rekap biaya harian:",
            error.message
        );
        return;
    }

    const summaries = data || [];

    const todaySummary = summaries.find(item =>
        item.reading_date === todayKey
    );

    energyToday = todaySummary
        ? Number(todaySummary.total_energy_kwh ?? 0)
        : 0;

    savedDailyCost = todaySummary
        ? Number(todaySummary.total_cost_rp ?? 0)
        : 0;

    energyMonth = summaries.reduce(
        (total, item) =>
            total + Number(item.total_energy_kwh ?? 0),
        0
    );

    savedMonthlyCost = summaries.reduce(
        (total, item) =>
            total + Number(item.total_cost_rp ?? 0),
        0
    );

    if (summaries.length > 0 && !customTariff) {
        const latestSummary = summaries[summaries.length - 1];

        tariffInput.value = Number(
            latestSummary.tariff_rp_per_kwh ?? 1444.70
        ).toFixed(2);
    }

    calculateCost();

    console.log("Rekap biaya berhasil diperbarui:", {
        tanggal: todayKey,
        energiHariIni: energyToday,
        biayaHariIni: savedDailyCost,
        energiBulanIni: energyMonth,
        biayaBulanIni: savedMonthlyCost
    });
}


// ===================================
// 1.5. PERUBAHAN TARIF LISTRIK
// ===================================

tariffInput.addEventListener("input", function () {
    customTariff = true;
    calculateCost();
});

calculateCost();


// ===================================
// 2. VARIABEL ENAM GRAFIK MINI
// ===================================

let voltageChart;
let currentChart;
let powerChart;
let energyChart;
let frequencyChart;
let pfChart;


// ===================================
// 2.1. DATA DAN KONFIGURASI GRAFIK
// ===================================

const chartConfigurations = {
    voltage: {
        canvasId: "voltageChart",
        title: "Grafik Tegangan",
        label: "Tegangan (V)",
        color: "#22d3ee"
    },

    current: {
        canvasId: "currentChart",
        title: "Grafik Arus",
        label: "Arus (A)",
        color: "#34d399"
    },

    power: {
        canvasId: "powerChart",
        title: "Grafik Daya Aktif",
        label: "Daya (W)",
        color: "#fbbf24"
    },

    energy: {
        canvasId: "energyChart",
        title: "Grafik Energi",
        label: "Energi (kWh)",
        color: "#a78bfa"
    },

    frequency: {
        canvasId: "frequencyChart",
        title: "Grafik Frekuensi",
        label: "Frekuensi (Hz)",
        color: "#60a5fa"
    },

    pf: {
        canvasId: "pfChart",
        title: "Grafik Power Factor",
        label: "Power Factor",
        color: "#f472b6"
    }
};


// Menyimpan data grafik terbaru
let latestChartLabels = [];

let latestChartValues = {
    voltage: [],
    current: [],
    power: [],
    energy: [],
    frequency: [],
    pf: []
};


// ===================================
// 2.2. VARIABEL POPUP GRAFIK
// ===================================

const chartModal = document.getElementById("chartModal");
const closeChartModalButton = document.getElementById("closeChartModal");
const modalChartTitle = document.getElementById("modalChartTitle");
const largeChartCanvas = document.getElementById("largeChart");

let modalChart = null;
let activeModalChartKey = null;


// ===================================
// 3. FUNGSI MEMBUAT GRAFIK MINI
// ===================================

function createMiniChart(canvasId, label, color) {
    const canvas = document.getElementById(canvasId);

    if (!canvas) {
        console.error("Canvas grafik tidak ditemukan:", canvasId);
        return null;
    }

    return new Chart(canvas, {
        type: "line",

        data: {
            labels: [],
            datasets: [{
                label: label,
                data: [],
                borderColor: color,
                backgroundColor: color + "22",
                borderWidth: 2.5,
                fill: true,
                tension: 0.4,

                pointRadius: 2,
                pointHoverRadius: 6,
                pointBackgroundColor: color,
                pointBorderColor: "#ffffff",
                pointBorderWidth: 1,

                pointHoverBackgroundColor: color,
                pointHoverBorderColor: "#ffffff",
                pointHoverBorderWidth: 2
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            animation: {
                duration: 300
            },

            interaction: {
                intersect: false,
                mode: "nearest"
            },

            plugins: {
                legend: {
                    display: false
                },

                tooltip: {
                    enabled: true,
                    backgroundColor: "#101d30",
                    titleColor: "#ffffff",
                    bodyColor: "#cbd5e1",
                    borderColor: color,
                    borderWidth: 1,
                    displayColors: false,
                    padding: 10,

                    callbacks: {
                        title: function(items) {
                            return "Waktu: " + items[0].label;
                        },

                        label: function(context) {
                            return label + ": " +
                                context.parsed.y.toLocaleString("id-ID");
                        }
                    }
                }
            },

            scales: {
                x: {
                    display: false,

                    grid: {
                        display: false
                    }
                },

                y: {
                    display: true,
                    beginAtZero: false,

                    ticks: {
                        display: true,
                        color: "#a8bdd2",

                        font: {
                            size: 9
                        },

                        maxTicksLimit: 4,
                        padding: 4
                    },

                    grid: {
                        display: true,
                        color: "rgba(148, 163, 184, 0.12)",
                        drawBorder: false
                    },

                    border: {
                        display: false
                    }
                }
            }
        }
    });
}


// ===================================
// 4. MEMBUAT ENAM GRAFIK MINI
// ===================================

voltageChart = createMiniChart(
    "voltageChart",
    "Tegangan (V)",
    "#22d3ee"
);

currentChart = createMiniChart(
    "currentChart",
    "Arus (A)",
    "#34d399"
);

powerChart = createMiniChart(
    "powerChart",
    "Daya (W)",
    "#fbbf24"
);

energyChart = createMiniChart(
    "energyChart",
    "Energi (kWh)",
    "#a78bfa"
);

frequencyChart = createMiniChart(
    "frequencyChart",
    "Frekuensi (Hz)",
    "#60a5fa"
);

pfChart = createMiniChart(
    "pfChart",
    "Power Factor",
    "#f472b6"
);


// ===================================
// 4.1. MENGHUBUNGKAN GRAFIK MINI
// DENGAN NAMA PARAMETER
// ===================================

const miniCharts = {
    voltage: voltageChart,
    current: currentChart,
    power: powerChart,
    energy: energyChart,
    frequency: frequencyChart,
    pf: pfChart
};


// ===================================
// 4.2. MEMBUAT GRAFIK BESAR DI POPUP
// ===================================

function createLargeChart(chartKey) {
    const config = chartConfigurations[chartKey];

    if (!config) return null;

    return new Chart(largeChartCanvas, {
        type: "line",

        data: {
            labels: [...latestChartLabels],

            datasets: [{
                label: config.label,
                data: [...latestChartValues[chartKey]],

                borderColor: config.color,
                backgroundColor: config.color + "20",
                borderWidth: 3,
                fill: true,
                tension: 0.35,

                pointRadius: 3,
                pointHoverRadius: 7,
                pointBackgroundColor: config.color,
                pointBorderColor: "#ffffff",
                pointBorderWidth: 1.5,

                pointHoverBackgroundColor: config.color,
                pointHoverBorderColor: "#ffffff",
                pointHoverBorderWidth: 2
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            animation: {
                duration: 250
            },

            interaction: {
                intersect: false,
                mode: "index"
            },

            plugins: {
                legend: {
                    display: true,
                    position: "top",

                    labels: {
                        color: "#cbd5e1",
                        usePointStyle: true,
                        padding: 20
                    }
                },

                tooltip: {
                    enabled: true,
                    backgroundColor: "#101d30",
                    titleColor: "#ffffff",
                    bodyColor: "#cbd5e1",
                    borderColor: config.color,
                    borderWidth: 1,
                    displayColors: false,
                    padding: 12,

                    callbacks: {
                        title: function(items) {
                            return "Waktu: " + items[0].label;
                        },

                        label: function(context) {
                            return config.label + ": " +
                                context.parsed.y.toLocaleString("id-ID");
                        }
                    }
                }
            },

            scales: {
                x: {
                    display: true,

                    title: {
                        display: true,
                        text: "Waktu Pengukuran",
                        color: "#91a4ba",
                        padding: 12
                    },

                    ticks: {
                        color: "#a8bdd2",
                        maxTicksLimit: 10,
                        maxRotation: 0,
                        autoSkip: true
                    },

                    grid: {
                        color: "rgba(148, 163, 184, 0.10)"
                    },

                    border: {
                        color: "rgba(148, 163, 184, 0.2)"
                    }
                },

                y: {
                    display: true,
                    beginAtZero: false,

                    title: {
                        display: true,
                        text: config.label,
                        color: "#91a4ba",
                        padding: 12
                    },

                    ticks: {
                        color: "#a8bdd2",
                        maxTicksLimit: 7,
                        padding: 8
                    },

                    grid: {
                        color: "rgba(148, 163, 184, 0.12)"
                    },

                    border: {
                        color: "rgba(148, 163, 184, 0.2)"
                    }
                }
            }
        }
    });
}


// ===================================
// 4.3. MEMBUKA POPUP GRAFIK
// ===================================

function openChartModal(chartKey) {
    const config = chartConfigurations[chartKey];

    if (!config) return;

    // Tutup grafik sebelumnya jika masih ada
    if (modalChart) {
        modalChart.destroy();
        modalChart = null;
    }

    activeModalChartKey = chartKey;

    // Mengubah judul popup
    modalChartTitle.textContent = config.title;

    // Menampilkan popup
    chartModal.classList.add("active");

    // Mencegah halaman belakang ikut bergulir
    document.body.style.overflow = "hidden";

    // Membuat grafik besar
    modalChart = createLargeChart(chartKey);

    console.log("Popup grafik dibuka:", config.title);
}


// ===================================
// 4.4. MENUTUP POPUP GRAFIK
// ===================================

function closeChartModal() {
    chartModal.classList.remove("active");

    document.body.style.overflow = "";

    if (modalChart) {
        modalChart.destroy();
        modalChart = null;
    }

    activeModalChartKey = null;

    console.log("Popup grafik ditutup");
}


// Tombol X
closeChartModalButton.addEventListener(
    "click",
    closeChartModal
);


// Klik area gelap di luar popup
chartModal.addEventListener("click", function(event) {
    if (event.target === chartModal) {
        closeChartModal();
    }
});


// Tombol Escape pada keyboard
document.addEventListener("keydown", function(event) {
    if (
        event.key === "Escape" &&
        chartModal.classList.contains("active")
    ) {
        closeChartModal();
    }
});


// ===================================
// 4.5. AKTIVASI KLIK PADA GRAFIK MINI
// ===================================

Object.entries(chartConfigurations).forEach(([key, config]) => {
    const canvas = document.getElementById(config.canvasId);

    if (!canvas) return;

    canvas.addEventListener("click", function() {
        openChartModal(key);
    });
});


// ===================================
// 4.6. MEMPERBARUI GRAFIK BESAR
// ===================================

function updateLargeChart() {
    if (!modalChart || !activeModalChartKey) {
        return;
    }

    modalChart.data.labels = [...latestChartLabels];

    modalChart.data.datasets[0].data = [
        ...latestChartValues[activeModalChartKey]
    ];

    modalChart.update("none");
}


// ===================================
// 5. MENGAMBIL DATA GRAFIK SUPABASE
// ===================================

async function loadChartDataFromSupabase() {
    const { data, error } = await supabaseClient
        .from("electrical_readings")
        .select(`
            created_at,
            voltage_V,
            current_A,
            power_W,
            energy_KWH,
            frequency_HZ,
            power_factor
        `)
        .order("created_at", { ascending: false })
        .limit(100);

    if (error) {
        console.error(
            "Gagal mengambil data grafik:",
            error.message
        );
        return;
    }

    if (!data || data.length === 0) {
        console.log("Belum ada data untuk grafik.");
        return;
    }

    const chartData = [...data].reverse();

    const labels = chartData.map(item =>
        new Date(item.created_at).toLocaleTimeString("id-ID", {
            timeZone: "Asia/Jakarta",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit"
        })
    );

    const voltageData = chartData.map(item =>
        Number(item.voltage_V ?? 0)
    );

    const currentData = chartData.map(item =>
        Number(item.current_A ?? 0)
    );

    const powerData = chartData.map(item =>
        Number(item.power_W ?? 0)
    );

    const energyData = chartData.map(item =>
        Number(item.energy_KWH ?? 0)
    );

    const frequencyData = chartData.map(item =>
        Number(item.frequency_HZ ?? 0)
    );

    const pfData = chartData.map(item =>
        Number(item.power_factor ?? 0)
    );

    // Simpan data terbaru untuk popup
    latestChartLabels = labels;

    latestChartValues = {
        voltage: voltageData,
        current: currentData,
        power: powerData,
        energy: energyData,
        frequency: frequencyData,
        pf: pfData
    };

    // Perbarui enam grafik mini
    const chartDataList = [
        [voltageChart, voltageData],
        [currentChart, currentData],
        [powerChart, powerData],
        [energyChart, energyData],
        [frequencyChart, frequencyData],
        [pfChart, pfData]
    ];

    chartDataList.forEach(([chart, values]) => {
        if (!chart) return;

        chart.data.labels = labels;
        chart.data.datasets[0].data = values;

        chart.update("none");
    });

    // Jika popup sedang terbuka, grafik besar ikut diperbarui
    updateLargeChart();

    console.log(
        "Enam grafik mini berhasil diperbarui:",
        chartData
    );
}


// ===================================
// 5.1. MENGAMBIL DATA TERBARU
// ===================================

async function loadLatestReadingFromSupabase() {
    const { data, error } = await supabaseClient
        .from("electrical_readings")
        .select(`
            created_at,
            voltage_V,
            current_A,
            power_W,
            energy_KWH,
            frequency_HZ,
            power_factor
        `)
        .order("created_at", { ascending: false })
        .limit(1);

    if (error) {
        console.error(
            "Gagal mengambil indikator utama:",
            error.message
        );
        return;
    }

    if (!data || data.length === 0) {
        console.log("Belum ada data terbaru untuk indikator.");
        return;
    }

    const latest = data[0];

    document.getElementById("voltage").textContent =
        Number(latest.voltage_V ?? 0).toFixed(1);

    document.getElementById("current").textContent =
        Number(latest.current_A ?? 0).toFixed(2);

    document.getElementById("power").textContent =
        Number(latest.power_W ?? 0).toFixed(0);

    document.getElementById("energy").textContent =
        Number(latest.energy_KWH ?? 0).toFixed(2);

    document.getElementById("frequency").textContent =
        Number(latest.frequency_HZ ?? 0).toFixed(1);

    document.getElementById("pf").textContent =
        Number(latest.power_factor ?? 0).toFixed(2);

    console.log("Indikator utama berhasil diperbarui:", latest);
}


// ===================================
// 6. HISTORY MONITORING
// ===================================

const historyTable = document.getElementById("historyTable");
const exportButton = document.getElementById("exportCSV");

let historyData = [];


// ===================================
// 6.1. MEMBUAT KUNCI MENIT WIB
// ===================================

function getJakartaMinuteKey(timestamp) {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
    }).formatToParts(new Date(timestamp));

    const values = {};

    parts.forEach(part => {
        values[part.type] = part.value;
    });

    return `${values.year}-${values.month}-${values.day} ${values.hour}:${values.minute}`;
}


// ===================================
// 6.2. MENGAMBIL HISTORY SUPABASE
// SATU DATA TERBARU SETIAP MENIT
// ===================================

async function loadHistoryFromSupabase() {
    const { data, error } = await supabaseClient
        .from("electrical_readings")
        .select(`
            created_at,
            voltage_V,
            current_A,
            power_W,
            energy_KWH,
            frequency_HZ,
            power_factor,
            tariff_rp_per_kwh,
            estimed_cost_RP
        `)
        .order("created_at", { ascending: false })
        .limit(1000);

    if (error) {
        console.error("Gagal mengambil History:", error.message);
        return;
    }

    const rawHistory = data || [];

    // Ambil hanya satu data terbaru untuk setiap menit WIB
    const minuteMap = new Map();

    rawHistory.forEach(item => {
        const minuteKey = getJakartaMinuteKey(item.created_at);

        if (!minuteMap.has(minuteKey)) {
            minuteMap.set(minuteKey, item);
        }
    });

    const filteredHistory = Array.from(minuteMap.values());

    historyData = filteredHistory.map(item => {
        const energy = Number(item.energy_KWH ?? 0);
        const tariff = Number(item.tariff_rp_per_kwh ?? 0);
        const savedCost = Number(item.estimed_cost_RP ?? 0);

        const cost = savedCost > 0
            ? savedCost
            : energy * tariff;

        return {
            time: new Date(item.created_at).toLocaleString("id-ID", {
                timeZone: "Asia/Jakarta"
            }),

            voltage: Number(item.voltage_V ?? 0),
            current: Number(item.current_A ?? 0),
            power: Number(item.power_W ?? 0),
            energy: energy,
            frequency: Number(item.frequency_HZ ?? 0),
            pf: Number(item.power_factor ?? 0),
            tariff: tariff,
            cost: cost
        };
    });

    console.log(
        "History berhasil diperbarui. Data mentah:",
        rawHistory.length,
        "| Data setelah penyaringan per menit:",
        historyData.length
    );

    renderHistory();
}


// ===================================
// 6.3. MENAMPILKAN HISTORY
// ===================================

function renderHistory() {
    historyTable.innerHTML = "";

    if (historyData.length === 0) {
        historyTable.innerHTML = `
            <tr>
                <td colspan="9">
                    Belum ada data monitoring di Supabase
                </td>
            </tr>
        `;

        return;
    }

    historyData.forEach((item, index) => {
        const row = document.createElement("tr");

        row.innerHTML = `
            <td>${index + 1}</td>
            <td>${item.time}</td>
            <td>${item.voltage.toFixed(1)} V</td>
            <td>${item.current.toFixed(2)} A</td>
            <td>${item.power.toFixed(0)} W</td>
            <td>${item.energy.toFixed(2)} kWh</td>
            <td>${item.frequency.toFixed(1)} Hz</td>
            <td>${item.pf.toFixed(2)}</td>
            <td>
                ${formatRupiah(item.cost)}
                <br>
                <small>
                    Tarif: ${formatRupiah(item.tariff)}/kWh
                </small>
            </td>
        `;

        historyTable.appendChild(row);
    });
}


// ===================================
// 7. EXPORT HISTORY KE CSV
// ===================================

exportButton.addEventListener("click", function() {
    const headers = [
        "No",
        "Waktu",
        "Tegangan (V)",
        "Arus (A)",
        "Daya (W)",
        "Energi (kWh)",
        "Frekuensi (Hz)",
        "Cos Phi",
        "Tarif (Rp/kWh)",
        "Estimasi Biaya (Rp)"
    ];

    const rows = historyData.map((item, index) => [
        index + 1,
        item.time,
        item.voltage,
        item.current,
        item.power,
        item.energy,
        item.frequency,
        item.pf,
        item.tariff.toFixed(2),
        item.cost.toFixed(2)
    ]);

    const csvContent = [
        headers.join(";"),
        ...rows.map(row => row.join(";"))
    ].join("\n");

    const blob = new Blob(
        ["\uFEFF" + csvContent],
        { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "VOLTWatch_History.csv";

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
});


// ===================================
// 8. MEMUAT SEMUA DATA AWAL
// ===================================

async function loadAllDashboardData() {
    await Promise.all([
        loadHistoryFromSupabase(),
        loadChartDataFromSupabase(),
        loadLatestReadingFromSupabase(),
        loadCostDataFromSupabase()
    ]);
}


// ===================================
// 9. REFRESH PARAMETER DAN GRAFIK
// SETIAP 5 DETIK
// ===================================

async function refreshLiveDashboard() {
    console.log("Memperbarui parameter VOLTWatch...");

    await Promise.all([
        loadLatestReadingFromSupabase(),
        loadChartDataFromSupabase()
    ]);

    console.log("Pembaruan parameter selesai.");
}


// ===================================
// 10. REFRESH HISTORY DAN BIAYA
// SETIAP 60 DETIK
// ===================================

async function refreshHistoryAndCost() {
    console.log("Memperbarui History dan rekap biaya...");

    await Promise.all([
        loadHistoryFromSupabase(),
        loadCostDataFromSupabase()
    ]);

    console.log("Pembaruan History dan biaya selesai.");
}


// ===================================
// 11. MENJALANKAN DASHBOARD
// ===================================

// Memuat seluruh data saat dashboard dibuka
loadAllDashboardData();

// Parameter dan grafik setiap 5 detik
setInterval(refreshLiveDashboard, 5000);

// History dan biaya setiap 60 detik
setInterval(refreshHistoryAndCost, 60000);