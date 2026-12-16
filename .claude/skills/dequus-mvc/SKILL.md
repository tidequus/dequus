---
name: dequus-mvc
description: "backend/<모듈명>/ 폴더에 FastAPI MVC(controller·service·model) 뼈대를 템플릿으로 만들고 main.py에 라우터를 등록한다"
disable-model-invocation: true
---

`backend/<모듈명>/`에 FastAPI MVC 뼈대를 만든다. 구조와 에러 처리는
`backend/titanic/controller/titanic_controller.py`를 기준으로 한다.

### 사용법
```
/dequus-mvc <모듈명> [데이터 파일 경로]
예) /dequus-mvc cctv
예) /dequus-mvc cctv backend/launcher/feature/data/cctv_in_seoul.csv
```
입력: `$ARGUMENTS`
- 첫 번째 단어가 모듈명이며, `backend/<모듈명>/` 폴더 이름이 된다. 모듈명이 없으면 만들기 전에 질문한다. 임의로 정하지 않는다.
- 모듈명은 영어 snake_case여야 한다 (예: `cctv`, `crime_rate`). 한글·대문자·공백·하이픈이 있으면 바꿀 이름을 질문한다.
- 데이터 파일 경로는 선택이다. 없으면 `data/`를 빈 폴더로 만들고, 서비스는 `data/<snake_name>.csv`를 읽도록 둔다.

### 생성 결과
```
backend/<snake_name>/
├── controller/<snake_name>_controller.py   ← controller.py.tmpl
├── service/__init__.py                      (빈 파일)
├── service/<snake_name>_service.py          ← service.py.tmpl
├── model/__init__.py                        (빈 파일)
├── model/<snake_name>_model.py              ← model.py.tmpl
└── data/<데이터 파일>                        (경로를 주면 원본 복사, 없으면 빈 폴더)
```

### 템플릿 치환 (`.claude/skills/dequus-mvc/*.py.tmpl`)

| 자리표시 | 의미 | 예 (cctv) |
|---|---|---|
| `{{snake_name}}` | 폴더·파일·함수 이름 | `cctv` |
| `{{PascalName}}` | 클래스 이름 | `Cctv` |
| `{{kebab_name}}` | URL 경로 | `cctv` |
| `{{data_file}}` | `data/`의 파일 이름. 경로를 주지 않으면 `<snake_name>.csv` | `cctv_in_seoul.csv` (없으면 `cctv.csv`) |

- 치환 후 `{{`가 남아 있지 않은지 확인한다.

### 작업 순서
1. **상태 확인**: 데이터 파일 경로를 주었다면 그 파일이 있는지 확인하고, `backend/<snake_name>/` 상태에 따라 아래처럼 처리한다.

   | 상황 | 동작 |
   |---|---|
   | 폴더가 없음 | 새로 만든다 (2단계) |
   | 폴더는 있지만 비어 있음 | 그대로 사용한다 |
   | 만들 파일과 같은 이름의 파일이 이미 있음 | 덮어쓰지 않고 알린 뒤 멈춘다 |

   `backend/main.py`에 `<snake_name>_router`가 이미 등록되어 있는지도 함께 확인한다 (5단계에서 사용).
2. **폴더와 파일 생성**: `backend/<snake_name>/` 아래에 `controller/`, `service/`, `model/`, `data/` 폴더를 만든다.
   위 표대로 치환해 템플릿 파일을 만들고 `service/`, `model/`에 빈 `__init__.py`를 둔다.
