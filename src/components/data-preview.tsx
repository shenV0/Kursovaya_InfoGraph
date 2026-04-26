'use client';

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ScrollArea } from '@/components/ui/scroll-area';
import type { ColumnInfo } from '@/lib/data-analysis';

interface DataPreviewProps {
  data: Record<string, string | number>[];
  columns: ColumnInfo[];
  fileName: string;
}

const typeLabels: Record<string, { label: string; variant: 'default' | 'secondary' | 'outline' | 'destructive' }> = {
  categorical: { label: 'Категория', variant: 'secondary' },
  temporal: { label: 'Время', variant: 'default' },
  quantitative: { label: 'Число', variant: 'outline' },
  identifier: { label: 'ID', variant: 'destructive' },
};

/**
 * Превью данных: первые 5 строк + типы колонок.
 * Тафти: данные должны быть видимы для проверки корректности.
 * Кайро: контекст данных важен для понимания визуализации.
 */
export function DataPreview({ data, columns, fileName }: DataPreviewProps) {
  const previewRows = data.slice(0, 5);
  const columnNames = columns.map((c) => c.name);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          📊 Превью данных
          <Badge variant="secondary" className="font-normal">
            {fileName}
          </Badge>
          <Badge variant="outline" className="font-normal">
            {data.length} записей × {columns.length} столбцов
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {/* Типы колонок */}
        <div className="flex flex-wrap gap-2 mb-4">
          {columns.map((col) => {
            const typeInfo = typeLabels[col.type] || typeLabels.identifier;
            return (
              <div key={col.name} className="flex items-center gap-1 text-xs">
                <span className="font-medium">{col.name}</span>
                <Badge variant={typeInfo.variant} className="text-[10px] px-1.5 py-0">
                  {typeInfo.label}
                </Badge>
                {col.stats && (
                  <span className="text-muted-foreground">
                    (μ={col.stats.mean?.toFixed(1)}, σ̂=[{col.stats.min}–{col.stats.max}])
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Таблица превью */}
        <ScrollArea className="w-full">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10 text-xs">#</TableHead>
                {columnNames.map((name) => (
                  <TableHead key={name} className="text-xs whitespace-nowrap">
                    {name}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {previewRows.map((row, idx) => (
                <TableRow key={idx}>
                  <TableCell className="text-xs text-muted-foreground">{idx + 1}</TableCell>
                  {columnNames.map((name) => (
                    <TableCell key={name} className="text-xs whitespace-nowrap max-w-[200px] truncate">
                      {String(row[name] ?? '—')}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </ScrollArea>
        {data.length > 5 && (
          <p className="text-xs text-muted-foreground mt-2">
            Показаны первые 5 из {data.length} записей
          </p>
        )}
      </CardContent>
    </Card>
  );
}
