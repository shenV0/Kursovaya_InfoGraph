'use client';

import React, { useCallback, useState, useRef } from 'react';
import { Upload, FileSpreadsheet, AlertCircle } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface FileUploadProps {
  onDataLoaded: (data: Record<string, string | number>[], fileName: string) => void;
}

/**
 * Компонент загрузки файлов с поддержкой drag-and-drop.
 * Тафти: минимум декоративных элементов, только функциональные.
 * Фью: чистый интерфейс без визуального шума.
 */
export function FileUpload({ onDataLoaded }: FileUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processFile = useCallback(async (file: File) => {
    setError(null);
    setIsLoading(true);

    try {
      const ext = file.name.split('.').pop()?.toLowerCase();
      if (!ext || !['csv', 'xlsx', 'xls'].includes(ext)) {
        setError('Неподдерживаемый формат файла. Используйте .csv, .xlsx или .xls');
        setIsLoading(false);
        return;
      }

      // Динамический импорт xlsx (только на клиенте)
      const XLSX = await import('xlsx');

      const arrayBuffer = await file.arrayBuffer();
      const workbook = XLSX.read(arrayBuffer, { type: 'array' });

      // Берём первый лист
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];

      // Конвертируем в JSON
      const jsonData = XLSX.utils.sheet_to_json<Record<string, string | number>>(worksheet, {
        defval: '',
      });

      if (jsonData.length === 0) {
        setError('Файл пуст или не содержит данных');
        setIsLoading(false);
        return;
      }

      onDataLoaded(jsonData, file.name);
    } catch (err) {
      console.error('Error processing file:', err);
      setError(`Ошибка обработки файла: ${err instanceof Error ? err.message : 'неизвестная ошибка'}`);
    } finally {
      setIsLoading(false);
    }
  }, [onDataLoaded]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) processFile(file);
    },
    [processFile]
  );

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) processFile(file);
    },
    [processFile]
  );

  return (
    <Card className="border-dashed">
      <CardContent className="p-0">
        <div
          className={`
            relative flex flex-col items-center justify-center p-8 rounded-lg
            transition-colors duration-200 cursor-pointer min-h-[160px]
            ${isDragging
              ? 'bg-orange-50 dark:bg-orange-950/20 border-orange-300 dark:border-orange-700'
              : 'bg-muted/30 hover:bg-muted/50'
            }
          `}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
          }}
          aria-label="Загрузить файл данных"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={handleFileSelect}
            className="hidden"
          />

          {isLoading ? (
            <div className="flex flex-col items-center gap-2">
              <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              <p className="text-sm text-muted-foreground">Обработка файла...</p>
            </div>
          ) : (
            <>
              <div className={`
                w-12 h-12 rounded-full flex items-center justify-center mb-3
                ${isDragging ? 'bg-orange-100 dark:bg-orange-900/30' : 'bg-muted'}
              `}>
                {isDragging ? (
                  <FileSpreadsheet className="w-6 h-6 text-orange-600 dark:text-orange-400" />
                ) : (
                  <Upload className="w-6 h-6 text-muted-foreground" />
                )}
              </div>
              <p className="text-sm font-medium text-center">
                {isDragging ? 'Отпустите файл для загрузки' : 'Перетащите файл сюда'}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                или нажмите для выбора • CSV, XLSX, XLS
              </p>
              <div className="flex gap-2 mt-3">
                <Badge variant="secondary" className="text-xs font-normal">.csv</Badge>
                <Badge variant="secondary" className="text-xs font-normal">.xlsx</Badge>
                <Badge variant="secondary" className="text-xs font-normal">.xls</Badge>
              </div>
            </>
          )}
        </div>

        {error && (
          <div className="flex items-start gap-2 p-3 mt-2 bg-red-50 dark:bg-red-950/20 rounded-md">
            <AlertCircle className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
            <p className="text-sm text-red-700 dark:text-red-400">{error}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
