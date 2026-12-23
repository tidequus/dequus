"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, BookUser, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ApiError, getUsers } from "@/lib/api";
import type { UserListResponse } from "@/lib/api";
import { useAppStore } from "@/store/app-store";

type ListState =
  | { status: "loading" }
  | { status: "error"; message: string; status_code?: number }
  | { status: "ready"; data: UserListResponse };

function errorMessage(error: unknown) {
  if (error instanceof ApiError) return typeof error.detail === "string" ? error.detail : "주소록을 불러오지 못했습니다.";
  return "백엔드에 연결할 수 없습니다. 서버가 켜져 있는지 확인해 주세요.";
}

function formatDate(value: string | null) {
  return value ? new Date(value).toLocaleString("ko-KR", { dateStyle: "short", timeStyle: "short" }) : "-";
}

function LoginNotice({ message }: { message: string }) {
  return (
    <div className="rounded-xl border border-border p-6 text-center">
      <p className="text-sm text-muted-foreground">{message}</p>
      <Button asChild className="mt-4">
        <Link href="/login?next=/admin/mail/address-book">로그인</Link>
      </Button>
    </div>
  );
}

function UserList({ accessToken }: { accessToken: string }) {
  const [state, setState] = useState<ListState>({ status: "loading" });

  useEffect(() => {
    let active = true;
    getUsers(accessToken)
      .then((data) => {
        if (active) setState({ status: "ready", data });
      })
      .catch((error: unknown) => {
        if (!active) return;
        setState({
          status: "error",
          message: errorMessage(error),
          status_code: error instanceof ApiError ? error.status : undefined,
        });
      });
    return () => {
      active = false;
    };
  }, [accessToken]);

  if (state.status === "loading") {
    return <p className="text-sm text-muted-foreground">주소록을 불러오는 중입니다…</p>;
  }
  if (state.status === "error") {
    if (state.status_code === 401) return <LoginNotice message={state.message} />;
    return (
      <p role="alert" className="text-sm text-destructive">
        {state.message}
      </p>
    );
  }

  const { data } = state;
  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">전체 {data.total_count.toLocaleString("ko-KR")}명</p>
      {data.items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-border py-12 text-sm text-muted-foreground">
          <Users aria-hidden="true" className="size-6" />
          등록된 회원이 없습니다.
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>이름</TableHead>
                <TableHead>이메일</TableHead>
                <TableHead>팀</TableHead>
                <TableHead>역할</TableHead>
                <TableHead>최근 로그인</TableHead>
                <TableHead>등록일</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className="font-medium">{user.name ?? "-"}</TableCell>
                  <TableCell>{user.email ?? "-"}</TableCell>
                  <TableCell>{user.team ?? "-"}</TableCell>
                  <TableCell>{user.role ?? "-"}</TableCell>
                  <TableCell className="tabular-nums">{formatDate(user.last_login_at)}</TableCell>
                  <TableCell className="tabular-nums">{formatDate(user.created_at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

export function AddressBook() {
  const accessToken = useAppStore((state) => state.accessToken);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
            <BookUser aria-hidden="true" className="size-5" />
          </span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">주소록</h1>
            <p className="text-sm text-muted-foreground">운영실 · 메일 관리자</p>
          </div>
        </div>
        <Button asChild variant="outline">
          <Link href="/admin/mail">
            <ArrowLeft aria-hidden="true" />
            메일 관리로
          </Link>
        </Button>
      </header>

      <Separator />

      <UserList accessToken={accessToken} />
    </div>
  );
}
