import {
  TRAIN_COLUMNS,
  TitanicPassengerTable,
} from "@/components/titanic-passenger-table";

export default function TitanicSurvivorsPage() {
  return (
    <TitanicPassengerTable title="학습 데이터 생존자 목록" columns={TRAIN_COLUMNS} />
  );
}
