export const tutorKeys = {
  all: ['tutor-courses'] as const,
  coursesAll: ['tutor-courses', 'courses'] as const,
  courses: (params: unknown) => ['tutor-courses', 'courses', params] as const,
  dashboard: () => ['tutor-courses', 'dashboard'] as const,
  courseChapters: (courseId: number) => ['tutor-courses', 'course-chapters', courseId] as const,
  chapter: (chapterId: number) => ['tutor-courses', 'chapter', chapterId] as const,
  claimants: (courseId: number) => ['tutor-courses', 'claimants', courseId] as const,
  libraryAll: ['tutor-courses', 'library'] as const,
  library: (contentType: string) => ['tutor-courses', 'library', contentType] as const,
}
