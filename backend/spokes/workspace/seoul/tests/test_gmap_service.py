import io
import json
import os
import urllib.error
from pathlib import Path

import pytest
from dotenv import load_dotenv

from backend.spokes.workspace.seoul.use_cases.service import gmap_service
from backend.spokes.workspace.seoul.use_cases.service.gmap_service import API_KEY_ENV, POLICE_STATIONS, GMapError, GMapService

load_dotenv(Path(__file__).resolve().parents[4] / ".env")

# 실제 Google API 호출 테스트는 이 변수를 1로 명시했을 때만 실행한다 (.env에 키가 있어도 기본은 skip).
LIVE_TEST_ENV = "GMAP_LIVE_TEST"


def fake_response(body: dict):
    """urlopen 대신 쓰는 가짜 응답. BytesIO는 with 문을 지원한다."""
    return lambda url, timeout: io.BytesIO(json.dumps(body).encode("utf-8"))


OK_BODY = {
    "status": "OK",
    "results": [{
        "formatted_address": "대한민국 서울특별시 중구 수표로 27",
        "geometry": {"location": {"lat": 37.5636, "lng": 126.9895}},
        "address_components": [
            {"long_name": "중구", "types": ["political", "sublocality", "sublocality_level_1"]},
            {"long_name": "서울특별시", "types": ["administrative_area_level_1", "political"]},
        ],
    }],
}


def test_missing_api_key_raises():
    with pytest.raises(GMapError):
        GMapService(api_key="").geocode("서울중부경찰서")


def test_geocode_returns_first_result(monkeypatch):
    monkeypatch.setattr(gmap_service.urllib.request, "urlopen", fake_response(OK_BODY))
    result = GMapService(api_key="test-key").geocode("서울중부경찰서")
    assert result["geometry"]["location"] == {"lat": 37.5636, "lng": 126.9895}


def test_geocode_zero_results_raises(monkeypatch):
    monkeypatch.setattr(gmap_service.urllib.request, "urlopen", fake_response({"status": "ZERO_RESULTS", "results": []}))
    with pytest.raises(GMapError, match="ZERO_RESULTS"):
        GMapService(api_key="test-key").geocode("없는경찰서")


def test_geocode_network_error_hides_key(monkeypatch):
    def broken(url, timeout):
        raise urllib.error.URLError(f"failed {url}")

    monkeypatch.setattr(gmap_service.urllib.request, "urlopen", broken)
    with pytest.raises(GMapError) as error:
        GMapService(api_key="secret-key").geocode("서울중부경찰서")
    assert "secret-key" not in str(error.value)


def test_extract_policce_station_shape(monkeypatch):
    monkeypatch.setattr(gmap_service.urllib.request, "urlopen", fake_response(OK_BODY))
    stations = GMapService(api_key="test-key").extract_policce_station()
    assert len(stations) == len(POLICE_STATIONS) == 31
    assert stations[0] == {
        "station_name": "서울중부경찰서",
        "address": "대한민국 서울특별시 중구 수표로 27",
        "district": "중구",
        "latitude": 37.5636,
        "longitude": 126.9895,
    }


def test_main_prints_coordinates(monkeypatch, capsys):
    monkeypatch.setenv(API_KEY_ENV, "test-key")
    monkeypatch.setattr(gmap_service.urllib.request, "urlopen", fake_response(OK_BODY))
    assert gmap_service.main() == 0
    lines = capsys.readouterr().out.splitlines()
    assert len(lines) == 31
    assert lines[0] == "서울중부경찰서\t위도 37.563600\t경도 126.989500"


def test_main_reports_error(monkeypatch, capsys):
    monkeypatch.setenv(API_KEY_ENV, "")
    assert gmap_service.main() == 1
    captured = capsys.readouterr()
    assert captured.out == ""
    assert API_KEY_ENV in captured.err


@pytest.mark.skipif(
    os.getenv(LIVE_TEST_ENV) != "1" or not GMapService().api_key,
    reason=f"실제 API 호출 테스트: {LIVE_TEST_ENV}=1 과 {API_KEY_ENV}가 모두 있을 때만 실행",
)
def test_extract_policce_station_live():
    """실제 Google Geocoding API를 호출한다 (31회)."""
    stations = GMapService().extract_policce_station()
    assert len(stations) == 31
    for station in stations:
        # 서울 경계 대략 범위
        assert 37.4 < station["latitude"] < 37.72, station
        assert 126.76 < station["longitude"] < 127.19, station
        assert station["district"] and station["district"].endswith("구"), station
