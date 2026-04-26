'use client';

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Lightbulb, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import type { ColumnInfo, ChartType } from '@/lib/data-analysis';
import { generateInsights } from '@/lib/insights';

interface InsightsPanelProps {
  data: Record<string, string | number>[];
  columns: ColumnInfo[];
  chartType: ChartType;
}

/**
 * Панель аналитических выводов.
 * Кайро: инфографика должна рассказывать историю (сторителлинг).
 * Каждый вывод — часть нарратива данных.
 */
export function InsightsPanel({ data, columns, chartType }: InsightsPanelProps) {
  const insights = generateInsights(data, columns, chartType);

  if (insights.length === 0) {
    return null;
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-xs font-medium flex items-center gap-2">
          <Lightbulb className="w-4 h-4" />
          Аналитические выводы
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea className="max-h-[300px]">
          <div className="space-y-2">
            {insights.map((insight, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2 p-2 rounded-md bg-muted/30 text-xs"
              >
                {insight.includes('↗') || insight.includes('рост') ? (
                  <TrendingUp className="w-3.5 h-3.5 text-green-500 mt-0.5 shrink-0" />
                ) : insight.includes('↘') || insight.includes('снижение') ? (
                  <TrendingDown className="w-3.5 h-3.5 text-red-500 mt-0.5 shrink-0" />
                ) : insight.includes('→') ? (
                  <Minus className="w-3.5 h-3.5 text-yellow-500 mt-0.5 shrink-0" />
                ) : insight.includes('⚠') ? (
                  <TrendingDown className="w-3.5 h-3.5 text-orange-500 mt-0.5 shrink-0" />
                ) : (
                  <Lightbulb className="w-3.5 h-3.5 text-blue-500 mt-0.5 shrink-0" />
                )}
                <span className="leading-relaxed">{insight}</span>
              </div>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
