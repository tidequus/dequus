import {
  TEST_COLUMNS,
  TitanicPassengerTable,
} from "@/components/titanic-passenger-table";

export default function TitanicTestPage() {
  return <TitanicPassengerTable title="테스트 데이터 목록" columns={TEST_COLUMNS} />;
}
