import { z } from 'zod'

export const LEAD_STATUSES = ['new', 'contacted', 'qualified', 'closed', 'spam'] as const

export const contactSubmissionSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Please enter your name (at least 2 characters).')
    .max(120, 'Name is too long.'),
  email: z
    .string()
    .trim()
    .email('Please enter a valid email address.')
    .max(160, 'Email is too long.'),
  company: z
    .string()
    .trim()
    .max(120, 'Company name must be 120 characters or fewer.')
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null)),
  projectType: z
    .string()
    .trim()
    .max(240, 'Project type must be 240 characters or fewer.')
    .optional()
    .default(''),
  message: z
    .string()
    .trim()
    .min(10, 'Please tell us a bit more about your project (at least 10 characters).')
    .max(4000, 'Message must be 4000 characters or fewer.'),
  website: z.string().max(200).optional().default(''),
  formToken: z.string().min(10, 'Missing form security token.').max(256),
})

export const leadStatusSchema = z.enum(LEAD_STATUSES)

export const leadNoteSchema = z.object({
  leadId: z.string().uuid(),
  body: z.string().trim().min(1, 'Note cannot be empty.').max(2000),
})
