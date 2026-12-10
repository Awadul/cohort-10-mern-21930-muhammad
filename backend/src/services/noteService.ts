import { Types } from 'mongoose';
import Note from '../models/Note';
import AppError from '../utils/appError';
import logger from '../utils/logger';
import { emitNoteChange } from '../socket/noteSocket';
import {
  recordNoteCreated,
  recordNoteUpdated,
  deleteNoteActivity,
} from './activityService';
import { INote, NoteCreateInput, NoteUpdateInput, ExportResult, NoteColor, NoteStatus } from '../types';

const ALLOWED_STATUSES: NoteStatus[] = ['todo', 'in_progress', 'done'];

const ALLOWED_TAGS = new Set([
  'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'ul', 'ol', 'li', 'blockquote', 'pre', 'code',
  'br', 'strong', 'em', 's', 'hr',
]);

export const MAX_CONTENT_LENGTH = 50000;

export function sanitizeHtml(content?: string): string {
  if (typeof content !== 'string') {
    return '';
  }

  if (content.length > MAX_CONTENT_LENGTH) {
    throw new AppError('Note content exceeds processing budget', 400);
  }

  let current = content;
  let previous = '';

  while (current !== previous) {
    previous = current;

    current = current
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
      .replace(/<\/?([a-zA-Z][a-zA-Z0-9]*)\b[^>]*>/gi, (fullMatch: string, tagName: string) => {
        const lower = tagName.toLowerCase();
        if (!ALLOWED_TAGS.has(lower)) {
          return '';
        }
        return fullMatch.startsWith('</') ? `</${lower}>` : `<${lower}>`;
      });
  }

  return current;
}

