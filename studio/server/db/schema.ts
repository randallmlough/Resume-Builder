import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const resumes = sqliteTable('resumes', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  dataJson: text('data_json').notNull(),
  configJson: text('config_json').notNull(),
  isMaster: integer('is_master').notNull().default(0),
  parentResumeId: text('parent_resume_id'),
  baseSyncedAt: text('base_synced_at'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const coverLetters = sqliteTable('cover_letters', {
  id: text('id').primaryKey(),
  resumeId: text('resume_id')
    .notNull()
    .references(() => resumes.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  company: text('company').notNull().default(''),
  bodyMarkdown: text('body_markdown').notNull().default(''),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const companies = sqliteTable('companies', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  website: text('website').notNull().default(''),
  notes: text('notes').notNull().default(''),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const jobPostings = sqliteTable('job_postings', {
  id: text('id').primaryKey(),
  companyId: text('company_id')
    .notNull()
    .references(() => companies.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  stage: text('stage').notNull().default('tailoring'),
  url: text('url').notNull().default(''),
  location: text('location').notNull().default(''),
  compensation: text('compensation').notNull().default(''),
  description: text('description').notNull().default(''),
  notes: text('notes').notNull().default(''),
  appliedAt: text('applied_at'),
  resumeId: text('resume_id')
    .notNull()
    .references(() => resumes.id, { onDelete: 'cascade' }),
  coverLetterId: text('cover_letter_id').references(() => coverLetters.id, {
    onDelete: 'set null',
  }),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const resumeSnapshots = sqliteTable('resume_snapshots', {
  id: text('id').primaryKey(),
  jobPostingId: text('job_posting_id')
    .notNull()
    .references(() => jobPostings.id, { onDelete: 'cascade' }),
  label: text('label').notNull(),
  dataJson: text('data_json').notNull(),
  configJson: text('config_json').notNull(),
  coverLetterTitle: text('cover_letter_title').notNull().default(''),
  coverLetterCompany: text('cover_letter_company').notNull().default(''),
  coverLetterMarkdown: text('cover_letter_markdown').notNull().default(''),
  attachedLetterIdsJson: text('attached_letter_ids_json').notNull().default('[]'),
  coverLetterAttachedLetterIdsJson: text('cover_letter_attached_letter_ids_json')
    .notNull()
    .default('[]'),
  createdAt: text('created_at').notNull(),
});

export const recommendationLetters = sqliteTable('recommendation_letters', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  authorName: text('author_name').notNull().default(''),
  authorTitle: text('author_title').notNull().default(''),
  originalFilename: text('original_filename').notNull(),
  mimeType: text('mime_type').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  pageCount: integer('page_count').notNull().default(1),
  storagePath: text('storage_path').notNull(),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const documentAttachments = sqliteTable('document_attachments', {
  id: text('id').primaryKey(),
  targetType: text('target_type').notNull(), // 'resume' | 'cover_letter'
  targetId: text('target_id').notNull(),
  letterId: text('letter_id')
    .notNull()
    .references(() => recommendationLetters.id, { onDelete: 'cascade' }),
  position: integer('position').notNull().default(0),
  createdAt: text('created_at').notNull(),
});

export const contacts = sqliteTable('contacts', {
  id: text('id').primaryKey(),
  companyId: text('company_id')
    .notNull()
    .references(() => companies.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  title: text('title').notNull().default(''),
  email: text('email').notNull().default(''),
  phone: text('phone').notNull().default(''),
  linkedin: text('linkedin').notNull().default(''),
  github: text('github').notNull().default(''),
  twitter: text('twitter').notNull().default(''),
  website: text('website').notNull().default(''),
  notes: text('notes').notNull().default(''),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const jobPostingContacts = sqliteTable('job_posting_contacts', {
  id: text('id').primaryKey(),
  jobPostingId: text('job_posting_id')
    .notNull()
    .references(() => jobPostings.id, { onDelete: 'cascade' }),
  contactId: text('contact_id')
    .notNull()
    .references(() => contacts.id, { onDelete: 'cascade' }),
  relationship: text('relationship').notNull().default('hiring_manager'),
  createdAt: text('created_at').notNull(),
});

export type ResumeRow = typeof resumes.$inferSelect;
export type CoverLetterRow = typeof coverLetters.$inferSelect;
export type CompanyRow = typeof companies.$inferSelect;
export type JobPostingRow = typeof jobPostings.$inferSelect;
export type ResumeSnapshotRow = typeof resumeSnapshots.$inferSelect;
export type RecommendationLetterRow = typeof recommendationLetters.$inferSelect;
export type DocumentAttachmentRow = typeof documentAttachments.$inferSelect;
export type ContactRow = typeof contacts.$inferSelect;
export type JobPostingContactRow = typeof jobPostingContacts.$inferSelect;
