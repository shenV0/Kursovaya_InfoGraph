'use client';

import React, { useCallback, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { GitCompare, Upload, X } from 'lucide-react';
import type { ColumnInfo, ChartType, ChartRecommendation } from '@/lib/data-analysis';
import { analyzeColumns, recommendChart } from '@/lib/data-analysis';
import {
  LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';

interface DatasetState {
  data: Record<string, string | number>[];
  columns: ColumnInfo[];
  recommendation: ChartRecommendation;
  name: string;
}

interface ComparisonModeProps {
  isDark: boolean;
}

const COLORS_PRIMARY = '#2C3E50';
const COLORS_SECONDARY = '#E67E22';

function decodeCsvBuffer(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  // UTF-8 BOM: EF BB BF — пропускаем BOM
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return new TextDecoder('utf-8').decode(buffer.slice(3));
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder('windows-1251').decode(buffer);
  }
}

function detectDelimiter(text: string): ',' | ';' {
  const firstLine = text.split('\n')[0] ?? '';
  const commas = (firstLine.match(/,/g) ?? []).length;
  const semicolons = (firstLine.match(/;/g) ?? []).length;
  return semicolons > commas ? ';' : ',';
}

function splitCsvLine(line: string, delimiter: ',' | ';'): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') { current += '"'; i++; }
      else { inQuotes = !inQuotes; }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseCsv(text: string): Record<string, string>[] {
  const delimiter = detectDelimiter(text);
  const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  while (lines.length > 0 && lines[lines.length - 1].trim() === '') lines.pop();
  if (lines.length < 2) return [];
  const headers = splitCsvLine(lines[0], delimiter);
  return lines.slice(1).reduce<Record<string, string>[]>((acc, line) => {
    const values = splitCsvLine(line, delimiter);
    if (values.every(v => v === '')) return acc;
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => { row[h] = values[idx] ?? ''; });
    acc.push(row);
    return acc;
  }, []);
}

/**
 * Режим сравнения двух файлов.
 * Разные стили линий (сплошная/пунктирная) помогают увидеть разницу трендов.
 * Уэр: параллельная обработка — мозг сравнивает два паттерна одновременно.
 */
