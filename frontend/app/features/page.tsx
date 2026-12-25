import { FileUpload } from "@/components/file-upload";

export default function FeaturesPage() {
  return (
    <div className="min-h-[calc(100svh-5rem)] w-full bg-background px-6 py-4 md:px-10 md:py-6">
      <section className="mx-auto max-w-6xl space-y-4">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">피처작업</h1>
          <p className="text-sm text-muted-foreground">
            피처 작업에 사용할 데이터 파일을 업로드합니다. 오너로 로그인해야 하며, 파일은 4MB 이하의 CSV·엑셀만 받습니다.
          </p>
        </div>
        <FileUpload />
      </section>
    </div>
  );
}
