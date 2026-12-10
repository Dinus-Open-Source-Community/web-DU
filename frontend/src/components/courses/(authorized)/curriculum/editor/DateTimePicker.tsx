import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { id as localeId } from 'date-fns/locale'
import { CalendarClock } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import {
  getTimeStringFromIso,
  getWallClockTimeFromIso,
  mergeDateAndTimeToIso,
  mergeWallClockDateAndTimeToIso,
  parseIsoToDate,
  wallClockToDate,
} from '@/lib/course-edit/datetime-local'
import { cn } from '@/lib/utils'

import { editLayout } from '@/lib/course-edit/edit-layout'

type DateTimePickerProps = {
  id?: string
  value: string
  onChange: (iso: string) => void
  /** `wall-clock` mengikuti waktu yang ditampilkan kalender mentor. */
  mode?: 'local' | 'wall-clock'
  placeholder?: string
  dateFormat?: string
  invalid?: boolean
  describedBy?: string
  disabled?: boolean
}

export function DateTimePicker({
  id = 'date-time-picker',
  value,
  onChange,
  mode = 'local',
  placeholder = 'Pilih tanggal dan waktu',
  dateFormat = 'd MMMM yyyy',
  invalid = false,
  describedBy,
  disabled = false,
}: DateTimePickerProps) {
  const [open, setOpen] = useState(false)
  const isWallClock = mode === 'wall-clock'
  const selectedDate = isWallClock ? wallClockToDate(value) : parseIsoToDate(value)
  const timeValue = isWallClock
    ? getWallClockTimeFromIso(value)
    : getTimeStringFromIso(value)
  const currentYear = new Date().getFullYear()

  const displayLabel = useMemo(() => {
    if (!selectedDate) return placeholder

    return `${format(selectedDate, dateFormat, { locale: localeId })}, ${timeValue}`
  }, [dateFormat, placeholder, selectedDate, timeValue])

  const applyDate = (date: Date | undefined) => {
    if (!date) return

    const iso = isWallClock
      ? mergeWallClockDateAndTimeToIso(date, timeValue)
      : mergeDateAndTimeToIso(date, timeValue)
    if (iso) onChange(iso)
  }

  const applyTime = (time: string) => {
    const baseDate = selectedDate ?? new Date()
    const iso = isWallClock
      ? mergeWallClockDateAndTimeToIso(baseDate, time)
      : mergeDateAndTimeToIso(baseDate, time)
    if (iso) onChange(iso)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          disabled={disabled}
          className={cn(
            editLayout.control,
            'h-10 w-full justify-start rounded-sm px-3 font-normal',
            !selectedDate && 'text-muted-foreground',
          )}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          title={displayLabel}
        >
          <CalendarClock className="mr-2 size-4 shrink-0 opacity-70" aria-hidden />
          <span className="truncate">{displayLabel}</span>
        </Button>
      </PopoverTrigger>

      <PopoverContent align="start" className="w-auto p-0">
        <Calendar
          key={
            selectedDate
              ? `${selectedDate.getFullYear()}-${selectedDate.getMonth()}`
              : 'empty'
          }
          mode="single"
          selected={selectedDate}
          defaultMonth={selectedDate}
          onSelect={applyDate}
          captionLayout="dropdown"
          fromYear={currentYear}
          toYear={currentYear + 5}
          locale={localeId}
          initialFocus
        />

        <div className="space-y-2 border-t border-line-light p-3">
          <label htmlFor={`${id}-time`} className={editLayout.fieldLabel}>
            Waktu
          </label>
          <Input
            id={`${id}-time`}
            type="time"
            value={timeValue}
            onChange={(event) => applyTime(event.target.value)}
            className="rounded-lg"
          />
        </div>
      </PopoverContent>
    </Popover>
  )
}
