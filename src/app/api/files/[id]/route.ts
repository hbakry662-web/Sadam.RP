import { NextRequest } from 'next/server';
import fs from 'node:fs';
import path from 'node:path';
import { get, query } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { apiError } from '@/lib/api';
import { UPLOAD_DIR } from '@/lib/files';

export const dynamic = 'force-dynamic';

/** خدمة الملفات مع فحص صلاحيات دقيق — لا وصول مباشر للملفات */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return apiError('غير مصرح', 401);
  const f = get<{ id: number; kind: string; mime: string; storage_path: string; uploaded_by: number; original_name: string }>('SELECT id, kind, mime, storage_path, uploaded_by, original_name FROM files WHERE id = ?', [Number(id)]);
  if (!f) return apiError('الملف غير موجود', 404);

  let allowed = false;
  const staffOk = ['super_admin', 'admin', 'supervisor', 'accountant', 'branch_manager'].includes(user.role);
  if (staffOk) allowed = true;
  else if (f.uploaded_by === user.id) allowed = true;
  else if (user.role === 'teacher' && user.teacher_id) {
    // المعلم: تسجيلات طلابه + ملفات واجباته + مرفقات تعليمية
    allowed = !!query(
      `SELECT 1 FROM audio_records ar WHERE ar.file_id = ? AND ar.teacher_id = ? LIMIT 1`, [f.id, user.teacher_id]).length ||
      !!query(`SELECT 1 FROM assignments a WHERE a.file_id = ? AND a.teacher_id = ? LIMIT 1`, [f.id, user.teacher_id]).length ||
      !!query(`SELECT 1 FROM teacher_feedback tf WHERE tf.voice_file_id = ? LIMIT 1`, [f.id]).length ||
      !!query(`SELECT 1 FROM learning_materials m WHERE m.file_id = ? LIMIT 1`, [f.id]).length;
    if (!allowed && f.kind === 'audio') {
      // تسجيلات أبناء حلقاته
      allowed = !!query(
        `SELECT 1 FROM audio_records ar WHERE ar.file_id = ? AND ar.student_id IN
         (SELECT hs.student_id FROM halaqa_students hs JOIN halaqat h ON h.id = hs.halaqa_id WHERE h.teacher_id = ?) LIMIT 1`,
        [f.id, user.teacher_id]).length;
    }
    if (!allowed && f.kind === 'attachment') {
      allowed = !!query(`SELECT 1 FROM assignment_submissions asub JOIN assignments a ON a.id = asub.assignment_id
        WHERE (asub.file_id = ? OR asub.audio_file_id = ?) AND a.teacher_id = ? LIMIT 1`, [f.id, f.id, user.teacher_id]).length;
    }
  } else if (user.role === 'student' && user.student_id) {
    // الطالب: تسجيلاته وواجباته ومحتوى تعليمي متاح وصورته
    allowed = !!query(`SELECT 1 FROM audio_records WHERE file_id = ? AND student_id = ? LIMIT 1`, [f.id, user.student_id]).length ||
      !!query(`SELECT 1 FROM assignment_submissions WHERE (file_id = ? OR audio_file_id = ?) AND student_id = ? LIMIT 1`, [f.id, f.id, user.student_id]).length ||
      !!query(`SELECT 1 FROM assignments a WHERE a.file_id = ? AND a.id IN (SELECT assignment_id FROM assignment_targets WHERE student_id = ?) LIMIT 1`, [f.id, user.student_id]).length ||
      !!query(`SELECT 1 FROM learning_materials m WHERE m.file_id = ? AND (m.visibility = 'all' OR m.halaqa_id IN (SELECT halaqa_id FROM halaqa_students WHERE student_id = ?)) LIMIT 1`, [f.id, user.student_id]).length ||
      !!query(`SELECT 1 FROM students WHERE photo_file_id = ? AND id = ? LIMIT 1`, [f.id, user.student_id]).length;
  } else if (user.role === 'parent' && user.parent_id) {
    allowed = !!query(
      `SELECT 1 FROM audio_records ar WHERE ar.file_id = ? AND ar.student_id IN (SELECT student_id FROM student_parents WHERE parent_id = ?) LIMIT 1`,
      [f.id, user.parent_id]).length ||
      !!query(`SELECT 1 FROM assignment_submissions WHERE (file_id = ? OR audio_file_id = ?) AND student_id IN (SELECT student_id FROM student_parents WHERE parent_id = ?) LIMIT 1`, [f.id, f.id, user.parent_id]).length ||
      !!query(`SELECT 1 FROM students WHERE photo_file_id = ? AND id IN (SELECT student_id FROM student_parents WHERE parent_id = ?) LIMIT 1`, [f.id, user.parent_id]).length;
  }
  if (!allowed) return apiError('ليس لديك صلاحية للوصول إلى هذا الملف', 403);

  const full = path.join(UPLOAD_DIR, f.storage_path);
  if (!fs.existsSync(full)) return apiError('الملف غير موجود على التخزين', 404);
  const ext = path.extname(full).toLowerCase();
  const mime = f.mime || (ext === '.webm' ? 'audio/webm' : ext === '.ogg' ? 'audio/ogg' : ext === '.mp3' ? 'audio/mpeg' : 'application/octet-stream');
  const buf = fs.readFileSync(full);
  return new Response(buf, {
    headers: {
      'Content-Type': mime,
      'Content-Length': String(buf.length),
      'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(f.original_name || 'file')}`,
      'Cache-Control': 'private, max-age=60',
      'Accept-Ranges': 'none',
    },
  });
}
