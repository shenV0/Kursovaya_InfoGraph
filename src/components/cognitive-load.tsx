'use client';

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Brain, AlertTriangle } from 'lucide-react';
import type { ChartType, ColumnInfo } from '@/lib/data-analysis';

interface CognitiveLoadIndicatorProps {
  chartType: ChartType;
  columns: ColumnInfo[];
  dataLength: number;
}

/**
 * Индикатор когнитивной нагрузки.
 * 
 * Уэр: ограничения рабочей памяти — одновременно обрабатывается 4±1 элемента.
 * Фью: минимализм цвета, организация дашбордов.
 * 
 * Шкала показывает, насколько текущая инфографика перегружена.
 * Если нагрузка высокая — приложение предложит упростить.
 */
export function CognitiveLoadIndicator({
  chartType,
  columns,
  dataLength,
}: CognitiveLoadIndicatorProps) {
  // Расчёт когнитивной нагрузки по эвристикам
  const { score, maxScore, suggestions } = calculateCognitiveLoad(chartType, columns, dataLength);
  const percentage = Math.min(100, (score / maxScore) * 100);
  const level = percentage > 75 ? 'high' : percentage > 45 ? 'medium' : 'low';
  const levelLabel = level === 'high' ? 'Высокая' : level === 'medium' ? 'Средняя' : 'Низкая';
  const levelColor = level === 'high' ? 'text-red-500' : level === 'medium' ? 'text-yellow-500' : 'text-green-500';

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-xs font-medium flex items-center gap-2">
          <Brain className="w-4 h-4" />
          Когнитивная нагрузка
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-2 mb-2">
          <Progress value={percentage} className="h-2 flex-1" />
          <span className={`text-xs font-medium ${levelColor}`}>
            {levelLabel} ({percentage.toFixed(0)}%)
          </span>
        </div>

        {level === 'high' && (
          <div className="flex items-start gap-2 p-2 bg-red-50 dark:bg-red-950/20 rounded-md">
            <AlertTriangle className="w-3 h-3 text-red-500 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-red-700 dark:text-red-400 font-medium">
                Инфографика перегружена
              </p>
              <ul className="mt-1 space-y-0.5">
                {suggestions.map((s, idx) => (
                  <li key={idx} className="text-xs text-red-600 dark:text-red-400">• {s}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {level === 'medium' && (
          <p className="text-xs text-muted-foreground">
            Умеренная нагрузка. Визуализация читаема, но можно упростить.
          </p>
        )}

        {level === 'low' && (
          <p className="text-xs text-green-600 dark:text-green-400">
            ✓ Низкая нагрузка. Визуализация хорошо соответствует когнитивным ограничениям.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * Расчёт когнитивной нагрузки.
 * Уэр: рабочая память — 4±1 элемент одновременно.
 */
function calculateCognitiveLoad(
  chartType: ChartType,
  columns: ColumnInfo[],
  dataLength: number
): { score: number; maxScore: number; suggestions: string[] } {
  let score = 0;
  const maxScore = 100;
  const suggestions: string[] = [];

  // Количество визуальных элементов
  const quantitativeCols = columns.filter((c) => c.type === 'quantitative').length;
  const categoricalCols = columns.filter((c) => c.type === 'categorical').length;
  const totalCategories = columns
    .filter((c) => c.type === 'categorical')
    .reduce((sum, c) => sum + c.uniqueValues, 0);

  // 1. Количество точек данных (Уэр: >7 элементов перегружает память)
  if (dataLength > 20) {
    score += 15;
    suggestions.push('Сократить число отображаемых точек данных (агрегация)');
  } else if (dataLength > 12) {
    score += 8;
  }

  // 2. Количество категорий (Уэр: 4±1 одновременно)
  if (totalCategories > 8) {
    score += 20;
    suggestions.push('Сгруппировать малые категории (Фью: ≤7 категорий оптимально)');
  } else if (totalCategories > 5) {
    score += 10;
  }

  // 3. Количество цветовых кодировок (Фью: минимум цветов)
  if (quantitativeCols > 3) {
    score += 15;
    suggestions.push('Уменьшить число количественных переменных (Фью: ≤3 цветов)');
  } else if (quantitativeCols > 2) {
    score += 8;
  }

  // 4. Тип графика (круговая — высокая нагрузка)
  if (chartType === 'pie') {
    score += 15;
    if (totalCategories > 5) {
      suggestions.push('Заменить круговую на столбчатую (Кливленд-Макгилл: длина точнее угла)');
    }
  }

  // 5. Boxplot — дополнительная нагрузка от статистик
  if (chartType === 'boxplot') {
    score += 5;
    if (categoricalCols > 4) {
      score += 10;
      suggestions.push('Сократить число групп для boxplot');
    }
  }

  // 6. Scatter с большим числом точек
  if (chartType === 'scatter' && dataLength > 50) {
    score += 10;
    suggestions.push('Использовать агрегацию точек (binning) для снижения нагрузки');
  }

  return { score, maxScore, suggestions };
}
