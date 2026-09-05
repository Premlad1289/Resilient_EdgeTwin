import React, { useState, useMemo } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import type { ChartOptions } from 'chart.js';
import { Line } from 'react-chartjs-2';
import { 
  BarChart2, 
  Zap, 
  Activity, 
  Thermometer, 
  Flame, 
  ShieldCheck 
} from 'lucide-react';
import type { TelemetryData } from '../types/telemetry';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

interface LiveChartsProps {
  history: TelemetryData[];
  isPaused: boolean;
}

type TimeWindow = '30s' | '1m' | '5m';

export const LiveCharts: React.FC<LiveChartsProps> = ({ history, isPaused }) => {
  const [timeWindow, setTimeWindow] = useState<TimeWindow>('1m');
  const [chartLayout, setChartLayout] = useState<'grid' | 'focused'>('grid');

  // Filter history based on selected time window
  // Sampling rate is ~1 point per 1.5 - 2 seconds
  const filteredData = useMemo(() => {
    let count = 30; // default for 1m
    if (timeWindow === '30s') count = 15;
    if (timeWindow === '1m') count = 30;
    if (timeWindow === '5m') count = 90;
    return history.slice(-count);
  }, [history, timeWindow]);

  const timestamps = useMemo(() => filteredData.map(d => d.timeStr), [filteredData]);

  // Common dark chart styling options
  const createChartOptions = (yTitle: string, min?: number, max?: number): ChartOptions<'line'> => ({
    responsive: true,
    maintainAspectRatio: false,
    animation: {
      duration: isPaused ? 0 : 300,
    },
    interaction: {
      mode: 'index',
      intersect: false,
    },
    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        backgroundColor: '#0f172a',
        titleColor: '#e2e8f0',
        bodyColor: '#94a3b8',
        borderColor: '#334155',
        borderWidth: 1,
        padding: 8,
        displayColors: true,
        boxPadding: 4,
      },
    },
    scales: {
      x: {
        grid: {
          color: 'rgba(30, 41, 59, 0.4)',
        },
        ticks: {
          color: '#64748b',
          font: { family: 'JetBrains Mono', size: 9 },
          maxTicksLimit: 6,
        },
      },
      y: {
        min,
        max,
        grid: {
          color: 'rgba(30, 41, 59, 0.5)',
        },
        ticks: {
          color: '#64748b',
          font: { family: 'JetBrains Mono', size: 9 },
        },
        title: {
          display: true,
          text: yTitle,
          color: '#64748b',
          font: { size: 10, weight: 500 },
        },
      },
    },
  });

  // 1. Motor Current Dataset
  const currentChartData = {
    labels: timestamps,
    datasets: [
      {
        label: 'Current (mA)',
        data: filteredData.map(d => d.motorCurrent),
        borderColor: '#06b6d4',
        backgroundColor: 'rgba(6, 182, 212, 0.08)',
        fill: true,
        tension: 0.3,
        borderWidth: 2,
        pointRadius: 1,
        pointHoverRadius: 4,
      },
    ],
  };

  // 2. Vibration RMS Dataset
  const vibrationRmsData = {
    labels: timestamps,
    datasets: [
      {
        label: 'Vib RMS (g)',
        data: filteredData.map(d => d.vibrationRms),
        borderColor: '#10b981',
        backgroundColor: 'rgba(16, 185, 129, 0.08)',
        fill: true,
        tension: 0.3,
        borderWidth: 2,
        pointRadius: 1,
        pointHoverRadius: 4,
      },
    ],
  };

  // 3. Vibration Peak Dataset
  const vibrationPeakData = {
    labels: timestamps,
    datasets: [
      {
        label: 'Vib Peak (g)',
        data: filteredData.map(d => d.vibrationPeak),
        borderColor: '#8b5cf6',
        backgroundColor: 'rgba(139, 92, 246, 0.08)',
        fill: true,
        tension: 0.3,
        borderWidth: 2,
        pointRadius: 1,
        pointHoverRadius: 4,
      },
    ],
  };

  // 4. External Temperature Dataset
  const externalTempData = {
    labels: timestamps,
    datasets: [
      {
        label: 'Ext Temp (°C)',
        data: filteredData.map(d => d.temperature),
        borderColor: '#38bdf8',
        backgroundColor: 'rgba(56, 189, 248, 0.08)',
        fill: true,
        tension: 0.3,
        borderWidth: 2,
        pointRadius: 1,
        pointHoverRadius: 4,
      },
    ],
  };

  // 5. Estimated Winding Temp Dataset
  const windingTempData = {
    labels: timestamps,
    datasets: [
      {
        label: 'Est. Winding Temp (°C)',
        data: filteredData.map(d => d.estimatedWindingTemperature),
        borderColor: '#f59e0b',
        backgroundColor: 'rgba(245, 158, 11, 0.1)',
        fill: true,
        tension: 0.3,
        borderWidth: 2.5,
        pointRadius: 1,
        pointHoverRadius: 4,
      },
      {
        label: 'Ext Ambient (°C)',
        data: filteredData.map(d => d.temperature),
        borderColor: '#475569',
        borderDash: [4, 4],
        borderWidth: 1.5,
        fill: false,
        pointRadius: 0,
      },
    ],
  };

  // 6. Motor Health & System Health Dataset
  const healthChartData = {
    labels: timestamps,
    datasets: [
      {
        label: 'Motor Health (%)',
        data: filteredData.map(d => d.motorHealth),
        borderColor: '#10b981',
        tension: 0.3,
        borderWidth: 2,
        pointRadius: 1,
      },
      {
        label: 'System Health (%)',
        data: filteredData.map(d => d.systemHealth),
        borderColor: '#38bdf8',
        borderDash: [3, 3],
        tension: 0.3,
        borderWidth: 1.8,
        pointRadius: 0,
      },
    ],
  };

  return (
    <div className="live-charts-section">
      <div className="section-toolbar">
        <div className="toolbar-left">
          <BarChart2 size={18} className="text-cyan" />
          <h2 className="section-title">REAL-TIME MULTI-PARAMETRIC TELEMETRY</h2>
          <span className="live-pill">{isPaused ? 'PAUSED' : 'STREAMING'}</span>
        </div>

        <div className="toolbar-controls">
          {/* Time Window Selectors */}
          <div className="window-selector-group">
            <span className="window-caption">WINDOW:</span>
            {(['30s', '1m', '5m'] as TimeWindow[]).map((w) => (
              <button
                key={w}
                className={`btn-time-window ${timeWindow === w ? 'active' : ''}`}
                onClick={() => setTimeWindow(w)}
              >
                {w}
              </button>
            ))}
          </div>

          {/* Layout Toggle */}
          <div className="layout-toggle-group">
            <button 
              className={`btn-layout ${chartLayout === 'grid' ? 'active' : ''}`}
              onClick={() => setChartLayout('grid')}
              title="6-Chart Grid View"
            >
              Grid
            </button>
            <button 
              className={`btn-layout ${chartLayout === 'focused' ? 'active' : ''}`}
              onClick={() => setChartLayout('focused')}
              title="Comparative Dual View"
            >
              Comparative
            </button>
          </div>
        </div>
      </div>

      {chartLayout === 'grid' ? (
        <div className="charts-grid-container">
          {/* Chart 1: Current vs Time */}
          <div className="chart-card">
            <div className="chart-card-header">
              <div className="chart-name-group">
                <Zap size={14} className="text-cyan" />
                <span className="chart-name">1. Motor Current vs Time</span>
              </div>
              <span className="chart-current-val text-cyan">
                {filteredData[filteredData.length - 1]?.motorCurrent.toFixed(1)} mA
              </span>
            </div>
            <div className="chart-canvas-wrap">
              <Line data={currentChartData} options={createChartOptions('mA', 0, 1100)} />
            </div>
          </div>

          {/* Chart 2: Vibration RMS vs Time */}
          <div className="chart-card">
            <div className="chart-card-header">
              <div className="chart-name-group">
                <Activity size={14} className="text-emerald" />
                <span className="chart-name">2. Vibration RMS vs Time</span>
              </div>
              <span className="chart-current-val text-emerald">
                {filteredData[filteredData.length - 1]?.vibrationRms.toFixed(4)} g
              </span>
            </div>
            <div className="chart-canvas-wrap">
              <Line data={vibrationRmsData} options={createChartOptions('g', 0, 0.40)} />
            </div>
          </div>

          {/* Chart 3: Vibration Peak vs Time */}
          <div className="chart-card">
            <div className="chart-card-header">
              <div className="chart-name-group">
                <BarChart2 size={14} className="text-purple" />
                <span className="chart-name">3. Vibration Peak vs Time</span>
              </div>
              <span className="chart-current-val text-purple">
                {filteredData[filteredData.length - 1]?.vibrationPeak.toFixed(4)} g
              </span>
            </div>
            <div className="chart-canvas-wrap">
              <Line data={vibrationPeakData} options={createChartOptions('g', 0, 1.2)} />
            </div>
          </div>

          {/* Chart 4: External Temperature vs Time */}
          <div className="chart-card">
            <div className="chart-card-header">
              <div className="chart-name-group">
                <Thermometer size={14} className="text-blue" />
                <span className="chart-name">4. External Temperature vs Time</span>
              </div>
              <span className="chart-current-val text-blue">
                {filteredData[filteredData.length - 1]?.temperature.toFixed(1)} °C
              </span>
            </div>
            <div className="chart-canvas-wrap">
              <Line data={externalTempData} options={createChartOptions('°C', 20, 35)} />
            </div>
          </div>

          {/* Chart 5: Estimated Winding Temp vs Time */}
          <div className="chart-card highlight-chart-card">
            <div className="chart-card-header">
              <div className="chart-name-group">
                <Flame size={14} className="text-amber" />
                <span className="chart-name">5. Estimated Winding Temp vs Time</span>
              </div>
              <span className="chart-current-val text-amber">
                {filteredData[filteredData.length - 1]?.estimatedWindingTemperature.toFixed(1)} °C (EST.)
              </span>
            </div>
            <div className="chart-canvas-wrap">
              <Line data={windingTempData} options={createChartOptions('°C', 20, 45)} />
            </div>
          </div>

          {/* Chart 6: Motor Health vs Time */}
          <div className="chart-card">
            <div className="chart-card-header">
              <div className="chart-name-group">
                <ShieldCheck size={14} className="text-emerald" />
                <span className="chart-name">6. Motor &amp; System Health vs Time</span>
              </div>
              <span className="chart-current-val text-emerald">
                {filteredData[filteredData.length - 1]?.motorHealth}%
              </span>
            </div>
            <div className="chart-canvas-wrap">
              <Line data={healthChartData} options={createChartOptions('%', 0, 105)} />
            </div>
          </div>
        </div>
      ) : (
        /* Focused Comparative View */
        <div className="charts-focused-container">
          <div className="focused-chart-card">
            <div className="chart-card-header">
              <span className="chart-name">Thermal Comparison: Estimated Winding vs External Ambient</span>
              <span className="chart-current-val text-amber">
                Winding: {filteredData[filteredData.length - 1]?.estimatedWindingTemperature.toFixed(1)} °C • Ext: {filteredData[filteredData.length - 1]?.temperature.toFixed(1)} °C
              </span>
            </div>
            <div className="focused-canvas-wrap">
              <Line data={windingTempData} options={createChartOptions('°C', 20, 45)} />
            </div>
          </div>

          <div className="focused-chart-card">
            <div className="chart-card-header">
              <span className="chart-name">Mechanical Energy vs Electrical Current Load</span>
              <span className="chart-current-val text-cyan">
                I: {filteredData[filteredData.length - 1]?.motorCurrent.toFixed(0)} mA • RMS: {filteredData[filteredData.length - 1]?.vibrationRms.toFixed(3)} g
              </span>
            </div>
            <div className="focused-canvas-wrap">
              <Line data={currentChartData} options={createChartOptions('mA', 0, 1100)} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