3. **데이터 복사**: 데이터 파일 경로를 주었으면 `backend/<snake_name>/data/`에 복사한다. 원본은 옮기거나 지우지 않는다.
   - 경로를 주지 않았으면 복사와 4단계(헤더 매핑)를 건너뛴다. `data/<snake_name>.csv`를 넣기 전까지 `GET /<kebab_name>`이 500을 반환하는 것이 정상임을 보고에 적는다.
   - 템플릿은 UTF-8(BOM 허용) CSV만 읽는다. 다른 인코딩(cp949 등)이나 엑셀 파일이면 변환 방법을 먼저 묻는다.
   - 배포에 포함하려면 루트 `.gitignore`의 `data/` 규칙 예외로 `!backend/<snake_name>/data/`를 추가해야 한다.
     빠지면 배포 서버에서 데이터 파일을 읽지 못해 500이 난다. 추가 여부는 사용자에게 확인한다.
4. **한글 헤더 매핑**: CSV 헤더가 한글이면 service에서 영어 snake_case 키로 바꿔 응답한다.
   (예: `기관명 → district`, `소계 → total_count`). 키 이름은 사용자에게 확인한다.
   매핑을 바꾸면 model의 Pydantic 필드도 같은 이름으로 맞춘다.
5. **라우터 등록**: `backend/main.py`에 기존과 같은 형식으로 추가한다.
   ```python
   try:
       from <snake_name>.controller.<snake_name>_controller import router as <snake_name>_router
   except ImportError:
       from backend.<snake_name>.controller.<snake_name>_controller import router as <snake_name>_router
   ```
   그리고 `app.include_router(<snake_name>_router)`를 기존 `include_router` 줄 아래에 둔다.
   - 1단계에서 이미 등록되어 있음을 확인했다면 다시 추가하지 않는다. 같은 줄이 두 번 들어가지 않게 한다.
6. **검증**: `dequus-backend` 스킬 규칙으로 서버를 띄운 뒤 확인한다.
   - `http://127.0.0.1:8080/docs` 200
   - `GET /<kebab_name>` 200
   - `POST /<kebab_name>/rows`: 정상 200, 없는 컬럼 400, 빈 `columns` 또는 `limit` 범위 밖 422
   - 데이터 파일을 읽지 못하면 500
   - 데이터 파일 없이 만들었으면: `/docs` 200, `GET /<kebab_name>` 500(파일 없음), `POST /<kebab_name>/rows` 빈 `columns` 422까지만 확인하고 나머지는 검증하지 못한 항목으로 보고한다.

## 필수 규칙 (MUST)

### 계층 역할
- **Controller**: 요청 수신, Pydantic 검증, Service 호출, HTTP 응답만 담당한다. 비즈니스 로직과 데이터 가공을 넣지 않는다.
- **Service**: 데이터 읽기, 검증, 필드 선별·이름 변환·자료형 변환을 담당한다.
- **Model**: 요청·응답 구조를 Pydantic 모델로 명시한다.

### 에러 처리
- 데이터 파일 문제는 `<PascalName>DataError`로 구분해 **500**으로 응답한다.
- 사용자 입력 오류는 `ValueError`로 알리고 **400**으로 응답한다.
- 오류를 숨기거나 성공으로 처리하지 않는다.

### 이름 규칙
- API 키, 변수, 파일 이름은 영어 snake_case로 쓴다. 한글은 화면 문구와 오류 메시지에만 쓴다.
- 기존 API 필드명을 임의로 바꾸지 않는다.

### 범위
- Supabase가 필요하면 이 백엔드에서만 호출한다. 접속 정보는 `backend/.env`에서만 읽는다.
- `requirements.txt`에 없는 패키지를 설치하지 않는다. 필요하면 먼저 확인을 받는다.
- 요청받지 않은 엔드포인트나 계층을 추가하지 않는다.

### 모듈 삭제 시 주의
- `backend/<snake_name>/` 폴더만 지우고 `backend/main.py`의 import 4줄과 `include_router` 1줄을 남겨 두면,
  서버가 다시 시작될 때 `ImportError`로 백엔드 전체가 실행되지 않는다. 폴더를 지울 때는 등록 코드도 함께 제거한다.

### 보고
- 만든 파일, `main.py` 변경, 실행한 검증과 결과를 적는다. 검증하지 못한 항목은 사유와 함께 적는다.
