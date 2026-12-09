import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Message, resolveActionError } from "@/lib/Message";
import {
  addLesson,
  findModuleByLessonId,
  getFirstLessonId,
  removeLesson,
  removeModule,
  renameModule,
} from "@/lib/course-curriculum";
import { switchLessonDeliveryType } from "@/lib/course-edit/switch-lesson-delivery-type";
import { resolveExpandedModuleId } from "@/lib/course-edit/module-expansion";
import {
  findModuleForLesson,
  getFirstEditableLessonId,
  mergeModuleLessonsFromApi,
  remapLessonIdInModules,
  toModuleShell,
  collectPersistedLessonKeys,
} from "@/lib/course-edit/merge-module-lessons";
import { persistLesson, type PersistLessonResult } from "@/lib/course-edit/persist-lesson";
import {
  createPersistedModule,
  deletePersistedModule,
  isOnlyUnpersistedFallbackModule,
  normalizeModuleTitle,
  updatePersistedModule,
} from "@/lib/course-edit/persist-module";
import {
  createFallbackModule,
  findLesson,
  getLessonKey,
  mergeOutlineModules,
  mergeLessonDetailFromApi,
  toLesson,
  toMentorCourse,
  toOutlineModules,
} from "@/lib/course-edit/mappers";
import {
  createAssignmentBaseline,
  createLessonContentBaseline,
  isAssignmentChanged,
  isAssignmentEqual,
  isLessonContentChanged,
  isLessonContentEqual,
  type AssignmentBaseline,
  type LessonContentBaseline,
} from "@/lib/course-edit/lesson-content-equality";
import {
  applyHomeworkFromAssignment,
  ensureHomeworkDefaults,
  isHomeworkConfigured,
} from "@/lib/course-edit/homework";
import {
  clearHomeworkFromLesson,
  validateHomeworkForSave,
} from "@/lib/course-edit/homework-rules";
import {
  useDeleteLessonAssignment,
  useSaveLessonAssignment,
} from "@/hooks/use-lesson-assignment-admin";
import type {
  CourseEditClientProps,
  EditableLesson,
  EditableModule,
  LessonApiItem,
} from "@/lib/course-edit/types";
import type { ILessonDetailAssignment } from "@/lib/types/lesson";
import type {
  ICourseDetailItem,
  ICourseDetailModule,
} from "@/lib/types/course";
import {
  courseKeys,
  lessonAssignmentKeys,
  lessonKeys,
  moduleKeys,
} from "@/hooks/query-keys";
import { useUpdateCourseStatus } from "@/hooks/use-course-mutations";
import { useLessonAssignmentAdmin } from "@/hooks/use-lesson-assignment-admin";
import { useLessonByUid, useLessonsByModule } from "@/hooks/use-lessons";
import { deleteLesson, updateLesson } from "@/services/lessons";

type PendingNavigation =
  | { type: "lesson"; lessonId: string; moduleId?: string; label: string }
  | { type: "module"; moduleId: string; label: string };

function applyLessonContentBaseline(
  lesson: EditableLesson,
  baseline: LessonContentBaseline,
): EditableLesson {
  const contentType = baseline.contentType === "video" ? "video" : "text";

  return {
    ...lesson,
    contentType,
    contentHtml:
      contentType === "text" ? baseline.textHtml : baseline.videoHtml,
    contentFormat:
      contentType === "text" ? baseline.textFormat : baseline.videoFormat,
    videoUrl: baseline.videoUrl,
    start_time: baseline.startTime,
    end_time: baseline.endTime,
    contentDrafts: {
      textContentHtml: baseline.textHtml,
      textContentFormat: baseline.textFormat,
      videoUrl: baseline.videoUrl,
      videoDescriptionHtml: baseline.videoHtml,
      videoDescriptionFormat: baseline.videoFormat,
    },
  };
}

