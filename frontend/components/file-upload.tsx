"use client";

import { useRef, useState } from "react";
import type { ChangeEvent, DragEvent } from "react";
import { FileText, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { previewFile, uploadFile } from "@/lib/api";
import type { UploadFileResponse } from "@/lib/api";

type UploadMessage = { type: "success" | "error"; text: string };

type FilePreview = { id: string; result: UploadFileResponse };

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function fileId(file: File) {
  return `${file.name}-${file.size}-${file.lastModified}`;
}

// backend/launcher/feature/service/feature_service.py의 ALLOWED_EXTENSIONS·MAX_UPLOAD_BYTES와 일치해야 한다.
// 여기 검사는 안내용이다. 실제 거부는 서버가 한다.
const ALLOWED_EXTENSIONS = [".csv", ".xlsx", ".xls"];
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

function isAllowedFile(file: File) {
  const name = file.name.toLowerCase();
  return ALLOWED_EXTENSIONS.some((extension) => name.endsWith(extension)) && file.size <= MAX_UPLOAD_BYTES;
}

export function FileUpload() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<UploadMessage | null>(null);
  const [previews, setPreviews] = useState<FilePreview[]>([]);

  async function addFiles(newFiles: FileList | null) {
    if (!newFiles) return;
    const selected = Array.from(newFiles);
    const allowedFiles = selected.filter(isAllowedFile);
    const rejectedCount = selected.length - allowedFiles.length;
    setMessage(
      rejectedCount > 0
        ? {
            type: "error",
            text: `4MB 이하의 CSV 또는 엑셀 파일만 올릴 수 있습니다. ${rejectedCount}개 파일을 제외했습니다.`,
          }
        : null
    );
    const ids = new Set(files.map(fileId));
    const addedFiles = allowedFiles.filter((file) => !ids.has(fileId(file)));
    setFiles((previous) => [...previous, ...addedFiles]);

    // 파일을 놓거나 고르면 바로 미리보기를 받는다. 저장은 업로드 버튼을 눌렀을 때만 한다.
    const errors: string[] = [];
    for (const file of addedFiles) {
      try {
        const result = await previewFile(file);
        setPreviews((previous) => [...previous, { id: fileId(file), result }]);
      } catch (error) {
        errors.push(`${file.name}: ${error instanceof Error ? error.message : "미리보기 실패"}`);
      }
    }
    if (errors.length > 0) {
      setMessage({ type: "error", text: `미리보기 실패 (${errors.join(", ")})` });
    }
  }

  async function handleUpload() {
    setUploading(true);
    setMessage(null);
    const failed: File[] = [];
    const errors: string[] = [];
    for (const file of files) {
      try {
        await uploadFile(file);
      } catch (error) {
        failed.push(file);
        errors.push(`${file.name}: ${error instanceof Error ? error.message : "업로드 실패"}`);
      }
    }
    const savedCount = files.length - failed.length;
    // 저장된 파일은 목록에서 빼고, 실패한 파일만 남겨 다시 시도할 수 있게 한다.
    setFiles(failed);
    setUploading(false);
    setMessage(
      failed.length === 0
        ? { type: "success", text: `${savedCount}개 파일을 저장했습니다.` }
        : { type: "error", text: `${savedCount}개 저장, ${failed.length}개 실패 (${errors.join(", ")})` }
    );
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    addFiles(event.dataTransfer.files);
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    addFiles(event.target.files);
    // 같은 파일을 지운 뒤 다시 고를 수 있도록 입력값을 비운다.
    event.target.value = "";
  }

  return (
    <div className="space-y-4">
      <label
        htmlFor="file-upload-input"
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-6 py-12 text-center transition-colors ${
          dragging
            ? "border-primary bg-primary/5"
            : "border-border hover:border-foreground/40 hover:bg-muted/30"
        }`}
      >
        <Upload aria-hidden="true" className="size-8 text-muted-foreground" />
        <div className="space-y-1">
          <p className="text-sm font-medium">CSV 또는 엑셀 파일을 여기로 끌어다 놓거나 클릭해서 선택하세요</p>
          <p className="text-xs text-muted-foreground">여러 파일을 한 번에 선택할 수 있습니다.</p>
        </div>
        <input
          ref={inputRef}
          id="file-upload-input"
          type="file"
          multiple
          accept=".csv,.xlsx,.xls"
          onChange={handleChange}
          className="sr-only"
        />
      </label>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">선택한 파일 {files.length}개</p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
            파일 선택
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setFiles([]);
              setPreviews([]);
            }}
            disabled={(files.length === 0 && previews.length === 0) || uploading}
          >
            모두 지우기
          </Button>
        </div>
      </div>

      {files.length > 0 && (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {files.map((file) => (
            <li key={fileId(file)} className="flex items-center gap-3 px-4 py-2.5">
              <FileText aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
              <span className="flex-1 truncate text-sm">{file.name}</span>
              <span className="text-xs text-muted-foreground tabular-nums">
                {formatFileSize(file.size)}
              </span>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`${file.name} 제거`}
                onClick={() => {
                  setFiles((previous) => previous.filter((item) => fileId(item) !== fileId(file)));
                  setPreviews((previous) => previous.filter((item) => item.id !== fileId(file)));
                }}
                className="size-7"
              >
                <X aria-hidden="true" className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-center justify-end gap-3">
        {message && (
          <p
            role="status"
            className={`text-xs ${message.type === "error" ? "text-destructive" : "text-muted-foreground"}`}
          >
            {message.text}
          </p>
        )}
        <Button onClick={handleUpload} disabled={files.length === 0 || uploading}>
          {uploading ? "업로드 중..." : "업로드"}
        </Button>
      </div>

      {previews.map(({ id, result }) => (
        <section
          key={id}
          aria-label={`${result.file_name} 업로드 결과`}
          className="space-y-3 rounded-xl border border-border p-4"
        >
          <h2 className="text-lg font-semibold tracking-tight">업로드 결과</h2>
          <p className="text-sm">
            <span className="font-medium">{result.file_name}</span>
            <span className="text-muted-foreground">
              {" "}
              · {result.row_count}행 · {result.column_count}열
            </span>
          </p>
          <div className="max-h-[28rem] overflow-auto rounded-lg border border-border">
            <Table>
              <TableHeader className="bg-muted">
                <TableRow>
                  {result.columns.map((column, index) => (
                    <TableHead key={index} className="px-3">
                      {column}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.preview_rows.map((row, rowIndex) => (
                  <TableRow key={rowIndex}>
                    {row.map((cell, cellIndex) => (
                      <TableCell key={cellIndex} className="px-3">
                        {cell ?? ""}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <p className="text-xs text-muted-foreground">
            앞 {result.preview_rows.length}행만 보여줍니다. 엑셀은 첫 번째 시트를 읽습니다.
          </p>
        </section>
      ))}
    </div>
  );
}
