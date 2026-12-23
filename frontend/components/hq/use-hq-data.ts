"use client";

import { useEffect, useState } from "react";
import { hqErrorMessage, hqGet, isUnauthorized } from "@/lib/hq-api";

type Loaded<T> = { key: string; data: T | null; error: string | null; unauthorized: boolean };

/**
 * 가상 본사 GET 요청 하나 (세션 쿠키로 인증). path가 null이면 요청하지 않는다. reload()로 다시 불러온다.
 * unauthorized: 로그인하지 않았거나 세션이 만료됨(401) — 오류 대신 로그인 안내를 보여 줄 때 쓴다.
 */
export function useHqData<T>(path: string | null) {
  const [version, setVersion] = useState(0);
  const [loaded, setLoaded] = useState<Loaded<T>>({ key: "", data: null, error: null, unauthorized: false });
  const key = path ? `${path}|${version}` : "";

  useEffect(() => {
    if (!key || !path) return;
    let cancelled = false;
    hqGet<T>(path)
      .then((data) => {
        if (!cancelled) setLoaded({ key, data, error: null, unauthorized: false });
      })
      .catch((caught: unknown) => {
        if (cancelled) return;
        setLoaded({
          key,
          data: null,
          error: isUnauthorized(caught) ? null : hqErrorMessage(caught, "정보를 불러오지 못했습니다."),
          unauthorized: isUnauthorized(caught),
        });
      });
    return () => {
      cancelled = true;
    };
  }, [key, path]);

  const isCurrent = key !== "" && loaded.key === key;
  return {
    data: isCurrent ? loaded.data : null,
    error: isCurrent ? loaded.error : null,
    unauthorized: isCurrent && loaded.unauthorized,
    loading: key !== "" && !isCurrent,
    reload: () => setVersion((value) => value + 1),
  };
}