export function useCourseEditController({
  initialModuleId,
  courseData,
  modules: sourceModules,
}: CourseEditClientProps) {
  const queryClient = useQueryClient();
  const updateCourseStatus = useUpdateCourseStatus();

  const [course, setCourse] = useState<Partial<ICourseDetailItem> | null>(null);
  const [modules, setModules] = useState<EditableModule[]>([]);
  const modulesRef = useRef<EditableModule[]>(modules);
  useEffect(() => {
    modulesRef.current = modules;
  }, [modules]);
  const [activeModuleId, setActiveModuleId] = useState<string | null>(null);
  // Modul tambahan yang sedang dibuka untuk ditinjau. Modul aktif selalu ikut
  // terbuka; nilai ini hanya menyimpan target kedua.
  const [expandedModuleId, setExpandedModuleId] = useState<string | null>(null);
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [loadedModuleIds, setLoadedModuleIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [isCreateModuleOpen, setIsCreateModuleOpen] = useState(false);
  const [renameModuleId, setRenameModuleId] = useState<string | null>(null);
  const [deleteModuleId, setDeleteModuleId] = useState<string | null>(null);
  const [isModuleMutating, setIsModuleMutating] = useState(false);
  const [editorReady, setEditorReady] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const [modifiedLessons, setModifiedLessons] = useState<Set<string>>(
    new Set(),
  );
  const [modifiedAssignmentLessons, setModifiedAssignmentLessons] = useState<
    Set<string>
  >(new Set());
  const [modifiedModuleUids, setModifiedModuleUids] = useState<Set<string>>(
    new Set(),
  );
  const [isSaving, setIsSaving] = useState(false);
  const [unsavedDialogOpen, setUnsavedDialogOpen] = useState(false);
  const [pendingNavigation, setPendingNavigation] =
    useState<PendingNavigation | null>(null);

  const persistedModuleUidsRef = useRef<Set<string>>(new Set());
  const [persistedLessonUids, setPersistedLessonUids] = useState<Set<string>>(
    () => new Set(),
  );
  const initialLessonModuleMapRef = useRef<Map<string, string>>(new Map());
  const lessonBaselinesRef = useRef<Map<string, LessonContentBaseline>>(new Map());
  const assignmentBaselinesRef = useRef<Map<string, AssignmentBaseline>>(new Map());
  const activeLessonIdRef = useRef<string | null>(activeLessonId);
  const persistedLessonUidsRef = useRef(persistedLessonUids);
  const modifiedModuleUidsRef = useRef(modifiedModuleUids);
  // Satu penyimpanan lesson berjalan pada satu waktu. Panggilan berikutnya
  // menunggu hasil sebelumnya, lalu menyimpan state terbaru dari ref.
  const saveInFlightRef = useRef<Promise<PersistLessonResult> | null>(null);
  const lessonKeyRemapRef = useRef<Map<string, string>>(new Map());
  const lastHydratedLessonRef = useRef<string | null>(null);
  const lastHydratedAssignmentRef = useRef<string | null>(null);

  useEffect(() => {
    activeLessonIdRef.current = activeLessonId;
  }, [activeLessonId]);

  useEffect(() => {
    persistedLessonUidsRef.current = persistedLessonUids;
  }, [persistedLessonUids]);

  useEffect(() => {
    modifiedModuleUidsRef.current = modifiedModuleUids;
  }, [modifiedModuleUids]);

  const shouldLoadAssignment = Boolean(
    activeLessonId &&
      persistedLessonUids.has(activeLessonId) &&
      !modifiedAssignmentLessons.has(activeLessonId),
  );

  const assignmentQuery = useLessonAssignmentAdmin(
    shouldLoadAssignment ? activeLessonId : null,
    shouldLoadAssignment,
  );

  const hasCourseModules = sourceModules.length > 0;

  // Modul fallback belum punya UID backend (format `module-<uuid>`), jadi jangan
  // dipakai sebagai query param. Backend hanya menerima UUID/prefix hex.
  const loadableModuleId =
    activeModuleId && loadedModuleIds.has(activeModuleId) ? activeModuleId : null;

  const moduleLessonsQuery = useLessonsByModule(loadableModuleId ?? "", {
    per_page: 100,
  });

  const shouldLoadLessonDetail = Boolean(
    activeLessonId &&
    persistedLessonUids.has(activeLessonId) &&
    !modifiedLessons.has(activeLessonId),
  );

  const lessonDetailQuery = useLessonByUid(
    shouldLoadLessonDetail ? activeLessonId! : "",
  );

  const outlineModules = useMemo(() => toOutlineModules(modules), [modules]);

  const activeLesson = useMemo(() => {
    if (!activeLessonId) return null;
    return findLesson(modules, activeLessonId);
  }, [modules, activeLessonId]);

  const activeOutlineModule = useMemo(() => {
    if (outlineModules.length === 0) return null;
    return (
      outlineModules.find((module) => module.uid === activeModuleId) ??
      outlineModules[0]
    );
  }, [outlineModules, activeModuleId]);

  const renameModuleTitle =
    outlineModules.find((module) => module.uid === renameModuleId)?.title ?? "";

  const deleteModuleTitle =
    outlineModules.find((module) => module.uid === deleteModuleId)?.title ?? "";

  const activeLessonModified = Boolean(
    activeLessonId && modifiedLessons.has(activeLessonId),
  );

  const activeAssignmentModified = Boolean(
    activeLessonId && modifiedAssignmentLessons.has(activeLessonId),
  );

  const saveAssignmentMutation = useSaveLessonAssignment();
  const deleteAssignmentMutation = useDeleteLessonAssignment(
    activeLesson?.uid ?? null,
  );

  const isModuleLessonsLoading = Boolean(
    activeModuleId &&
    moduleLessonsQuery.isLoading &&
    !loadedModuleIds.has(activeModuleId),
  );

  useEffect(() => {
    if (courseData && typeof courseData === "object") {
      setCourse(toMentorCourse(courseData as ICourseDetailItem));
      return;
    }
    setCourse(null);
  }, [courseData]);

  useEffect(() => {
    if (isInitialized || !courseData || typeof courseData !== "object") return;

    if (!hasCourseModules) {
      const fallbackModule = createFallbackModule(1);
      setModules([fallbackModule]);
      setActiveModuleId(fallbackModule.uid ?? null);
      setExpandedModuleId(fallbackModule.uid ?? null);
      setActiveLessonId(getLessonKey(fallbackModule.lessons[0]));
      setEditorReady(true);
      setIsInitialized(true);
      return;
    }

    const uniqueModules = sourceModules.filter(
      (module, index, modules) =>
        modules.findIndex((candidate) => candidate.uid === module.uid) === index,
    )

    const nextModules = uniqueModules.map((module, index) =>
      toModuleShell(module, index + 1),
    );

    const initialLessonUids = new Set<string>();
    const initialLessonMap = new Map<string, string>();
    for (const mod of nextModules) {
      if (!mod.uid) continue;
      for (const lesson of mod.lessons) {
        const key = getLessonKey(lesson);
        if (key) {
          initialLessonUids.add(key);
          initialLessonMap.set(key, mod.uid);
          if (!lessonBaselinesRef.current.has(key)) {
            lessonBaselinesRef.current.set(key, createLessonContentBaseline(lesson));
          }
        }
      }
    }

    setModules(nextModules);

    const initialModule =
      (initialModuleId
        ? nextModules.find((module) => module.uid === initialModuleId)
        : undefined) ?? nextModules[0];

    const firstLessonId = initialModule
      ? getFirstEditableLessonId(initialModule)
      : null;

    setActiveModuleId(initialModule?.uid ?? null);
    setExpandedModuleId(initialModule?.uid ?? null);
    setActiveLessonId(firstLessonId);
    setEditorReady(false);
    setIsInitialized(true);

    persistedModuleUidsRef.current = new Set(
      uniqueModules.map((module) => module.uid).filter(Boolean),
    );
    setPersistedLessonUids(initialLessonUids);
    initialLessonModuleMapRef.current = initialLessonMap;
    setLoadedModuleIds(
      new Set(uniqueModules.map((module) => module.uid).filter(Boolean)),
    );
  }, [
    isInitialized,
    sourceModules,
    initialModuleId,
    courseData,
    hasCourseModules,
  ]);

  useEffect(() => {
    if (!activeModuleId || !moduleLessonsQuery.data) return;

    const apiLessons = moduleLessonsQuery.data.lessons ?? [];

    setModules((previous) => {
      const merged = mergeModuleLessonsFromApi(
        previous,
        activeModuleId,
        apiLessons,
      );

      setActiveLessonId((current) => {
        if (!current) return null;
        const targetModule = merged.find(
          (module) => module.uid === activeModuleId,
        );
        if (
          targetModule?.lessons.some(
            (lesson) => getLessonKey(lesson) === current,
          )
        ) {
          return current;
        }
        return (
          apiLessons[0]?.uid ?? getFirstEditableLessonId(targetModule!) ?? null
        );
      });

      return merged;
    });

    setLoadedModuleIds((previous) => new Set([...previous, activeModuleId]));

    setPersistedLessonUids((previous) => {
      const next = new Set(previous);
      for (const lesson of apiLessons) {
        next.add(lesson.uid);
        initialLessonModuleMapRef.current.set(lesson.uid, activeModuleId);
      }
      return next;
    });

    setEditorReady(true);
  }, [activeModuleId, moduleLessonsQuery.data]);

  useEffect(() => {
    if (!shouldLoadLessonDetail || !lessonDetailQuery.data || !activeLessonId)
      return;
    if (modifiedLessons.has(activeLessonId)) return;
    if (lastHydratedLessonRef.current === activeLessonId) return;

    const lessonApiItem = lessonDetailQuery.data as LessonApiItem;
    const hydrated = toLesson(
      lessonApiItem,
      Number(lessonApiItem.order_index ?? 1) || 1,
    );

    lastHydratedLessonRef.current = activeLessonId;
    lessonBaselinesRef.current.set(
      activeLessonId,
      createLessonContentBaseline(hydrated),
    );
    setModules((previous) =>
      previous.map((courseModule) => ({
        ...courseModule,
        lessons: courseModule.lessons.map((lesson) => {
          const lessonKey = getLessonKey(lesson);
          if (lessonKey !== activeLessonId) return lesson;
          return mergeLessonDetailFromApi(
            lesson,
            hydrated,
            lessonApiItem.uid,
          );
        }),
      })),
    );
  }, [
    activeLessonId,
    lessonDetailQuery.data,
    modifiedLessons,
    shouldLoadLessonDetail,
  ]);

  useEffect(() => {
    lastHydratedLessonRef.current = null;
    lastHydratedAssignmentRef.current = null;
  }, [activeLessonId]);

  useEffect(() => {
    if (!shouldLoadAssignment || !activeLessonId) return;
    if (!assignmentQuery.isFetched) return;
    if (modifiedAssignmentLessons.has(activeLessonId)) return;
    if (lastHydratedAssignmentRef.current === activeLessonId) return;

    lastHydratedAssignmentRef.current = activeLessonId;
    const assignment = assignmentQuery.data ?? null;

    setModules((previous) =>
      previous.map((courseModule) => ({
        ...courseModule,
        lessons: courseModule.lessons.map((lesson) => {
          const lessonKey = getLessonKey(lesson);
          if (lessonKey !== activeLessonId) return lesson;
          const nextLesson = applyHomeworkFromAssignment(lesson, assignment);
          assignmentBaselinesRef.current.set(
            activeLessonId,
            createAssignmentBaseline(nextLesson),
          );
          return nextLesson;
        }),
      })),
    );
  }, [
    activeLessonId,
    assignmentQuery.data,
    assignmentQuery.isFetched,
    modifiedAssignmentLessons,
    shouldLoadAssignment,
  ]);

  const patchLocalLesson = useCallback(
    (lessonId: string, updater: (lesson: EditableLesson) => EditableLesson) => {
      let currentLesson: EditableLesson | null = null;
      for (const moduleItem of modulesRef.current) {
        for (const item of moduleItem.lessons) {
          if (getLessonKey(item) === lessonId || item.id === lessonId) {
            currentLesson = item;
            break;
          }
        }
        if (currentLesson) break;
      }

      if (!currentLesson) return;

      const updated = updater(currentLesson);
      if (isLessonContentEqual(currentLesson, updated)) return;

      let baseline = lessonBaselinesRef.current.get(lessonId);
      if (!baseline) {
        baseline = createLessonContentBaseline(currentLesson);
        lessonBaselinesRef.current.set(lessonId, baseline);
      }
      const isChanged = isLessonContentChanged(updated, baseline);

      modulesRef.current = modulesRef.current.map((module) => ({
        ...module,
        lessons: module.lessons.map((lesson) => {
          const lessonKey = getLessonKey(lesson);
          if (lessonKey !== lessonId && lesson.id !== lessonId) return lesson;
          return updated;
        }),
      }));

      setModules(modulesRef.current);

      setModifiedLessons((prev) => {
        const nextSet = new Set(prev);
        if (isChanged) {
          nextSet.add(lessonId);
        } else {
          nextSet.delete(lessonId);
        }
        return nextSet;
      });
    },
    [],
  );

  const patchAssignmentLesson = useCallback(
    (lessonId: string, updater: (lesson: EditableLesson) => EditableLesson) => {
      let currentLesson: EditableLesson | null = null;
      for (const moduleItem of modulesRef.current) {
        for (const item of moduleItem.lessons) {
          if (getLessonKey(item) === lessonId || item.id === lessonId) {
            currentLesson = item;
            break;
          }
        }
        if (currentLesson) break;
      }

      if (!currentLesson) return;

      const updated = updater(currentLesson);
      if (isAssignmentEqual(currentLesson, updated)) return;

      let baseline = assignmentBaselinesRef.current.get(lessonId);
      if (!baseline) {
        baseline = createAssignmentBaseline(currentLesson);
        assignmentBaselinesRef.current.set(lessonId, baseline);
      }
      const isChanged = isAssignmentChanged(updated, baseline);

      modulesRef.current = modulesRef.current.map((module) => ({
        ...module,
        lessons: module.lessons.map((lesson) => {
          const lessonKey = getLessonKey(lesson);
          if (lessonKey !== lessonId && lesson.id !== lessonId) return lesson;
          return updated;
        }),
      }));

      setModules(modulesRef.current);

      setModifiedAssignmentLessons((prev) => {
        const nextSet = new Set(prev);
        if (isChanged) {
          nextSet.add(lessonId);
        } else {
          nextSet.delete(lessonId);
        }
        return nextSet;
      });
    },
    [],
  );

  const handleModulesChange = useCallback(
    (nextOutlineModules: ICourseDetailModule[]) => {
      // Gabungkan dengan ref, bukan state render, supaya dua perubahan cepat
      // (misalnya tambah dua lesson) tidak saling menimpa.
      const nextModules = mergeOutlineModules(
        modulesRef.current,
        nextOutlineModules,
      );
      modulesRef.current = nextModules;
      setModules(nextModules);
    },
    [],
  );

  const applyOutlineUpdate = useCallback(
    (updater: (current: ICourseDetailModule[]) => ICourseDetailModule[]) => {
      handleModulesChange(updater(outlineModules));
    },
    [handleModulesChange, outlineModules],
  );

  const invalidateModuleQueries = useCallback(
    async (courseUid: string, moduleUid?: string) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: moduleKeys.all }),
        queryClient.invalidateQueries({
          queryKey: courseKeys.detail(courseUid),
        }),
        ...(moduleUid
          ? [
              queryClient.invalidateQueries({
                queryKey: lessonKeys.byModule(moduleUid),
              }),
            ]
          : []),
      ]);
    },
    [queryClient],
  );

  const moduleHasUnsavedLessons = useCallback(
    (moduleId: string) => {
      const targetModule = modules.find((module) => module.uid === moduleId);
      if (!targetModule) return false;

      return targetModule.lessons.some((lesson) =>
        modifiedLessons.has(getLessonKey(lesson)),
      );
    },
    [modules, modifiedLessons],
  );

  const saveLesson = useCallback(
    async (
      lessonId: string,
      opts?: { silent?: boolean; lesson?: EditableLesson },
    ): Promise<PersistLessonResult | null> => {
      const previousSave = saveInFlightRef.current;

      const task = (async (): Promise<PersistLessonResult> => {
        // Penyimpanan baru menunggu yang sedang berjalan, lalu memakai state
        // terbaru. Jangan berhenti diam-diam saat isSaving masih true.
        if (previousSave) {
          await previousSave.catch(() => undefined);
        }

        const resolvedLessonId =
          lessonKeyRemapRef.current.get(lessonId) ?? lessonId;
        const lesson =
          opts?.lesson ?? findLesson(modulesRef.current, resolvedLessonId);
        const moduleForLesson = findModuleForLesson(
          modulesRef.current,
          resolvedLessonId,
        );

        if (!lesson || !moduleForLesson?.uid) {
          throw new Error("Lesson tidak ditemukan.");
        }

        const courseUid = courseData.uid;
        if (!courseUid) throw new Error("UID kursus tidak ditemukan.");

        const result = await persistLesson({
          courseUid,
          module: moduleForLesson,
          lesson,
          persistedModuleUids: persistedModuleUidsRef.current,
          persistedLessonUids: new Set(persistedLessonUidsRef.current),
          modifiedModuleUids: new Set(modifiedModuleUidsRef.current),
        });

        lessonKeyRemapRef.current.set(
          result.previousLessonId,
          result.nextLessonId,
        );

        // Bandingkan dengan state saat ini, bukan snapshot yang dikirim.
        // Edit yang masuk selama request tidak boleh tertimpa hasil server.
        const currentLesson = findLesson(
          modulesRef.current,
          result.previousLessonId,
        );
        const hasNewerEdits = Boolean(
          currentLesson &&
            (currentLesson.title !== lesson.title ||
              !isLessonContentEqual(currentLesson, lesson)),
        );

        let nextModules = modulesRef.current.map((module) => {
          if (module.uid !== moduleForLesson.uid) return module;
          return {
            ...module,
            ...result.module,
            lessons: module.lessons.map((item) => {
              if (getLessonKey(item) !== result.previousLessonId) return item;
              // Pertahankan field lokal (judul, konten, tugas) yang mungkin
              // berubah selama request; hanya identitas server yang diambil.
              return {
                ...item,
                uid: result.lesson.uid,
                id: result.lesson.id,
                order: result.lesson.order,
              };
            }),
          };
        });

        if (result.previousLessonId !== result.nextLessonId) {
          nextModules = remapLessonIdInModules(
            nextModules,
            result.previousLessonId,
            result.nextLessonId,
          );
        }

        // Update ref lebih dulu supaya penyimpanan berikutnya di antrean
        // melihat ID dan konten terbaru tanpa menunggu render.
        modulesRef.current = nextModules;
        setModules(nextModules);

        const nextPersistedLessonUids = new Set(persistedLessonUidsRef.current);
        nextPersistedLessonUids.delete(result.previousLessonId);
        nextPersistedLessonUids.add(result.nextLessonId);
        persistedLessonUidsRef.current = nextPersistedLessonUids;
        setPersistedLessonUids(nextPersistedLessonUids);

        initialLessonModuleMapRef.current.set(
          result.nextLessonId,
          result.module.uid ?? moduleForLesson.uid!,
        );

        lessonBaselinesRef.current.set(
          result.nextLessonId,
          createLessonContentBaseline(result.lesson),
        );
        if (result.previousLessonId !== result.nextLessonId) {
          lessonBaselinesRef.current.delete(result.previousLessonId);
        }

        setModifiedLessons((previous) => {
          const next = new Set(previous);
          const wasPreviousModified = next.delete(result.previousLessonId);
          const wasNextModified = next.delete(result.nextLessonId);
          if (hasNewerEdits && (wasPreviousModified || wasNextModified)) {
            next.add(result.nextLessonId);
          }
          return next;
        });

        const nextModifiedModuleUids = new Set(modifiedModuleUidsRef.current);
        if (result.module.uid) nextModifiedModuleUids.delete(result.module.uid);
        modifiedModuleUidsRef.current = nextModifiedModuleUids;
        setModifiedModuleUids(nextModifiedModuleUids);

        if (activeLessonIdRef.current === result.previousLessonId) {
          activeLessonIdRef.current = result.nextLessonId;
          setActiveLessonId(result.nextLessonId);
        }

        if (result.createdModuleUid) {
          setActiveModuleId(result.createdModuleUid);
        }

        lastHydratedLessonRef.current = result.nextLessonId;

        // Refresh query di latar belakang. Menunggu refetch membuat tombol
        // simpan terlihat menggantung saat backend lambat.
        void Promise.all([
          queryClient.invalidateQueries({
            queryKey: lessonKeys.byModule(
              result.module.uid ?? moduleForLesson.uid!,
            ),
          }),
          queryClient.invalidateQueries({
            queryKey: lessonKeys.detail(result.nextLessonId),
          }),
          queryClient.invalidateQueries({
            queryKey: lessonAssignmentKeys.detail(result.nextLessonId),
          }),
          queryClient.invalidateQueries({
            queryKey: courseKeys.assignments(courseUid),
          }),
          queryClient.invalidateQueries({ queryKey: moduleKeys.all }),
          queryClient.invalidateQueries({
            queryKey: courseKeys.detail(courseUid),
          }),
        ]).catch(() => undefined);

        if (!opts?.silent) toast.success(Message.lesson.saved);
        return result;
      })();

      saveInFlightRef.current = task;
      setIsSaving(true);

      try {
        return await task;
      } catch (error) {
        toast.error(
          resolveActionError(error instanceof Error ? error : null, Message.lesson.saveFailed),
        );
        throw error;
      } finally {
        if (saveInFlightRef.current === task) {
          saveInFlightRef.current = null;
          setIsSaving(false);
        }
      }
    },
    [courseData.uid, queryClient],
  );

  const proceedSelectLesson = useCallback(
    (lessonId: string, moduleId?: string) => {
      setActiveLessonId(lessonId);
      const moduleForLesson =
        (moduleId
          ? outlineModules.find((module) => module.uid === moduleId)
          : undefined) ?? findModuleByLessonId(outlineModules, lessonId);
      if (moduleForLesson?.uid) {
        setActiveModuleId(moduleForLesson.uid);
        setExpandedModuleId(moduleForLesson.uid);
      }
    },
    [outlineModules],
  );

  const proceedSelectModule = useCallback(
    (moduleId: string) => {
      setActiveModuleId(moduleId);
      setExpandedModuleId(moduleId);
      const targetModule = modules.find((module) => module.uid === moduleId);
      const firstLessonId = targetModule
        ? getFirstEditableLessonId(targetModule)
        : null;
      setActiveLessonId(firstLessonId);
    },
    [modules],
  );

  const requestNavigation = useCallback(
    (navigation: PendingNavigation) => {
      const hasUnsavedChanges =
        activeLessonId &&
        (modifiedLessons.has(activeLessonId) ||
          modifiedAssignmentLessons.has(activeLessonId));

      if (
        hasUnsavedChanges &&
        !(
          navigation.type === "lesson" && navigation.lessonId === activeLessonId
        )
      ) {
        setPendingNavigation(navigation);
        setUnsavedDialogOpen(true);
        return false;
      }

      if (navigation.type === "lesson") {
        proceedSelectLesson(navigation.lessonId, navigation.moduleId);
      } else {
        proceedSelectModule(navigation.moduleId);
      }
      return true;
    },
    [
      activeLessonId,
      modifiedLessons,
      modifiedAssignmentLessons,
      proceedSelectLesson,
      proceedSelectModule,
    ],
  );

  const handleSelectLesson = useCallback(
    (lessonId: string): boolean => {
      const targetModule = findModuleByLessonId(outlineModules, lessonId);
      const targetLesson = targetModule?.lessons?.find(
        (lesson) => lesson.uid === lessonId,
      );
      return requestNavigation({
        type: "lesson",
        lessonId,
        label: `pindah ke "${targetLesson?.title ?? "lesson lain"}"`,
      });
    },
    [outlineModules, requestNavigation],
  );

  const handleSelectModule = useCallback(
    (moduleId: string) => {
      // Modul aktif tidak boleh ikut tertutup saat modul lain dibuka. Yang
      // berganti hanya target kedua; modul aktif baru berpindah saat lesson
      // dipilih lewat handleSelectLesson.
      setExpandedModuleId((previous) =>
        resolveExpandedModuleId(moduleId, activeModuleId, previous),
      );
    },
    [activeModuleId],
  );

  const handleSaveCurrentLesson = useCallback(async () => {
    if (!activeLessonId || !activeLessonModified) return;
    await saveLesson(activeLessonId);
  }, [activeLessonId, activeLessonModified, saveLesson]);

  const handleSaveCurrentAssignment = useCallback(
    async (explicitLessonUid?: string, explicitLesson?: EditableLesson) => {
      const lesson = explicitLesson ?? activeLesson;
      const lessonId = explicitLesson
        ? getLessonKey(explicitLesson)
        : activeLessonId;
      if (!lessonId || !lesson) return;

      const persistedLessonUid = explicitLessonUid ?? lesson.uid ?? null;
      if (!persistedLessonUid) {
        toast.error(Message.assignment.saveLessonFirst);
        return;
      }

      const homeworkLesson = ensureHomeworkDefaults(lesson);
      const validationError = validateHomeworkForSave(homeworkLesson);
      if (validationError) {
        toast.error(validationError);
        return;
      }

      try {
        const result = await saveAssignmentMutation.mutateAsync({
          lessonUid: persistedLessonUid,
          lesson: homeworkLesson,
        });

        const nextHomeworkLesson: EditableLesson = {
          ...homeworkLesson,
          homeworkAssignmentUid: result.assignmentUid,
          hasHomework: Boolean(
            result.assignmentUid && isHomeworkConfigured(homeworkLesson),
          ),
        };

        const nextModules = modulesRef.current.map((module) => ({
          ...module,
          lessons: module.lessons.map((item) => {
            const lessonKey = getLessonKey(item);
            if (lessonKey !== lessonId && item.id !== lessonId) {
              return item;
            }

            return {
              ...item,
              ...nextHomeworkLesson,
            };
          }),
        }));

        modulesRef.current = nextModules;
        setModules(nextModules);

        assignmentBaselinesRef.current.set(
          lessonId,
          createAssignmentBaseline(nextHomeworkLesson),
        );

        setModifiedAssignmentLessons((previous) => {
          const next = new Set(previous);
          next.delete(lessonId);
          return next;
        });

        lastHydratedAssignmentRef.current = lessonId;

        toast.success(
          result.assignmentUid
            ? Message.assignment.saved
            : Message.assignment.removedFromServer,
        );
      } catch (error) {
        toast.error(
          resolveActionError(error instanceof Error ? error : null, Message.assignment.saveFailed),
        );
        throw error;
      }
    },
    [activeLesson, activeLessonId, saveAssignmentMutation],
  );

  const handleDeleteCurrentAssignment = useCallback(async () => {
    if (!activeLessonId || !activeLesson) return;

    const persistedLessonUid = activeLesson.uid ?? null;
    const hasPersistedAssignment = Boolean(activeLesson.homeworkAssignmentUid);

    try {
      if (hasPersistedAssignment && persistedLessonUid) {
        await deleteAssignmentMutation.mutateAsync();
      }

      setModules((previous) =>
        previous.map((module) => ({
          ...module,
          lessons: module.lessons.map((lesson) => {
            const lessonKey = getLessonKey(lesson);
            if (lessonKey !== activeLessonId && lesson.id !== activeLessonId) {
              return lesson;
            }
            return clearHomeworkFromLesson(lesson);
          }),
        })),
      );

      setModifiedAssignmentLessons((previous) => {
        const next = new Set(previous);
        next.delete(activeLessonId);
        return next;
      });

      lastHydratedAssignmentRef.current = null;

      toast.success(Message.assignment.removedFromLesson);
    } catch (error) {
      toast.error(
        resolveActionError(error instanceof Error ? error : null, Message.assignment.deleteFailed),
      );
      throw error;
    }
  }, [activeLesson, activeLessonId, deleteAssignmentMutation]);

  const restoreLessonContentFromCache = useCallback(
    (lessonId: string) => {
      const cached = queryClient.getQueryData<LessonApiItem>(
        lessonKeys.detail(lessonId),
      );
      const baseline = lessonBaselinesRef.current.get(lessonId) ?? null;
      if (!cached?.uid && !baseline) return;

      const hydrated = cached?.uid
        ? toLesson(cached, Number(cached.order_index ?? 1) || 1)
        : null;

      setModules((previous) =>
        previous.map((courseModule) => ({
          ...courseModule,
          lessons: courseModule.lessons.map((lesson) => {
            const lessonKey = getLessonKey(lesson);
            if (lessonKey !== lessonId) return lesson;
            if (hydrated && cached?.uid) {
              return mergeLessonDetailFromApi(lesson, hydrated, cached.uid);
            }
            return baseline
              ? applyLessonContentBaseline(lesson, baseline)
              : lesson;
          }),
        })),
      );

      // Tanpa cache, biarkan query detail menghidrasi konten server saat
      // tersedia. Dengan cache, konten sudah final.
      if (hydrated && cached?.uid) {
        lastHydratedLessonRef.current = lessonId;
        lessonBaselinesRef.current.set(
          lessonId,
          createLessonContentBaseline(hydrated),
        );
      }
    },
    [queryClient],
  );

  const restoreAssignmentFromCache = useCallback(
    (lessonId: string) => {
      const lesson = findLesson(modules, lessonId);
      const lessonUid = lesson?.uid ?? null;

      const assignment = lessonUid
        ? (queryClient.getQueryData<ILessonDetailAssignment | null>(
            lessonAssignmentKeys.detail(lessonUid),
          ) ?? null)
        : null;

      setModules((previous) =>
        previous.map((courseModule) => ({
          ...courseModule,
          lessons: courseModule.lessons.map((item) => {
            const lessonKey = getLessonKey(item);
            if (lessonKey !== lessonId) return item;
            const nextLesson = applyHomeworkFromAssignment(item, assignment);
            assignmentBaselinesRef.current.set(
              lessonId,
              createAssignmentBaseline(nextLesson),
            );
            return nextLesson;
          }),
        })),
      );
      lastHydratedAssignmentRef.current = lessonId;
    },
    [modules, queryClient],
  );

  const discardActiveLessonContent = useCallback(() => {
    if (!activeLessonId) return;
    const lessonId = activeLessonId;
    setModifiedLessons((previous) => {
      const next = new Set(previous);
      next.delete(lessonId);
      return next;
    });
    lastHydratedLessonRef.current = null;
    restoreLessonContentFromCache(lessonId);
  }, [activeLessonId, restoreLessonContentFromCache]);

  const discardActiveAssignmentEdits = useCallback(() => {
    if (!activeLessonId) return;
    const lessonId = activeLessonId;
    setModifiedAssignmentLessons((previous) => {
      const next = new Set(previous);
      next.delete(lessonId);
      return next;
    });
    lastHydratedAssignmentRef.current = null;
    restoreAssignmentFromCache(lessonId);
  }, [activeLessonId, restoreAssignmentFromCache]);

  const completePendingNavigation = useCallback(() => {
    if (!pendingNavigation) return;

    if (pendingNavigation.type === "lesson") {
      proceedSelectLesson(
        pendingNavigation.lessonId,
        pendingNavigation.moduleId,
      );
    } else {
      proceedSelectModule(pendingNavigation.moduleId);
    }

    setPendingNavigation(null);
  }, [pendingNavigation, proceedSelectLesson, proceedSelectModule]);

  const handleSaveAndContinue = useCallback(async () => {
    if (!activeLessonId || !pendingNavigation) return;

    try {
      let savedLessonResult: PersistLessonResult | null = null;
      if (modifiedLessons.has(activeLessonId)) {
        savedLessonResult = await saveLesson(activeLessonId, { silent: true });
      }
      if (modifiedAssignmentLessons.has(activeLessonId)) {
        const targetLesson = savedLessonResult?.lesson ?? activeLesson ?? undefined;
        const targetUid = savedLessonResult?.lesson.uid ?? activeLesson?.uid ?? undefined;
        await handleSaveCurrentAssignment(targetUid, targetLesson);
      }

      setUnsavedDialogOpen(false);
      completePendingNavigation();
      toast.success(Message.courseEdit.saveAndContinue);
    } catch {
      // Error toast already shown in save handlers.
    }
  }, [
    activeLesson,
    activeLessonId,
    pendingNavigation,
    modifiedLessons,
    modifiedAssignmentLessons,
    completePendingNavigation,
    saveLesson,
    handleSaveCurrentAssignment,
  ]);

  const discardAllActiveLessonEdits = useCallback(() => {
    if (!activeLessonId) return;

    const lessonId = activeLessonId;
    const shouldRestoreContent = modifiedLessons.has(lessonId);
    const shouldRestoreAssignment = modifiedAssignmentLessons.has(lessonId);

    if (!shouldRestoreContent && !shouldRestoreAssignment) return;

    const cachedLesson = shouldRestoreContent
      ? queryClient.getQueryData<LessonApiItem>(lessonKeys.detail(lessonId))
      : null;
    const contentBaseline = shouldRestoreContent
      ? lessonBaselinesRef.current.get(lessonId) ?? null
      : null;
    const lessonForAssignment = findLesson(modules, lessonId);
    const assignment =
      shouldRestoreAssignment && lessonForAssignment?.uid
        ? (queryClient.getQueryData<ILessonDetailAssignment | null>(
            lessonAssignmentKeys.detail(lessonForAssignment.uid),
          ) ?? null)
        : null;

    setModifiedLessons((previous) => {
      const next = new Set(previous);
      next.delete(lessonId);
      return next;
    });
    setModifiedAssignmentLessons((previous) => {
      const next = new Set(previous);
      next.delete(lessonId);
      return next;
    });

    setModules((previous) =>
      previous.map((courseModule) => ({
        ...courseModule,
        lessons: courseModule.lessons.map((lesson) => {
          const lessonKey = getLessonKey(lesson);
          if (lessonKey !== lessonId) return lesson;

          let nextLesson = lesson;
          if (shouldRestoreContent && cachedLesson?.uid) {
            const hydrated = toLesson(
              cachedLesson,
              Number(cachedLesson.order_index ?? 1) || 1,
            );
            nextLesson = mergeLessonDetailFromApi(
              nextLesson,
              hydrated,
              cachedLesson.uid,
            );
          } else if (shouldRestoreContent && contentBaseline) {
            nextLesson = applyLessonContentBaseline(
              nextLesson,
              contentBaseline,
            );
          }
          if (shouldRestoreAssignment) {
            nextLesson = applyHomeworkFromAssignment(nextLesson, assignment);
            assignmentBaselinesRef.current.set(
              lessonId,
              createAssignmentBaseline(nextLesson),
            );
          }
          return nextLesson;
        }),
      })),
    );

    if (shouldRestoreContent && cachedLesson?.uid) {
      lastHydratedLessonRef.current = lessonId;
    }
    if (shouldRestoreAssignment) {
      lastHydratedAssignmentRef.current = lessonId;
    }
  }, [activeLessonId, modifiedLessons, modifiedAssignmentLessons, modules, queryClient]);

  const handleDiscardAndContinue = useCallback(() => {
    if (!activeLessonId || !pendingNavigation) return;

    discardAllActiveLessonEdits();
    setUnsavedDialogOpen(false);
    completePendingNavigation();
  }, [
    activeLessonId,
    pendingNavigation,
    discardAllActiveLessonEdits,
    completePendingNavigation,
  ]);

  const handleCreateModule = useCallback(
    async (title: string) => {
      if (isModuleMutating) return;

      const courseUid = courseData.uid;
      if (!courseUid) {
        toast.error(Message.module.courseNotFound);
        return;
      }

      const replacesFallback = isOnlyUnpersistedFallbackModule(
        modules,
        persistedModuleUidsRef.current,
      );
      // Use max+1, not length+1: order_index can have gaps after deletes, and
      // length+1 then collides with an existing module number.
      const nextOrderIndex =
        outlineModules.reduce(
          (max, module) => Math.max(max, module.order_index ?? 0),
          0,
        ) + 1;
      const orderIndex = replacesFallback ? 1 : nextOrderIndex;
      const moduleTitle = normalizeModuleTitle(title, `Modul ${orderIndex}`);

      setIsModuleMutating(true);
      try {
        const createdModule = await createPersistedModule({
          courseUid,
          title: moduleTitle,
          orderIndex,
        });

        persistedModuleUidsRef.current.add(createdModule.uid!);

        setModules((previous) =>
          replacesFallback ? [createdModule] : [...previous, createdModule],
        );
        setLoadedModuleIds(
          (previous) => new Set([...previous, createdModule.uid!]),
        );

        const firstLessonId = getFirstEditableLessonId(createdModule);
        if (firstLessonId) {
          setModifiedLessons(
            (previous) => new Set([...previous, firstLessonId]),
          );
        }

        await invalidateModuleQueries(courseUid, createdModule.uid);
        toast.success(Message.module.created);
        proceedSelectModule(createdModule.uid!);
      } catch (error) {
        toast.error(
          resolveActionError(error instanceof Error ? error : null, Message.module.createFailed),
        );
        throw error;
      } finally {
        setIsModuleMutating(false);
      }
    },
    [
      courseData.uid,
      invalidateModuleQueries,
      isModuleMutating,
      modules,
      outlineModules.length,
      proceedSelectModule,
    ],
  );

  const handleRenameModule = useCallback(
    async (moduleId: string, title: string) => {
      const targetModule = modules.find((module) => module.uid === moduleId);
      if (!targetModule) return;

      const previousTitle = targetModule.title;
      const nextTitle = normalizeModuleTitle(title, previousTitle);

      applyOutlineUpdate((current) =>
        renameModule(current, moduleId, nextTitle),
      );

      if (!persistedModuleUidsRef.current.has(moduleId)) {
        const courseUid = courseData.uid
        if (!courseUid) {
          toast.error(Message.module.courseNotFound)
          return
        }

        // Modul fallback belum ada di server. Simpan sekarang agar nama barunya
        // tidak hilang saat modul berikutnya dibuat.
        setIsModuleMutating(true)
        try {
          const created = await createPersistedModule({
            courseUid,
            title: nextTitle,
            orderIndex: targetModule.order_index,
          })

          persistedModuleUidsRef.current.add(created.uid)
          setModules((previous) =>
            previous.map((module) =>
              module.uid === moduleId
                ? {
                    ...module,
                    uid: created.uid,
                    course_uid: courseUid,
                    order_index: created.order_index,
                    title: nextTitle,
                  }
                : module,
            ),
          )
          setModifiedModuleUids((previous) => {
            const next = new Set(previous)
            next.delete(moduleId)
            return next
          })
          if (activeModuleId === moduleId) {
            setActiveModuleId(created.uid)
          }
          setExpandedModuleId((previous) =>
            previous === moduleId ? created.uid : previous,
          )

          await invalidateModuleQueries(courseUid, created.uid)
          toast.success(Message.module.renamed)
        } catch (error) {
          applyOutlineUpdate((current) =>
            renameModule(current, moduleId, previousTitle),
          )
          toast.error(
            resolveActionError(error instanceof Error ? error : null, Message.module.renameFailed),
          )
          throw error
        } finally {
          setIsModuleMutating(false)
        }
        return
      }

      if (nextTitle === previousTitle) return;

      setIsModuleMutating(true);
      try {
        await updatePersistedModule({
          moduleUid: moduleId,
          title: nextTitle,
          orderIndex: targetModule.order_index,
        });

        setModifiedModuleUids((previous) => {
          const next = new Set(previous);
          next.delete(moduleId);
          return next;
        });

        const courseUid = courseData.uid;
        if (courseUid) {
          await invalidateModuleQueries(courseUid, moduleId);
        }

        toast.success(Message.module.renamed);
      } catch (error) {
        applyOutlineUpdate((current) =>
          renameModule(current, moduleId, previousTitle),
        );
        toast.error(
          resolveActionError(error instanceof Error ? error : null, Message.module.renameFailed),
        );
        throw error;
      } finally {
        setIsModuleMutating(false);
      }
    },
    [
      activeModuleId,
      applyOutlineUpdate,
      courseData.uid,
      invalidateModuleQueries,
      modules,
    ],
  );

  const handleRequestDeleteModule = useCallback(
    (moduleId: string) => {
      if (moduleHasUnsavedLessons(moduleId)) {
        toast.error(Message.module.deleteBlockedUnsavedLessons);
        return;
      }

      if (
        activeLessonId &&
        modifiedLessons.has(activeLessonId) &&
        findModuleForLesson(modules, activeLessonId)?.uid === moduleId
      ) {
        toast.error(Message.module.deleteBlockedActiveLesson);
        return;
      }

      setDeleteModuleId(moduleId);
    },
    [activeLessonId, moduleHasUnsavedLessons, modifiedLessons, modules],
  );

  const handleConfirmDeleteModule = useCallback(async () => {
    if (!deleteModuleId || isModuleMutating) return;

    const moduleId = deleteModuleId;
    const moduleToDelete = modules.find((module) => module.uid === moduleId);
    if (!moduleToDelete) {
      setDeleteModuleId(null);
      return;
    }

    setIsModuleMutating(true);
    try {
      const isPersisted = persistedModuleUidsRef.current.has(moduleId);

      if (isPersisted) {
        await deletePersistedModule(moduleId);
        persistedModuleUidsRef.current.delete(moduleId);
      }

      const nextOutline = removeModule(outlineModules, moduleId);
      handleModulesChange(nextOutline);

      const deletedLessonKeys = collectPersistedLessonKeys(
        moduleToDelete.lessons,
      );
      setPersistedLessonUids((previous) => {
        const next = new Set(previous);
        for (const lessonKey of deletedLessonKeys) {
          next.delete(lessonKey);
          initialLessonModuleMapRef.current.delete(lessonKey);
        }
        return next;
      });

      setModifiedLessons((previous) => {
        const next = new Set(previous);
        for (const lesson of moduleToDelete.lessons) {
          next.delete(getLessonKey(lesson));
        }
        return next;
      });

      setModifiedModuleUids((previous) => {
        const next = new Set(previous);
        next.delete(moduleId);
        return next;
      });

      setLoadedModuleIds((previous) => {
        const next = new Set(previous);
        next.delete(moduleId);
        return next;
      });

      const fallbackModule = nextOutline[0];
      if (activeModuleId === moduleId) {
        setActiveModuleId(fallbackModule?.uid ?? null);
        setExpandedModuleId(fallbackModule?.uid ?? null);
        setActiveLessonId(
          fallbackModule ? getFirstLessonId(fallbackModule) : null,
        );
      } else {
        setExpandedModuleId((previous) =>
          previous === moduleId ? null : previous,
        );
      }

      const courseUid = courseData.uid;
      if (courseUid) {
        await invalidateModuleQueries(courseUid, moduleId);
      }

      setDeleteModuleId(null);
      toast.success(Message.module.deleted);
    } catch (error) {
      toast.error(
        resolveActionError(error instanceof Error ? error : null, Message.module.deleteFailed),
      );
      throw error;
    } finally {
      setIsModuleMutating(false);
    }
  }, [
    activeModuleId,
    courseData.uid,
    deleteModuleId,
    handleModulesChange,
    invalidateModuleQueries,
    isModuleMutating,
    modules,
    outlineModules,
  ]);

  const handleAddLesson = useCallback(
    (moduleId?: string) => {
      const targetModuleId = moduleId ?? activeOutlineModule?.uid;
      if (!targetModuleId) return;

      const nextOutline = addLesson(
        toOutlineModules(modulesRef.current),
        targetModuleId,
      );
      handleModulesChange(nextOutline);
      const updatedModule = nextOutline.find(
        (module) => module.uid === targetModuleId,
      );
      const lastLesson = updatedModule?.lessons?.at(-1);
      const lastLessonId = lastLesson?.uid ?? null;

      if (lastLessonId) {
        setModifiedLessons((previous) => new Set([...previous, lastLessonId]));
        requestNavigation({
          type: "lesson",
          lessonId: lastLessonId,
          moduleId: targetModuleId,
          label: `pindah ke "${lastLesson?.title ?? "lesson baru"}"`,
        });
      }
    },
    [
      activeOutlineModule,
      handleModulesChange,
      requestNavigation,
    ],
  );

  const handleRenameLesson = useCallback(
    async (lessonId: string, title: string) => {
      const trimmed = title.trim();
      if (!trimmed) return;

      const moduleForLesson = findModuleForLesson(modules, lessonId);
      if (!moduleForLesson?.uid) return;

      const currentLesson = findLesson(modules, lessonId);
      if (!currentLesson || trimmed === currentLesson.title) return;

      const previousTitle = currentLesson.title;

      setModules((previous) =>
        previous.map((module) => ({
          ...module,
          lessons: module.lessons.map((lesson) => {
            const lessonKey = getLessonKey(lesson);
            if (lessonKey !== lessonId && lesson.id !== lessonId) return lesson;
            return { ...lesson, title: trimmed };
          }),
        })),
      );

      try {
        if (persistedLessonUids.has(lessonId)) {
          await updateLesson(lessonId, { title: trimmed });
          await Promise.all([
            invalidateModuleQueries(courseData.uid, moduleForLesson.uid),
            queryClient.invalidateQueries({
              queryKey: lessonKeys.detail(lessonId),
            }),
          ]);
          toast.success(Message.lesson.renamed);
          return;
        }

        // Lesson baru belum ada di server: simpan judul secara lokal saja.
        // Ubah nama tidak boleh memaksa validasi konten/tugas yang belum diisi.
        // Judul akan ikut tersimpan saat lesson disimpan.
        toast.success(Message.lesson.renamed);
      } catch (error) {
        setModules((previous) =>
          previous.map((module) => ({
            ...module,
            lessons: module.lessons.map((lesson) => {
              const lessonKey = getLessonKey(lesson);
              if (lessonKey !== lessonId && lesson.id !== lessonId) return lesson;
              return { ...lesson, title: previousTitle };
            }),
          })),
        );
        toast.error(
          resolveActionError(error instanceof Error ? error : null, Message.lesson.renameFailed),
        );
        throw error;
      }
    },
    [
      courseData.uid,
      invalidateModuleQueries,
      modules,
      persistedLessonUids,
      queryClient,
    ],
  );

  const handleDeleteLesson = useCallback(
    async (lessonId: string) => {
      if (activeLessonId === lessonId && modifiedLessons.has(lessonId)) {
        toast.error(Message.lesson.deleteBlockedUnsaved);
        return;
      }

      const moduleForLesson = findModuleByLessonId(outlineModules, lessonId);
      if (!moduleForLesson) return;

      const nextOutline = removeLesson(
        outlineModules,
        moduleForLesson.uid,
        lessonId,
      );
      handleModulesChange(nextOutline);

      if (persistedLessonUids.has(lessonId)) {
        try {
          await deleteLesson(lessonId);
          setPersistedLessonUids((previous) => {
            const next = new Set(previous);
            next.delete(lessonId);
            return next;
          });
          initialLessonModuleMapRef.current.delete(lessonId);
        } catch (error) {
          toast.error(
            resolveActionError(error instanceof Error ? error : null, Message.lesson.deleteFailed),
          );
          return;
        }
      }

      setModifiedLessons((previous) => {
        const next = new Set(previous);
        next.delete(lessonId);
        return next;
      });

      setModifiedAssignmentLessons((previous) => {
        const next = new Set(previous);
        next.delete(lessonId);
        return next;
      });

      lessonBaselinesRef.current.delete(lessonId);
      assignmentBaselinesRef.current.delete(lessonId);

      if (lastHydratedLessonRef.current === lessonId) {
        lastHydratedLessonRef.current = null;
      }
      if (lastHydratedAssignmentRef.current === lessonId) {
        lastHydratedAssignmentRef.current = null;
      }

      if (activeLessonId === lessonId) {
        const updatedModule = nextOutline.find(
          (module) => module.uid === moduleForLesson.uid,
        );
        setActiveLessonId(
          updatedModule ? getFirstLessonId(updatedModule) : null,
        );
      }

      const courseUid = courseData.uid;
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: lessonKeys.byModule(moduleForLesson.uid),
        }),
        ...(courseUid ? [invalidateModuleQueries(courseUid, moduleForLesson.uid)] : []),
      ]);
      queryClient.removeQueries({ queryKey: lessonKeys.detail(lessonId) });
      queryClient.removeQueries({ queryKey: lessonAssignmentKeys.detail(lessonId) });
    },
    [
      activeLessonId,
      courseData.uid,
      handleModulesChange,
      invalidateModuleQueries,
      modifiedLessons,
      outlineModules,
      persistedLessonUids,
      queryClient,
    ],
  );

  const handleChangeLessonType = useCallback(
    (lessonId: string, deliveryType: "text" | "video") => {
      let hadChange = false;
      let isChanged = false;

      setModules((previous) => {
        const currentLesson = findLesson(previous, lessonId);
        if (!currentLesson || currentLesson.contentType === deliveryType) {
          return previous;
        }

        hadChange = true;
        const next = previous.map((module) => ({
          ...module,
          lessons: module.lessons.map((lesson) => {
            const lessonKey = getLessonKey(lesson);
            if (lessonKey !== lessonId && lesson.id !== lessonId) return lesson;
            return switchLessonDeliveryType(lesson, deliveryType);
          }),
        }));

        const updatedLesson = findLesson(next, lessonId);
        if (updatedLesson) {
          let baseline = lessonBaselinesRef.current.get(lessonId);
          if (!baseline) {
            baseline = createLessonContentBaseline(currentLesson);
            lessonBaselinesRef.current.set(lessonId, baseline);
          }
          isChanged = isLessonContentChanged(updatedLesson, baseline);
        }

        return next;
      });

      if (hadChange) {
        setModifiedLessons((previousSet) => {
          const nextSet = new Set(previousSet);
          if (isChanged) {
            nextSet.add(lessonId);
          } else {
            nextSet.delete(lessonId);
          }
          return nextSet;
        });
      }
    },
    [],
  );

  const handlePublish = useCallback(async () => {
    try {
      if (activeLessonId && modifiedLessons.has(activeLessonId)) {
        await saveLesson(activeLessonId, { silent: true });
      }

      const updated = await updateCourseStatus.mutateAsync({
        courseUid: courseData.uid,
      });

      setCourse((previous) => {
        if (!previous || typeof updated !== "object" || updated === null) {
          return previous;
        }

        const patch = updated as { status?: string; is_published?: boolean };

        return {
          ...previous,
          status: patch.status ?? "ACTIVE",
          is_published: patch.is_published ?? true,
        };
      });
    } catch {
      // Error toast sudah ditangani di saveLesson atau useUpdateCourseStatus.
    }
  }, [
    activeLessonId,
    courseData.uid,
    modifiedLessons,
    saveLesson,
    updateCourseStatus,
  ]);

  const isAssignmentLoading = Boolean(
    shouldLoadAssignment && assignmentQuery.isLoading,
  );

  return {
    course,
    outlineModules,
    activeModuleId,
    expandedModuleId,
    activeLessonId,
    activeLesson,
    activeOutlineModule,
    editorReady,
    modifiedLessons,
    activeLessonModified,
    activeAssignmentModified,
    isSavingAssignment: saveAssignmentMutation.isPending,
    isDeletingAssignment: deleteAssignmentMutation.isPending,
    isSaving,
    isPublishing: updateCourseStatus.isPending,
    isCreateModuleOpen,
    renameModuleId,
    renameModuleTitle,
    deleteModuleId,
    deleteModuleTitle,
    isModuleMutating,
    loadedModuleIds,
    isModuleLessonsLoading,
    isLessonDetailLoading:
      lessonDetailQuery.isLoading && shouldLoadLessonDetail,
    isAssignmentLoading,
    unsavedDialogOpen,
    pendingNavigation,
    courseUid: courseData.uid,
    setUnsavedDialogOpen,
    setIsCreateModuleOpen,
    setRenameModuleId,
    setDeleteModuleId,
    handleSelectModule,
    handleSelectLesson,
    handleCreateModule,
    handleRenameModule,
    handleRequestDeleteModule,
    handleConfirmDeleteModule,
    handleAddLesson,
    handleRenameLesson,
    handleDeleteLesson,
    handleChangeLessonType,
    handlePublish,
    handleSaveCurrentLesson,
    handleSaveCurrentAssignment,
    handleDeleteCurrentAssignment,
    handleSaveAndContinue,
    handleDiscardAndContinue,
    discardActiveLessonContent,
    discardActiveAssignmentEdits,
    patchLocalLesson,
    patchAssignmentLesson,
  };
}

export type CourseEditControllerView = ReturnType<typeof useCourseEditController>;
