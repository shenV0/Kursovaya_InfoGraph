'use client';

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { BookOpen, AlertTriangle, CheckCircle } from 'lucide-react';
import type { ChartType } from '@/lib/data-analysis';
import { getTheoryAnnotation, type TheoryAnnotation } from '@/lib/theory-annotations';

interface TheoryPanelProps {
  chartType: ChartType;
}

/**
 * Образовательная панель, показывающая теоретические принципы
 * для выбранного типа графика.
 * 
 * Важно для курсовой: приложение должно явно показывать,
 * какой теоретический принцип используется.
 */
export function TheoryPanel({ chartType }: TheoryPanelProps) {
  const annotation = getTheoryAnnotation(chartType);

  if (!annotation) {
    return (
      <Card>
        <CardContent className="p-4">
          <p className="text-sm text-muted-foreground">
            Выберите тип графика для просмотра теоретических принципов.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <BookOpen className="w-4 h-4" />
          Теоретические основы: {annotation.title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea className="max-h-[500px]">
          {/* Описание */}
          <p className="text-xs text-muted-foreground mb-4">{annotation.description}</p>

          {/* Теоретики */}
          <div className="space-y-3">
            {annotation.theorists.map((theorist, idx) => (
              <div key={idx} className="p-3 rounded-md bg-muted/50 border">
                <div className="flex items-center gap-2 mb-1">
                  <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                    {theorist.name}
                  </Badge>
                  <span className="text-xs font-medium">{theorist.principle}</span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {theorist.explanation}
                </p>
              </div>
            ))}
          </div>

          {/* Предупреждения */}
          {annotation.warnings && annotation.warnings.length > 0 && (
            <div className="mt-4">
              <h4 className="text-xs font-medium flex items-center gap-1 mb-2">
                <AlertTriangle className="w-3 h-3 text-orange-500" />
                Предупреждения
              </h4>
              <div className="space-y-1">
                {annotation.warnings.map((w, idx) => (
                  <p key={idx} className="text-xs text-orange-700 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/20 p-2 rounded">
                    {w}
                  </p>
                ))}
              </div>
            </div>
          )}

          {/* Лучшие практики */}
          <div className="mt-4">
            <h4 className="text-xs font-medium flex items-center gap-1 mb-2">
              <CheckCircle className="w-3 h-3 text-green-500" />
              Рекомендации
            </h4>
            <ul className="space-y-1">
              {annotation.bestPractices.map((bp, idx) => (
                <li key={idx} className="text-xs text-muted-foreground flex items-start gap-1.5">
                  <span className="text-green-500 mt-0.5">✓</span>
                  {bp}
                </li>
              ))}
            </ul>
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
