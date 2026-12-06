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
// 1. ESTIMASI BIAYA LISTRIK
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

function formatRupiah(value) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0
    }).format(value);
}


// ===================================
// 1.1. MENGHITUNG DAN MENAMPILKAN BIAYA
// ===================================

function calculateCost() {

    const tariff = Number(tariffInput.value) || 0;

    if (customTariff) {

        // Perhitungan ulang jika tarif diubah manual
        dailyCost.textContent = formatRupiah(
            energyToday * tariff
        );

        monthlyCost.textContent = formatRupiah(
            energyMonth * tariff
        );

    } else {

        // Menggunakan biaya yang tersimpan di Supabase
        dailyCost.textContent = formatRupiah(savedDailyCost);

        monthlyCost.textContent = formatRupiah(savedMonthlyCost);
    }

    totalEnergy.textContent =
        energyMonth.toFixed(2) + " KWH";
}


// ===================================
// 1.2. MENGAMBIL TANGGAL WIB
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
// 1.3. MENGAMBIL REKAP BIAYA DARI SUPABASE
// ===================================

async function loadCostDataFromSupabase() {

    const now = new Date();

    const todayKey = getJakartaDateKey(now);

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

    // Mengambil tarif terakhir dari rekap Supabase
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
        biayaBulanIni: savedMonthlyCost,
        jumlahRekap: summaries.length
    });
}


// ===================================
// 1.4. PERUBAHAN TARIF LISTRIK
// ===================================

tariffInput.addEventListener("input", function () {

    customTariff = true;

    calculateCost();
});

calculateCost();


// ===================================
// 2. VARIABEL GRAFIK
// ===================================

let labels = [];

let voltageData = [];
let currentData = [];
let powerData = [];
let energyData = [];
let pfData = [];

let voltageChart;
let currentChart;
let powerChart;
let energyChart;
let pfChart;


// ===================================
// 3. FUNGSI MEMBUAT GRAFIK
// ===================================

