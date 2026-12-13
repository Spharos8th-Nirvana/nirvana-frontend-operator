import type { Metadata } from "next";
import Link from "next/link";

import { getMyTemple } from "@/features/operator/api/operator-temple-api";
import {
  getNoticeBoard,
  getNotices,
  type NoticeFailure,
} from "@/features/operator/api/operator-temple-notice-api";
import { requireOperatorSession } from "@/features/operator/auth/session";
import {
  OperatorNoticeBoardOpenButton,
  OperatorNoticeDeleteButton,
} from "@/features/operator/components/organisms/OperatorNoticeControls";
import { templeNotices } from "@/features/operator/components/organisms/OperatorTempleInfo";

export const metadata: Metadata = { title: "공지사항 · 사찰 운영자" };

const failureNotices: Record<NoticeFailure, string> = {
  unauthorized: "로그인이 끝났어요. 로그아웃한 뒤 다시 로그인해 주세요.",
  forbidden: "공지 관리 권한이 없어요. 사찰 대표 운영자에게 권한을 요청해 주세요.",
  "not-found": "공지 게시판을 찾을 수 없어요. 새로고침해서 확인해 주세요.",
  unavailable: "공지를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.",
};

const savedNotices: Record<string, string> = {
  created: '공지를 올렸어요. 사찰 상세 "사찰 소식"에 보여요.',
  updated: "공지를 고쳤어요.",
};

const noticeClassName = "mt-4 text-sm break-keep text-zinc-700";
const successClassName =
  "mt-4 rounded-md bg-emerald-50 px-4 py-3 text-sm break-keep text-emerald-900";
const pageLinkClassName = (disabled: boolean) =>
  `rounded-md border px-3 py-2 text-sm ${
    disabled ? "pointer-events-none border-zinc-200 text-zinc-400" : "border-zinc-400 text-zinc-800"
  }`;

/** 2026-12-13T10:00:00 → 2026.12.13 (한국 시각 그대로 옵니다) */
const formatDate = (value: string | null) => (value ? value.slice(0, 10).replaceAll("-", ".") : "");

type Props = {
  searchParams: Promise<{ page?: string; opened?: string; saved?: string; deleted?: string }>;
};

export default async function OperatorNoticesPage({ searchParams }: Props) {
  const session = await requireOperatorSession();
  const { page: pageParam, opened, saved, deleted } = await searchParams;
  const page = /^\d+$/.test(pageParam ?? "") ? Number(pageParam) : 0;

  const templeResult = await getMyTemple(session);
  const templeUuid = templeResult.kind === "ok" ? templeResult.temple.templeUuid : null;
  const boardResult = templeUuid ? await getNoticeBoard(session, templeUuid) : null;
  const board = boardResult?.kind === "ok" ? boardResult.board : null;
  const listResult = templeUuid && board ? await getNotices(session, templeUuid, page) : null;

  return (
    <main id="operator-main" tabIndex={-1} className="w-full max-w-5xl px-4 py-8 sm:px-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">공지사항</h1>
          <p className="mt-2 text-sm break-keep text-zinc-600">
            올린 공지는 사찰 상세 &quot;사찰 소식&quot;에 최신순으로 보여요.
          </p>
        </div>
        {board?.active && (
          <Link
            href="/notices/new"
            className="rounded-md bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
          >
            공지 쓰기
          </Link>
        )}
      </div>

      {opened === "1" && (
        <p role="status" className={successClassName}>
          공지 게시판을 열었어요. 이제 공지를 쓸 수 있어요.
        </p>
      )}
      {saved && savedNotices[saved] && (
        <p role="status" className={successClassName}>
          {savedNotices[saved]}
        </p>
      )}
      {deleted === "1" && (
        <p role="status" className={successClassName}>
          공지를 지웠어요.
        </p>
      )}

      {templeResult.kind !== "ok" && (
        <p role="status" className={noticeClassName}>
          {templeResult.kind === "not-registered"
            ? "연결된 사찰을 찾지 못했어요. 공지는 사찰에 연결된 운영자 계정에서 쓸 수 있어요."
            : templeNotices[templeResult.kind]}
        </p>
      )}

      {boardResult && boardResult.kind !== "ok" && (
        <p role="status" className={noticeClassName}>
          {failureNotices[boardResult.kind]}
        </p>
      )}

      {boardResult?.kind === "ok" && !board && (
        <section className="mt-6 rounded-xl border border-emerald-200 bg-white p-5">
          <h2 className="font-semibold text-zinc-900">공지 게시판이 아직 없어요</h2>
          <p className="mt-1 mb-4 text-sm break-keep text-zinc-600">
            게시판을 열면 공지를 쓸 수 있고, 사찰 상세에 &quot;사찰 소식&quot;이 보이기 시작해요.
          </p>
          <OperatorNoticeBoardOpenButton />
        </section>
      )}

      {board && !board.active && (
        <p role="status" className={noticeClassName}>
          공지 게시판이 꺼져 있어 새 공지를 쓸 수 없어요. 사용자 화면에도 보이지 않아요.
        </p>
      )}

      {listResult && listResult.kind !== "ok" && (
        <p role="status" className={noticeClassName}>
          {failureNotices[listResult.kind]}
        </p>
      )}

      {listResult?.kind === "ok" && (
        <section aria-labelledby="notice-list-title" className="mt-6">
          <h2 id="notice-list-title" className="sr-only">
            공지 목록
          </h2>
          {listResult.notices.length === 0 ? (
            <p className="rounded-xl border border-zinc-200 bg-white px-5 py-10 text-center text-sm text-zinc-600">
              아직 올린 공지가 없어요.
            </p>
          ) : (
            <ul className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 bg-white">
              {listResult.notices.map((notice) => (
                <li
                  key={notice.postUuid}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                >
                  <div className="min-w-0">
                    <p className="font-medium break-keep wrap-anywhere text-zinc-900">
                      {notice.title}
                    </p>
                    <p className="mt-1 text-xs text-zinc-500">
                      {[notice.authorName, formatDate(notice.publishedAt)]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-start gap-2">
                    <Link
                      href={`/notices/${notice.postUuid}/edit`}
                      className="rounded-md border border-zinc-400 px-3 py-1.5 text-sm font-semibold text-zinc-800 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
                    >
                      수정
                    </Link>
                    <OperatorNoticeDeleteButton postUuid={notice.postUuid} title={notice.title} />
                  </div>
                </li>
              ))}
            </ul>
          )}

          {listResult.totalPages > 1 && (
            <nav aria-label="공지 페이지" className="mt-6 flex items-center justify-center gap-3">
              <Link
                aria-disabled={page <= 0}
                tabIndex={page <= 0 ? -1 : undefined}
                className={pageLinkClassName(page <= 0)}
                href={`/notices?page=${Math.max(0, page - 1)}`}
              >
                이전
              </Link>
              <span className="text-sm text-zinc-600">
                {page + 1} / {listResult.totalPages}
              </span>
              <Link
                aria-disabled={page + 1 >= listResult.totalPages}
                tabIndex={page + 1 >= listResult.totalPages ? -1 : undefined}
                className={pageLinkClassName(page + 1 >= listResult.totalPages)}
                href={`/notices?page=${Math.min(listResult.totalPages - 1, page + 1)}`}
              >
                다음
              </Link>
            </nav>
          )}
        </section>
      )}
    </main>
  );
}
