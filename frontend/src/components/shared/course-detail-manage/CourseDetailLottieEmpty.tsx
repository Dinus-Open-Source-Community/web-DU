import { DataEmptyState } from '@/components/shared/DataEmptyState'

type CourseDetailLottieEmptyProps = {
  title: string
  description?: string
  className?: string
}

export function CourseDetailLottieEmpty({
  title,
  description,
  className,
}: CourseDetailLottieEmptyProps) {
  return (
    <DataEmptyState
      title={title}
      description={description}
      className={className}
    />
  )
}
