import csv
from pathlib import Path


class TitanicService:

    def __init__(self):
        pass

    def _load_csv(self, filename: str) -> list[dict[str, str]]:
        csv_path = Path(__file__).resolve().parent.parent / "data" / filename
        with csv_path.open("r", encoding="utf-8", newline="") as file:
            return list(csv.DictReader(file))

    def extract_trrain_data(self):
        train_data = self._load_csv("train.csv")
        test_data = self._load_csv("test.csv")

        train_count = len(train_data)
        test_count = len(test_data)
        survived_count = sum(1 for row in train_data if row.get("Survived") == "1")
        survival_rate = f"{(survived_count / train_count * 100):.1f}%" if train_count else "0.0%"

        print(f"train_data length: {train_count}")
        print(f"test_data length: {test_count}")
        print(f"survived_count: {survived_count}")
        print(f"survival_rate: {survival_rate}")

        return {
            "train_data": train_data,
            "test_data": test_data,
            "train_count": train_count,
            "test_count": test_count,
            "survived_count": survived_count,
            "survival_rate": survival_rate,
        }
    
if __name__ == "__main__":
    data = TitanicService().extract_trrain_data()


