# Naming Convention

## 적용 범위
- `backend/` 아래에서 Claude가 새로 만드는 `.py` 파일.
- 제외: `*_controller.py`, `__init__.py`(빈 파일로 둔다).

## 규칙
- 파일 이름(snake_case)을 PascalCase로 바꾼 이름의 클래스를 하나 만든다.
  약어도 첫 글자만 대문자로 쓴다 (`cctv_service.py` → `CctvService`).
- 클래스에는 아래처럼 `__init__`만 두고 본문은 `pass`로 한다.
- 그 밖의 코드는 사용자가 승인할 때만 추가한다.
  사용자가 직접 실행한 스킬(예: `/dequus-mvc`)이 만드는 코드는 승인한 것으로 본다.

## 예시
`allocation_result.py`
```python
class AllocationResult:
    def __init__(self):
        pass
```
