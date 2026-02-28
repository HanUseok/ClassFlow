"use client"

import Link from "next/link"
import { SessionCard } from "@/components/session-card"
import { Button } from "@/components/ui/button"
import { MessageSquare, Presentation, Inbox } from "lucide-react"
import { useMockSessions } from "@/hooks/use-mock-sessions"

function formatSessionDate(dateText: string) {
  const parsed = new Date(`${dateText}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return dateText
  return parsed.toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
}

export default function DashboardPage() {
  const { sessions, hydrated } = useMockSessions()
  const recentSessions = sessions.slice(0, 4)
  const hasActivity = recentSessions.length > 0
  const pendingSessions = sessions.filter((session) => session.status === "Pending")

  return (
    <div className="flex flex-col gap-8 lg:flex-row lg:gap-12">
      <div className="flex flex-col gap-4 lg:w-64 lg:shrink-0">
        <h2 className="text-sm font-medium uppercase tracking-wider text-muted-foreground">빠른 시작</h2>
        <Button asChild size="lg" className="justify-start gap-3">
          <Link href="/teacher/sessions/create?type=debate">
            <MessageSquare className="h-5 w-5" />새 토론 세션
          </Link>
        </Button>
        <Button asChild variant="secondary" size="lg" className="justify-start gap-3">
          <Link href="/teacher/sessions/create?type=presentation">
            <Presentation className="h-5 w-5" />새 발표 세션
          </Link>
        </Button>
      </div>

      <div className="flex flex-1 flex-col gap-8">
        <section>
          <div className="mb-4">
            <h2 className="text-sm font-medium uppercase tracking-wider text-amber-700">대기중 세션</h2>
          </div>
          {!hydrated ? (
            <div className="rounded-lg border border-border p-6 text-sm text-muted-foreground">세션 불러오는 중...</div>
          ) : pendingSessions.length > 0 ? (
            <div className="grid gap-3">
              {pendingSessions.map((session) => (
                <div key={session.id} className="rounded-lg border border-amber-300 bg-amber-50/50 p-4">
                  <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-foreground">{session.title}</p>
                      {session.topic ? <p className="text-sm text-muted-foreground">{session.topic}</p> : null}
                      <p className="text-xs text-muted-foreground">
                        {session.className} · {formatSessionDate(session.date)} · 준비됨
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button asChild size="sm" variant="outline">
                        <Link
                          href={`/teacher/sessions/create?sessionId=${session.id}&type=${
                            session.type === "Presentation" ? "presentation" : "debate"
                          }`}
                        >
                          점검하기
                        </Link>
                      </Button>
                      <Button asChild size="sm">
                        <Link href={`/teacher/sessions/${session.id}`}>진입하기</Link>
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-12 text-center">
              <Inbox className="mb-3 h-10 w-10 text-muted-foreground/50" />
              <p className="text-sm text-muted-foreground">대기중인 세션이 없습니다.</p>
            </div>
          )}
        </section>

        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-medium uppercase tracking-wider text-muted-foreground">최근 세션</h2>
            <Link href="/teacher/sessions" className="text-sm font-medium text-primary hover:underline">
              전체 보기
            </Link>
          </div>
          {!hydrated ? (
            <div className="rounded-lg border border-border p-6 text-sm text-muted-foreground">세션 불러오는 중...</div>
          ) : hasActivity ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {recentSessions.map((session) => (
                <SessionCard key={session.id} session={session} />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-12 text-center">
              <Inbox className="mb-3 h-10 w-10 text-muted-foreground/50" />
              <p className="text-sm text-muted-foreground">첫 세션을 만들어 시작하세요.</p>
            </div>
          )}
        </section>

        <section>
          <h2 className="mb-4 text-sm font-medium uppercase tracking-wider text-muted-foreground">최근 특기사항</h2>
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-12 text-center">
            <Inbox className="mb-3 h-10 w-10 text-muted-foreground/50" />
            <p className="text-sm text-muted-foreground">아직 특기사항 활동이 없습니다.</p>
          </div>
        </section>
      </div>
    </div>
  )
}