export function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export interface NoteFilterOptions {
  tag?: string;
  status?: string;
  page?: number;
  limit?: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

function buildNoteFilter(userId: string | Types.ObjectId, options: NoteFilterOptions): Record<string, any> {
  const filter: Record<string, any> = { userId };
  if (options.tag) {
    filter.tags = options.tag;
  }
  if (options.status !== undefined && options.status !== '') {
    if (options.status === 'none' || options.status === 'null') {
      filter.status = null;
    } else if (ALLOWED_STATUSES.includes(options.status as NoteStatus)) {
      filter.status = options.status;
    } else {
      throw new AppError('Invalid status filter; expected todo, in_progress, done, or none', 400);
    }
  }
  return filter;
}

export async function getNotes(userId: string | Types.ObjectId, options: NoteFilterOptions = {}): Promise<any[]> {
  const filter = buildNoteFilter(userId, options);
  return Note.find(filter).sort({ isPinned: -1, createdAt: -1 });
}

export async function getNotesPaginated(
  userId: string | Types.ObjectId,
  options: NoteFilterOptions = {}
): Promise<{ notes: any[]; pagination: PaginationMeta }> {
  const filter = buildNoteFilter(userId, options);
  const page = Number.isFinite(options.page) && (options.page as number) >= 1 ? Math.floor(options.page as number) : 1;
  const rawLimit = Number.isFinite(options.limit) && (options.limit as number) >= 1 ? Math.floor(options.limit as number) : 20;
  const limit = Math.min(rawLimit, 100);
  const skip = (page - 1) * limit;

  const [notes, total] = await Promise.all([
    Note.find(filter).sort({ isPinned: -1, createdAt: -1 }).skip(skip).limit(limit),
    Note.countDocuments(filter),
  ]);

  return {
    notes,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getNoteById(noteId: string, userId: string | Types.ObjectId): Promise<any> {
  const note = await Note.findOne({ _id: noteId, userId });
  if (!note) {
    throw new AppError('Note not found', 404);
  }
  return note;
}

export async function createNote(userId: string | Types.ObjectId, noteData: NoteCreateInput): Promise<any> {
  const title = (noteData.title && typeof noteData.title === 'string')
    ? noteData.title.trim()
    : 'Untitled';

  const content = sanitizeHtml(noteData.content);
  const isPinned = Boolean(noteData.isPinned);
  const tags = Array.isArray(noteData.tags)
    ? noteData.tags.map((t) => String(t).trim()).filter(Boolean)
    : [];

  const allowedColors: NoteColor[] = ['slate', 'sage', 'teal', 'sand', 'lavender', 'rose'];
  const color = allowedColors.includes(noteData.color as NoteColor) ? (noteData.color as NoteColor) : 'slate';
  const status = ALLOWED_STATUSES.includes(noteData.status as NoteStatus) ? (noteData.status as NoteStatus) : null;

  const note = new Note({
    userId,
    title,
    content,
    isPinned,
    tags,
    color,
    status,
  });

  await note.save();
  const serialized = note.toJSON();
  await recordNoteCreated(userId, serialized);
  emitNoteChange(userId, 'note:created', serialized);
  logger.info({ event: 'note:created', userId: String(userId), noteId: String(note._id), status: note.status }, 'Note created');
  return serialized;
}

export async function updateNote(noteId: string, userId: string | Types.ObjectId, updateData: NoteUpdateInput): Promise<any> {
  const existingNote = await Note.findOne({ _id: noteId, userId });
  if (!existingNote) {
    throw new AppError('Note not found', 404);
  }

  const updatePayload: Record<string, any> = {};

  if (typeof updateData.title === 'string') {
    updatePayload.title = updateData.title.trim() || 'Untitled';
  }

  if (typeof updateData.content === 'string') {
    updatePayload.content = sanitizeHtml(updateData.content);
  }

  if (typeof updateData.isPinned === 'boolean') {
    updatePayload.isPinned = updateData.isPinned;
  }

  if (Array.isArray(updateData.tags)) {
    updatePayload.tags = updateData.tags.map((t) => String(t).trim()).filter(Boolean);
  }

  const allowedColors: NoteColor[] = ['slate', 'sage', 'teal', 'sand', 'lavender', 'rose'];
  if (allowedColors.includes(updateData.color as NoteColor)) {
    updatePayload.color = updateData.color;
  }

  if (updateData.status === null) {
    updatePayload.status = null;
  } else if (ALLOWED_STATUSES.includes(updateData.status as NoteStatus)) {
    updatePayload.status = updateData.status;
  }

  const note = await Note.findOneAndUpdate(
    { _id: noteId, userId },
    { $set: updatePayload },
    { returnDocument: 'after', runValidators: true }
  );

  if (!note) {
    throw new AppError('Note not found', 404);
  }

  const serialized = note.toJSON();
  await recordNoteUpdated(userId, existingNote.status, serialized, updatePayload);
  emitNoteChange(userId, 'note:updated', serialized);
  logger.info({ event: 'note:updated', userId: String(userId), noteId: String(note._id), status: note.status }, 'Note updated');
  return serialized;
}

export async function deleteNote(noteId: string, userId: string | Types.ObjectId): Promise<{ id: string }> {
  const note = await Note.findOneAndDelete({ _id: noteId, userId });
  if (!note) {
    throw new AppError('Note not found', 404);
  }

  await deleteNoteActivity(noteId, userId);
  emitNoteChange(userId, 'note:deleted', { id: noteId });
  logger.info({ event: 'note:deleted', userId: String(userId), noteId }, 'Note deleted');
  return { id: noteId };
}

export async function searchNotes(userId: string | Types.ObjectId, queryTerm?: string): Promise<any[]> {
  if (!queryTerm || typeof queryTerm !== 'string' || !queryTerm.trim()) {
    return getNotes(userId);
  }

  const cleanTerm = queryTerm.trim();
  const escapedTerm = escapeRegex(cleanTerm);
  const notes = await Note.find({
    userId,
    $or: [
      { title: { $regex: escapedTerm, $options: 'i' } },
      { content: { $regex: escapedTerm, $options: 'i' } },
      { tags: { $regex: escapedTerm, $options: 'i' } },
    ],
  }).sort({ isPinned: -1, createdAt: -1 });

  return notes;
}

export async function exportNotes(userId: string | Types.ObjectId, format = 'json'): Promise<ExportResult> {
  const notes = await Note.find({ userId }).sort({ isPinned: -1, createdAt: -1 });
  logger.info({ event: 'note:exported', userId: String(userId), format, count: notes.length }, 'Notes exported');

  if (format === 'markdown') {
    const markdownContent = notes
      .map((n) => {
        const plainText = String(n.content || '').replace(/<[^>]+>/g, '').trim();
        const tagLine = n.tags && n.tags.length ? `\nTags: ${n.tags.join(', ')}` : '';
        return `# ${n.title}\n*Created: ${n.createdAt.toISOString()}*${tagLine}\n\n${plainText}\n\n---`;
      })
      .join('\n\n');

    return {
      contentType: 'text/markdown; charset=utf-8',
      filename: `notes-${Date.now()}.md`,
      content: markdownContent,
    };
  }

  return {
    contentType: 'application/json; charset=utf-8',
    filename: `notes-${Date.now()}.json`,
    content: JSON.stringify(notes, null, 2),
  };
}

export async function importNotes(userId: string | Types.ObjectId, importedNotesList: unknown): Promise<{ count: number }> {
  if (!Array.isArray(importedNotesList) || importedNotesList.length === 0) {
    throw new AppError('Invalid import data: expected an array of notes', 400);
  }

  for (const rawNote of importedNotesList) {
    if (!rawNote || typeof rawNote !== 'object' || Array.isArray(rawNote)) {
      throw new AppError('Invalid import data: every entry must be a valid note object', 400);
    }
    const noteEntry = rawNote as Record<string, unknown>;
    if (typeof noteEntry.content === 'string' && noteEntry.content.length > MAX_CONTENT_LENGTH) {
      throw new AppError('Invalid import data: note content exceeds processing budget', 400);
    }
  }

  const allowedColors: NoteColor[] = ['slate', 'sage', 'teal', 'sand', 'lavender', 'rose'];

  const docsToInsert = (importedNotesList as Record<string, unknown>[]).map((rawNote) => ({
    userId,
    title: (typeof rawNote.title === 'string' && rawNote.title.trim()) ? rawNote.title.trim() : 'Untitled',
    content: sanitizeHtml(typeof rawNote.content === 'string' ? rawNote.content : ''),
    isPinned: Boolean(rawNote.isPinned),
    tags: Array.isArray(rawNote.tags)
      ? rawNote.tags.map((t: unknown) => String(t).trim()).filter(Boolean)
      : [],
    color: allowedColors.includes(rawNote.color as NoteColor)
      ? (rawNote.color as NoteColor)
      : 'slate',
    status: ALLOWED_STATUSES.includes(rawNote.status as NoteStatus)
      ? (rawNote.status as NoteStatus)
      : null,
  }));

  try {
    const inserted = await Note.insertMany(docsToInsert);
    emitNoteChange(userId, 'note:imported', { count: inserted.length });
    logger.info({ event: 'note:imported', userId: String(userId), count: inserted.length }, 'Notes imported');
    return { count: inserted.length };
  } catch (err) {
    throw err;
  }
}
