'use client';

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Settings, Sun, Moon, Save, RotateCcw } from 'lucide-react';
import type { ChartType, ColumnInfo } from '@/lib/data-analysis';

interface SettingsPanelProps {
  columns: ColumnInfo[];
  selectedChartType: ChartType;
  recommendedChartType: ChartType;
  alternatives: ChartType[];
  xColumn: string;
  yColumn: string;
  isDark: boolean;
  showGrid: boolean;
  onChartTypeChange: (type: ChartType) => void;
  onXColumnChange: (col: string) => void;
  onYColumnChange: (col: string) => void;
  onDarkToggle: () => void;
  onGridToggle: () => void;
  onReset: () => void;
  onSaveConfig: () => void;
}

const chartTypeLabels: Record<ChartType, string> = {
  line: '📈 Линейный график',
  bar: '📊 Столбчатая диаграмма',
  'stacked-bar': '📊 Столбчатая с накоплением',
  pie: '🥧 Круговая диаграмма',
  scatter: '⚬ Точечная диаграмма',
  boxplot: '☐ Ящик с усами',
  'horizontal-bar': '📊 Горизонтальная столбчатая',
};

/**
 * Панель настроек инфографики.
 * Фью: настройки в пределах дозволенного —
 * только корректные преобразования, нарушающие принципы — запрещены.
 */
export function SettingsPanel({
  columns,
  selectedChartType,
  recommendedChartType,
  alternatives,
  xColumn,
  yColumn,
  isDark,
  showGrid,
  onChartTypeChange,
  onXColumnChange,
  onYColumnChange,
  onDarkToggle,
  onGridToggle,
  onReset,
  onSaveConfig,
}: SettingsPanelProps) {
  const availableChartTypes: ChartType[] = [recommendedChartType, ...alternatives.filter(a => a !== recommendedChartType)];
  // Deduplicate
  const uniqueChartTypes = [...new Set(availableChartTypes)];

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Settings className="w-4 h-4" />
          Настройки визуализации
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Тип графика */}
        <div className="space-y-1.5">
          <Label className="text-xs">Тип графика</Label>
          <Select
            value={selectedChartType}
            onValueChange={(v) => onChartTypeChange(v as ChartType)}
          >
            <SelectTrigger className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {uniqueChartTypes.map((type) => (
                <SelectItem key={type} value={type} className="text-xs">
                  {chartTypeLabels[type]}
                  {type === recommendedChartType && (
                    <span className="ml-1 text-green-600">★</span>
                  )}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {selectedChartType !== recommendedChartType && (
            <p className="text-[10px] text-orange-600 dark:text-orange-400">
              ⚠ Рекомендуемый тип: {chartTypeLabels[recommendedChartType]}
            </p>
          )}
        </div>

        <Separator />

        {/* Оси */}
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs">Ось X</Label>
            <Select value={xColumn} onValueChange={onXColumnChange}>
              <SelectTrigger className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {columns.map((col) => (
                  <SelectItem key={col.name} value={col.name} className="text-xs">
                    {col.name}
                    <span className="ml-1 text-muted-foreground">
                      ({col.type === 'categorical' ? 'кат.' : col.type === 'temporal' ? 'время' : col.type === 'quantitative' ? 'число' : 'ID'})
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Ось Y</Label>
            <Select value={yColumn} onValueChange={onYColumnChange}>
              <SelectTrigger className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {columns.map((col) => (
                  <SelectItem key={col.name} value={col.name} className="text-xs">
                    {col.name}
                    <span className="ml-1 text-muted-foreground">
                      ({col.type === 'quantitative' ? 'число' : col.type})
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <Separator />

        {/* Переключатели */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label className="text-xs flex items-center gap-1.5">
              {isDark ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
              Тёмная тема
            </Label>
            <Switch checked={isDark} onCheckedChange={onDarkToggle} />
          </div>
          <div className="flex items-center justify-between">
            <Label className="text-xs">Подробная сетка</Label>
            <Switch checked={showGrid} onCheckedChange={onGridToggle} />
          </div>
        </div>

        <Separator />

        {/* Действия */}
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={onSaveConfig} className="flex-1 text-xs h-7">
            <Save className="w-3 h-3 mr-1" />
            Сохранить
          </Button>
          <Button variant="outline" size="sm" onClick={onReset} className="flex-1 text-xs h-7">
            <RotateCcw className="w-3 h-3 mr-1" />
            Сброс
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
