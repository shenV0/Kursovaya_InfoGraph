'use client';

import React, { useState, useCallback, useMemo, useRef } from 'react';
import { ThemeProvider } from 'next-themes';
import {
  BarChart3, BookOpen, Lightbulb, GitCompare,
  Download, Moon, Sun, Info, Sparkles, Home,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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

function readInitialSettings() {
  const fallback = {
    isDark: false,
    showGrid: false,
    customColors: null as string[] | null,
  };

  if (typeof window === 'undefined') return fallback;

  try {
    const saved = window.localStorage.getItem('infographic-settings');
    if (!saved) return fallback;
    const settings = JSON.parse(saved);
    return {
      isDark: settings.isDark ?? fallback.isDark,
      showGrid: settings.showGrid ?? fallback.showGrid,
      customColors: settings.customColors ?? fallback.customColors,
    };
  } catch {
    return fallback;
  }
}

function AppContent() {
  const [data, setData] = useState<Record<string, string | number>[] | null>(null);
  const [columns, setColumns] = useState<ColumnInfo[]>([]);
  const [recommendation, setRecommendation] = useState<ChartRecommendation | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [selectedChartType, setSelectedChartType] = useState<ChartType>('bar');
  const [xColumn, setXColumn] = useState<string>('');
  const [yColumn, setYColumn] = useState<string>('');
  const [isDark, setIsDark] = useState(() => readInitialSettings().isDark);
  const [showGrid, setShowGrid] = useState(() => readInitialSettings().showGrid);
  const [activeTab, setActiveTab] = useState<string>('chart');
  const [customColors, setCustomColors] = useState<string[] | null>(() => readInitialSettings().customColors);
  const chartRef = useRef<HTMLDivElement>(null);

  const processData = useCallback((newData: Record<string, string | number>[], name: string) => {
    setData(newData);
    setFileName(name);

    const columnsMap: Record<string, (string | number | null)[]> = {};
    for (const key of Object.keys(newData[0] || {})) {
      columnsMap[key] = newData.map((row) => {
        const val = row[key];
        return val === '' ? null : val as string | number | null;
      });
    }
    const analyzedColumns = analyzeColumns(columnsMap);
    setColumns(analyzedColumns);

    const rec = recommendChart(analyzedColumns);
    setRecommendation(rec);
    setSelectedChartType(rec.chartType);
    setXColumn(rec.xColumn);
    setYColumn(rec.yColumn);

    toast.success(`Данные загружены: ${newData.length} записей, ${analyzedColumns.length} столбцов`);
  }, []);

  const loadDemo = useCallback((demo: DemoDataset) => {
    processData(demo.data, demo.name);
    setActiveTab('chart');
    toast.info(`Загружен пример: ${demo.name}`);
  }, [processData]);

  const handleGoHome = useCallback(() => {
    setData(null);
    setColumns([]);
    setRecommendation(null);
    setFileName('');
    setSelectedChartType('bar');
    setXColumn('');
    setYColumn('');
  }, []);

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

  const saveConfig = useCallback(() => {
    try {
      const config = { isDark, showGrid, selectedChartType, xColumn, yColumn, customColors };
      localStorage.setItem('infographic-settings', JSON.stringify(config));
      toast.success('Настройки сохранены');
    } catch {
      toast.error('Ошибка сохранения настроек');
    }
  }, [isDark, showGrid, selectedChartType, xColumn, yColumn, customColors]);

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

  const currentRecommendation = useMemo((): ChartRecommendation => {
    if (!recommendation) return {
      chartType: 'bar', confidence: 0, xColumn: '', yColumn: '',
      reasoning: '', theoryReferences: [], alternatives: [],
    };
    const recommendationWithAxes: ChartRecommendation = {
      ...recommendation,
      xColumn: xColumn || recommendation.xColumn,
      yColumn: yColumn || recommendation.yColumn,
    };
    if (selectedChartType === recommendation.chartType) return recommendationWithAxes;
    return {
      ...recommendationWithAxes,
      chartType: selectedChartType,
      confidence: recommendation.confidence * 0.7,
      reasoning: getOverrideReasoning(selectedChartType, recommendation.chartType),
      warnings: selectedChartType === 'pie' ? [
        '⚠ Круговая диаграмма менее точна для сравнения долей, чем столбчатая.',
        'Рекомендуется использовать только для 2-3 секторов (по Кливленду-Макгиллу).',
      ] : recommendation.warnings,
    };
  }, [recommendation, selectedChartType, xColumn, yColumn]);

  return (
    <div className={`min-h-screen flex flex-col ${isDark ? 'dark' : ''}`}>
      <div className="flex-1 bg-background text-foreground">
        {/* === Header === */}
        <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between h-14">
              <button
                onClick={handleGoHome}
                className="flex items-center gap-3 hover:opacity-80 transition-opacity"
                aria-label="На главную"
              >
                <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
                  <BarChart3 className="w-5 h-5 text-primary-foreground" />
                </div>
                <div className="text-left">
                  <h1 className="text-sm font-bold leading-tight tracking-tight">
                    InfoGraph
                  </h1>
                  <p className="text-[10px] text-muted-foreground leading-tight">
                    Автоматическое формирование инфографики
                  </p>
                </div>
              </button>

              <div className="flex items-center gap-2">
                {data && (
                  <Button variant="ghost" size="sm" onClick={handleGoHome} className="text-xs h-7 gap-1">
                    <Home className="w-3 h-3" />
                    Главная
                  </Button>
                )}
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
                    PNG
                  </Button>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* === Main === */}
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex-1">
          {!data ? (
            <div className="max-w-4xl mx-auto space-y-8">
              {/* Hero */}
              <div className="text-center py-8">
                <div className="inline-flex items-center gap-2 mb-4">
                  <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center">
                    <BarChart3 className="w-7 h-7 text-primary-foreground" />
                  </div>
                </div>
                <h2 className="text-3xl font-bold mb-2">InfoGraph</h2>
                <p className="text-muted-foreground text-sm max-w-xl mx-auto">
                  Автоматическое формирование инфографики из табличных данных
                  с соблюдением когнитивно-эргономических стандартов визуализации
                </p>
              </div>

              {/* Upload */}
              <FileUpload onDataLoaded={processData} />

              {/* Demos */}
              <div>
                <h3 className="text-sm font-medium mb-3 flex items-center gap-2">
                  <Sparkles className="w-4 h-4" />
                  Примеры данных
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {allDemos.map((demo) => (
                    <Card
                      key={demo.id}
                      className="cursor-pointer hover:border-primary/50 hover:shadow-md transition-all group"
                      onClick={() => loadDemo(demo)}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-center gap-2 mb-1.5">
                          <Badge variant="secondary" className="text-[10px] font-normal">
                            {demo.chartLabel}
                          </Badge>
                          <span className="text-xs font-medium group-hover:text-primary transition-colors">
                            {demo.name}
                          </span>
                        </div>
                        <p className="text-[11px] text-muted-foreground line-clamp-2 leading-relaxed">
                          {demo.description}
                        </p>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>

              {/* Theory Reference */}
              <TheoryReferenceBlock />
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 space-y-4">
                <DataPreview data={data} columns={columns} fileName={fileName} />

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
                      customColors={customColors}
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
                  customColors={customColors}
                  onColorsChange={setCustomColors}
                />

                <CognitiveLoadIndicator
                  chartType={selectedChartType}
                  columns={columns}
                  dataLength={data.length}
                />
              </div>
            </div>
          )}
        </main>

        {/* Footer */}
        <footer className="border-t mt-auto">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">
                InfoGraph — автоматическое формирование инфографики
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
 * Расширенный справочный блок по теоретическим принципам
 */
function TheoryReferenceBlock() {
  const theorists = [
    {
      name: 'Жак Бертен',
      work: '«Semiology of Graphics» (1967)',
      principle: 'Семиология графики',
      details: [
        'Система из 7 визуальных переменных: положение, размер, форма, цвет, яркость, ориентация, текстура',
        'Каждый тип данных требует своей визуальной переменной: количественные → позиция/длина, категориальные → цвет/форма',
        'Положение на плоскости — наиболее точная визуальная переменная для кодирования количественных данных',
        'Правило соответствия: тип данных определяет допустимые визуальные переменные',
      ],
    },
    {
      name: 'Уильям Кливленд и Роберт Макгилл',
      work: '«Graphical Perception» (1984)',
      principle: 'Иерархия точности восприятия',
      details: [
        'Ранг 1: Позиция на общей шкале — самый точный (линейные графики, точечные диаграммы)',
        'Ранг 2: Позиция на несовмещённой шкале (мини-графики, спарклайны)',
        'Ранг 3: Длина (столбчатые диаграммы)',
        'Ранг 4: Угол / Наклон (круговые диаграммы — менее точны)',
        'Ранг 5: Площадь (пузырьковые диаграммы)',
        'Ранг 6: Объём (3D-графики — крайне неточны)',
        'Ранг 7: Цветовая насыщенность (тепловые карты)',
        'Вывод: линейный и столбчатый графики точнее круговых и 3D',
      ],
    },
    {
      name: 'Эдвард Тафти',
      work: '«The Visual Display of Quantitative Information» (1983)',
      principle: 'Максимизация информативности',
      details: [
        'Коэффициент лжи (Lie Factor) = размер эффекта на графике / размер эффекта в данных. Должен быть ≈ 1.0',
        'Отношение данные-чернила (Data-ink ratio): максимизировать долю чернил, несущих данные',
        'Запрет chartjunk: удалить все декоративные элементы — тени, градиенты, 3D-эффекты, ненужные рамки',
        'Принцип минимума: каждый элемент визуализации должен нести информацию',
        'Ось Y для столбчатых диаграмм обязана начинаться с нуля — иначе искажается восприятие пропорций',
      ],
    },
    {
      name: 'Колин Уэр',
      work: '«Information Visualization» (2000, 2013)',
      principle: 'Преаттентивная обработка и рабочая память',
      details: [
        'Преаттентивные признаки обрабатываются за 200-250 мс: цвет, форма, ориентация, размер, позиция',
        'Мозг мгновенно замечает аномалии, выделенные цветом — используется для подсветки ключевых точек',
        'Ограничение рабочей памяти: 4±1 элемента одновременно — не перегружать визуализацию',
        'Параллельная обработка: зрительная система воспринимает паттерны (тренды, кластеры) целиком',
        'Гештальт-принципы: близость, сходство, непрерывность, замкнутость — основа восприятия групп',
      ],
    },
    {
      name: 'Стивен Фью',
      work: '«Show Me the Numbers» (2004)',
      principle: 'Практический минимализм',
      details: [
        'Категорический запрет 3D-графики: перспективные искажения делают сравнение невозможным',
        'Минимализм цвета: цвет — визуальная переменная для кодирования различий, а не украшения',
        'Для количественных данных — оттенки одного цвета; для выделения — один акцентный цвет',
        'Организация дашбордов: самая важная информация — сверху слева,Reading pattern: Z-образный',
        'Круговая диаграмма возможна только для 2-3 секторов; при >3 — столбчатая с накоплением',
      ],
    },
    {
      name: 'Альберто Кайро',
      work: '«The Functional Art» (2012), «How Charts Lie» (2019)',
      principle: 'Функциональная инфографика и сторителлинг',
      details: [
        'Инфографика должна быть функциональной: визуализация — инструмент мышления, а не украшение',
        'Сторителлинг: данные должны рассказывать историю — от контекста к выводам',
        'Предупреждение искажений: проверять корректность осей, масштабов, пропорций',
        'Контекст важнее красоты: подписи, единицы измерения, источник данных обязательны',
        'Три вида искажений: некорректные данные, некорректная визуализация, некорректная интерпретация',
      ],
    },
  ];

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-semibold flex items-center gap-2">
          <BookOpen className="w-5 h-5" />
          Справка по теоретическим принципам, в соответствии с которыми строится инфографика
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-5">
          {theorists.map((t) => (
            <div key={t.name} className="p-4 rounded-lg bg-muted/30 border">
              <div className="flex items-start gap-3 mb-2">
                <Badge variant="outline" className="text-xs px-2 py-0.5 shrink-0">
                  {t.name}
                </Badge>
                <div>
                  <p className="text-sm font-semibold">{t.principle}</p>
                  <p className="text-[11px] text-muted-foreground italic">{t.work}</p>
                </div>
              </div>
              <ul className="mt-2 space-y-1.5">
                {t.details.map((d, i) => (
                  <li key={i} className="text-xs text-muted-foreground flex items-start gap-2 leading-relaxed">
                    <span className="text-primary mt-1 shrink-0">•</span>
                    <span>{d}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* How it's applied */}
        <div className="mt-6 p-4 rounded-lg bg-primary/5 border border-primary/20">
          <h4 className="text-sm font-semibold mb-2 flex items-center gap-2">
            <Info className="w-4 h-4 text-primary" />
            Как эти принципы реализованы в InfoGraph
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {[
              'Автоматический выбор типа графика по иерархии точности Кливленда-Макгилла',
              'Расчёт коэффициента лжи (Lie Factor) по Тафти',
              'Минималистичная сетка и удаление chartjunk (Тафти, Фью)',
              'Преаттентивное выделение аномалий красным цветом (Уэр)',
              'Запрет 3D-эффектов и градиентов (Фью)',
              'Эргономическая цветовая палитра: кодирование, не украшение (Фью, Бертен)',
              'Ось Y всегда с нуля для столбчатых (Тафти)',
              'Предупреждения о неточных типах графиков (Кливленд-Макгилл, Фью)',
              'Аналитические выводы и сторителлинг (Кайро)',
              'Индикатор когнитивной нагрузки (Уэр: 4±1 элемент)',
            ].map((item, i) => (
              <div key={i} className="flex items-start gap-1.5 text-xs text-muted-foreground">
                <span className="text-green-500 shrink-0">✓</span>
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function getOverrideReasoning(selected: ChartType, _recommended: ChartType): string {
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

export default function HomePage() {
  return (
    <ThemeProvider attribute="class" defaultTheme="light">
      <AppContent />
      <Toaster position="bottom-right" />
    </ThemeProvider>
  );
}
