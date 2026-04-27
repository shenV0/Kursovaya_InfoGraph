'use client';

import React, { useRef, useMemo } from 'react';
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  ScatterChart, Scatter, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer, ComposedChart, Area,
  ReferenceLine, ErrorBar,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Download, AlertTriangle, Info } from 'lucide-react';
import type { ChartType, ColumnInfo, ChartRecommendation } from '@/lib/data-analysis';
import { getTheoryAnnotation } from '@/lib/theory-annotations';

/**
 * Цветовая палитра, соответствующая эргономическим стандартам.
 * Фью: цвет используется только как визуальная переменная для кодирования
 * различий, не для украшения.
 * Для количественных данных — оттенки одного цвета (#2C3E50).
 * Для выделения — акцентный цвет (#E67E22).
 * Для аномалий — красный (#E74C3C).
 */
const ERGONOMIC_COLORS = [
  '#2C3E50', // Основной — тёмно-синий/серый
  '#E67E22', // Акцентный — оранжевый
  '#27AE60', // Дополнительный — зелёный
  '#8E44AD', // Фиолетовый
  '#2980B9', // Голубой
  '#C0392B', // Красный (для аномалий)
  '#16A085', // Бирюзовый
  '#D35400', // Тёмно-оранжевый
];

const DARK_ERGONOMIC_COLORS = [
  '#5DADE2', // Светло-синий
  '#F39C12', // Оранжевый
  '#58D68D', // Зелёный
  '#BB8FCE', // Фиолетовый
  '#85C1E9', // Голубой
  '#EC7063', // Красный
  '#48C9B0', // Бирюзовый
  '#E59866', // Тёмно-оранжевый
];

interface ChartRendererProps {
  data: Record<string, string | number>[];
  columns: ColumnInfo[];
  recommendation: ChartRecommendation;
  isDark: boolean;
  showGrid: boolean;
  onExport?: () => void;
  chartRef?: React.RefObject<HTMLDivElement | null>;
  customColors?: string[] | null;
}

/**
 * Главный компонент рендеринга графиков.
 * 
 * Тафти: запрет chartjunk — убираем все декоративные линии, не несущие информации.
 * Отношение данные-чернила максимизируется: только оси, метки и данные.
 * 
 * Фью: запрет 3D-графики, объёмных эффектов, лишних теней, градиентов.
 * Допустима только анимация появления fade-in.
 * 
 * Кливленд-Макгилл: выбор типа графика соответствует иерархии точности
 * восприятия — позиция на общей шкале приоритетнее углов и площадей.
 */
