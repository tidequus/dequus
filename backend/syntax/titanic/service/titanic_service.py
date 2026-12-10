import csv
import logging
from pathlib import Path

logger = logging.getLogger(__name__)


class TitanicService:

    def __init__(self):
        pass

    def _load_csv(self, filename: str) -> list[dict[str, str]]:
        csv_path = Path(__file__).resolve().parent.parent / "data" / filename
        with csv_path.open("r", encoding="utf-8", newline="") as file:
            return list(csv.DictReader(file))

    def extract_train_data(self) -> dict[str, int | float]:
        train_data = self._load_csv("train.csv")
        test_data = self._load_csv("test.csv")

        count = len(train_data)
        test_count = len(test_data)
        survivor_count = sum(1 for row in train_data if row.get("Survived") == "1")

        # 키는 프론트 DATA_SUMMARY의 key와 일치해야 한다. (frontend/components/titanic-dashboard.tsx)
        summary = {
            "count": count,
            "test_count": test_count,
            "survivor_count": survivor_count,
            "survival_rate": round(survivor_count / count * 100, 1) if count else 0.0,
        }
        logger.info("Titanic data summary: %s", summary)
        return summary


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    TitanicService().extract_train_data()
