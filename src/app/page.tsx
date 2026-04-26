'use client';

import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { ThemeProvider } from 'next-themes';
import {
  BarChart3, BookOpen, Lightbulb, Brain, GitCompare,
  Settings, Download, Moon, Sun, Database, ChevronRight,
  Info, Sparkles,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Sheet, SheetContent, SheetTrigger, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Separator } from '@/components/ui/separator';
import { Toaster, toast } from 'sonner';

import { FileUpload } from '@/components/file-upload';
import { DataPreview } from '@/components/data-preview';
import { ChartRenderer } from '@/components/chart-renderer';
import { TheoryPanel } from '@/components/theory-panel';
import { SettingsPanel } from '@/components/settings-panel';
import { CognitiveLoadIndicator } from '@/components/cognitive-load';
import { InsightsPanel } from '@/components/insights-panel';
import { ComparisonMode } from '@/components/comparison-mode';

import { analyzeColumns, recommendChart, type ChartType, type ColumnInfo, type ChartRecommendation } from '@/lib/data-analysis';
import { allDemos, type DemoDataset } from '@/lib/demo-data';

/**
 * Главное приложение — одностраничное SPA для курсовой работы
 * «Инфографика как инструмент презентации аналитической информации»
 *
 * Архитектура:
 * 1. Загрузка данных (файл или демо)
 * 2. Анализ столбцов (типы, статистики)
 * 3. Рекомендация типа графика (матрица соответствия)
 * 4. Визуализация с теоретическими аннотациями
 * 5. Образовательный блок (принципы Бертена, Кливленда-Макгилла и др.)
 */