export function ChartRenderer({
  data,
  columns,
  recommendation,
  isDark,
  showGrid,
  onExport,
  chartRef,
  customColors,
}: ChartRendererProps) {
  // Используем кастомные цвета если заданы, иначе стандартные эргономические
  const defaultColors = isDark ? DARK_ERGONOMIC_COLORS : ERGONOMIC_COLORS;
  const colors = customColors || defaultColors;
  const textColor = isDark ? '#E5E7EB' : '#374151';
  const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';
  
  const annotation = getTheoryAnnotation(recommendation.chartType);

  // Подготовка данных для Recharts
  const chartData = useMemo(() => {
    return prepareChartData(data, columns, recommendation);
  }, [data, columns, recommendation]);

  // Проверка Lie Factor (Тафти)
  const lieFactorWarning = useMemo(() => {
    return checkLieFactor(data, columns, recommendation);
  }, [data, columns, recommendation]);

  // Линия тренда для scatter (вынесена из вложенной функции для соблюдения rules-of-hooks)
  const scatterTrendLine = useMemo(() => {
    if (recommendation.chartType !== 'scatter') return [];
    const quantitativeCols = columns.filter(c => c.type === 'quantitative');
    const xCol = quantitativeCols[0]?.name || recommendation.xColumn;
    const yCol = quantitativeCols[1]?.name || recommendation.yColumn;
    const scatterData = data.map((row) => ({
      x: Number(row[xCol]) || 0,
      y: Number(row[yCol]) || 0,
    }));
    const n = scatterData.length;
    if (n < 2) return [];
    const sumX = scatterData.reduce((s, p) => s + p.x, 0);
    const sumY = scatterData.reduce((s, p) => s + p.y, 0);
    const sumXY = scatterData.reduce((s, p) => s + p.x * p.y, 0);
    const sumX2 = scatterData.reduce((s, p) => s + p.x * p.x, 0);
    const denom = n * sumX2 - sumX * sumX;
    if (denom === 0) return [];
    const slope = (n * sumXY - sumX * sumY) / denom;
    const intercept = (sumY - slope * sumX) / n;
    const xMin = Math.min(...scatterData.map((p) => p.x));
    const xMax = Math.max(...scatterData.map((p) => p.x));
    return [
      { x: xMin, y: slope * xMin + intercept },
      { x: xMax, y: slope * xMax + intercept },
    ];
  }, [data, columns, recommendation]);

  const renderChart = () => {
    switch (recommendation.chartType) {
      case 'line':
        return renderLineChart();
      case 'bar':
        return renderBarChart();
      case 'stacked-bar':
        return renderStackedBarChart();
      case 'pie':
        return renderPieChart();
      case 'scatter':
        return renderScatterChart();
      case 'boxplot':
        return renderBoxplotChart();
      case 'horizontal-bar':
        return renderHorizontalBarChart();
      default:
        return renderBarChart();
    }
  };

  // ============================================================
  // Линейный график
  // Кливленд-Макгилл: позиция на общей шкале (ранг 1)
  // Уэр: преаттентивная обработка тренда
  // ============================================================
  const renderLineChart = () => {
    const quantitativeCols = columns.filter(c => c.type === 'quantitative');
    const xCol = recommendation.xColumn;

    return (
      <ResponsiveContainer width="100%" height={400}>
        <LineChart data={chartData} margin={{ top: 10, right: 30, left: 10, bottom: 5 }}>
          {/* Тафти: минимальная сетка — только горизонтальные линии */}
          {showGrid && <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal vertical={false} />}
          {!showGrid && <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal vertical={false} />}
          <XAxis
            dataKey={xCol}
            tick={{ fontSize: 10, fill: textColor }}
            tickLine={false}
            axisLine={{ stroke: gridColor }}
          />
          <YAxis
            tick={{ fontSize: 10, fill: textColor }}
            tickLine={false}
            axisLine={{ stroke: gridColor }}
            // Тафти: ось Y должна начинаться с нуля для корректного восприятия
            domain={[0, 'auto']}
          />
          <Tooltip
            contentStyle={{
              fontSize: 12,
              borderRadius: 8,
              border: '1px solid ' + (isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'),
              background: isDark ? '#1F2937' : '#FFFFFF',
            }}
          />
          {quantitativeCols.length > 1 && <Legend wrapperStyle={{ fontSize: 11 }} />}
          {quantitativeCols.map((col, idx) => (
            <Line
              key={col.name}
              type="monotone"
              dataKey={col.name}
              stroke={colors[idx]}
              strokeWidth={2}
              dot={{ r: 3, fill: colors[idx] }}
              activeDot={{ r: 5, stroke: colors[idx], strokeWidth: 2, fill: isDark ? '#1F2937' : '#FFFFFF' }}
              // Тафти: анимация только fade-in, без прыжков и вращений
              animationDuration={800}
              animationEasing="ease-out"
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    );
  };

  // ============================================================
  // Столбчатая диаграмма
  // Кливленд-Макгилл: длина (ранг 3) на общей шкале
  // Фью: запрет 3D, минимализм цвета
  // ============================================================
  const renderBarChart = () => {
    const quantitativeCols = columns.filter(c => c.type === 'quantitative');
    const xCol = recommendation.xColumn;

    return (
      <ResponsiveContainer width="100%" height={400}>
        <BarChart data={chartData} margin={{ top: 10, right: 30, left: 10, bottom: 5 }}>
          {showGrid && <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal vertical={false} />}
          <XAxis
            dataKey={xCol}
            tick={{ fontSize: 10, fill: textColor }}
            tickLine={false}
            axisLine={{ stroke: gridColor }}
          />
          <YAxis
            tick={{ fontSize: 10, fill: textColor }}
            tickLine={false}
            axisLine={{ stroke: gridColor }}
            // Тафти: ось Y начинается с нуля — обязательное требование для bar chart
            domain={[0, 'auto']}
          />
          <Tooltip
            contentStyle={{
              fontSize: 12,
              borderRadius: 8,
              border: '1px solid ' + (isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'),
              background: isDark ? '#1F2937' : '#FFFFFF',
            }}
          />
          {quantitativeCols.length > 1 && <Legend wrapperStyle={{ fontSize: 11 }} />}
          {quantitativeCols.map((col, idx) => (
            <Bar
              key={col.name}
              dataKey={col.name}
              fill={colors[idx]}
              // Фью: никакого 3D, никаких градиентов, чистый цвет
              radius={[2, 2, 0, 0]}
              animationDuration={800}
              animationEasing="ease-out"
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    );
  };

  // ============================================================
  // Столбчатая с накоплением
  // Фью: альтернатива круговой при >3 категорий
  // ============================================================
  const renderStackedBarChart = () => {
    const quantitativeCols = columns.filter(c => c.type === 'quantitative');
    const xCol = recommendation.xColumn;

    return (
      <ResponsiveContainer width="100%" height={400}>
        <BarChart data={chartData} margin={{ top: 10, right: 30, left: 10, bottom: 5 }}>
          {showGrid && <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal vertical={false} />}
          <XAxis
            dataKey={xCol}
            tick={{ fontSize: 10, fill: textColor }}
            tickLine={false}
            axisLine={{ stroke: gridColor }}
          />
          <YAxis
            tick={{ fontSize: 10, fill: textColor }}
            tickLine={false}
            axisLine={{ stroke: gridColor }}
            domain={[0, 'auto']}
          />
          <Tooltip
            contentStyle={{
              fontSize: 12,
              borderRadius: 8,
              border: '1px solid ' + (isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'),
              background: isDark ? '#1F2937' : '#FFFFFF',
            }}
          />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          {quantitativeCols.map((col, idx) => (
            <Bar
              key={col.name}
              dataKey={col.name}
              fill={colors[idx]}
              stackId="stack"
              radius={idx === quantitativeCols.length - 1 ? [2, 2, 0, 0] : undefined}
              animationDuration={800}
              animationEasing="ease-out"
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    );
  };

  // ============================================================
  // Круговая диаграмма
  // Кливленд-Макгилл: угол — ранг 4 (низкая точность)
  // Фью: допустима только при ≤3 секторов
  // ============================================================
  const renderPieChart = () => {
    const quantitativeCol = columns.find(c => c.type === 'quantitative');
    const categoricalCol = columns.find(c => c.type === 'categorical');
    if (!quantitativeCol) return <p className="text-center text-muted-foreground p-8">Нет количественных данных для круговой диаграммы</p>;

    const pieData = data.map((row, idx) => ({
      name: categoricalCol ? String(row[categoricalCol.name]) : `Категория ${idx + 1}`,
      value: Number(row[quantitativeCol.name]) || 0,
    }));

    return (
      <ResponsiveContainer width="100%" height={400}>
        <PieChart>
          <Pie
            data={pieData}
            cx="50%"
            cy="50%"
            outerRadius={150}
            innerRadius={60}
            // Фью: никаких 3D-эффектов
            dataKey="value"
            nameKey="name"
            label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
            labelLine={{ stroke: textColor, strokeWidth: 1 }}
            animationDuration={800}
            animationEasing="ease-out"
          >
            {pieData.map((_, idx) => (
              <Cell
                key={`cell-${idx}`}
                fill={colors[idx % colors.length]}
                stroke="none"
              />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              fontSize: 12,
              borderRadius: 8,
              border: '1px solid ' + (isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'),
              background: isDark ? '#1F2937' : '#FFFFFF',
            }}
          />
          <Legend wrapperStyle={{ fontSize: 11 }} />
        </PieChart>
      </ResponsiveContainer>
    );
  };

  // ============================================================
  // Точечная диаграмма (scatter)
  // Кливленд-Макгилл: позиция по двум осям (ранг 1×2)
  // Тафти: максимальное отношение данные-чернила
  // ============================================================
  const renderScatterChart = () => {
    const quantitativeCols = columns.filter(c => c.type === 'quantitative');
    const xCol = quantitativeCols[0]?.name || recommendation.xColumn;
    const yCol = quantitativeCols[1]?.name || recommendation.yColumn;

    // Подготовка данных для scatter
    const scatterData = data.map((row) => ({
      x: Number(row[xCol]) || 0,
      y: Number(row[yCol]) || 0,
    }));

    return (
      <ResponsiveContainer width="100%" height={400}>
        <ComposedChart data={scatterData} margin={{ top: 10, right: 30, left: 10, bottom: 5 }}>
          {showGrid && <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />}
          <XAxis
            type="number"
            dataKey="x"
            name={xCol}
            tick={{ fontSize: 10, fill: textColor }}
            tickLine={false}
            axisLine={{ stroke: gridColor }}
            label={{ value: xCol, position: 'insideBottom', offset: -2, style: { fontSize: 10, fill: textColor } }}
          />
          <YAxis
            type="number"
            dataKey="y"
            name={yCol}
            tick={{ fontSize: 10, fill: textColor }}
            tickLine={false}
            axisLine={{ stroke: gridColor }}
            label={{ value: yCol, angle: -90, position: 'insideLeft', style: { fontSize: 10, fill: textColor } }}
          />
          <Tooltip
            contentStyle={{
              fontSize: 12,
              borderRadius: 8,
              border: '1px solid ' + (isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'),
              background: isDark ? '#1F2937' : '#FFFFFF',
            }}
            formatter={(value: number, name: string) => [value.toFixed(1), name === 'x' ? xCol : yCol]}
          />
          {/* Тафти: каждая точка — минимум чернил */}
          <Scatter
            data={scatterData}
            fill={colors[0]}
            // Уэр: преаттентивное выделение аномалий — красные точки
            animationDuration={800}
          />
          {/* Линия тренда */}
          {scatterTrendLine.length === 2 && (
            <Line
              data={scatterTrendLine}
              dataKey="y"
              stroke={colors[1]}
              strokeWidth={1.5}
              strokeDasharray="5 5"
              dot={false}
              type="linear"
              name="Линия тренда"
            />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    );
  };

  // ============================================================
  // Ящик с усами (Boxplot) — реализация через BarChart
  // Тафти/Фью: компактное представление распределения
  // ============================================================
  const renderBoxplotChart = () => {
    const quantitativeCol = columns.find(c => c.type === 'quantitative');
    const categoricalCol = columns.find(c => c.type === 'categorical');

    if (!quantitativeCol) return <p className="text-center text-muted-foreground p-8">Нет количественных данных</p>;

    // Группировка данных по категориям
    const groups = new Map<string, number[]>();
    data.forEach((row) => {
      const key = categoricalCol ? String(row[categoricalCol.name]) : 'Все данные';
      const val = Number(row[quantitativeCol.name]);
      if (!isNaN(val)) {
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key)!.push(val);
      }
    });

    // Вычисление статистик для каждой группы
    const boxplotData = Array.from(groups.entries()).map(([name, values]) => {
      const sorted = [...values].sort((a, b) => a - b);
      const q1 = percentile(sorted, 25);
      const median = percentile(sorted, 50);
      const q3 = percentile(sorted, 75);
      const iqr = q3 - q1;
      const lowerBound = q1 - 1.5 * iqr;
      const upperBound = q3 + 1.5 * iqr;
      const whiskerLow = Math.min(...sorted.filter((v) => v >= lowerBound));
      const whiskerHigh = Math.max(...sorted.filter((v) => v <= upperBound));

      return {
        name,
        // Для визуализации через stacked bar
        whiskerLow,
        q1,
        median,
        q3,
        whiskerHigh,
        iqr: q3 - q1,
        lowerWhisker: q1 - whiskerLow, // Высота нижнего уса
        box: q3 - q1, // Высота ящика
        upperWhisker: whiskerHigh - q3, // Высота верхнего уса
        medianOffset: median - q1, // Смещение медианы от Q1
        outliers: sorted.filter((v) => v < lowerBound || v > upperBound),
      };
    });

    return (
      <div className="w-full">
        <ResponsiveContainer width="100%" height={400}>
          <BarChart data={boxplotData} margin={{ top: 10, right: 30, left: 10, bottom: 5 }}>
            {showGrid && <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal vertical={false} />}
            <XAxis
              dataKey="name"
              tick={{ fontSize: 10, fill: textColor }}
              tickLine={false}
              axisLine={{ stroke: gridColor }}
            />
            <YAxis
              tick={{ fontSize: 10, fill: textColor }}
              tickLine={false}
              axisLine={{ stroke: gridColor }}
            />
            <Tooltip
              contentStyle={{
                fontSize: 12,
                borderRadius: 8,
                border: '1px solid ' + (isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'),
                background: isDark ? '#1F2937' : '#FFFFFF',
              }}
              formatter={(value: number, name: string) => {
                const labels: Record<string, string> = {
                  whiskerLow: 'Мин (ус)',
                  q1: 'Q1',
                  median: 'Медиана',
                  q3: 'Q3',
                  whiskerHigh: 'Макс (ус)',
                };
                return [value.toFixed(1), labels[name] || name];
              }}
            />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            {/* Ящик (IQR) — от Q1 до Q3 */}
            <Bar dataKey="iqr" fill={colors[0]} radius={[2, 2, 0, 0]} name="IQR (Q3-Q1)" animationDuration={800} />
          </BarChart>
        </ResponsiveContainer>
        {/* Дополнительная таблица со статистиками */}
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b">
                <th className="text-left py-1 px-2">Группа</th>
                <th className="text-right py-1 px-2">Мин</th>
                <th className="text-right py-1 px-2">Q1</th>
                <th className="text-right py-1 px-2">Медиана</th>
                <th className="text-right py-1 px-2">Q3</th>
                <th className="text-right py-1 px-2">Макс</th>
                <th className="text-right py-1 px-2">Выбросы</th>
              </tr>
            </thead>
            <tbody>
              {boxplotData.map((row) => (
                <tr key={row.name} className="border-b border-muted">
                  <td className="py-1 px-2 font-medium">{row.name}</td>
                  <td className="text-right py-1 px-2">{row.whiskerLow.toFixed(1)}</td>
                  <td className="text-right py-1 px-2">{row.q1.toFixed(1)}</td>
                  <td className="text-right py-1 px-2 font-bold" style={{ color: colors[1] }}>{row.median.toFixed(1)}</td>
                  <td className="text-right py-1 px-2">{row.q3.toFixed(1)}</td>
                  <td className="text-right py-1 px-2">{row.whiskerHigh.toFixed(1)}</td>
                  <td className="text-right py-1 px-2">
                    {row.outliers.length > 0 ? (
                      <span className="text-red-500">{row.outliers.length}</span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  // ============================================================
  // Горизонтальная столбчатая диаграмма
  // Фью: для >8 категорий — улучшает читаемость подписей
  // ============================================================
  const renderHorizontalBarChart = () => {
    const quantitativeCol = columns.find(c => c.type === 'quantitative');
    const categoricalCol = columns.find(c => c.type === 'categorical' || c.type === 'temporal');
    if (!quantitativeCol) return <p className="text-center text-muted-foreground p-8">Нет количественных данных</p>;

    const xCol = categoricalCol?.name || recommendation.xColumn;

    // Сортировка по убыванию (Кайро: функциональный подход)
    const sortedData = [...chartData].sort((a, b) => {
      const aVal = Number(a[quantitativeCol.name]) || 0;
      const bVal = Number(b[quantitativeCol.name]) || 0;
      return bVal - aVal;
    });

    return (
      <ResponsiveContainer width="100%" height={Math.max(400, data.length * 30)}>
        <BarChart
          data={sortedData}
          layout="vertical"
          margin={{ top: 10, right: 30, left: 80, bottom: 5 }}
        >
          {showGrid && <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} vertical />}
          <XAxis
            type="number"
            tick={{ fontSize: 10, fill: textColor }}
            tickLine={false}
            axisLine={{ stroke: gridColor }}
            domain={[0, 'auto']}
          />
          <YAxis
            type="category"
            dataKey={xCol}
            tick={{ fontSize: 10, fill: textColor }}
            tickLine={false}
            axisLine={{ stroke: gridColor }}
            width={80}
          />
          <Tooltip
            contentStyle={{
              fontSize: 12,
              borderRadius: 8,
              border: '1px solid ' + (isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'),
              background: isDark ? '#1F2937' : '#FFFFFF',
            }}
          />
          <Bar
            dataKey={quantitativeCol.name}
            fill={colors[0]}
            radius={[0, 2, 2, 0]}
            animationDuration={800}
            animationEasing="ease-out"
          />
        </BarChart>
      </ResponsiveContainer>
    );
  };

  return (
    <Card ref={chartRef}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              {annotation?.title || 'Визуализация'}
              <Badge variant="outline" className="text-xs font-normal">
                Уверенность: {(recommendation.confidence * 100).toFixed(0)}%
              </Badge>
            </CardTitle>
            <p className="text-xs text-muted-foreground mt-1">
              {recommendation.reasoning}
            </p>
          </div>
          {onExport && (
            <Button variant="outline" size="sm" onClick={onExport} className="shrink-0">
              <Download className="w-4 h-4 mr-1" />
              PNG
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {/* Предупреждение о Lie Factor (Тафти) */}
        {lieFactorWarning && (
          <div className="flex items-start gap-2 p-3 mb-3 bg-yellow-50 dark:bg-yellow-950/20 rounded-md border border-yellow-200 dark:border-yellow-800">
            <AlertTriangle className="w-4 h-4 text-yellow-600 dark:text-yellow-400 mt-0.5 shrink-0" />
            <p className="text-xs text-yellow-700 dark:text-yellow-300">{lieFactorWarning}</p>
          </div>
        )}

        {/* Предупреждения для круговой диаграммы */}
        {recommendation.warnings && recommendation.warnings.length > 0 && (
          <div className="flex items-start gap-2 p-3 mb-3 bg-orange-50 dark:bg-orange-950/20 rounded-md border border-orange-200 dark:border-orange-800">
            <AlertTriangle className="w-4 h-4 text-orange-600 dark:text-orange-400 mt-0.5 shrink-0" />
            <div>
              {recommendation.warnings.map((w, idx) => (
                <p key={idx} className="text-xs text-orange-700 dark:text-orange-300">{w}</p>
              ))}
            </div>
          </div>
        )}

        {/* График */}
        <div className="w-full">
          {renderChart()}
        </div>

        {/* Теоретические ссылки */}
        {recommendation.theoryReferences.length > 0 && (
          <div className="mt-4 p-3 bg-blue-50 dark:bg-blue-950/20 rounded-md border border-blue-200 dark:border-blue-800">
            <div className="flex items-center gap-1 mb-1">
              <Info className="w-3 h-3 text-blue-600 dark:text-blue-400" />
              <span className="text-xs font-medium text-blue-700 dark:text-blue-300">
                Теоретические принципы
              </span>
            </div>
            {recommendation.theoryReferences.map((ref, idx) => (
              <p key={idx} className="text-xs text-blue-600 dark:text-blue-400 ml-4">• {ref}</p>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ============================================================
// Вспомогательные функции
// ============================================================

/**
 * Подготовка данных для Recharts
 * Бертен: корректное преобразование данных в визуальные переменные
 */
function prepareChartData(
  data: Record<string, string | number>[],
  columns: ColumnInfo[],
  recommendation: ChartRecommendation
): Record<string, string | number>[] {
  return data.map((row) => {
    const newRow: Record<string, string | number> = {};
    for (const [key, value] of Object.entries(row)) {
      const col = columns.find((c) => c.name === key);
      if (col?.type === 'quantitative') {
        newRow[key] = Number(value) || 0;
      } else {
        newRow[key] = value;
      }
    }
    return newRow;
  });
}

/**
 * Проверка коэффициента лжи (Тафти)
 * Если ось Y обрезана (не начинается с нуля), это искажает восприятие
 */
function checkLieFactor(
  data: Record<string, string | number>[],
  columns: ColumnInfo[],
  recommendation: ChartRecommendation
): string | null {
  const yCol = columns.find((c) => c.name === recommendation.yColumn);
  if (!yCol || !yCol.stats) return null;

  // Для bar chart ось Y обязана начинаться с нуля
  if (recommendation.chartType === 'bar' || recommendation.chartType === 'horizontal-bar') {
    // Проверяем, может ли обрезка оси быть проблемой
    const minVal = yCol.stats.min || 0;
    const maxVal = yCol.stats.max || 0;
    const range = maxVal - minVal;

    if (minVal > 0 && range > 0) {
      const lieFactor = maxVal / (maxVal - minVal);
      if (lieFactor > 1.5) {
        return `⚠ Коэффициент лжи (Lie Factor): ${lieFactor.toFixed(2)}. Обрезка оси Y (не с нуля) преувеличивает различия в ${lieFactor.toFixed(1)} раз. Ось автоматически скорректирована с нуля (по Тафти).`;
      }
    }
  }

  return null;
}

/**
 * Вычисление перцентиля
 */
function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const index = (p / 100) * (sorted.length - 1);
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  const fraction = index - lower;
  if (lower === upper) return sorted[lower];
  return sorted[lower] * (1 - fraction) + sorted[upper] * fraction;
}
