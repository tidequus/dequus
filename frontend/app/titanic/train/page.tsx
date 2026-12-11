import {
  TRAIN_COLUMNS,
  TitanicPassengerTable,
} from "@/components/titanic-passenger-table";

export default function TitanicTrainPage() {
  return <TitanicPassengerTable title="학습 데이터 목록" columns={TRAIN_COLUMNS} />;
}
