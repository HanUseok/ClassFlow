"use client"

import { useState, useMemo } from "react"
import Link from "next/link"
import { listClasses, listStudents } from "@/lib/application/roster-service"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Search, User } from "lucide-react"

export default function StudentsPage() {
  const allStudents = listStudents()
  const classes = listClasses()
  const [search, setSearch] = useState("")
  const [classFilter, setClassFilter] = useState<string>("all")

  const filtered = useMemo(() => {
    return allStudents.filter((s) => {
      if (classFilter !== "all" && s.classId !== classFilter) return false
      if (search && !s.name.toLowerCase().includes(search.toLowerCase())) return false
      return true
    })
  }, [search, classFilter])

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-semibold text-foreground">학생</h1>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="학생 검색..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={classFilter} onValueChange={setClassFilter}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="전체 학급" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">전체 학급</SelectItem>
            {classes.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {filtered.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((student) => (
            <Link
              key={student.id}
              href={`/teacher/students/${student.id}`}
              className="group flex items-center gap-3 rounded-lg border border-border bg-card p-4 transition-colors hover:border-primary/20 hover:bg-accent/50"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted">
                <User className="h-4 w-4 text-muted-foreground" />
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-medium text-card-foreground group-hover:text-foreground">
                  {student.name}
                </span>
                <span className="text-xs text-muted-foreground">
                  {student.className}
                </span>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-16 text-center">
          <p className="text-sm text-muted-foreground">학생이 없습니다.</p>
        </div>
      )}
    </div>
  )
}
