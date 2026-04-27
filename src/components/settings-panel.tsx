'use client';

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Settings, Sun, Moon, Save, RotateCcw, Palette, Star } from 'lucide-react';
import type { ChartType, ColumnInfo } from '@/lib/data-analysis';

/** Все доступные типы графиков — пользователь может выбрать любой */
const ALL_CHART_TYPES: ChartType[] = [
  'line', 'bar', 'stacked-bar', 'pie', 'scatter', 'boxplot', 'horizontal-bar',
];

const chartTypeLabels: Record<ChartType, string> = {
  line: '📈 Линейный график',
  bar: '📊 Столбчатая диаграмма',
  'stacked-bar': '📊 С накоплением',
  pie: '🥧 Круговая диаграмма',
  scatter: '⚬ Точечная диаграмма',
  boxplot: '☐ Ящик с усами',
  'horizontal-bar': '↔ Горизонтальная столбчатая',
};

const COLOR_PALETTES: Record<string, { name: string; colors: string[] }> = {
  default: {
    name: 'Стандартная (эргономическая)',
    colors: ['#2C3E50', '#E67E22', '#27AE60', '#8E44AD', '#2980B9', '#C0392B', '#16A085', '#D35400'],
  },
  warm: {
    name: 'Тёплая',
    colors: ['#D35400', '#E74C3C', '#F39C12', '#E67E22', '#C0392B', '#A93226', '#CB4335', '#B7950B'],
  },
  cool: {
    name: 'Холодная',
    colors: ['#2980B9', '#1ABC9C', '#3498DB', '#2E86C1', '#2874A6', '#1A5276', '#148F77', '#117A65'],
  },
  monochrome: {
    name: 'Монохромная',
    colors: ['#2C3E50', '#34495E', '#5D6D7E', '#85929E', '#AEB6BF', '#D5D8DC', '#1C2833', '#566573'],
  },
  nature: {
    name: 'Природная',
    colors: ['#27AE60', '#2ECC71', '#1ABC9C', '#16A085', '#F1C40F', '#E67E22', '#D35400', '#C0392B'],
  },
};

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
  customColors: string[] | null;
  onColorsChange: (colors: string[] | null) => void;
}

/**
 * Панель настроек инфографики.
 * Пользователь может выбрать любой тип графика,
 * но рекомендуемый отмечен звёздочкой.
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
  customColors,
  onColorsChange,
}: SettingsPanelProps) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Settings className="w-4 h-4" />
          Настройки визуализации
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Тип графика — ВСЕ типы доступны */}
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
              {ALL_CHART_TYPES.map((type) => {
                const isRecommended = type === recommendedChartType;
                const isAlternative = alternatives.includes(type);
                return (
                  <SelectItem key={type} value={type} className="text-xs">
                    <span className="flex items-center gap-1.5">
                      {chartTypeLabels[type]}
                      {isRecommended && (
                        <span className="inline-flex items-center gap-0.5 text-green-600 text-[10px]">
                          <Star className="w-3 h-3 fill-green-600" />
                          Рекомендуем
                        </span>
                      )}
                      {isAlternative && !isRecommended && (
                        <span className="text-muted-foreground text-[10px]">• Возможный вариант</span>
                      )}
                    </span>
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
          {selectedChartType !== recommendedChartType && (
            <p className="text-[10px] text-orange-600 dark:text-orange-400 flex items-center gap-1">
              <Star className="w-3 h-3" />
              Рекомендуемый тип: {chartTypeLabels[recommendedChartType]}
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

        {/* Цветовая палитра */}
        <div className="space-y-2">
          <Label className="text-xs flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5" />
            Цветовая палитра
          </Label>
          <Select
            value={customColors ? Object.entries(COLOR_PALETTES).find(([, v]) =>
              v.colors.join(',') === customColors.join(',')
            )?.[0] || 'custom' : 'default'}
            onValueChange={(key) => {
              if (key === 'default') {
                onColorsChange(null);
              } else if (COLOR_PALETTES[key]) {
                onColorsChange(COLOR_PALETTES[key].colors);
              }
            }}
          >
            <SelectTrigger className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(COLOR_PALETTES).map(([key, palette]) => (
                <SelectItem key={key} value={key} className="text-xs">
                  <span className="flex items-center gap-2">
                    <span className="flex gap-0.5">
                      {palette.colors.slice(0, 5).map((c, i) => (
                        <span key={i} className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: c }} />
                      ))}
                    </span>
                    {palette.name}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {/* Preview current colors */}
          <div className="flex gap-1">
            {(customColors || COLOR_PALETTES.default.colors).slice(0, 8).map((c, i) => (
              <span key={i} className="w-5 h-5 rounded border border-border" style={{ backgroundColor: c }} />
            ))}
          </div>
        </div>

        <Separator />

        {/* Switches */}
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

        {/* Actions */}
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
