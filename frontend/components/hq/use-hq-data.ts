"use client";

import { useEffect, useState } from "react";
import { hqErrorMessage, hqGet } from "@/lib/hq-api";

type Loaded<T> = { key: string; data: T | null; error: string | null };

/** 가상 본사 GET 요청 하나. path가 null이면 요청하지 않는다. reload()로 다시 불러온다. */
export function useHqData<T>(token: string, path: string | null) {
  const [version, setVersion] = useState(0);
  const [loaded, setLoaded] = useState<Loaded<T>>({ key: "", data: null, error: null });
  const key = token && path ? `${token}|${path}|${version}` : "";

  useEffect(() => {
    if (!key || !path) return;
    let cancelled = false;
    hqGet<T>(token, path)
      .then((data) => {
        if (!cancelled) setLoaded({ key, data, error: null });
      })
      .catch((caught: unknown) => {
        if (!cancelled) setLoaded({ key, data: null, error: hqErrorMessage(caught, "정보를 불러오지 못했습니다.") });
      });
    return () => {
      cancelled = true;
    };
  }, [key, token, path]);

  const isCurrent = key !== "" && loaded.key === key;
  return {
    data: isCurrent ? loaded.data : null,
    error: isCurrent ? loaded.error : null,
    loading: key !== "" && !isCurrent,
    reload: () => setVersion((value) => value + 1),
  };
}
