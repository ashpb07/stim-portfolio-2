import { contactSubmissionSchema } from '@/lib/validation/leads'

export const START_PROJECT_HASH = '#start-project'

export const START_PROJECT_STEPS = [
  { id: 'projectType', label: 'What kind of project?', optional: false },
  { id: 'name', label: "What's your name?", optional: false },
  { id: 'email', label: 'Your email', optional: false },
  { id: 'company', label: "What is your company's name?", optional: true },
  { id: 'message', label: 'What should we know?', optional: false },
] as const

export type StartProjectStepId = (typeof START_PROJECT_STEPS)[number]['id']
export type StartProjectStepState = 'active' | 'completed' | 'upcoming'

export interface StartProjectDraft {
  selectedChips: string[]
  customProjectType: string
  name: string
  email: string
  company: string
  message: string
  website: string
}

export const INITIAL_START_PROJECT_DRAFT: StartProjectDraft = {
  selectedChips: [],
  customProjectType: '',
  name: '',
  email: '',
  company: '',
  message: '',
  website: '',
}

export function buildProjectTypeOptions(serviceTitles: readonly string[]): {
  chips: string[]
  hasServices: boolean
} {
  const seen = new Set<string>()
  const uniqueServices: string[] = []
  for (const raw of serviceTitles) {
    const trimmed = raw.trim()
    if (!trimmed) continue
    const key = trimmed.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    uniqueServices.push(trimmed)
  }

  if (uniqueServices.length === 0) {
    return { chips: ['Other'], hasServices: false }
  }

  const chips = uniqueServices.some((s) => s.toLowerCase() === 'other')
    ? uniqueServices
    : [...uniqueServices, 'Other']

  return { chips, hasServices: true }
}

export function toggleProjectChip(
  selectedChips: readonly string[],
  chip: string,
  orderedChips?: readonly string[]
): string[] {
  const exists = selectedChips.includes(chip)
  const nextSet = new Set(selectedChips)
  if (exists) {
    nextSet.delete(chip)
  } else {
    nextSet.add(chip)
  }
  if (!orderedChips || orderedChips.length === 0) {
    return Array.from(nextSet)
  }
  const ordered = orderedChips.filter((item) => nextSet.has(item))
  for (const extra of nextSet) {
    if (!ordered.includes(extra)) ordered.push(extra)
  }
  return ordered
}

export function resolveProjectTypeString(draft: StartProjectDraft, hasServices: boolean): string {
  if (!hasServices) {
    const custom = draft.customProjectType.trim()
    if (custom.length > 0) return custom
    return draft.selectedChips.includes('Other') ? 'Other' : ''
  }
  return draft.selectedChips
    .map((c) => c.trim())
    .filter(Boolean)
    .join(', ')
}

export function isStartProjectDraftDirty(draft: StartProjectDraft): boolean {
  return (
    draft.selectedChips.length > 0 ||
    draft.customProjectType.trim().length > 0 ||
    draft.name.trim().length > 0 ||
    draft.email.trim().length > 0 ||
    draft.company.trim().length > 0 ||
    draft.message.trim().length > 0
  )
}

export function validateStartProjectStep(
  stepIndex: number,
  draft: StartProjectDraft,
  hasServices: boolean
): { valid: true } | { valid: false; error: string } {
  const step = START_PROJECT_STEPS[stepIndex]
  if (!step) {
    return { valid: false, error: 'Invalid step.' }
  }

  if (step.id === 'projectType') {
    const res = contactSubmissionSchema.shape.projectType.safeParse(
      resolveProjectTypeString(draft, hasServices)
    )
    return res.success
      ? { valid: true }
      : { valid: false, error: res.error.issues[0]?.message ?? 'Invalid project type.' }
  }

  if (step.id === 'name') {
    const res = contactSubmissionSchema.shape.name.safeParse(draft.name)
    return res.success
      ? { valid: true }
      : {
          valid: false,
          error: res.error.issues[0]?.message ?? 'Please enter your name (at least 2 characters).',
        }
  }

  if (step.id === 'email') {
    const res = contactSubmissionSchema.shape.email.safeParse(draft.email)
    return res.success
      ? { valid: true }
      : {
          valid: false,
          error: res.error.issues[0]?.message ?? 'Please enter a valid email address.',
        }
  }

  if (step.id === 'company') {
    const res = contactSubmissionSchema.shape.company.safeParse(draft.company)
    return res.success
      ? { valid: true }
      : { valid: false, error: res.error.issues[0]?.message ?? 'Company name is too long.' }
  }

  const res = contactSubmissionSchema.shape.message.safeParse(draft.message)
  return res.success
    ? { valid: true }
    : {
        valid: false,
        error:
          res.error.issues[0]?.message ??
          'Please tell us a bit more about your project (at least 10 characters).',
      }
}

export function computeProgressScale(
  currentStep: number,
  totalSteps: number = START_PROJECT_STEPS.length
): number {
  if (totalSteps <= 0) return 1
  const clamped = Math.max(0, Math.min(totalSteps - 1, currentStep))
  return (clamped + 1) / totalSteps
}

export function getStepState(
  index: number,
  currentStep: number,
  maxReachedStep: number
): StartProjectStepState {
  if (index === currentStep) return 'active'
  if (index <= maxReachedStep) return 'completed'
  return 'upcoming'
}

export function advanceStartProjectStep(
  state: { currentStep: number; maxReachedStep: number },
  draft: StartProjectDraft,
  hasServices: boolean
):
  | { ok: true; currentStep: number; maxReachedStep: number; readyToSubmit: boolean }
  | { ok: false; error: string } {
  const check = validateStartProjectStep(state.currentStep, draft, hasServices)
  if (!check.valid) {
    return { ok: false, error: check.error }
  }

  const lastIndex = START_PROJECT_STEPS.length - 1
  if (state.currentStep >= lastIndex) {
    return {
      ok: true,
      currentStep: lastIndex,
      maxReachedStep: Math.max(state.maxReachedStep, lastIndex),
      readyToSubmit: true,
    }
  }

  const nextStep = state.currentStep + 1
  return {
    ok: true,
    currentStep: nextStep,
    maxReachedStep: Math.max(state.maxReachedStep, nextStep),
    readyToSubmit: false,
  }
}

export function activateStartProjectStep(
  state: { currentStep: number; maxReachedStep: number },
  targetStep: number
): { currentStep: number; maxReachedStep: number } {
  if (targetStep < 0 || targetStep > state.maxReachedStep) {
    return state
  }
  return {
    currentStep: targetStep,
    maxReachedStep: state.maxReachedStep,
  }
}
