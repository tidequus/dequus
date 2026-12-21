class SeoulModel:
    """derived_data/_merge.csv 한 행(자치구 하나)을 읽기 전용 프로퍼티로 담는다."""

    # _merge.csv 헤더 → 프로퍼티 이름. 한글 헤더(범죄, 검거)는 영문으로 부른다.
    CSV_COLUMNS = {
        "district": "district",
        "cctv_count": "cctv_count",
        "범죄": "crime",
        "검거": "arrest",
        "population": "population",
        "latitude": "latitude",
        "longitude": "longitude",
    }

    def __init__(
        self,
        district: str,
        cctv_count: int,
        crime: int,
        arrest: int,
        population: int,
        latitude: float,
        longitude: float,
    ):
        if not isinstance(district, str) or not district.strip():
            raise ValueError("district는 비어 있지 않은 문자열이어야 합니다.")
        for name, value in (("cctv_count", cctv_count), ("crime", crime), ("arrest", arrest)):
            if not isinstance(value, int) or isinstance(value, bool) or value < 0:
                raise ValueError(f"{name}는 0 이상의 정수여야 합니다.")
        if not isinstance(population, int) or isinstance(population, bool) or population <= 0:
            raise ValueError("population은 1 이상의 정수여야 합니다.")
        for name, value in (("latitude", latitude), ("longitude", longitude)):
            if not isinstance(value, (int, float)) or isinstance(value, bool):
                raise ValueError(f"{name}는 숫자여야 합니다.")

        self._district = district.strip()
        self._cctv_count = cctv_count
        self._crime = crime
        self._arrest = arrest
        self._population = population
        self._latitude = float(latitude)
        self._longitude = float(longitude)

    @classmethod
    def from_csv_row(cls, row: dict) -> "SeoulModel":
        """_merge.csv 한 행(헤더 → 문자열 값)을 SeoulModel로 바꾼다."""
        missing = [column for column in cls.CSV_COLUMNS if column not in row]
        if missing:
            raise ValueError(f"_merge.csv 행에 필요한 컬럼이 없습니다: {', '.join(missing)}")
        values = {name: row[column] for column, name in cls.CSV_COLUMNS.items()}
        try:
            return cls(
                district=str(values["district"]),
                cctv_count=int(values["cctv_count"]),
                crime=int(values["crime"]),
                arrest=int(values["arrest"]),
                population=int(values["population"]),
                latitude=float(values["latitude"]),
                longitude=float(values["longitude"]),
            )
        except (TypeError, ValueError) as error:
            raise ValueError(f"_merge.csv 행의 값이 올바르지 않습니다: {row}") from error

    @property
    def district(self) -> str:
        return self._district

    @property
    def cctv_count(self) -> int:
        return self._cctv_count

    @property
    def crime(self) -> int:
        """범죄 발생 건수 (CSV 헤더: 범죄)"""
        return self._crime

    @property
    def arrest(self) -> int:
        """범죄 검거 건수 (CSV 헤더: 검거)"""
        return self._arrest

    @property
    def population(self) -> int:
        return self._population

    @property
    def latitude(self) -> float:
        return self._latitude

    @property
    def longitude(self) -> float:
        return self._longitude

    def __repr__(self) -> str:
        return f"SeoulModel(district={self._district!r}, cctv_count={self._cctv_count}, population={self._population})"
