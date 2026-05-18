/**
 * Генератор аналитических выводов на основе данных и типа графика.
 * Использует простые эвристики (без ML).
 * Кайро: инфографика должна рассказывать историю (сторителлинг).
 */

import type { ColumnInfo } from './data-analysis';

/**
 * Вычислить линейный тренд (простая регрессия)
 */
function linearTrend(values: number[]): { slope: number; intercept: number; r2: number } {
  const n = values.length;
  if (n < 2) return { slope: 0, intercept: 0, r2: 0 };

  const indices = values.map((_, i) => i);
  const sumX = indices.reduce((a, b) => a + b, 0);
  const sumY = values.reduce((a, b) => a + b, 0);
  const sumXY = indices.reduce((acc, x, i) => acc + x * values[i], 0);
  const sumX2 = indices.reduce((acc, x) => acc + x * x, 0);

  const denom = n * sumX2 - sumX * sumX;
  if (denom === 0) return { slope: 0, intercept: sumY / n, r2: 0 };

  const slope = (n * sumXY - sumX * sumY) / denom;
  const intercept = (sumY - slope * sumX) / n;

  // R²
  const yMean = sumY / n;
  const ssTot = values.reduce((acc, y) => acc + (y - yMean) ** 2, 0);
  const ssRes = values.reduce((acc, y, i) => acc + (y - (slope * i + intercept)) ** 2, 0);
  const r2 = ssTot === 0 ? 0 : 1 - ssRes / ssTot;

  return { slope, intercept, r2 };
}

/**
 * Вычислить коэффициент корреляции Пирсона
 */
function pearsonCorrelation(x: number[], y: number[]): number {
  const n = Math.min(x.length, y.length);
  if (n < 2) return 0;

  const xMean = x.slice(0, n).reduce((a, b) => a + b, 0) / n;
  const yMean = y.slice(0, n).reduce((a, b) => a + b, 0) / n;

  let num = 0;
  let denX = 0;
  let denY = 0;

  for (let i = 0; i < n; i++) {
    const dx = x[i] - xMean;
    const dy = y[i] - yMean;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }

  const den = Math.sqrt(denX * denY);
  return den === 0 ? 0 : num / den;
}

/**
 * Генерация аналитических выводов на основе данных, колонок и типа графика.
 * Кайро: каждый вывод — часть истории данных (сторителлинг).
 */
