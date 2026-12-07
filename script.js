// ===================================
// VOLTWatch - IoT ELECTRICAL MONITORING
// Supabase | Mini Charts | History | Cost
// ===================================


// ===================================
// 0. SUPABASE CONFIGURATION
// ===================================

const SUPABASE_URL = "https://icaxgrrfyezktkcxhplj.supabase.co";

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
                pointRadius: 0,
                pointHoverRadius: 5,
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
                mode: "index"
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

                    callbacks: {
                        label: function(context) {
                            return label + ": " + context.parsed.y;
                        }
                    }
                }
            },

            scales: {
                x: {
                    display: false
                },

                y: {
                    display: false,
                    beginAtZero: false
                }
            }
        }
    });
}


// ===================================
// 4. MEMBUAT ENAM GRAFIK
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
// 4.1. MENGAMBIL DATA GRAFIK SUPABASE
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

    const charts = [
        [voltageChart, voltageData],
        [currentChart, currentData],
        [powerChart, powerData],
        [energyChart, energyData],
        [frequencyChart, frequencyData],
        [pfChart, pfData]
    ];

    charts.forEach(([chart, values]) => {
        if (!chart) return;

        chart.data.labels = labels;
        chart.data.datasets[0].data = values;

        chart.update("none");
    });

    console.log(
        "Enam grafik mini berhasil diperbarui:",
        chartData
    );
}


// ===================================
// 4.2. MENGAMBIL DATA TERBARU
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
// 5. HISTORY MONITORING
// ===================================

const historyTable = document.getElementById("historyTable");
const exportButton = document.getElementById("exportCSV");

let historyData = [];


// ===================================
// 5.1. MENGAMBIL HISTORY SUPABASE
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
        .limit(100);

    if (error) {
        console.error("Gagal mengambil History:", error.message);
        return;
    }

    historyData = (data || []).map(item => {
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

    console.log("History berhasil diambil dari Supabase:", historyData);

    renderHistory();
}


// ===================================
// 5.2. MENAMPILKAN HISTORY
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
// 6. EXPORT HISTORY KE CSV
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
// 7. MEMUAT SEMUA DATA AWAL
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
// 8. REFRESH PARAMETER DAN GRAFIK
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
// 9. REFRESH HISTORY DAN BIAYA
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
// 10. MENJALANKAN DASHBOARD
// ===================================

// Memuat seluruh data saat dashboard dibuka
loadAllDashboardData();

// Parameter dan grafik setiap 5 detik
setInterval(refreshLiveDashboard, 5000);

// History dan biaya setiap 60 detik
setInterval(refreshHistoryAndCost, 60000);