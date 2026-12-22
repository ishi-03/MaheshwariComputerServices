import { useMemo } from "react";
import Chart from "react-apexcharts";
import { formatINR } from "../../Utils/format";

const FONT = "Inter, sans-serif";

// Module-level formatter: react-apexcharts compares functions by reference when deciding to update
const formatAxisValue = (value) => formatINR(Math.round(value));

/** Options for the sales area chart. Built only when the sales data changes. */
const buildChartOptions = (categories) => ({
  chart: {
    type: "area",
    toolbar: { show: false },
    zoom: { enabled: false },
    background: "transparent",
    fontFamily: FONT,
  },
  tooltip: {
    theme: "light",
    style: { fontSize: "13px", fontFamily: FONT },
    x: { show: true },
    y: { formatter: formatINR },
  },
  colors: ["#dc2626"],
  dataLabels: { enabled: false },
  stroke: { curve: "smooth", width: 3 },
  fill: {
    type: "gradient",
    gradient: { shadeIntensity: 1, opacityFrom: 0.35, opacityTo: 0.02, stops: [0, 90, 100] },
  },
  grid: {
    borderColor: "#f1f5f9",
    strokeDashArray: 4,
    xaxis: { lines: { show: false } },
    yaxis: { lines: { show: true } },
    padding: { left: 8, right: 8 },
  },
  markers: {
    size: 4,
    colors: ["#dc2626"],
    strokeColors: "#ffffff",
    strokeWidth: 2,
    hover: { size: 7 },
  },
  xaxis: {
    categories,
    axisBorder: { show: false },
    axisTicks: { show: false },
    labels: {
      style: { colors: "#64748b", fontSize: "12px", fontFamily: FONT, fontWeight: 500 },
    },
  },
  yaxis: {
    min: 0,
    labels: {
      style: { colors: "#64748b", fontSize: "12px", fontFamily: FONT, fontWeight: 500 },
      formatter: formatAxisValue,
    },
  },
  legend: { show: false },
});

/**
 * Daily sales area chart. Kept in its own module so ApexCharts (~550 kB) is a separate
 * chunk that the dashboard loads lazily.
 */
const SalesChart = ({ salesDetail }) => {
  // Rebuilt only when the sales data changes, so the chart does not re-render on unrelated updates
  const { options, series } = useMemo(
    () => ({
      options: buildChartOptions(salesDetail.map((item) => item._id)),
      series: [{ name: "Sales", data: salesDetail.map((item) => item.totalSales) }],
    }),
    [salesDetail]
  );

  return <Chart options={options} series={series} type="area" width="100%" height="340" />;
};

export default SalesChart;