export function generateInsights(
  data: Record<string, string | number>[],
  columns: ColumnInfo[],
  chartType: string
): string[] {
  const insights: string[] = [];

  if (data.length === 0 || columns.length === 0) return insights;

  const quantitativeCols = columns.filter((c) => c.type === 'quantitative');
  const categoricalCols = columns.filter((c) => c.type === 'categorical');
  const temporalCols = columns.filter((c) => c.type === 'temporal');

  // Общие инсайты для всех типов
  insights.push(`Набор данных содержит ${data.length} записей и ${columns.length} столбцов.`);

  // Инсайты по типу графика
  switch (chartType) {
    case 'line': {
      // Временной ряд — анализируем тренд
      for (const qCol of quantitativeCols) {
        const values = data
          .map((row) => Number(row[qCol.name]))
          .filter((v) => !isNaN(v));
        if (values.length < 2) continue;

        const trend = linearTrend(values);
        const firstVal = values[0];
        const lastVal = values[values.length - 1];
        const changePercent =
          firstVal !== 0 ? ((lastVal - firstVal) / Math.abs(firstVal)) * 100 : 0;

        if (trend.slope > 0) {
          insights.push(
            `Тренд «${qCol.name}»: ↗ рост на ${changePercent.toFixed(1)}% за период (R² = ${trend.r2.toFixed(2)}).`
          );
        } else if (trend.slope < 0) {
          insights.push(
            `Тренд «${qCol.name}»: ↘ снижение на ${Math.abs(changePercent).toFixed(1)}% за период (R² = ${trend.r2.toFixed(2)}).`
          );
        } else {
          insights.push(`Тренд «${qCol.name}»: → стабильный, без значимых изменений.`);
        }

        // Мин/макс
        const maxVal = Math.max(...values);
        const minVal = Math.min(...values);
        const maxIdx = values.indexOf(maxVal);
        const minIdx = values.indexOf(minVal);
        if (temporalCols.length > 0) {
          const timeCol = temporalCols[0].name;
          insights.push(
            `Максимум «${qCol.name}»: ${maxVal} (${data[maxIdx]?.[timeCol] ?? `запись ${maxIdx + 1}`}), минимум: ${minVal} (${data[minIdx]?.[timeCol] ?? `запись ${minIdx + 1}`}).`
          );
        }

        // Аномалии
        if (qCol.stats?.outliers && qCol.stats.outliers.length > 0) {
          insights.push(
            `⚠ Обнаружены аномалии в «${qCol.name}»: ${qCol.stats.outliers.length} выброс(ов) — значения, значительно отклоняющиеся от тренда.`
          );
        }
      }
      break;
    }

    case 'bar':
    case 'horizontal-bar': {
      for (const qCol of quantitativeCols) {
        const values = data
          .map((row) => Number(row[qCol.name]))
          .filter((v) => !isNaN(v));
        if (values.length === 0) continue;

        const maxVal = Math.max(...values);
        const minVal = Math.min(...values);
        const maxIdx = values.indexOf(maxVal);
        const minIdx = values.indexOf(minVal);

        // Находим категорию
        const catCol = categoricalCols[0]?.name;
        if (catCol) {
          insights.push(
            `Наибольшее значение «${qCol.name}»: ${maxVal} (${data[maxIdx]?.[catCol] ?? `категория ${maxIdx + 1}`}).`
          );
          insights.push(
            `Наименьшее значение «${qCol.name}»: ${minVal} (${data[minIdx]?.[catCol] ?? `категория ${minIdx + 1}`}).`
          );

          const avg = values.reduce((a, b) => a + b, 0) / values.length;
          const spread = avg !== 0 ? ((maxVal - minVal) / avg * 100).toFixed(1) : '—';
          insights.push(
            `Среднее значение «${qCol.name}»: ${avg.toFixed(1)}. Разброс: ${spread}% от среднего.`
          );
        }
      }
      break;
    }

    case 'stacked-bar': {
      for (const qCol of quantitativeCols) {
        const values = data
          .map((row) => Number(row[qCol.name]))
          .filter((v) => !isNaN(v));
        const total = values.reduce((a, b) => a + b, 0);
        if (total === 0) continue;

        const maxVal = Math.max(...values);
        const maxIdx = values.indexOf(maxVal);
        const catCol = categoricalCols[0]?.name;
        insights.push(
          `Наибольшая доля: ${((maxVal / total) * 100).toFixed(1)}% (${data[maxIdx]?.[catCol] ?? `категория ${maxIdx + 1}`}).`
        );
      }
      break;
    }

    case 'pie': {
      for (const qCol of quantitativeCols) {
        const values = data
          .map((row) => Number(row[qCol.name]))
          .filter((v) => !isNaN(v));
        const total = values.reduce((a, b) => a + b, 0);
        if (total === 0) continue;

        const catCol = categoricalCols[0]?.name;
        // Крупнейшая и мельчайшая доли
        const maxVal = Math.max(...values);
        const minVal = Math.min(...values);
        const maxIdx = values.indexOf(maxVal);
        const minIdx = values.indexOf(minVal);

        insights.push(
          `Крупнейшая доля: ${((maxVal / total) * 100).toFixed(1)}% (${data[maxIdx]?.[catCol] ?? `категория ${maxIdx + 1}`}).`
        );
        insights.push(
          `Мельчайшая доля: ${((minVal / total) * 100).toFixed(1)}% (${data[minIdx]?.[catCol] ?? `категория ${minIdx + 1}`}).`
        );

        const ratio = minVal > 0 ? maxVal / minVal : null;
        if (ratio !== null && ratio > 3) {
          insights.push(
            `⚠ Значительный дисбаланс долей: крупнейшая в ${ratio.toFixed(1)} раз больше мельчайшей.`
          );
        }
      }
      break;
    }

    case 'scatter': {
      if (quantitativeCols.length >= 2) {
        const xCol = quantitativeCols[0];
        const yCol = quantitativeCols[1];

        const xValues = data.map((row) => Number(row[xCol.name])).filter((v) => !isNaN(v));
        const yValues = data.map((row) => Number(row[yCol.name])).filter((v) => !isNaN(v));

        const n = Math.min(xValues.length, yValues.length);
        if (n >= 3) {
          const r = pearsonCorrelation(xValues.slice(0, n), yValues.slice(0, n));
          const absR = Math.abs(r);
          const direction = r > 0 ? 'положительная' : r < 0 ? 'отрицательная' : 'отсутствует';
          const strength =
            absR > 0.7 ? 'сильная' : absR > 0.4 ? 'умеренная' : absR > 0.2 ? 'слабая' : 'очень слабая';

          insights.push(
            `Корреляция между «${xCol.name}» и «${yCol.name}»: ${strength} ${direction} (r = ${r.toFixed(3)}).`
          );

          if (absR > 0.5) {
            const percentExplained = (r * r * 100).toFixed(1);
            insights.push(
              `Линейная модель объясняет ${percentExplained}% вариации данных (R² = ${(r * r).toFixed(3)}).`
            );
          }
        }

        // Выбросы
        for (const col of [xCol, yCol]) {
          if (col.stats?.outliers && col.stats.outliers.length > 0) {
            insights.push(
              `⚠ Обнаружены выбросы в «${col.name}»: ${col.stats.outliers.length} точек, значительно отклоняющихся от общего паттерна.`
            );
          }
        }
      }
      break;
    }

    case 'boxplot': {
      for (const qCol of quantitativeCols) {
        if (!qCol.stats) continue;
        const q1 = qCol.stats.q1 ?? 0;
        const q3 = qCol.stats.q3 ?? 0;
        const median = qCol.stats.median ?? 0;
        const mean = qCol.stats.mean ?? 0;
        const iqr = q3 - q1;
        insights.push(
          `Медиана «${qCol.name}»: ${median.toFixed(1)}, межквартильный размах (IQR): ${iqr.toFixed(1)}.`
        );

        if (qCol.stats.outliers && qCol.stats.outliers.length > 0) {
          insights.push(
            `⚠ Выбросы в «${qCol.name}»: ${qCol.stats.outliers.length} значений за пределами 1.5×IQR.`
          );
        }

        const skewness = (mean - median) / (iqr > 0 ? iqr : 1);
        if (Math.abs(skewness) > 0.5) {
          const direction = skewness > 0 ? 'правосторонняя' : 'левосторонняя';
          insights.push(`Асимметрия распределения «${qCol.name}»: ${direction} (скошенность = ${skewness.toFixed(2)}).`);
        }
      }
      break;
    }
  }

  return insights;
}
