import { FileText, Film } from "lucide-react";

import { TiptapEditor } from "@/components/shared/TipTapEditor";
import { LessonVideoEditor } from "@/components/shared/LessonVideoEditor";
import { Skeleton } from "@/components/ui/skeleton";
import { RequiredMark } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getLessonKey } from "@/lib/course-edit/mappers";
import { LESSON_STATUS_OPTIONS } from "@/lib/course-edit/lesson-status";
import type { EditableLesson } from "@/lib/course-edit/types";
import type { LessonDeliveryType, LessonStatus } from "@/lib/types/lesson";

import { editLayout } from '@/lib/course-edit/edit-layout'
import { normalizeRichText } from '@/lib/course-edit/lesson-content-equality'
import {
  resolveTextContentHtml,
  resolveVideoFields,
} from '@/lib/course-edit/switch-lesson-delivery-type'
import { cn } from '@/lib/utils'
import { LessonScheduleFields } from "./LessonScheduleFields";
import { SegmentedControl } from "./SegmentedControl";

const DELIVERY_OPTIONS = [
  {
    value: "text" as const,
    label: "Teks",
    icon: <FileText className="size-3.5" aria-hidden />,
  },
  {
    value: "video" as const,
    label: "Video",
    icon: <Film className="size-3.5" aria-hidden />,
  },
];

type LessonContentPanelProps = {
  lesson: EditableLesson;
  showEditor: boolean;
  isLoadingDetail: boolean;
  onChangeDeliveryType: (type: LessonDeliveryType) => void;
  onPatchLesson: (
    lessonId: string,
    updater: (lesson: EditableLesson) => EditableLesson,
  ) => void;
};

function LessonEditorSkeleton() {
  return (
    <div
      className="space-y-3 py-2"
      aria-busy="true"
      aria-label="Memuat konten lesson"
    >
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-64 w-full rounded-lg" />
    </div>
  );
}

export function LessonContentPanel({
  lesson,
  showEditor,
  isLoadingDetail,
  onChangeDeliveryType,
  onPatchLesson,
}: LessonContentPanelProps) {
  const lessonKey = getLessonKey(lesson);
  const textContent = resolveTextContentHtml(lesson);
  const videoFields = resolveVideoFields(lesson);

  return (
    <section aria-label="Konten lesson" className="space-y-4 py-4 sm:py-5">
      <div className={editLayout.surfaceMuted}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <label
              htmlFor={`lesson-status-${lessonKey}`}
              className={editLayout.fieldLabel}
            >
              Status materi
            </label>
            <Select
              value={lesson.status ?? "DRAFT"}
              onValueChange={(value) => {
                onPatchLesson(lessonKey, (current) => ({
                  ...current,
                  status: value as LessonStatus,
                }));
              }}
            >
              <SelectTrigger
                id={`lesson-status-${lessonKey}`}
                className={editLayout.selectTrigger}
              >
                <SelectValue className="truncate" placeholder="Pilih status" />
              </SelectTrigger>
              <SelectContent>
                {LESSON_STATUS_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <p className={editLayout.fieldLabel}>Tipe konten lesson</p>
            <SegmentedControl
              value={lesson.contentType}
              options={DELIVERY_OPTIONS}
              onChange={(type) => {
                if (type !== lesson.contentType) {
                  onChangeDeliveryType(type);
                }
              }}
              ariaLabel="Pilih tipe konten lesson"
            />
          </div>
        </div>
      </div>

      {showEditor ? (
        <LessonScheduleFields
          lesson={lesson}
          onPatchLesson={onPatchLesson}
        />
      ) : null}

      {lesson.contentFormat && lesson.contentFormat !== "tiptap" && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Konten dari HTML mentah backend. Setelah diedit, format disimpan
          sebagai tiptap.
        </p>
      )}

      {isLoadingDetail && <LessonEditorSkeleton />}

      {(showEditor || !isLoadingDetail) && (
        <div className="min-w-0">
          {showEditor && (
            <div
              className={cn(
                "space-y-2",
                lesson.contentType !== "text" && "hidden",
              )}
            >
              <p className={editLayout.fieldLabel}>
                Konten materi
                <RequiredMark />
              </p>
              <TiptapEditor
                key={`${lessonKey}-text`}
                initialContent={textContent || "<p></p>"}
                onChange={(html: string) => {
                  onPatchLesson(lessonKey, (current) => {
                    if (current.contentType === "text") {
                      if (normalizeRichText(current.contentHtml) === normalizeRichText(html)) {
                        return current;
                      }
                      return {
                        ...current,
                        contentHtml: html,
                        contentFormat: "tiptap",
                      };
                    }
                    return {
                      ...current,
                      contentDrafts: {
                        ...current.contentDrafts,
                        textContentHtml: html,
                        textContentFormat: "tiptap",
                      },
                    };
                  });
                }}
              />
            </div>
          )}

          {showEditor && (
            <div
              className={cn(
                "min-w-0",
                lesson.contentType !== "video" && "hidden",
              )}
            >
              <LessonVideoEditor
                key={`${lessonKey}-video`}
                videoUrl={videoFields.videoUrl}
                description={videoFields.descriptionHtml}
                onVideoUrlChange={(url: string) => {
                  onPatchLesson(lessonKey, (current) => {
                    if (current.contentType === "video") {
                      if ((current.videoUrl ?? "").trim() === url.trim()) return current;
                      return { ...current, videoUrl: url };
                    }
                    return {
                      ...current,
                      contentDrafts: {
                        ...current.contentDrafts,
                        videoUrl: url,
                      },
                    };
                  });
                }}
                onDescriptionChange={(html: string) => {
                  onPatchLesson(lessonKey, (current) => {
                    if (current.contentType === "video") {
                      if (normalizeRichText(current.contentHtml ?? "") === normalizeRichText(html)) {
                        return current;
                      }
                      return {
                        ...current,
                        contentHtml: html,
                        contentFormat: "tiptap",
                      };
                    }
                    return {
                      ...current,
                      contentDrafts: {
                        ...current.contentDrafts,
                        videoDescriptionHtml: html,
                        videoDescriptionFormat: "tiptap",
                      },
                    };
                  });
                }}
              />
            </div>
          )}
        </div>
      )}
    </section>
  );
}