function AppContent() {
  // === Состояние приложения ===
  const [data, setData] = useState<Record<string, string | number>[] | null>(null);
  const [columns, setColumns] = useState<ColumnInfo[]>([]);
  const [recommendation, setRecommendation] = useState<ChartRecommendation | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [selectedChartType, setSelectedChartType] = useState<ChartType>('bar');
  const [xColumn, setXColumn] = useState<string>('');
  const [yColumn, setYColumn] = useState<string>('');
  const [isDark, setIsDark] = useState(false);
  const [showGrid, setShowGrid] = useState(false);
  const [activeTab, setActiveTab] = useState<string>('chart');
  const chartRef = useRef<HTMLDivElement>(null);

  // === Восстановление настроек из localStorage ===
  useEffect(() => {
    try {
      const saved = localStorage.getItem('infographic-settings');
      if (saved) {
        const settings = JSON.parse(saved);
        if (settings.isDark !== undefined) setIsDark(settings.isDark);
        if (settings.showGrid !== undefined) setShowGrid(settings.showGrid);
      }
    } catch {}
  }, []);

  // === Обработка загруженных данных ===
  const processData = useCallback((newData: Record<string, string | number>[], name: string) => {
    setData(newData);
    setFileName(name);

    // Анализ столбцов
    const columnsMap: Record<string, (string | number | null)[]> = {};
    for (const key of Object.keys(newData[0] || {})) {
      columnsMap[key] = newData.map((row) => {
        const val = row[key];
        return val === '' ? null : val as string | number | null;
      });
    }
    const analyzedColumns = analyzeColumns(columnsMap);
    setColumns(analyzedColumns);

    // Рекомендация типа графика
    const rec = recommendChart(analyzedColumns);
    setRecommendation(rec);
    setSelectedChartType(rec.chartType);
    setXColumn(rec.xColumn);
    setYColumn(rec.yColumn);

    toast.success(`Данные загружены: ${newData.length} записей, ${analyzedColumns.length} столбцов`);
  }, []);

  // === Загрузка демо-данных ===
  const loadDemo = useCallback((demo: DemoDataset) => {
    processData(demo.data, demo.name);
    setActiveTab('chart');
    toast.info(`Загружен пример: ${demo.name}`);
  }, [processData]);

  // === Экспорт в PNG ===
  const handleExport = useCallback(async () => {
    if (!chartRef.current) return;
    try {
      const html2canvas = (await import('html2canvas')).default;
      const canvas = await html2canvas(chartRef.current, {
        backgroundColor: isDark ? '#1F2937' : '#FFFFFF',
        scale: 2,
      });
      const link = document.createElement('a');
      link.download = `infographic-${Date.now()}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      toast.success('Инфографика экспортирована в PNG');
    } catch (err) {
      toast.error('Ошибка экспорта: ' + (err instanceof Error ? err.message : ''));
    }
  }, [isDark]);

  // === Сохранение настроек ===
  const saveConfig = useCallback(() => {
    try {
      const config = {
        isDark,
        showGrid,
        selectedChartType,
        xColumn,
        yColumn,
      };
      localStorage.setItem('infographic-settings', JSON.stringify(config));
      toast.success('Настройки сохранены');
    } catch {
      toast.error('Ошибка сохранения настроек');
    }
  }, [isDark, showGrid, selectedChartType, xColumn, yColumn]);

  // === Сброс ===
  const handleReset = useCallback(() => {
    setData(null);
    setColumns([]);
    setRecommendation(null);
    setFileName('');
    setSelectedChartType('bar');
    setXColumn('');
    setYColumn('');
    toast.info('Данные сброшены');
  }, []);

  // === Обновлённая рекомендация при смене типа ===
  const currentRecommendation = useMemo((): ChartRecommendation => {
    if (!recommendation) return {
      chartType: 'bar', confidence: 0, xColumn: '', yColumn: '',
      reasoning: '', theoryReferences: [], alternatives: [],
    };

    if (selectedChartType === recommendation.chartType) {
      return recommendation;
    }

    // Создаём модифицированную рекомендацию
    return {
      ...recommendation,
      chartType: selectedChartType,
      confidence: recommendation.confidence * 0.7,
      reasoning: getOverrideReasoning(selectedChartType, recommendation.chartType),
      warnings: selectedChartType === 'pie' ? [
        '⚠ Круговая диаграмма менее точна для сравнения долей, чем столбчатая.',
        'Рекомендуется использовать только для 2-3 секторов (по Кливленду-Макгиллу).',
      ] : recommendation.warnings,
    };
  }, [recommendation, selectedChartType]);

  return (
    <div className={`min-h-screen flex flex-col ${isDark ? 'dark' : ''}`}>
      <div className="flex-1 bg-background text-foreground">
        {/* === Заголовок === */}
        <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between h-14">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
                  <BarChart3 className="w-5 h-5 text-primary-foreground" />
                </div>
                <div>
                  <h1 className="text-sm font-semibold leading-tight">
                    Инфографика как инструмент презентации
                  </h1>
                  <p className="text-[10px] text-muted-foreground">
                    Курсовая работа • Когнитивно-эргономические стандарты
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setIsDark(!isDark)}
                  className="h-8 w-8"
                  aria-label="Переключить тему"
                >
                  {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </Button>
                {data && (
                  <Button variant="outline" size="sm" onClick={handleExport} className="text-xs h-7">
                    <Download className="w-3 h-3 mr-1" />
                    Экспорт PNG
                  </Button>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* === Основной контент === */}
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex-1">
          {!data ? (
            /* === Экран загрузки === */
            <div className="max-w-3xl mx-auto space-y-6">
              {/* Приветствие */}
              <div className="text-center py-8">
                <h2 className="text-2xl font-bold mb-2">
                  Аналитическая инфографика
                </h2>
                <p className="text-muted-foreground text-sm max-w-lg mx-auto">
                  Автоматическое преобразование табличных данных в инфографику,
                  соответствующую когнитивно-эргономическим стандартам
                  (Бертен, Кливленд-Макгилл, Тафти, Уэр, Фью, Кайро)
                </p>
              </div>

              {/* Загрузка файла */}
              <FileUpload onDataLoaded={processData} />

              {/* Демо-данные */}
              <div>
                <h3 className="text-sm font-medium mb-3 flex items-center gap-2">
                  <Sparkles className="w-4 h-4" />
                  Встроенные примеры
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {allDemos.map((demo) => (
                    <Card
                      key={demo.id}
                      className="cursor-pointer hover:border-primary/50 hover:shadow-md transition-all"
                      onClick={() => loadDemo(demo)}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-center gap-2 mb-2">
                          <Badge variant="outline" className="text-[10px]">
                            {demo.recommendedChart === 'line' ? '📈' :
                             demo.recommendedChart === 'bar' ? '📊' : '⚬'}
                          </Badge>
                          <span className="text-xs font-medium">{demo.name}</span>
                        </div>
                        <p className="text-[11px] text-muted-foreground line-clamp-2">
                          {demo.description}
                        </p>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>

              {/* Теоретический блок */}
              <TheoryOverviewBlock />
            </div>
          ) : (
            /* === Основной интерфейс === */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Левая колонка — основные данные */}
              <div className="lg:col-span-8 space-y-4">
                {/* Превью данных */}
                <DataPreview data={data} columns={columns} fileName={fileName} />

                {/* Вкладки: График / Теория / Выводы / Сравнение */}
                <Tabs value={activeTab} onValueChange={setActiveTab}>
                  <TabsList className="w-full grid grid-cols-4 h-9">
                    <TabsTrigger value="chart" className="text-xs">
                      <BarChart3 className="w-3 h-3 mr-1" />
                      График
                    </TabsTrigger>
                    <TabsTrigger value="theory" className="text-xs">
                      <BookOpen className="w-3 h-3 mr-1" />
                      Теория
                    </TabsTrigger>
                    <TabsTrigger value="insights" className="text-xs">
                      <Lightbulb className="w-3 h-3 mr-1" />
                      Выводы
                    </TabsTrigger>
                    <TabsTrigger value="compare" className="text-xs">
                      <GitCompare className="w-3 h-3 mr-1" />
                      Сравнение
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="chart" className="mt-4">
                    <ChartRenderer
                      data={data}
                      columns={columns}
                      recommendation={currentRecommendation}
                      isDark={isDark}
                      showGrid={showGrid}
                      onExport={handleExport}
                      chartRef={chartRef}
                    />
                  </TabsContent>

                  <TabsContent value="theory" className="mt-4">
                    <TheoryPanel chartType={selectedChartType} />
                  </TabsContent>

                  <TabsContent value="insights" className="mt-4">
                    <InsightsPanel
                      data={data}
                      columns={columns}
                      chartType={selectedChartType}
                    />
                  </TabsContent>

                  <TabsContent value="compare" className="mt-4">
                    <ComparisonMode isDark={isDark} />
                  </TabsContent>
                </Tabs>
              </div>

              {/* Правая колонка — настройки и индикаторы */}
              <div className="lg:col-span-4 space-y-4">
                <SettingsPanel
                  columns={columns}
                  selectedChartType={selectedChartType}
                  recommendedChartType={recommendation?.chartType || 'bar'}
                  alternatives={recommendation?.alternatives || []}
                  xColumn={xColumn}
                  yColumn={yColumn}
                  isDark={isDark}
                  showGrid={showGrid}
                  onChartTypeChange={setSelectedChartType}
                  onXColumnChange={setXColumn}
                  onYColumnChange={setYColumn}
                  onDarkToggle={() => setIsDark(!isDark)}
                  onGridToggle={() => setShowGrid(!showGrid)}
                  onReset={handleReset}
                  onSaveConfig={saveConfig}
                />

                <CognitiveLoadIndicator
                  chartType={selectedChartType}
                  columns={columns}
                  dataLength={data.length}
                />

                {/* Быстрый блок теории */}
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs font-medium flex items-center gap-2">
                      <Info className="w-4 h-4" />
                      О соответствии теории
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2 text-[11px] text-muted-foreground">
                      <div className="flex items-start gap-1.5">
                        <span className="text-green-500">✓</span>
                        <span><strong>Бертен:</strong> положение на плоскости кодирует количественные данные</span>
                      </div>
                      <div className="flex items-start gap-1.5">
                        <span className="text-green-500">✓</span>
                        <span><strong>Кливленд-Макгилл:</strong> выбор типа по иерархии точности восприятия</span>
                      </div>
                      <div className="flex items-start gap-1.5">
                        <span className="text-green-500">✓</span>
                        <span><strong>Тафти:</strong> максимизация data-ink ratio, расчёт Lie Factor</span>
                      </div>
                      <div className="flex items-start gap-1.5">
                        <span className="text-green-500">✓</span>
                        <span><strong>Уэр:</strong> преаттентивное выделение аномалий</span>
                      </div>
                      <div className="flex items-start gap-1.5">
                        <span className="text-green-500">✓</span>
                        <span><strong>Фью:</strong> запрет 3D, минимализм цвета</span>
                      </div>
                      <div className="flex items-start gap-1.5">
                        <span className="text-green-500">✓</span>
                        <span><strong>Кайро:</strong> функциональная инфографика, сторителлинг</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}
        </main>

        {/* === Футер === */}
        <footer className="border-t mt-auto">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">
                Курсовая работа • Инфографика как инструмент презентации аналитической информации
              </p>
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span>Бертен • Кливленд-Макгилл • Тафти • Уэр • Фью • Кайро</span>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}

/**
 * Блок обзора теорий на стартовом экране
 */
function TheoryOverviewBlock() {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <BookOpen className="w-4 h-4" />
          Реализованные теоретические принципы
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[
            {
              name: 'Ж. Бертен',
              principle: 'Семиология графики',
              detail: '7 визуальных переменных; соответствие типа данных и визуальных свойств',
            },
            {
              name: 'Кливленд-Макгилл',
              principle: 'Иерархия точности',
              detail: 'Позиция → длина → угол → площадь; выбор графика по точности восприятия',
            },
            {
              name: 'Э. Тафти',
              principle: 'Data-ink ratio',
              detail: 'Коэффициент лжи; отношение данные-чернила; запрет chartjunk',
            },
            {
              name: 'К. Уэр',
              principle: 'Преаттентивная обработка',
              detail: 'Параллельное восприятие; ограничения рабочей памяти (4±1)',
            },
            {
              name: 'С. Фью',
              principle: 'Практический минимализм',
              detail: 'Запрет 3D; минимализм цвета; организация дашбордов',
            },
            {
              name: 'А. Кайро',
              principle: 'Функциональная инфографика',
              detail: 'Сторителлинг; контекст данных; предупреждение искажений',
            },
          ].map((item) => (
            <div key={item.name} className="p-3 rounded-md bg-muted/30 border">
              <div className="flex items-center gap-2 mb-1">
                <Badge variant="outline" className="text-[10px] px-1.5 py-0">{item.name}</Badge>
              </div>
              <p className="text-xs font-medium">{item.principle}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">{item.detail}</p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * Генерация обоснования при ручном выборе типа графика
 */
function getOverrideReasoning(selected: ChartType, recommended: ChartType): string {
  const reasons: Record<ChartType, string> = {
    line: 'Линейный график выбран вручную. Оптимален для временных рядов (позиция на общей шкале — Кливленд-Макгилл), но может быть менее информативен для категориальных данных.',
    bar: 'Столбчатая диаграмма выбрана вручную. Универсальный выбор для сравнения категорий (длина — ранг 3 по Кливленду-Макгиллу).',
    'stacked-bar': 'Столбчатая с накоплением выбрана вручную. Показывает состав и сравнение частей целого (Фью: предпочтительнее круговой при >3 категорий).',
    pie: 'Круговая диаграмма выбрана вручную. ВНИМАНИЕ: угловое восприятие менее точно, чем линейное (Кливленд-Макгилл, ранг 4). Рекомендуется только для 2-3 секторов.',
    scatter: 'Точечная диаграмма выбрана вручную. Оптимальна для выявления корреляций (позиция по двум осям — ранг 1×2 по Кливленду-Макгиллу).',
    boxplot: 'Ящик с усами выбран вручную. Показывает распределение и выбросы (Тафти: компактное представление 5+ статистик).',
    'horizontal-bar': 'Горизонтальная столбчатая выбрана вручную. Улучшает читаемость при многих категориях (Фью: длинные метки читаются лучше).',
  };
  return reasons[selected] || 'Тип графика выбран вручную.';
}

/**
 * Главный компонент с ThemeProvider
 */
export default function HomePage() {
  return (
    <ThemeProvider attribute="class" defaultTheme="light">
      <AppContent />
      <Toaster position="bottom-right" />
    </ThemeProvider>
  );
}
