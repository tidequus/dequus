import os
import sys

# `python -m pytest`를 backend 폴더에서 실행하면 backend 폴더가 sys.path에 들어가,
# 같은 모듈이 `shared.…`와 `backend.shared.…` 두 이름으로 따로 import된다.
# 저장소 루트 실행(`python -m pytest backend`)과 결과가 같도록 테스트에서만 그 경로를 뺀다.
_BACKEND_DIR = os.path.normcase(os.path.dirname(os.path.abspath(__file__)))
sys.path[:] = [p for p in sys.path if os.path.normcase(os.path.abspath(p or os.curdir)) != _BACKEND_DIR]


class Conftest:
    def __init__(self):
        pass
