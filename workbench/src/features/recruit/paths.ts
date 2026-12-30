export const RECRUIT_PATHS = {
  dashboard: '/recruit',
  resumes: '/recruit/resumes',
  resumeDetail: (id: number | string) => `/recruit/resumes/${id}`,
  requests: '/recruit/requests',
  jobs: '/recruit/jobs',
  applications: (jobId: number | string) => `/recruit/jobs/${jobId}/applications`,
}
