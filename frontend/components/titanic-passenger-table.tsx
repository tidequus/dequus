import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

// train.csv 스키마. key는 백엔드 Passenger 모델의 snake_case 속성명과 일치시킨다.
// (backend/syntax/titanic/model/Passenger.py)
export const TRAIN_COLUMNS = [
  { key: "passenger_id", label: "승객 번호" },
  { key: "survived", label: "생존 여부" },
  { key: "pclass", label: "객실 등급" },
  { key: "name", label: "이름" },
  { key: "gender", label: "성별" },
  { key: "age", label: "나이" },
  { key: "sib_sp", label: "형제자매·배우자 수" },
  { key: "parch", label: "부모·자녀 수" },
  { key: "ticket", label: "티켓 번호" },
  { key: "fare", label: "운임" },
  { key: "cabin", label: "객실 번호" },
  { key: "embarked", label: "탑승 항구" },
] as const;

// test.csv 스키마: train.csv에서 생존 여부(Survived)만 빠진 구조.
export const TEST_COLUMNS = TRAIN_COLUMNS.filter(
  (column) => column.key !== "survived"
);

type Column = (typeof TRAIN_COLUMNS)[number];

type TitanicPassengerTableProps = {
  title: string;
  columns: readonly Column[];
};

export function TitanicPassengerTable({
  title,
  columns,
}: TitanicPassengerTableProps) {
  return (
    <div className="min-h-[calc(100svh-5rem)] w-full bg-background px-6 py-4 md:px-10 md:py-6">
      <section className="mx-auto max-w-6xl space-y-4">
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        <div className="rounded-xl border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                {columns.map((column) => (
                  <TableHead key={column.key}>{column.label}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody />
          </Table>
        </div>
      </section>
    </div>
  );
}