export function ComparisonMode({ isDark }: ComparisonModeProps) {
  const [dataset1, setDataset1] = useState<DatasetState | null>(null);
  const [dataset2, setDataset2] = useState<DatasetState | null>(null);

  const textColor = isDark ? '#E5E7EB' : '#374151';
  const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';

  const loadFile = useCallback(async (
    file: File,
    setter: React.Dispatch<React.SetStateAction<DatasetState | null>>
  ) => {
    try {
      const XLSX = await import('xlsx');
      const arrayBuffer = await file.arrayBuffer();
      const ext = file.name.split('.').pop()?.toLowerCase();
      let workbook;
      if (ext === 'csv') {
        const csvText = decodeCsvBuffer(arrayBuffer);
        const jsonData = parseCsv(csvText) as Record<string, string | number>[];
        if (jsonData.length === 0) return;
        const columnsMap: Record<string, (string | number | null)[]> = {};
        for (const key of Object.keys(jsonData[0])) {
          columnsMap[key] = jsonData.map((row) => row[key] as string | number | null);
        }
        const columns = analyzeColumns(columnsMap);
        const recommendation = recommendChart(columns);
        setter({ data: jsonData, columns, recommendation, name: file.name });
        return;
      }
      workbook = XLSX.read(arrayBuffer, { type: 'array' });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const jsonData = XLSX.utils.sheet_to_json<Record<string, string | number>>(worksheet, { defval: '' });

      if (jsonData.length === 0) return;

      const columnsMap: Record<string, (string | number | null)[]> = {};
      for (const key of Object.keys(jsonData[0])) {
        columnsMap[key] = jsonData.map((row) => row[key] as string | number | null);
      }
      const columns = analyzeColumns(columnsMap);
      const recommendation = recommendChart(columns);

      setter({
        data: jsonData,
        columns,
        recommendation,
        name: file.name,
      });
    } catch (err) {
      console.error('Error loading comparison file:', err);
    }
  }, []);

  const handleFile1 = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) loadFile(file, setDataset1);
  }, [loadFile]);

  const handleFile2 = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) loadFile(file, setDataset2);
  }, [loadFile]);

  const canCompare = dataset1 && dataset2 &&
    dataset1.recommendation.chartType === dataset2.recommendation.chartType;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <GitCompare className="w-4 h-4" />
          Режим сравнения
          <Badge variant="outline" className="text-[10px]">β</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-4 mb-4">
          {/* Датасет 1 */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium">Набор 1 (сплошная)</span>
              {dataset1 && (
                <Button variant="ghost" size="sm" className="h-5 w-5 p-0" onClick={() => setDataset1(null)}>
                  <X className="w-3 h-3" />
                </Button>
              )}
            </div>
            {dataset1 ? (
              <div className="text-xs text-muted-foreground p-2 bg-muted/30 rounded">
                <p className="font-medium">{dataset1.name}</p>
                <p>{dataset1.data.length} записей • {dataset1.recommendation.chartType}</p>
              </div>
            ) : (
              <label className="flex items-center justify-center h-16 border-2 border-dashed rounded-md cursor-pointer hover:bg-muted/30 transition-colors">
                <input type="file" accept=".csv,.xlsx,.xls" onChange={handleFile1} className="hidden" />
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  <Upload className="w-3 h-3" /> Загрузить
                </span>
              </label>
            )}
          </div>

          {/* Датасет 2 */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium">Набор 2 (пунктирная)</span>
              {dataset2 && (
                <Button variant="ghost" size="sm" className="h-5 w-5 p-0" onClick={() => setDataset2(null)}>
                  <X className="w-3 h-3" />
                </Button>
              )}
            </div>
            {dataset2 ? (
              <div className="text-xs text-muted-foreground p-2 bg-muted/30 rounded">
                <p className="font-medium">{dataset2.name}</p>
                <p>{dataset2.data.length} записей • {dataset2.recommendation.chartType}</p>
              </div>
            ) : (
              <label className="flex items-center justify-center h-16 border-2 border-dashed rounded-md cursor-pointer hover:bg-muted/30 transition-colors">
                <input type="file" accept=".csv,.xlsx,.xls" onChange={handleFile2} className="hidden" />
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  <Upload className="w-3 h-3" /> Загрузить
                </span>
              </label>
            )}
          </div>
        </div>

        {/* Сравнение */}
        {canCompare && dataset1 && dataset2 && (
          <div className="mt-4">
            <p className="text-xs text-muted-foreground mb-2">
              Сравнение наборов: сплошная линия — Набор 1, пунктирная — Набор 2.
              Уэр: параллельная обработка позволяет мгновенно заметить различия.
            </p>
            <ComparisonChartView
              ds1={dataset1}
              ds2={dataset2}
              isDark={isDark}
              textColor={textColor}
              gridColor={gridColor}
            />
          </div>
        )}

        {!canCompare && dataset1 && dataset2 && (
          <p className="text-xs text-orange-600 dark:text-orange-400 mt-2">
            ⚠ Типы графиков различаются ({dataset1.recommendation.chartType} vs {dataset2.recommendation.chartType}).
            Сравнение возможно только для одинаковых типов.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function ComparisonChartView({
  ds1,
  ds2,
  isDark,
  textColor,
  gridColor,
}: {
  ds1: DatasetState;
  ds2: DatasetState;
  isDark: boolean;
  textColor: string;
  gridColor: string;
}) {
  const q1Cols = ds1.columns.filter(c => c.type === 'quantitative');
  const q2Cols = ds2.columns.filter(c => c.type === 'quantitative');
  const y1Col = q1Cols[0]?.name || ds1.recommendation.yColumn;
  const y2Col = q2Cols[0]?.name || ds2.recommendation.yColumn;

  const maxLen = Math.max(ds1.data.length, ds2.data.length);
  const mergedData = Array.from({ length: maxLen }, (_, i) => ({
    index: i + 1,
    [`Набор 1 (${y1Col})`]: i < ds1.data.length ? Number(ds1.data[i][y1Col]) || 0 : null,
    [`Набор 2 (${y2Col})`]: i < ds2.data.length ? Number(ds2.data[i][y2Col]) || 0 : null,
  }));

  return (
    <ResponsiveContainer width="100%" height={300}>
      <LineChart data={mergedData} margin={{ top: 10, right: 30, left: 10, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={true} vertical={false} />
        <XAxis dataKey="index" tick={{ fontSize: 10, fill: textColor }} tickLine={false} />
        <YAxis tick={{ fontSize: 10, fill: textColor }} tickLine={false} domain={[0, 'auto']} />
        <Tooltip
          contentStyle={{
            fontSize: 12,
            borderRadius: 8,
            background: isDark ? '#1F2937' : '#FFFFFF',
          }}
        />
        <Line
          type="monotone"
          dataKey={`Набор 1 (${y1Col})`}
          stroke={COLORS_PRIMARY}
          strokeWidth={2}
          dot={{ r: 3 }}
          connectNulls={false}
          animationDuration={800}
        />
        <Line
          type="monotone"
          dataKey={`Набор 2 (${y2Col})`}
          stroke={COLORS_SECONDARY}
          strokeWidth={2}
          strokeDasharray="8 4"
          dot={{ r: 3 }}
          connectNulls={false}
          animationDuration={800}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
