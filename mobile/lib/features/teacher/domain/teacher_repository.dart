import '../../student/data/student_models.dart';
import '../data/teacher_models.dart';

abstract class TeacherRepository {
  Future<List<HalaqaModel>> fetchHalaqas(int teacherId);
  Future<List<StudentModel>> fetchStudents({int? teacherId, int? halaqaId, String? juzFilter});
  Future<Map<String, List<StudentModel>>> fetchMergedStudents(int halaqaId);
  Future<List<SessionModel>> fetchRecentSessions(int teacherId, {int limit = 9, bool today = true});
  Future<void> updateMeetingLink(int halaqaId, {required String meetingLink, required bool meetingIsActive});
  Future<void> resetStudentPassword({required int studentId, required String newPassword});
  Future<void> saveStudent(Map<String, dynamic> body, {int? studentId});
  Future<List<HolidayModel>> fetchHolidays();
  Future<List<AttendanceModel>> fetchAttendance(String date);
  Future<void> saveAttendance(List<Map<String, dynamic>> attendanceData);
  Future<void> saveSession(Map<String, dynamic> sessionData, {int? sessionId});
  Future<void> deleteSession(int sessionId);
  Future<void> deleteStudent(int studentId);
  Future<QuranicEventModel?> fetchActiveEvent();
}