function createChart(canvasId, label, color) {

    const canvas = document.getElementById(canvasId);

    return new Chart(canvas, {
        type: "line",

        data: {
            labels: labels,

            datasets: [{
                label: label,
                data: [],
                borderColor: color,
                backgroundColor: color + "33",
                borderWidth: 2,
                fill: true,
                tension: 0.3
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            plugins: {
                legend: {
                    labels: {
                        color: "#ffffff"
                    }
                }
            },

            scales: {
                x: {
                    ticks: {
                        color: "#94a3b8"
                    },
                    grid: {
                        color: "#263850"
                    }
                },

                y: {
                    beginAtZero: false,
                    ticks: {
                        color: "#94a3b8"
                    },
                    grid: {
                        color: "#263850"
                    }
                }
            }
        }
    });
}


// ===================================
// 4. MEMBUAT 5 GRAFIK
// ===================================

voltageChart = createChart(
    "voltageChart",
    "Tegangan (V)",
    "#4c9aff"
);

currentChart = createChart(
    "currentChart",
    "Arus (A)",
    "#22c55e"
);

powerChart = createChart(
    "powerChart",
    "Daya Aktif (W)",
    "#f59e0b"
);

energyChart = createChart(
    "energyChart",
    "Energi (KWH)",
    "#a78bfa"
);

pfChart = createChart(
    "pfChart",
    "Cos Phi",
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
            power_factor
        `)
        .order("created_at", { ascending: false })
        .limit(100);

    if (error) {
        console.error("Gagal mengambil data grafik:", error.message);
        return;
    }

    if (!data || data.length === 0) {
        console.log("Belum ada data untuk grafik.");
        return;
    }

    const chartData = [...data].reverse();

    labels = chartData.map(item =>
        new Date(item.created_at).toLocaleTimeString("id-ID", {
            timeZone: "Asia/Jakarta",
            hour: "2-digit",
            minute: "2-digit"
        })
    );

    voltageData = chartData.map(item => Number(item.voltage_V ?? 0));
    currentData = chartData.map(item => Number(item.current_A ?? 0));
    powerData = chartData.map(item => Number(item.power_W ?? 0));
    energyData = chartData.map(item => Number(item.energy_KWH ?? 0));
    pfData = chartData.map(item => Number(item.power_factor ?? 0));

    const charts = [
        [voltageChart, voltageData],
        [currentChart, currentData],
        [powerChart, powerData],
        [energyChart, energyData],
        [pfChart, pfData]
    ];

    charts.forEach(([chart, values]) => {
        chart.data.labels = labels;
        chart.data.datasets[0].data = values;
        chart.update();
    });

    console.log("Grafik berhasil diperbarui dari Supabase:", chartData);
}


// ===================================
// 4.2. DATA TERBARU UNTUK KARTU INDIKATOR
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
        console.error("Gagal mengambil indikator utama:", error.message);
        return;
    }

    if (!data || data.length === 0) {
        console.log("Belum ada data terbaru untuk indikator.");
        return;
    }

    const latest = data[0];

    const voltageElement = document.getElementById("voltage");
    const currentElement = document.getElementById("current");
    const powerElement = document.getElementById("power");
    const energyElement = document.getElementById("energy");
    const frequencyElement = document.getElementById("frequency");
    const pfElement = document.getElementById("pf");

    if (voltageElement) {
        voltageElement.textContent =
            Number(latest.voltage_V ?? 0).toFixed(1);
    }

    if (currentElement) {
        currentElement.textContent =
            Number(latest.current_A ?? 0).toFixed(2);
    }

    if (powerElement) {
        powerElement.textContent =
            Number(latest.power_W ?? 0).toFixed(0);
    }

    if (energyElement) {
        energyElement.textContent =
            Number(latest.energy_KWH ?? 0).toFixed(2);
    }

    if (frequencyElement) {
        frequencyElement.textContent =
            Number(latest.frequency_HZ ?? 0).toFixed(1);
    }

    if (pfElement) {
        pfElement.textContent =
            Number(latest.power_factor ?? 0).toFixed(2);
    }

    console.log("Indikator utama berhasil diperbarui:", latest);
}


// ===================================
// 5. HISTORY MONITORING DARI SUPABASE
// ===================================

const historyTable = document.getElementById("historyTable");
const exportButton = document.getElementById("exportCSV");

let historyData = [];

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

    historyData = data.map(item => {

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
// 5.1. MENAMPILKAN HISTORY
// ===================================

function renderHistory() {

    historyTable.innerHTML = "";

    if (historyData.length === 0) {
        historyTable.innerHTML = `
            <tr>
                <td colspan="9">Belum ada data monitoring di Supabase</td>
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
            <td>${item.energy.toFixed(2)} KWH</td>
            <td>${item.frequency.toFixed(1)} HZ</td>
            <td>${item.pf.toFixed(2)}</td>
            <td>
                ${formatRupiah(item.cost)}
                <br>
                <small>Tarif: ${formatRupiah(item.tariff)}/KWH</small>
            </td>
        `;

        historyTable.appendChild(row);
    });
}


// ===================================
// 5.2. MEMUAT HISTORY, GRAFIK, INDIKATOR
// ===================================

loadHistoryFromSupabase();
loadChartDataFromSupabase();
loadLatestReadingFromSupabase();
loadCostDataFromSupabase();


// ===================================
// 6. EXPORT HISTORY KE CSV
// ===================================

exportButton.addEventListener("click", function () {

    const headers = [
        "No",
        "Waktu",
        "Tegangan (V)",
        "Arus (A)",
        "Daya (W)",
        "Energi (KWH)",
        "Frekuensi (HZ)",
        "Cos Phi",
        "Tarif (RP/KWH)",
        "Estimasi Biaya (RP)"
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
// 7. AUTO REFRESH SETIAP 1 MENIT
// ===================================

setInterval(async () => {

    console.log("Memperbarui data VOLTWatch...");

    await Promise.all([
        loadHistoryFromSupabase(),
        loadChartDataFromSupabase(),
        loadLatestReadingFromSupabase(),
        loadCostDataFromSupabase()
    ]);

    console.log("Pembaruan otomatis selesai.");

}, 60000);